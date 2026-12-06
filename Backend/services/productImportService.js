const fs = require("node:fs/promises");
const path = require("node:path");
const { createHash, randomUUID } = require("node:crypto");
const { normalizeUpload, imageDirectory } = require("./productImage");
const { recordMovement } = require("./inventory");
const specs = require("../repositories/paddleSpecRepository");
const { calculateTechnicalCompleteness } = require("./paddleQualityService");
const { parseWorkbook, VERSION } = require("./productImportWorkbook");
const { localizeIssue } = require("./productImportTemplate");
const { filename, resolveNames, validateCatalog, validateSheets } = require("./productImportValidation");

const TTL = 30 * 60 * 1000;
const LOCK = "luzzshop_product_import_v1";
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const sha = (buffer) => createHash("sha256").update(buffer).digest("hex");
const digestPlans = (plans) => sha(JSON.stringify([VERSION, "CREATE_ONLY", plans.map(({ images, ...plan }) => ({
  ...plan, images:images.map(({ role, variant_key, filename, hash }) => ({ role, variant_key, filename, hash })),
}))]));
const missing = (error) => error.code === "ENOENT";
const validBrand = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,44}$/;
const safeAsset = /^[0-9a-f-]{36}\.(?:jpg|png|webp)$/;
const writeJson = (file, value) => fs.writeFile(file, JSON.stringify(value), { flag: "wx", mode: 0o600 });
const unpack = (value) => typeof value === "string" ? JSON.parse(value) : value;
const issue = (sheet, field, code, message) => ({ sheet, row: null, field, code, severity:"ERROR", message });

class ImportError extends Error {
  constructor(status, code, message, issues) {
    super(message);
    Object.assign(this, { status, code, issues });
  }
}

