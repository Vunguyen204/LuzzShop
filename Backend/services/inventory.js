const maxStock = 2147483647;
const lowStock = 5;
const adjustmentKeyPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const inventoryError = (status, message, code) => Object.assign(new Error(message), { status, publicCode: code });

async function recordMovement(connection, { variantId, orderId = null, actor = null, type, before, after, reason, key = null }) {
  if (before === after) return;
  const [result] = await connection.execute(
    `INSERT INTO inventory_movements
     (variant_id, order_id, actor_user_id, movement_type, stock_before, stock_after, quantity_delta, reason, adjustment_key, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, UTC_TIMESTAMP(3))`,
    [variantId, orderId, actor, type, before, after, after - before, reason, key],
  );
  return result.insertId;
}

async function changeStock(connection, { variantId, before, delta, ...movement }) {
  const after = before + delta;
  if (!Number.isInteger(after) || after < 0 || after > maxStock) {
    throw inventoryError(409, "Số lượng tồn kho sau điều chỉnh nằm ngoài giới hạn.", "STOCK_OUT_OF_RANGE");
  }
  await connection.execute("UPDATE product_variants SET stock = ? WHERE variant_id = ?", [after, variantId]);
  const movementId = await recordMovement(connection, { ...movement, variantId, before, after });
  return { movement_id: movementId, stock_before: before, stock_after: after };
}

async function lockCurrentAdmin(connection, user) {
  const [[actor]] = await connection.execute(
    "SELECT role_id, is_locked, session_version FROM users WHERE user_id = ? FOR UPDATE", [user.user_id],
  );
  if (!actor || actor.is_locked || actor.session_version !== user.session_version) {
    throw inventoryError(401, "Phiên đăng nhập không còn hiệu lực.");
  }
  if (Number(actor.role_id) !== 1) throw inventoryError(403, "Bạn không có quyền điều chỉnh tồn kho.");
}

module.exports = { maxStock, lowStock, adjustmentKeyPattern, inventoryError, recordMovement, changeStock, lockCurrentAdmin };
