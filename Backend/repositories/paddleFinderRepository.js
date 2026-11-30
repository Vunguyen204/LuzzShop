const { imageSql } = require("../services/productImage");
const db = require("../config/db").promise();

const parseJson = (value, fallback = []) => {
  if (Array.isArray(value)) return value;
  try { return value == null ? fallback : JSON.parse(value); } catch { return fallback; }
};

const findCandidateSnapshot = async (executor = db) => {
  const [products] = await executor.query(`
    SELECT p.product_id catalog_product_id,p.product_name,p.slug,p.sku,p.price,p.status product_status,
           ${imageSql("p.image_url", "b.slug")} image_url,
           b.brand_name,b.slug brand_slug,c.slug category_slug,ps.*
      FROM products p
      JOIN categories c ON c.category_id=p.category_id AND c.slug='vot-pickleball'
 LEFT JOIN brands b ON b.brand_id=p.brand_id
 LEFT JOIN paddle_specs ps ON ps.product_id=p.product_id
  ORDER BY p.product_id
  `);
  const productIds = products.map((item) => item.catalog_product_id);
  const specIds = products.map((item) => item.paddle_spec_id).filter(Boolean);
  const [variants] = productIds.length ? await executor.query(`
    SELECT variant_id,product_id,color,size,stock,status,image_url
      FROM product_variants WHERE product_id IN (${productIds.map(() => "?").join(",")})
     ORDER BY product_id,variant_id`, productIds) : [[]];
  const [sources] = specIds.length ? await executor.query(`
    SELECT paddle_spec_source_id,paddle_spec_id,source_type,source_title,source_locator,
           supported_fields,is_primary,verification_status
      FROM paddle_spec_sources WHERE paddle_spec_id IN (${specIds.map(() => "?").join(",")})
     ORDER BY paddle_spec_id,paddle_spec_source_id`, specIds) : [[]];

  const variantsByProduct = new Map();
  for (const variant of variants) {
    const list = variantsByProduct.get(variant.product_id) || []; list.push(variant); variantsByProduct.set(variant.product_id, list);
  }
  const sourcesBySpec = new Map();
  for (const row of sources) {
    const source = { ...row, supported_fields: parseJson(row.supported_fields), is_primary: Boolean(row.is_primary) };
    const list = sourcesBySpec.get(row.paddle_spec_id) || []; list.push(source); sourcesBySpec.set(row.paddle_spec_id, list);
  }
  return products.map((row) => {
    const spec = row.paddle_spec_id ? Object.fromEntries(Object.entries(row).filter(([key]) => ![
      "catalog_product_id", "product_name", "slug", "sku", "price", "product_status", "image_url", "brand_name", "brand_slug", "category_slug",
    ].includes(key))) : null;
    if (spec?.score_rationale) spec.score_rationale = parseJson(spec.score_rationale, null);
    const productVariants = variantsByProduct.get(row.catalog_product_id) || [];
    const activeStock = productVariants.filter((item) => Number(item.status) === 1).reduce((sum, item) => sum + Math.max(0, Number(item.stock)), 0);
    return {
      product: {
        product_id: row.catalog_product_id, product_name: row.product_name, slug: row.slug, sku: row.sku,
        price: Number(row.price), product_status: row.product_status, image_url: row.image_url,
        brand_name: row.brand_name, brand_slug: row.brand_slug, category_slug: row.category_slug,
        total_stock: activeStock,
      },
      spec,
      sources: row.paddle_spec_id ? (sourcesBySpec.get(row.paddle_spec_id) || []) : [],
      variants: productVariants,
    };
  });
};

module.exports = { findCandidateSnapshot };
