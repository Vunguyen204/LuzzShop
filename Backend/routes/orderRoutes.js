const express = require("express");
const { resolveImage } = require("../services/productImage");
const { validateRecipient, addressIdOf } = require("../services/shippingRecipient");
const { domesticScope, maxCents, priceToCents, centsToDecimal, readPolicy, shippingQuote } = require("../services/shippingPolicy");
const { resolveVoucher } = require("../services/voucher");
const router = express.Router();
const db = require("../config/db");
const { authenticate, optionalAuthenticate, requireAdmin, requireSelfOrAdmin } = require("../middleware/authMiddleware");
const { orderRateLimit, shippingQuoteRateLimit } = require("../middleware/orderRateLimit");
const promiseDb = db.promise();
const allowedStatuses = new Set(["Pending", "Confirmed", "Shipping", "Completed", "Cancelled"]);
const allowedTransitions = {
  Pending: new Set(["Confirmed", "Cancelled"]),
  Confirmed: new Set(["Shipping", "Cancelled"]),
  Shipping: new Set(["Completed", "Cancelled"]),
  Completed: new Set(),
  Cancelled: new Set(),
};

const checkoutTokenPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const validateCheckout = (body, savedAddress) => {
  const note = typeof body.note === "string" ? body.note.trim() : "";

  if (body.shipping_scope !== domesticScope) {
    return { error: "Vui lòng xác nhận giao hàng trong nội địa Việt Nam." };
  }
  const recipient = savedAddress ? {} : validateRecipient(body);
  if (recipient.error) return recipient;
  if (note.length > 2000) return { error: "Ghi chú đơn hàng không được vượt quá 2000 ký tự." };
  if (!Array.isArray(body.items) || !body.items.length || body.items.length > 50) {
    return { error: "Giỏ hàng phải có từ 1 đến 50 sản phẩm." };
  }

  return { ...recipient, note };
};

const breakdownFields = "subtotal, discount_amount, shipping_fee, total_amount, shipping_scope, shipping_policy_version, voucher_code, voucher_version";
const orderSnapshotFields = `order_id, user_id, ${breakdownFields}`;

function replayOrder(order, owner, res) {
  if (order.user_id !== owner) {
    return res.status(409).json({ message: "Mã chống trùng đơn hàng không hợp lệ." });
  }
  const { user_id: _owner, ...snapshot } = order;
  return res.json({ message: "Đơn hàng đã được tiếp nhận trước đó.", ...snapshot, duplicate: true });
}

