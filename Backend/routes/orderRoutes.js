const express = require("express");
const { resolveImage } = require("../services/productImage");
const { validateRecipient, addressIdOf } = require("../services/shippingRecipient");
const router = express.Router();
const db = require("../config/db");
const { authenticate, optionalAuthenticate, requireAdmin, requireSelfOrAdmin } = require("../middleware/authMiddleware");
const { orderRateLimit } = require("../middleware/orderRateLimit");
const promiseDb = db.promise();
const allowedStatuses = new Set(["Pending", "Confirmed", "Shipping", "Completed", "Cancelled"]);
const allowedTransitions = {
  Pending: new Set(["Confirmed", "Cancelled"]),
  Confirmed: new Set(["Shipping", "Cancelled"]),
  Shipping: new Set(["Completed", "Cancelled"]),
  Completed: new Set(),
  Cancelled: new Set(),
};

const priceToCents = (value) => {
  const price = Number(value);
  if (!Number.isFinite(price) || price < 0) return null;
  const cents = Math.round(price * 100);
  return Number.isSafeInteger(cents) ? cents : null;
};

const centsToDecimal = (cents) => (cents / 100).toFixed(2);

const checkoutTokenPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const validateCheckout = (body, checkoutToken, savedAddress) => {
  const note = typeof body.note === "string" ? body.note.trim() : "";

  if (!checkoutTokenPattern.test(checkoutToken || "")) {
    return { error: "Mã chống trùng đơn hàng không hợp lệ. Vui lòng tải lại trang thanh toán." };
  }
  const recipient = savedAddress ? {} : validateRecipient(body);
  if (recipient.error) return recipient;
  if (note.length > 2000) return { error: "Ghi chú đơn hàng không được vượt quá 2000 ký tự." };
  if (!Array.isArray(body.items) || !body.items.length || body.items.length > 50) {
    return { error: "Giỏ hàng phải có từ 1 đến 50 sản phẩm." };
  }

  return { ...recipient, note };
};

