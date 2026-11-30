const { validateSource, validateTechnical } = require("../validators/paddleSpecValidator");
const { toSlug } = require("./productImportTemplate");

const key = /^[a-zA-Z0-9_-]{1,64}$/;
const slug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const filename = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,125}\.(?:jpe?g|png|webp)$/i;
const fold = (value) => String(value ?? "").trim().normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/đ/g,"d");
const uniqueNames = (rows) => rows.filter((row) => rows.filter((other) => fold(other.name) === fold(row.name)).length === 1).map((row) => row.name);
const url = (value) => {
  try { const parsed = new URL(value); return ["http:", "https:"].includes(parsed.protocol) && !parsed.username && !parsed.password; }
  catch { return false; }
};
const date = (value) => /^\d{4}-\d{2}-\d{2}$/.test(value)
  && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().startsWith(value);
const integer = (min, max) => (value) => Number.isInteger(value) && value >= min && value <= max;
const str = (max, pattern) => (value) => typeof value === "string" && value.length > 0 && value.length <= max && (!pattern || pattern.test(value));
const message = "Giá trị thiếu hoặc sai kiểu, định dạng hay giới hạn.";
const validationMessages = {
  OLD_PRICE: "Giá cũ phải lớn hơn giá bán.",
  DUPLICATE_KEY: "Mã liên kết đã xuất hiện ở một dòng sản phẩm khác.",
  DUPLICATE_VARIANT: "Mã biến thể hoặc tổ hợp màu và kích cỡ bị trùng trong sản phẩm.",
  INVALID_IMAGE_TARGET: "Chọn đúng biến thể của sản phẩm, hoặc để trống mã biến thể với ảnh chính sản phẩm.",
  IMAGE_MISSING: "Tải kèm tệp ảnh có đúng tên đã nhập.",
  DUPLICATE_IMAGE_TARGET: "Mỗi sản phẩm hoặc biến thể chỉ có một ảnh chính.",
  DUPLICATE_SPEC: "Mỗi sản phẩm chỉ có một dòng thông số vợt.",
  INVALID_DECIMAL: "Hãy nhập thông số bằng ô số với tối đa hai chữ số thập phân.",
  SPEC_REQUIRED: "Hãy thêm dòng thông số vợt trước khi khai báo nguồn.",
  INVALID_SUPPORTED_FIELDS: "Nhập đúng nhãn tiếng Việt của thông số đã điền, cách nhau bằng dấu chấm phẩy.",
  DUPLICATE_SOURCE: "Địa chỉ nguồn bị trùng hoặc hồ sơ đã có một nguồn chính.",
  VARIANT_REQUIRED: "Mỗi sản phẩm cần ít nhất một dòng biến thể.",
  EVIDENCE_REQUIRED: "Hãy khai báo nguồn hỗ trợ thông số này.",
};

