const express = require("express");
const multer = require("multer");
const { randomUUID } = require("node:crypto");
const { authenticate, requireAdmin } = require("../middleware/authMiddleware");
const db = require("../config/db").promise();
const { createProductImportService, ImportError, uuid } = require("../services/productImportService");
const { generateTemplate } = require("../services/productImportWorkbook");

const MAX_REQUEST = 150 * 1024 * 1024;
const upload = multer({
  preservePath:true,
  storage:multer.diskStorage({
    destination:(req, file, done) => done(null,req.importStage.dir),
    filename:(req, file, done) => done(null,randomUUID()),
  }),
  limits:{ fileSize:5 * 1024 * 1024, files:451, fields:0, parts:452, headerPairs:100 },
}).fields([{ name:"workbook",maxCount:1 },{ name:"images[]",maxCount:450 }]);
const handle = (action) => async (req,res) => {
  try { await action(req,res); }
  catch (error) {
    if (error instanceof ImportError) return res.status(error.status).json({ code:error.code, message:error.message, issues:error.issues });
    if (error instanceof multer.MulterError) return res.status(413).json({ code:"UPLOAD_LIMIT", message:"Tệp tải lên vượt giới hạn hoặc không đúng trường." });
    if (error.code === "ER_NO_SUCH_TABLE") return res.status(503).json({ code:"MIGRATION_REQUIRED", message:"Chưa có bảng kết quả nhập sản phẩm." });
    console.error("Product import failed", error.code || error.name);
    return res.status(500).json({ code:"IMPORT_FAILED", message:"Không thể xử lý lô nhập lúc này." });
  }
};

function createProductImportRouter(service = createProductImportService(db), executor = db) {
  const router = express.Router();
  const buckets = new Map();
  let uploading = false;
  router.use(authenticate,requireAdmin,(req,res,next) => {
    res.set("Cache-Control","no-store");
    const now = Date.now();
    for (const [id,bucket] of buckets) if (bucket.until <= now) buckets.delete(id);
    const actor = req.user.user_id;
    const bucket = buckets.get(actor) || { until:now+60000,count:0 };
    if (++bucket.count > 30 || (!buckets.has(actor) && buckets.size >= 256)) {
      return res.status(429).json({ code:"RATE_LIMITED", message:"Quá nhiều yêu cầu nhập sản phẩm." });
    }
    buckets.set(actor,bucket);
    next();
  });
  router.get("/template",handle(async (_req,res) => {
    const file = await generateTemplate(executor);
    res.attachment("luzzshop-bulk-import-template.xlsx").send(Buffer.from(file));
  }));
  router.post("/previews",handle(async (req,res) => {
    if (!req.is("multipart/form-data")) throw new ImportError(415,"INVALID_UPLOAD","Hãy gửi workbook và ảnh theo multipart.");
    const length = Number(req.get("content-length"));
    if (!Number.isSafeInteger(length) || length < 1 || length > MAX_REQUEST) {
      throw new ImportError(413,"UPLOAD_LIMIT","Cần kích thước tải lên hợp lệ, không quá 150 MiB.");
    }
    if (uploading) throw new ImportError(429,"UPLOAD_BUSY","Đang đọc một lô khác, hãy thử lại.");
    uploading = true;
    let stage;
    try {
      stage = await service.reserve();
      req.importStage = stage;
      await new Promise((resolve,reject) => upload(req,res,(err) => err ? reject(err) : resolve()));
      const workbook = req.files?.workbook?.[0];
      if (!workbook || !/\.xlsx$/i.test(workbook.originalname)) throw new ImportError(422,"INVALID_WORKBOOK","Hãy tải tệp .xlsx.");
      res.status(201).json(await service.preview(req.user.user_id,stage.id,workbook,req.files["images[]"] || []));
    } catch (error) {
      if (stage) await service.clear(stage.id);
      throw error;
    } finally { uploading = false; }
  }));
  router.get("/previews/:id",handle(async (req,res) => {
    const { page = "1",limit = "30" } = req.query;
    if (typeof page !== "string" || typeof limit !== "string" || !/^\d{1,3}$/.test(page) || !/^\d{1,2}$/.test(limit)
      || Number(page) < 1 || Number(limit) < 1 || Number(limit) > 50) {
      throw new ImportError(400,"INVALID_PAGINATION","Trang hoặc giới hạn dòng không hợp lệ.");
    }
    const data = await service.getPreview(req.user.user_id,req.params.id);
    res.json({ ...data, products:data.products.slice((Number(page)-1)*Number(limit),Number(page)*Number(limit)),
      page:Number(page),limit:Number(limit) });
  }));
  router.post("/previews/:id/confirm",handle(async (req,res) => {
    const key = req.get("idempotency-key");
    const { digest,mode } = req.body || {};
    if (!uuid.test(key || "") || typeof digest !== "string" || !/^[a-f0-9]{64}$/.test(digest)
      || mode !== "CREATE_ONLY" || Object.keys(req.body).length !== 2) {
      throw new ImportError(400,"INVALID_CONFIRMATION","Xác nhận cần mã UUID v4 và mã kiểm tra nội dung hợp lệ.");
    }
    const result = await service.confirm(req.user.user_id,req.params.id,key,digest);
    res.status(result.replayed ? 200 : 201).json(result);
  }));
  router.get("/jobs/:id",handle(async (req,res) => res.json(await service.getJob(req.user.user_id,req.params.id))));
  return router;
}

module.exports = { createProductImportRouter };