router.post("/", orderRateLimit, optionalAuthenticate, async (req, res) => {
  const checkoutToken = req.get("X-Checkout-Token");
  const body = req.body || {};
  const owner = req.user?.user_id ?? null;
  const savedAddress = Object.hasOwn(body, "address_id");
  const addressId = savedAddress ? addressIdOf(body.address_id) : null;
  const addressUnavailable = "Không tìm thấy địa chỉ giao hàng.";
  if (savedAddress && (!owner || !addressId)) {
    return res.status(400).json({ message: owner ? addressUnavailable : "Vui lòng đăng nhập để dùng địa chỉ đã lưu." });
  }
  const validated = validateCheckout(body, checkoutToken, savedAddress);
  if (validated.error) return res.status(400).json({ message: validated.error });
  const { note } = validated;
  const { items } = req.body;
  const normalized = [];
  const seen = new Set();
  for (const item of items) {
    const variantId = Number(item.variant_id);
    const productId = Number(item.product_id);
    const quantity = Number(item.quantity);
    if (!Number.isInteger(variantId) || variantId <= 0 || !Number.isInteger(productId) || productId <= 0) {
      return res.status(400).json({ message: "Sản phẩm hoặc biến thể không hợp lệ" });
    }
    if (!Number.isSafeInteger(quantity) || quantity <= 0) {
      return res.status(400).json({ message: "Số lượng sản phẩm không hợp lệ" });
    }
    if (seen.has(variantId)) return res.status(400).json({ message: "Biến thể sản phẩm bị trùng trong đơn hàng" });
    seen.add(variantId);
    normalized.push({ variantId, productId, quantity });
  }
  // Every checkout locks inventory in the same order. This prevents two
  // multi-item carts from forming a variant A -> B / B -> A deadlock cycle.
  normalized.sort((left, right) => left.variantId - right.variantId);

  let connection;
  try {
    connection = await promiseDb.getConnection();
    await connection.beginTransaction();
    if (owner !== null) {
      // Match account mutations: lock the account before reading or locking inventory.
      const [[account]] = await connection.execute(
        "SELECT is_locked, session_version FROM users WHERE user_id = ? FOR UPDATE", [owner],
      );
      if (!account || account.is_locked || account.session_version !== req.user.session_version) {
        throw Object.assign(new Error("Phiên đăng nhập không còn hiệu lực. Vui lòng đăng nhập lại."), { status: 401 });
      }
    }
    const [existingOrders] = await connection.query(
      "SELECT order_id, total_amount, user_id FROM orders WHERE checkout_token = ? LIMIT 1",
      [checkoutToken],
    );
    if (existingOrders.length) {
      if (existingOrders[0].user_id !== owner) throw Object.assign(new Error("Mã chống trùng đơn hàng không hợp lệ."), { status: 409 });
      await connection.commit();
      return res.json({
        message: "Đơn hàng đã được tiếp nhận trước đó.",
        order_id: existingOrders[0].order_id,
        total_amount: existingOrders[0].total_amount,
        duplicate: true,
      });
    }
    const verified = [];
    for (const item of normalized) {
      const [rows] = await connection.query(
        `SELECT pv.variant_id, pv.product_id, pv.color, pv.size, pv.stock,
                pv.image_url AS variant_image, p.product_name, p.sku, p.price,
                p.image_url AS product_image, p.status, pv.status AS variant_status, b.slug AS brand_slug
         FROM product_variants pv
         JOIN products p ON p.product_id = pv.product_id
         LEFT JOIN brands b ON b.brand_id = p.brand_id
         WHERE pv.variant_id = ? AND pv.product_id = ? FOR UPDATE`,
        [item.variantId, item.productId],
      );
      verified.push({ ...(rows[0] || {}), quantity: item.quantity });
    }

    // A concurrent request with the same token may have committed while this
    // transaction waited for an inventory row. A locking read is a current
    // read in InnoDB, so it preserves idempotency even under REPEATABLE READ.
    const [concurrentOrders] = await connection.query(
      "SELECT order_id, total_amount, user_id FROM orders WHERE checkout_token = ? LIMIT 1 FOR UPDATE",
      [checkoutToken],
    );
    if (concurrentOrders.length) {
      if (concurrentOrders[0].user_id !== owner) throw Object.assign(new Error("Mã chống trùng đơn hàng không hợp lệ."), { status: 409 });
      await connection.commit();
      return res.json({
        message: "Đơn hàng đã được tiếp nhận trước đó.",
        order_id: concurrentOrders[0].order_id,
        total_amount: concurrentOrders[0].total_amount,
        duplicate: true,
      });
    }

    let shipping = validated;
    if (savedAddress) {
      const [[row]] = await connection.execute(
        "SELECT full_name, phone, address FROM user_addresses WHERE user_id = ? AND address_id = ?", [owner, addressId],
      );
      if (!row) throw Object.assign(new Error(addressUnavailable), { status: 404 });
      shipping = validateRecipient(row);
      if (shipping.error) throw Object.assign(new Error(shipping.error), { status: 400 });
    }
    const { fullName, phone, address } = shipping;

    for (const product of verified) {
      if (!product.variant_id || Number(product.status) !== 1 || Number(product.variant_status) !== 1) {
        throw Object.assign(new Error("Sản phẩm hoặc biến thể không còn khả dụng"), { status: 400 });
      }
      if (Number(product.stock) < product.quantity) {
        throw Object.assign(new Error(`${product.product_name} không đủ tồn kho`), { status: 400 });
      }
      const priceCents = priceToCents(product.price);
      if (priceCents === null) throw new Error("Giá sản phẩm không hợp lệ");
      product.priceCents = priceCents;
    }

    const totalCents = verified.reduce((sum, item) => sum + item.priceCents * item.quantity, 0);
    if (!Number.isSafeInteger(totalCents)) throw new Error("Tổng tiền đơn hàng vượt giới hạn");
    const totalAmount = centsToDecimal(totalCents);
    const [orderResult] = await connection.query(
      `INSERT INTO orders
       (user_id, full_name, phone, total_amount, status, shipping_address, note, payment_method, checkout_token)
       VALUES (?, ?, ?, ?, 'Pending', ?, ?, 'COD', ?)`,
      [owner, fullName, phone, totalAmount, address, note || null, checkoutToken],
    );
    const details = verified.map((item) => [
      orderResult.insertId, item.product_id, item.variant_id, item.product_name, item.sku,
      resolveImage(item.variant_image,item.brand_slug) ?? resolveImage(item.product_image,item.brand_slug),
      item.color, item.size, item.quantity, centsToDecimal(item.priceCents),
      centsToDecimal(item.priceCents * item.quantity),
    ]);
    await connection.query(
      `INSERT INTO order_details
       (order_id, product_id, variant_id, product_name, sku, image_url, color, size, quantity, price, subtotal)
       VALUES ?`,
      [details],
    );
    for (const item of verified) {
      await connection.query("UPDATE product_variants SET stock = stock - ? WHERE variant_id = ?", [item.quantity, item.variant_id]);
    }
    await connection.commit();
    res.json({ message: "Đặt hàng thành công", order_id: orderResult.insertId, total_amount: totalAmount });
  } catch (error) {
    if (connection) await connection.rollback().catch(() => {});
    if (error.code === "ER_DUP_ENTRY" && checkoutToken) {
      const [existing] = await promiseDb.query(
        "SELECT order_id, total_amount, user_id FROM orders WHERE checkout_token = ? LIMIT 1",
        [checkoutToken],
      ).catch(() => [[]]);
      if (existing.length) {
        if (existing[0].user_id !== owner) return res.status(409).json({ message: "Mã chống trùng đơn hàng không hợp lệ." });
        return res.json({
          message: "Đơn hàng đã được tiếp nhận trước đó.",
          order_id: existing[0].order_id,
          total_amount: existing[0].total_amount,
          duplicate: true,
        });
      }
    }
    if (!error.status) {
      console.error("Create order transaction failed", {
        code: error.code || "UNKNOWN",
        errno: error.errno ?? null,
        sqlState: error.sqlState || null,
      });
    }
    res.status(error.status || 500).json({ message: error.status ? error.message : "Lỗi tạo đơn hàng" });
  } finally {
    connection?.release();
  }
});