function validateSheets({ sheets, issues }, images) {
  const plans = new Map();
  const usedImages = new Set();
  const skuSeen = new Set(), slugSeen = new Set();
  const issue = (sheet, row, field, code, text = validationMessages[code] ?? message, severity = "ERROR") =>
    issues.push({ sheet, row, field, code, severity, message: text });
  const check = (sheet, row, values, required, optional = {}) => {
    const start = issues.length;
    for (const [field, rule] of Object.entries(required)) if (!rule(values[field])) issue(sheet, row, field, "INVALID_FIELD");
    for (const [field, rule] of Object.entries(optional)) if (values[field] !== undefined && !rule(values[field])) issue(sheet, row, field, "INVALID_FIELD");
    return start === issues.length;
  };
  for (const { row, values: p } of sheets.Products) {
    if (p.slug === undefined && typeof p.product_name === "string") p.slug = toSlug(p.product_name);
    if (!check("Products", row, p, {
      product_key: str(64, key), sku: str(100), slug: str(255, slug), product_name: str(255),
      category_id: integer(1, 2147483647), brand_id: integer(1, 2147483647), price_vnd: integer(1, 9999999999),
    }, { old_price_vnd: integer(1, 9999999999), description: str(10000), manufacturer_model_code: str(100) })) continue;
    if (p.old_price_vnd !== undefined && p.old_price_vnd <= p.price_vnd) issue("Products", row, "old_price_vnd", "OLD_PRICE");
    if (plans.has(p.product_key)) { issue("Products", row, "product_key", "DUPLICATE_KEY"); continue; }
    for (const [field, seen] of [["sku", skuSeen], ["slug", slugSeen]]) {
      if (seen.has(fold(p[field]))) issue("Products", row, field, "DUPLICATE_WORKBOOK", "Định danh trùng trong workbook.");
      seen.add(fold(p[field]));
    }
    plans.set(p.product_key, { row, product: p, variants: [], images: [], specs: null, sources: [] });
  }
  if (!plans.size) issue("Products", 2, "product_key", "NO_PRODUCTS", "Cần ít nhất một sản phẩm hợp lệ.");
  const attach = (sheet, fn) => {
    for (const { row, values } of sheets[sheet]) {
      const plan = plans.get(values.product_key);
      if (!plan) issue(sheet, row, "product_key", "UNKNOWN_PRODUCT", "Không tìm thấy khóa sản phẩm trong workbook.");
      else fn(plan, row, values);
    }
  };
  attach("Variants", (plan, row, v) => {
    if (!check("Variants", row, v, { variant_key: str(64, key), stock: integer(0, 2147483647) }, { color: str(100), size: str(50) })) return;
    if (plan.variants.some((x) => x.variant_key === v.variant_key || (fold(x.color) === fold(v.color) && fold(x.size) === fold(v.size)))) {
      issue("Variants", row, "variant_key", "DUPLICATE_VARIANT"); return;
    }
    plan.variants.push(v);
  });
  attach("Images", (plan, row, v) => {
    if (!check("Images", row, v, { role: (r) => ["PRODUCT_MAIN", "VARIANT_MAIN"].includes(r), filename: str(140, filename) })) return;
    const validVariant = v.role === "PRODUCT_MAIN" ? v.variant_key === undefined : plan.variants.some((x) => x.variant_key === v.variant_key);
    if (!validVariant) { issue("Images", row, "variant_key", "INVALID_IMAGE_TARGET"); return; }
    if (!images.has(v.filename)) { issue("Images", row, "filename", "IMAGE_MISSING"); return; }
    if (plan.images.some((x) => x.role === v.role && x.variant_key === v.variant_key)) {
      issue("Images", row, "role", "DUPLICATE_IMAGE_TARGET"); return;
    }
    usedImages.add(v.filename);
    plan.images.push({ ...v, ...images.get(v.filename) });
  });
  for (const name of images.keys()) if (!usedImages.has(name)) issue("Images", null, "filename", "UNUSED_IMAGE", `Ảnh tải kèm chưa dùng: ${name}`);
  attach("Paddle Specs", (plan, row, { product_key, ...fields }) => {
    if (plan.specs) { issue("Paddle Specs", row, "product_key", "DUPLICATE_SPEC"); return; }
    for (const [field, value] of Object.entries(fields)) {
      if (/_(g|mm)$|^(swing|twist)_weight$/.test(field)) {
        const max = field === "core_thickness_mm" ? 999.99 : field.endsWith("_weight") ? 99999.99 : 9999.99;
        if (typeof value !== "number" || !Number.isFinite(value) || value > max || Math.abs(Math.round(value * 100) - value * 100) > 1e-6) {
          issue("Paddle Specs", row, field, "INVALID_DECIMAL"); return;
        }
      }
    }
    try { plan.specs = { row, fields: validateTechnical(fields) }; }
    catch { issue("Paddle Specs", row, null, "INVALID_SPEC", "Kiểm tra thứ tự khối lượng và kích thước, kiểu dữ liệu và giới hạn thông số."); }
  });
  attach("Sources", (plan, row, { product_key, ...fields }) => {
    if (!plan.specs) { issue("Sources", row, "product_key", "SPEC_REQUIRED"); return; }
    if (!check("Sources", row, fields, { source_locator: (v) => str(1000)(v) && url(v), accessed_at: (v) => typeof v === "string" && date(v), supported_fields: str(1000) },
      { published_at: (v) => typeof v === "string" && date(v), is_primary: integer(0, 1) })) return;
    const supported = fields.supported_fields.split(";").map((v) => v.trim());
    if (supported.some((f) => !Object.hasOwn(plan.specs.fields, f) || plan.specs.fields[f] == null)) {
      issue("Sources", row, "supported_fields", "INVALID_SUPPORTED_FIELDS"); return;
    }
    if (plan.sources.some((x) => x.source_locator.toLowerCase() === fields.source_locator.toLowerCase()
      || (x.is_primary && fields.is_primary))) { issue("Sources", row, "source_locator", "DUPLICATE_SOURCE"); return; }
    try { plan.sources.push(validateSource({ ...fields, supported_fields: supported })); }
    catch { issue("Sources", row, null, "INVALID_SOURCE", "Kiểm tra loại nguồn, tiêu đề, độ dài và ghi chú minh chứng."); }
  });
  const names = new Set();
  for (const plan of plans.values()) {
    const p = plan.product;
    if (!plan.variants.length) issue("Products", plan.row, "product_key", "VARIANT_REQUIRED");
    for (const field of Object.keys(plan.specs?.fields || {})) {
      if (plan.specs.fields[field] !== null && !plan.sources.some((source) => source.supported_fields.includes(field))) {
        issue("Paddle Specs", plan.specs.row, field, "EVIDENCE_REQUIRED");
      }
    }
    const identity = `${p.brand_id}:${p.category_id}:${fold(p.product_name)}`;
    if (names.has(identity)) issue("Products", plan.row, "product_name", "POSSIBLE_DUPLICATE_MODEL", "Tên model trùng trong workbook, hãy đối chiếu phiên bản.", "WARNING");
    names.add(identity);
  }
  return [...plans.values()];
}