function createProductImportService(pool, {
  root = path.resolve(".product-import-staging"),
  uploadRoot = path.resolve("uploads/products"),
  now = Date.now,
} = {}) {
  const directory = (id) => {
    if (!uuid.test(id || "")) throw new ImportError(400, "INVALID_ID", "Mã lô không hợp lệ.");
    return path.join(root, id);
  };
  const clear = (id) => fs.rm(directory(id), { recursive:true, force:true });
  const read = async (id, file) => {
    try { return JSON.parse(await fs.readFile(path.join(directory(id), file), "utf8")); }
    catch (error) { if (missing(error)) return null; throw error; }
  };
  const finalPath = ({ brand, name }) => {
    if (!validBrand.test(brand) || !safeAsset.test(name)) throw Error("Invalid journal path");
    return path.join(uploadRoot, brand, name);
  };
  const cleanupFiles = async (images, id) => {
    for (const image of images) {
      const target = finalPath(image);
      const source = path.join(directory(id), image.name);
      try {
        const [original, linked] = await Promise.all([fs.stat(source), fs.lstat(target)]);
        if (!linked.isSymbolicLink() && original.dev === linked.dev && original.ino === linked.ino &&
          path.dirname(await fs.realpath(target)) === path.join(await fs.realpath(uploadRoot), image.brand)) {
          await fs.unlink(target);
        }
      } catch (error) { if (!missing(error)) throw error; }
    }
  };
  const withLock = async (work) => {
    const connection = await pool.getConnection();
    let locked = false;
    try {
      const [[result]] = await connection.query("SELECT GET_LOCK(?, 5) AS acquired", [LOCK]);
      locked = Number(result.acquired) === 1;
      if (!locked) throw new ImportError(409, "IMPORT_BUSY", "Đang có lô khác xử lý, hãy thử lại.");
      return await work(connection);
    } finally {
      if (locked) {
        try { await connection.query("DO RELEASE_LOCK(?)", [LOCK]); }
        catch { connection.destroy(); }
      }
      connection.release();
    }
  };
  const recover = async () => withLock(async (connection) => {
    await fs.mkdir(root, { recursive:true, mode:0o700 });
    for (const entry of await fs.readdir(root, { withFileTypes:true })) {
      if (!entry.isDirectory() || !uuid.test(entry.name)) continue;
      try {
        const state = await fs.stat(directory(entry.name));
        const preview = await read(entry.name, "preview.json");
        if ((preview?.expiresAt ?? state.mtimeMs + TTL) > now()) continue;
        const journal = await read(entry.name, "journal.json");
        if (journal) {
          const [[committed]] = await connection.execute("SELECT job_id FROM product_import_jobs WHERE job_id=?", [entry.name]);
          if (!committed) await cleanupFiles(journal.images, entry.name);
        }
        await clear(entry.name);
      } catch (error) { if (!missing(error)) throw error; }
    }
  });
  const assertUniqueIndexes = async (connection) => {
    const [rows] = await connection.query("SHOW INDEX FROM products");
    if (!["sku", "slug"].every((field) => {
      const index = rows.filter((row) => row.Key_name === `uq_products_${field}`);
      return index.length === 1 && Number(index[0].Non_unique) === 0
        && index[0].Column_name === field && index[0].Sub_part == null;
    })) throw new ImportError(503, "MIGRATION_REQUIRED", "Chưa có ràng buộc duy nhất cho SKU và đường dẫn.");
  };
  const previewView = (p) => ({ preview_id:p.id, digest:p.digest, expires_at:new Date(p.expiresAt).toISOString(),
    can_confirm:p.canConfirm, counts:p.counts, issues:p.issues,
    products:p.plans.map(({ product, variants, images, specs, sources }) => ({
      product, variants, specs:specs?.fields ?? null, sources,
      images:images.map(({ role, filename, variant_key }) => ({ role, filename, variant_key })),
    })),
  });
  const resultView = (row) => ({ job_id:row.job_id, status:row.status, ...unpack(row.result_json) });

  return {
    clear, recover,
    async reserve() {
      await recover();
      if ((await fs.readdir(root)).length >= 8) throw new ImportError(429, "STAGING_FULL", "Hết chỗ lưu bản xem trước. Hãy thử lại sau.");
      const id = randomUUID();
      await fs.mkdir(directory(id), { mode:0o700 });
      return { id, dir:directory(id) };
    },
    async preview(actor, id, workbook, uploads) {
      const images = new Map();
      const seenUploads = new Set();
      const uploadIssues = [];
      let stagedBytes = 0;
      for (const file of uploads) {
        if (!filename.test(file.originalname) || seenUploads.has(file.originalname.toLowerCase())) {
          uploadIssues.push(issue("Images","filename","INVALID_IMAGE_NAME","Tên ảnh không hợp lệ hoặc trùng."));
          continue;
        }
        seenUploads.add(file.originalname.toLowerCase());
        try {
          // Decode from memory so libvips does not retain the staging file on Windows.
          const input = await fs.readFile(file.path);
          const { bytes, extension } = await normalizeUpload(input,file.originalname);
          if (bytes.length > 5 * 1024 * 1024 || stagedBytes + bytes.length > 150 * 1024 * 1024) throw Error("Image exceeds limit");
          stagedBytes += bytes.length;
          const local = randomUUID() + extension;
          await fs.writeFile(path.join(directory(id), local), bytes, { flag:"wx", mode:0o600 });
          images.set(file.originalname, { local, hash:sha(bytes) });
        } catch {
          uploadIssues.push(issue("Images","filename","INVALID_IMAGE","Ảnh hỏng, sai định dạng, ảnh động hoặc vượt giới hạn."));
        }
      }
      let parsed;
      try { parsed = await parseWorkbook(workbook.path); }
      catch { throw new ImportError(422, "INVALID_WORKBOOK", "Tệp Excel không hợp lệ hoặc vượt giới hạn đọc."); }
      parsed.issues.push(...uploadIssues);
      await resolveNames(pool, parsed);
      const plans = validateSheets(parsed, images);
      parsed.issues.push(...await validateCatalog(pool, plans));
      const counts = { products:plans.length, variants:0, images:0, specs:0, sources:0 };
      for (const item of plans) {
        counts.variants += item.variants.length;
        counts.images += item.images.length;
        counts.specs += Number(Boolean(item.specs));
        counts.sources += item.sources.length;
      }
      const canConfirm = parsed.issues.every((x) => x.severity !== "ERROR");
      const state = { id, actor, expiresAt:now()+TTL, canConfirm, counts, plans, issues:parsed.issues.map(localizeIssue) };
      state.digest = digestPlans(plans);
      if (canConfirm) await writeJson(path.join(directory(id),"preview.json"), state);
      for (const file of [workbook,...uploads]) await fs.unlink(file.path);
      if (!canConfirm) await clear(id);
      return previewView(state);
    },
    async getPreview(actor, id) {
      const preview = await read(id, "preview.json");
      if (!preview || preview.actor !== actor) throw new ImportError(404, "PREVIEW_NOT_FOUND", "Không tìm thấy bản xem trước.");
      if (preview.expiresAt <= now()) throw new ImportError(410, "PREVIEW_EXPIRED", "Bản xem trước đã hết hạn.");
      return previewView(preview);
    },
    async getJob(actor, id) {
      directory(id);
      const [[row]] = await pool.execute("SELECT job_id,status,result_json FROM product_import_jobs WHERE job_id=? AND actor_user_id=?", [id,actor]);
      if (!row) throw new ImportError(404, "JOB_NOT_FOUND", "Không tìm thấy kết quả nhập.");
      return resultView(row);
    },
    async confirm(actor, id, key, digest) {
      directory(id);
      return withLock(async (connection) => {
        const [[existing]] = await connection.execute(
          "SELECT job_id,status,result_json,HEX(payload_digest) AS digest FROM product_import_jobs WHERE actor_user_id=? AND idempotency_key=?",
          [actor,key],
        );
        if (existing) {
          if (existing.digest.toLowerCase() !== digest) throw new ImportError(409, "IDEMPOTENCY_CONFLICT", "Khóa xác nhận đã gắn với nội dung khác.");
          return { ...resultView(existing), replayed:true };
        }
        const [[previousJob]] = await connection.execute("SELECT job_id FROM product_import_jobs WHERE job_id=?", [id]);
        if (previousJob) throw new ImportError(409,"PREVIEW_CONSUMED","Bản xem trước đã được dùng.");
        const state = await read(id, "preview.json");
        if (!state || state.actor !== actor) throw new ImportError(404, "PREVIEW_NOT_FOUND", "Không tìm thấy bản xem trước.");
        if (state.expiresAt <= now()) throw new ImportError(410, "PREVIEW_EXPIRED", "Bản xem trước đã hết hạn.");
        if (!state.canConfirm || state.digest !== digest || digestPlans(state.plans) !== digest) {
          throw new ImportError(409, "PREVIEW_CHANGED", "Nội dung xác nhận khác bản xem trước.");
        }
        await assertUniqueIndexes(connection);
        const stale = await read(id,"journal.json");
        if (stale) {
          await cleanupFiles(stale.images,id);
          await fs.unlink(path.join(directory(id),"journal.json"));
        }
        const pending = state.plans.flatMap((plan) => plan.images.map((img) => ({ name:img.local, hash:img.hash, brand:plan.brand_slug })));
        const assets = [...new Map(pending.map((image) => [`${image.brand}/${image.name}`,image])).values()];
        for (const image of assets) {
          await imageDirectory(uploadRoot,image.brand);
          if (sha(await fs.readFile(path.join(directory(id),image.name))) !== image.hash) {
            throw new ImportError(409,"IMAGE_CHANGED","Tệp ảnh đã thay đổi. Hãy xem trước lại.");
          }
        }
        await writeJson(path.join(directory(id),"journal.json"), { images:assets });
        let commitSent = false;
        try {
          await connection.beginTransaction();
          const issues = await validateCatalog(connection, state.plans, true);
          if (issues.some((item) => item.severity === "ERROR")) {
            throw new ImportError(409, "CATALOG_CHANGED", "Dữ liệu danh mục đã đổi. Hãy xem trước lại.", issues.map(localizeIssue));
          }
          const result = { counts:state.counts, products:[] };
          for (const plan of state.plans) {
            const p = plan.product, main = plan.images.find((x) => x.role === "PRODUCT_MAIN");
            const [insert] = await connection.execute(`INSERT INTO products
              (category_id,brand_id,product_name,slug,sku,description,price,old_price,image_url,status)
              VALUES (?,?,?,?,?,?,?,?,?,0)`,
            [p.category_id,p.brand_id,p.product_name,p.slug,p.sku,p.description??null,p.price_vnd,p.old_price_vnd??null,main?.local??null]);
            const productId = insert.insertId;
            const mapping = { product_key:p.product_key, product_id:productId, manufacturer_model_code:p.manufacturer_model_code??null, variants:[] };
            for (const v of plan.variants) {
              const img = plan.images.find((x) => x.role === "VARIANT_MAIN" && x.variant_key === v.variant_key);
              const [row] = await connection.execute(`INSERT INTO product_variants
                (product_id,color,size,stock,image_url,status) VALUES (?,?,?,?,?,1)`,[productId,v.color??null,v.size??null,v.stock,img?.local??null]);
              await recordMovement(connection, { variantId: row.insertId, actor, type: "import",
                before: 0, after: Number(v.stock), reason: "Tồn ban đầu từ nhập hàng loạt" });
              mapping.variants.push({ variant_key:v.variant_key, variant_id:row.insertId });
            }
            if (plan.specs) {
              const specId = await specs.createSpec(connection,productId,actor);
              await specs.updateFields(connection,productId,plan.specs.fields,actor);
              const score = calculateTechnicalCompleteness({category_slug:plan.category_slug},plan.specs.fields).value;
              await specs.updateCompleteness(connection,productId,score,actor);
              for (const s of plan.sources) {
                const fingerprint = Buffer.from(sha(`${s.source_type}:${s.source_locator.trim().toLowerCase()}`),"hex");
                await specs.createSource(connection,specId,s,fingerprint,actor);
              }
            }
            result.products.push(mapping);
          }
          for (const image of assets) await fs.link(path.join(directory(id),image.name),finalPath(image));
          await connection.execute(`INSERT INTO product_import_jobs
            (job_id,actor_user_id,idempotency_key,payload_digest,template_version,status,result_json,committed_at)
            VALUES (?,?,?,UNHEX(?),?,'COMMITTED',?,UTC_TIMESTAMP(3))`,[id,actor,key,digest,VERSION,JSON.stringify(result)]);
          commitSent = true;
          await connection.commit();
          return { job_id:id, status:"COMMITTED", ...result, replayed:false };
        } catch (error) {
          if (commitSent) {
            connection.destroy();
            throw new ImportError(503,"COMMIT_UNCERTAIN","Hãy thử lại với đúng khóa xác nhận để tra kết quả.");
          }
          try { await connection.rollback(); }
          catch { connection.destroy(); throw new ImportError(503,"ROLLBACK_UNCERTAIN","Hãy thử lại với đúng khóa xác nhận."); }
          await cleanupFiles(assets,id);
          await fs.unlink(path.join(directory(id),"journal.json"));
          if (error.code === "ER_DUP_ENTRY") throw new ImportError(409,"DUPLICATE_IDENTIFIER","SKU hoặc đường dẫn vừa được sử dụng. Hãy xem trước lại.");
          throw error;
        }
      });
    },
  };
}

module.exports = { createProductImportService, ImportError, uuid };