router.get("/", authenticate, requireAdmin, async (_req, res) => {
  try {
    const [rows] = await promiseDb.query("SELECT * FROM orders ORDER BY order_date DESC");
    res.json(rows);
  } catch (_error) { res.status(500).json({ message: "Lỗi lấy đơn hàng" }); }
});

router.get("/user/:userId", authenticate, requireSelfOrAdmin("userId"), async (req, res) => {
  try {
    const [rows] = await promiseDb.query(
      `SELECT order_id, user_id, full_name, phone, total_amount, status,
              shipping_address, note, order_date, payment_method
       FROM orders WHERE user_id = ? ORDER BY order_date DESC`, [req.params.userId]);
    res.json(rows);
  } catch (_error) { res.status(500).json({ message: "Lỗi lấy đơn hàng" }); }
});

const findOwnedOrder = async (req, res) => {
  const [orders] = await promiseDb.query("SELECT * FROM orders WHERE order_id = ?", [req.params.id]);
  if (!orders.length) { res.status(404).json({ message: "Không tìm thấy đơn hàng" }); return null; }
  const order = orders[0];
  if (Number(req.user.role_id) !== 1 && Number(order.user_id) !== Number(req.user.user_id)) {
    res.status(403).json({ message: "Bạn chỉ được truy cập đơn hàng của chính mình" }); return null;
  }
  return order;
};

router.get("/:id", authenticate, async (req, res) => {
  try {
    const order = await findOwnedOrder(req, res);
    if (!order) return;
    const [items] = await promiseDb.query("SELECT * FROM order_details WHERE order_id = ?", [req.params.id]);
    res.json({ order, items });
  } catch (_error) { res.status(500).json({ message: "Lỗi lấy chi tiết đơn hàng" }); }
});

