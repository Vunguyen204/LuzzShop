const path = require("node:path");
const fs = require("node:fs/promises");
const sharp = require("sharp");

const prefix = "/uploads/products/";
const brandPattern = "[A-Za-z0-9][A-Za-z0-9_-]{0,44}";
const filePattern = "[A-Za-z0-9_ -][A-Za-z0-9._ -]{0,247}[.][A-Za-z0-9]{1,8}";
const localPattern = `^${prefix}${brandPattern}/${filePattern}$`;
const barePattern = `^${filePattern}$`;
const brandSlug = new RegExp(`^${brandPattern}$`);
const extensionFormats = { ".jpg":"jpeg", ".jpeg":"jpeg", ".png":"png", ".webp":"webp" };
const uploadLimit = 5 * 1024 * 1024;

function resolveImage(value, brand) {
  if (typeof value !== "string" || /[\x00-\x1f\x7f]/.test(value)) return null;
  if (new RegExp(localPattern).test(value)) return value;
  if (brandSlug.test(brand ?? "") && new RegExp(barePattern).test(value)) return `${prefix}${brand}/${value}`;
  return null;
}

// Arguments are SQL identifiers supplied by the repository, never request values.
function imageSql(value, brand) {
  return `CASE
    WHEN BINARY ${value} REGEXP '${localPattern}' AND ${value} NOT REGEXP '[[:cntrl:]]' THEN ${value}
    WHEN BINARY ${value} REGEXP '${barePattern}' AND ${value} NOT REGEXP '[[:cntrl:]]'
      AND BINARY ${brand} REGEXP '^${brandPattern}$' AND ${brand} NOT REGEXP '[[:cntrl:]]'
      THEN CONCAT('${prefix}', ${brand}, '/', ${value})
    ELSE NULL END`;
}

async function normalizeUpload(input, filename) {
  const extension = path.extname(filename).toLowerCase();
  const expected = extensionFormats[extension];
  if (!expected) throw Error("Unsupported image format");
  const image = sharp(input, { limitInputPixels:20_000_000, failOn:"warning" });
  const meta = await image.metadata();
  if (meta.format !== expected || (meta.pages ?? 1) !== 1 || !meta.width || !meta.height) {
    throw Error("Invalid image");
  }
  const bytes = await image.toFormat(expected).toBuffer();
  if (bytes.length > uploadLimit) throw Error("Image exceeds size limit");
  return { bytes, extension:extension === ".jpeg" ? ".jpg" : extension };
}

async function imageDirectory(root, slug) {
  if (!brandSlug.test(slug ?? "")) throw Error("Invalid image brand");
  const output = path.join(root,slug);
  await fs.mkdir(root,{recursive:true});
  const canonical = await fs.realpath(root);
  await fs.mkdir(output,{recursive:true});
  if (path.dirname(await fs.realpath(output)) !== canonical || (await fs.lstat(output)).isSymbolicLink()) {
    throw Error("Upload directory containment failed");
  }
  return output;
}

async function pinVariantImages(connection, productId) {
  for (const [table,alias,join] of [
    ["product_variants","v","JOIN products p ON p.product_id=v.product_id"],
    ["product_images","g","JOIN product_variants v ON v.variant_id=g.variant_id JOIN products p ON p.product_id=v.product_id"],
  ]) {
    await connection.execute(`UPDATE ${table} ${alias} ${join} JOIN brands b ON b.brand_id=p.brand_id
      SET ${alias}.image_url=COALESCE(${imageSql(alias+".image_url","b.slug")},${alias}.image_url)
      WHERE p.product_id=? AND BINARY ${alias}.image_url REGEXP '${barePattern}'
        AND BINARY b.slug REGEXP '^${brandPattern}$'`,[productId]);
  }
}

module.exports = { resolveImage, imageSql, brandSlug, uploadLimit, normalizeUpload, imageDirectory, pinVariantImages };