const checkout = (quoteOnly) => async (req, res) => {
  const checkoutToken = quoteOnly ? null : req.get("X-Checkout-Token");
  if (!quoteOnly && !checkoutTokenPattern.test(checkoutToken || "")) {
    return res.status(400).json({ message: "Mã chống trùng đơn hàng không hợp lệ. Vui lòng tải lại trang thanh toán." });
  }
  const body = req.body || {};
  const owner = req.user?.user_id ?? null;
  let accountRole;
  let connection;
  try {
    connection = await promiseDb.getConnection();
    if (quoteOnly) await connection.query("START TRANSACTION READ ONLY");
    else {
      // A missing checkout token must not gap-lock orders while this request waits for a voucher.
      await connection.query("SET TRANSACTION ISOLATION LEVEL READ COMMITTED");
      await connection.beginTransaction();
    }
    if (!quoteOnly && owner !== null) {
      // Match account mutations: lock the account before inventory or saved addresses.
      const [[account]] = await connection.execute(
        "SELECT is_locked, session_version, role_id FROM users WHERE user_id = ? FOR UPDATE", [owner],
      );
      if (!account || account.is_locked || account.session_version !== req.user.session_version) {
        throw Object.assign(new Error("Phiên đăng nhập không còn hiệu lực. Vui lòng đăng nhập lại."), { status: 401 });
      }
      accountRole = account.role_id;
    }
    if (!quoteOnly) {
      const [[existing]] = await connection.query(
        `SELECT ${orderSnapshotFields} FROM orders WHERE checkout_token = ? LIMIT 1`, [checkoutToken],
      );
      if (existing) {
        await connection.commit();
        return replayOrder(existing, owner, res);
      }
    }
    const savedAddress = Object.hasOwn(body, "address_id");
    const addressId = savedAddress ? addressIdOf(body.address_id) : null;
    const addressUnavailable = "Không tìm thấy địa chỉ giao hàng.";
    if (savedAddress && (!owner || !addressId)) {
      throw Object.assign(new Error(owner ? addressUnavailable : "Vui lòng đăng nhập để dùng địa chỉ đã lưu."), { status: 400 });
    }
    const validated = validateCheckout(body, savedAddress);
    if (validated.error) throw Object.assign(new Error(validated.error), { status: 400 });
    const { note } = validated;
    const { items } = req.body;
    const normalized = [];
    const seen = new Set();
    for (const item of items) {
      if (!item || typeof item !== "object" || Array.isArray(item)) {
        throw Object.assign(new Error("Sản phẩm hoặc biến thể không hợp lệ"), { status: 400 });
      }
      const variantId = Number(item.variant_id);
      const productId = Number(item.product_id);
      const quantity = Number(item.quantity);
      if (!Number.isInteger(variantId) || variantId <= 0 || !Number.isInteger(productId) || productId <= 0) {
        throw Object.assign(new Error("Sản phẩm hoặc biến thể không hợp lệ"), { status: 400 });
      }
      if (!Number.isSafeInteger(quantity) || quantity <= 0) {
        throw Object.assign(new Error("Số lượng sản phẩm không hợp lệ"), { status: 400 });
      }
      if (seen.has(variantId)) throw Object.assign(new Error("Biến thể sản phẩm bị trùng trong đơn hàng"), { status: 400 });
      seen.add(variantId);
      normalized.push({ variantId, productId, quantity });
    }
    // Every checkout locks inventory in the same order. This prevents two
    // multi-item carts from forming a variant A -> B / B -> A deadlock cycle.
    normalized.sort((left, right) => left.variantId - right.variantId);

    const verified = [];
    for (const item of normalized) {
      const [rows] = await connection.query(
        `SELECT pv.variant_id, pv.product_id, pv.color, pv.size, pv.stock,
                pv.image_url AS variant_image, p.product_name, p.sku, p.price,
                p.image_url AS product_image, p.status, pv.status AS variant_status, b.slug AS brand_slug
         FROM product_variants pv
         JOIN products p ON p.product_id = pv.product_id
         LEFT JOIN brands b ON b.brand_id = p.brand_id
         WHERE pv.variant_id = ? AND pv.product_id = ?${quoteOnly ? "" : " FOR UPDATE"}`,
        [item.variantId, item.productId],
      );
      verified.push({ ...(rows[0] || {}), quantity: item.quantity });
    }

    // A concurrent retry may commit while this request waits for inventory.
    if (!quoteOnly) {
      const [[concurrentOrder]] = await connection.query(
        `SELECT ${orderSnapshotFields} FROM orders WHERE checkout_token = ? LIMIT 1`, [checkoutToken],
      );
      if (concurrentOrder) {
        await connection.commit();
        return replayOrder(concurrentOrder, owner, res);
      }
    }

    let shipping = validated;
    if (savedAddress) {
      const [[row]] = await connection.execute(
        `SELECT full_name, phone, address FROM user_addresses WHERE user_id = ? AND address_id = ?${quoteOnly ? "" : " LOCK IN SHARE MODE"}`,
        [owner, addressId],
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

    const subtotalCents = verified.reduce((sum, item) => sum + item.priceCents * item.quantity, 0);
    if (!Number.isSafeInteger(subtotalCents) || subtotalCents > maxCents) {
      throw Object.assign(new Error("Tổng tiền đơn hàng vượt giới hạn."), { status: 400 });
    }
    const voucherUser = !quoteOnly && owner !== null ? { ...req.user, role_id: accountRole } : req.user;
    const voucher = await resolveVoucher(connection, body.voucher_code, voucherUser, subtotalCents, !quoteOnly);
    // Lock the voucher before the shipping policy and hold both through commit.
    const policy = await readPolicy(connection, quoteOnly ? "" : " LOCK IN SHARE MODE");
    const quote = shippingQuote(policy, verified, { owner, addressId, shipping, note, voucher });
    if (quoteOnly) {
      await connection.commit();
      return res.json(quote);
    }
    if (body.quote_fingerprint !== quote.quote_fingerprint) {
      await connection.rollback();
      return res.status(409).json({
        code: "SHIPPING_QUOTE_CHANGED",
        message: "Vui lòng xác nhận lại báo giá đơn hàng.",
        quote,
      });
    }
    const { subtotal, discount_amount, shipping_fee, total_amount, shipping_scope, shipping_policy_version } = quote;
    const snapshot = { subtotal, discount_amount, shipping_fee, total_amount, shipping_scope, shipping_policy_version,
      voucher_code: voucher?.code ?? null, voucher_version: voucher?.version ?? null };
    const [orderResult] = await connection.query(
      `INSERT INTO orders
       (user_id, full_name, phone, total_amount, status, shipping_address, note, payment_method, checkout_token,
        subtotal, discount_amount, shipping_fee, shipping_scope, shipping_policy_version, voucher_code, voucher_version)
       VALUES (?, ?, ?, ?, 'Pending', ?, ?, 'COD', ?, ?, ?, ?, ?, ?, ?, ?)`,
      [owner, fullName, phone, total_amount, address, note || null, checkoutToken,
        subtotal, discount_amount, shipping_fee, shipping_scope, shipping_policy_version, snapshot.voucher_code, snapshot.voucher_version],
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
    if (voucher) {
      await connection.execute(
        "INSERT INTO voucher_redemptions (order_id, voucher_id, user_id, used_at) VALUES (?, ?, ?, UTC_TIMESTAMP(3))",
        [orderResult.insertId, voucher.id, owner],
      );
    }
    await connection.commit();
    res.json({ message: "Đặt hàng thành công", order_id: orderResult.insertId, ...snapshot });
  } catch (error) {
    if (connection) await connection.rollback().catch(() => {});
    if (checkoutToken && (error.code === "ER_DUP_ENTRY" || error.publicCode === "VOUCHER_UNAVAILABLE")) {
      const [existing] = await promiseDb.query(
        `SELECT ${orderSnapshotFields} FROM orders WHERE checkout_token = ?
         AND (? IS NULL OR EXISTS (
           SELECT 1 FROM users WHERE user_id = ? AND is_locked = 0 AND session_version = ?
         )) LIMIT 1`,
        [checkoutToken, owner, owner, req.user?.session_version ?? null],
      ).catch(() => [[]]);
      if (existing.length) return replayOrder(existing[0], owner, res);
    }
    if (!error.status) {
      console.error(quoteOnly ? "Shipping quote failed" : "Create order transaction failed", {
        code: error.code || "UNKNOWN",
        errno: error.errno ?? null,
        sqlState: error.sqlState || null,
      });
    }
    const fallback = quoteOnly ? "Không thể tải báo giá vận chuyển." : "Lỗi tạo đơn hàng";
    res.status(error.status || 500).json({
      message: error.status ? error.message : fallback,
      ...(error.publicCode ? { code: error.publicCode } : {}),
    });
  } finally {
    connection?.release();
  }
};

router.post("/shipping-quote", shippingQuoteRateLimit, optionalAuthenticate, checkout(true));
router.post("/", orderRateLimit, optionalAuthenticate, checkout(false));

router.get("/", authenticate, requireAdmin, async (_req, res) => {
  try {
    const [rows] = await promiseDb.query("SELECT * FROM orders ORDER BY order_date DESC");
    res.json(rows);
  } catch (_error) { res.status(500).json({ message: "Lỗi lấy đơn hàng" }); }
});

router.get("/user/:userId", authenticate, requireSelfOrAdmin("userId"), async (req, res) => {
  try {
    const [rows] = await promiseDb.query(
      `SELECT order_id, user_id, full_name, phone, ${breakdownFields}, status,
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