router.get("/:id/detail", authenticate, async (req, res) => {
  try {
    if (!(await findOwnedOrder(req, res))) return;
    const [rows] = await promiseDb.query(
      `SELECT od.order_detail_id, od.order_id, od.product_id, od.variant_id,
              od.quantity, od.price, od.product_name, p.image_url,
              b.slug AS brand_slug
       FROM order_details od LEFT JOIN products p ON od.product_id = p.product_id
       LEFT JOIN brands b ON p.brand_id = b.brand_id WHERE od.order_id = ?`, [req.params.id]);
    res.json(rows);
  } catch (_error) { res.status(500).json({ message: "Lỗi lấy chi tiết đơn hàng" }); }
});

const cancelAndRestore = async (orderId, userId, isAdmin) => {
  const connection = await promiseDb.getConnection();
  try {
    await connection.beginTransaction();
    const [orders] = await connection.query("SELECT user_id, status FROM orders WHERE order_id = ? FOR UPDATE", [orderId]);
    if (!orders.length) throw Object.assign(new Error("Không tìm thấy đơn hàng"), { status: 404 });
    if (!isAdmin && Number(orders[0].user_id) !== Number(userId)) {
      throw Object.assign(new Error("Bạn chỉ được hủy đơn hàng của chính mình"), { status: 403 });
    }
    if (
      (!isAdmin && orders[0].status !== "Pending") ||
      orders[0].status === "Completed" ||
      orders[0].status === "Cancelled"
    ) {
      throw Object.assign(new Error("Đơn hàng không còn ở trạng thái có thể hủy"), { status: 400 });
    }
    const [details] = await connection.query("SELECT variant_id, quantity FROM order_details WHERE order_id = ?", [orderId]);
    for (const detail of details) {
      if (detail.variant_id) await connection.query("UPDATE product_variants SET stock = stock + ? WHERE variant_id = ?", [detail.quantity, detail.variant_id]);
    }
    await connection.query("UPDATE orders SET status = 'Cancelled' WHERE order_id = ?", [orderId]);
    await connection.commit();
  } catch (error) {
    await connection.rollback().catch(() => {});
    throw error;
  } finally {
    connection.release();
  }
};

router.patch("/:id/cancel", authenticate, async (req, res) => {
  try {
    await cancelAndRestore(req.params.id, req.user.user_id, Number(req.user.role_id) === 1);
    res.json({ message: "Hủy đơn hàng thành công" });
  } catch (error) {
    res.status(error.status || 500).json({ message: error.status ? error.message : "Lỗi hủy đơn hàng" });
  }
});

router.put("/:id/status", authenticate, requireAdmin, async (req, res) => {
  if (!allowedStatuses.has(req.body.status)) return res.status(400).json({ message: "Trạng thái đơn hàng không hợp lệ" });
  try {
    const [orders] = await promiseDb.query("SELECT status FROM orders WHERE order_id = ?", [req.params.id]);
    if (!orders.length) return res.status(404).json({ message: "Không tìm thấy đơn hàng" });
    const currentStatus = orders[0].status;
    if (!allowedTransitions[currentStatus]?.has(req.body.status)) {
      return res.status(400).json({ message: "Không thể chuyển sang trạng thái đơn hàng này" });
    }
    if (req.body.status === "Cancelled") {
      await cancelAndRestore(req.params.id, req.user.user_id, true);
    } else {
      const [result] = await promiseDb.query(
        "UPDATE orders SET status = ? WHERE order_id = ? AND status = ?",
        [req.body.status, req.params.id, currentStatus],
      );
      if (!result.affectedRows) return res.status(409).json({ message: "Trạng thái đơn hàng vừa được thay đổi, vui lòng thử lại" });
    }
    res.json({ message: "Cập nhật trạng thái đơn hàng thành công" });
  } catch (error) {
    res.status(error.status || 500).json({ message: error.status ? error.message : "Lỗi cập nhật đơn hàng" });
  }
});

module.exports = router;
