const multer = require("multer");
const path = require("node:path");
const fs = require("node:fs/promises");
const { randomUUID } = require("node:crypto");
const db = require("../config/db");
const { brandSlug, uploadLimit, normalizeUpload, imageDirectory } = require("../services/productImage");

const upload = multer({storage:multer.memoryStorage(),preservePath:true,
  limits:{fileSize:uploadLimit,files:1,fields:1,parts:3}}).single("image");
const safeName = /^[A-Za-z0-9_ ()-][A-Za-z0-9._ ()-]{0,240}[.](?:jpe?g|png|webp)$/i;

function single() {
  return (req,res,next) => upload(req,res,async (error) => {
    if (error) return res.status(error.code === "LIMIT_FILE_SIZE" ? 413 : 400).json({message:"Ảnh hoặc dữ liệu tải lên vượt giới hạn."});
    const slug = req.body?.brand_slug;
    if (typeof slug !== "string" || !brandSlug.test(slug) || !req.file || !safeName.test(req.file.originalname)) {
      return res.status(400).json({message:"Tên ảnh hoặc thương hiệu không hợp lệ."});
    }
    try {
      const [brands] = await db.promise().execute("SELECT slug FROM brands WHERE BINARY slug = BINARY ?",[slug]);
      if (brands.length !== 1) return res.status(400).json({message:"Không xác định được thương hiệu của ảnh."});
      let image;
      try { image = await normalizeUpload(req.file.buffer,req.file.originalname); }
      catch { return res.status(422).json({message:"Ảnh phải là JPG, PNG hoặc WebP tĩnh hợp lệ."}); }
      const directory = await imageDirectory(path.resolve("uploads/products"),brands[0].slug);
      req.file.filename = randomUUID() + image.extension;
      await fs.writeFile(path.join(directory,req.file.filename),image.bytes,{flag:"wx"});
      return next();
    } catch {
      return res.status(500).json({message:"Không thể lưu ảnh sản phẩm."});
    }
  });
}

module.exports = { single };