async function resolveNames(executor, parsed) {
  const [brands] = await executor.query("SELECT brand_id,brand_name name FROM brands WHERE status=1");
  const [categories] = await executor.query("SELECT category_id,category_name name FROM categories WHERE status=1");
  for (const { row, values } of parsed.sheets.Products) {
    for (const [field, rows] of [["brand_id",brands],["category_id",categories]]) {
      const name = values[field];
      if (typeof name !== "string" || !name) { delete values[field]; continue; }
      const matches = rows.filter((record) => fold(record.name) === fold(name));
      if (matches.length !== 1) {
        parsed.issues.push({sheet:"Products",row,field,code:matches.length ? "AMBIGUOUS_NAME" : "UNKNOWN_NAME",severity:"ERROR",
          message:matches.length ? "Tên trùng. Hãy yêu cầu quản trị viên đối chiếu trước khi nhập." : "Tên không tồn tại hoặc đã ngừng hoạt động."});
        delete values[field];
      } else {
        values[field] = matches[0][field];
        values[field.replace("_id","_name")] = matches[0].name;
      }
    }
  }
}

async function validateCatalog(executor, plans, lock = false) {
  if (!plans.length) return [];
  const issues = [];
  const ids = (field) => [...new Set(plans.map(({ product }) => product[field]))];
  const lockRows = lock ? " LOCK IN SHARE MODE" : "";
  const [brands] = await executor.query("SELECT brand_id,brand_name name,slug,status FROM brands WHERE brand_id IN (?)" + lockRows, [ids("brand_id")]);
  const [categories] = await executor.query("SELECT category_id,category_name name,slug,status FROM categories WHERE category_id IN (?)" + lockRows, [ids("category_id")]);
  if (lock) {
    const named = { sheets:{ Products:plans.map(({ row, product }) => ({
      row, values:{ brand_id:product.brand_name, category_id:product.category_name },
    })) }, issues:[] };
    await resolveNames(executor,named);
    issues.push(...named.issues);
    named.sheets.Products.forEach(({ row, values }, i) => {
      if (values.brand_id !== plans[i].product.brand_id || values.category_id !== plans[i].product.category_id) {
        issues.push({ sheet:"Products",row,field:null,code:"REFERENCE_CHANGED",severity:"ERROR",message:"Tên danh mục hoặc thương hiệu đã đổi. Hãy xem trước lại." });
      }
    });
  }
  const [catalog] = await executor.query("SELECT brand_id,category_id,product_name FROM products WHERE brand_id IN (?) AND category_id IN (?)", [ids("brand_id"), ids("category_id")]);
  // Use MariaDB collation for lookup and return the exact workbook row that conflicts.
  const input = plans.map(() => "SELECT ? AS sheet_row, ? AS sku, ? AS slug").join(" UNION ALL ");
  const [collisions] = await executor.query(`SELECT DISTINCT i.sheet_row,p.sku=i.sku AS duplicate_sku,p.slug=i.slug AS duplicate_slug
    FROM (${input}) i JOIN products p ON p.sku=i.sku COLLATE utf8mb4_uca1400_ai_ci OR p.slug=i.slug COLLATE utf8mb4_uca1400_ai_ci`,
  plans.flatMap(({ row, product }) => [row, product.sku, product.slug]));
  const issue = (row, field, code, message, severity = "ERROR", sheet = "Products") => issues.push({ sheet, row, field, code, message, severity });
  for (const c of collisions) {
    if (c.duplicate_sku) issue(c.sheet_row, "sku", "SKU_EXISTS", "SKU đã được dùng trong danh mục.");
    if (c.duplicate_slug) issue(c.sheet_row, "slug", "SLUG_EXISTS", "Đường dẫn đã được dùng trong danh mục.");
  }
  for (const plan of plans) {
    const { product: p, row } = plan;
    const brand = brands.find((item) => item.brand_id === p.brand_id && Number(item.status) === 1);
    const category = categories.find((item) => item.category_id === p.category_id && Number(item.status) === 1);
    if (!brand || (plan.images.length && !/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,44}$/.test(brand.slug || ""))) {
      issue(row, "brand_id", "INVALID_BRAND", "Thương hiệu ngừng hoạt động hoặc không hỗ trợ đường dẫn ảnh.");
    } else if (plan.product.brand_name !== brand.name || (lock && plan.brand_slug !== brand.slug)) {
      issue(row, "brand_id", "REFERENCE_CHANGED", "Thông tin thương hiệu đã đổi. Hãy xem trước lại.");
    } else plan.brand_slug = brand.slug;
    if (!category) issue(row, "category_id", "INVALID_CATEGORY", "Danh mục không hoạt động hoặc không tồn tại.");
    else if (plan.product.category_name !== category.name || (lock && plan.category_slug !== category.slug)) issue(row, "category_id", "REFERENCE_CHANGED", "Thông tin danh mục đã đổi. Hãy xem trước lại.");
    else plan.category_slug = category.slug;
    if (plan.specs && category?.slug !== "vot-pickleball") issue(plan.specs.row, "product_key", "NOT_A_PADDLE", "Thông số chỉ áp dụng cho vợt.", "ERROR", "Paddle Specs");
    if (catalog.some((x) => x.brand_id === p.brand_id && x.category_id === p.category_id && fold(x.product_name) === fold(p.product_name))) {
      issue(row, "product_name", "POSSIBLE_DUPLICATE_MODEL", "Tên model tương tự sản phẩm hiện hữu. Hãy đối chiếu SKU và phiên bản.", "WARNING");
    }
  }
  return issues;
}

module.exports = { filename, validateSheets, validateCatalog, resolveNames, uniqueNames };
