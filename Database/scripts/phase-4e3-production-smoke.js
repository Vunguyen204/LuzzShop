/* Read-only HTTP smoke tests after migration 004. Never prints credentials or JWTs. */
const path = require("node:path");
const mysql = require("../../Backend/node_modules/mysql2/promise");
const jwt = require("../../Backend/node_modules/jsonwebtoken");
require("../../Backend/node_modules/dotenv").config({ path: path.resolve(__dirname, "../../Backend/.env"), quiet: true });

const checks = [];
const check = (name, pass, detail) => checks.push({ name, pass: Boolean(pass), detail });

(async () => {
  const connection = await mysql.createConnection({
    host: process.env.DB_HOST,
    port: process.env.DB_PORT ? Number(process.env.DB_PORT) : undefined,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: "luzzshop",
  });
  try {
    const [[admin]] = await connection.query("SELECT user_id FROM users WHERE role_id=1 ORDER BY user_id LIMIT 1");
    if (!admin || !process.env.JWT_SECRET) throw new Error("Admin identity or JWT configuration is unavailable");
    const token = jwt.sign({ id: admin.user_id }, process.env.JWT_SECRET, { expiresIn: "5m" });
    const request = async (name, url, options = {}) => {
      const response = await fetch(url, options);
      const body = await response.text();
      check(name, response.ok, { status: response.status, bytes: Buffer.byteLength(body) });
      return { response, body };
    };
    await request("Backend root", "http://127.0.0.1:5000/");
    await request("Products API", "http://127.0.0.1:5000/api/products");
    const list = await request("Admin Paddle Specs list", "http://127.0.0.1:5000/api/admin/paddle-specs", {
      headers: { Authorization: `Bearer ${token}` },
    });
    const listRows = JSON.parse(list.body);
    const productWithSpec = listRows.find((row) => row.paddle_spec_id)?.product_id;
    if (!productWithSpec) throw new Error("No existing Paddle Spec is available for the detail smoke test");
    const detail = await request("Admin Paddle Specs detail", `http://127.0.0.1:5000/api/admin/paddle-specs/${productWithSpec}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const detailBody = JSON.parse(detail.body);
    check("Average field exposed by Admin detail API", Object.hasOwn(detailBody.spec || {}, "average_weight_g"), {
      present: Object.hasOwn(detailBody.spec || {}, "average_weight_g"),
      valueIsNull: detailBody.spec?.average_weight_g === null,
    });
    await request("Frontend HTTP", "http://127.0.0.1:5173/");
    const failed = checks.filter((item) => !item.pass);
    process.stdout.write(`${JSON.stringify({ readOnly: true, tests: checks, pass: checks.length - failed.length, fail: failed.length }, null, 2)}\n`);
    if (failed.length) process.exitCode = 1;
  } finally {
    await connection.end();
  }
})().catch((error) => { console.error(error.message); process.exitCode = 1; });
