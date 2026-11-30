const fs = require("node:fs/promises");
const { Worker, isMainThread, parentPort, workerData } = require("node:worker_threads");
const Excel = require("exceljs");
const yauzl = require("yauzl");
const { VERSION, marker, definitions, sheetNames, enums, specFieldsByLabel } = require("./productImportTemplate");

function checkArchive(buffer) {
  const safeEntry = /^(?:\[Content_Types\]\.xml|_rels\/(?:\.rels)?|docProps\/(?:(?:app|core)\.xml)?|xl\/(?:workbook\.xml|_rels\/(?:workbook\.xml\.rels)?|styles\.xml|sharedStrings\.xml|theme\/(?:theme\d+\.xml)?|worksheets\/(?:sheet\d+\.xml)?)?)$/;
  return new Promise((resolve, reject) => {
    yauzl.fromBuffer(buffer, { lazyEntries: true, validateEntrySizes: true, strictFileNames: true }, (error, zip) => {
      if (error) return reject(error);
      const fail = (cause) => { zip.close(); reject(cause); };
      const seen = new Set();
      let total = 0;
      zip.on("error", fail);
      zip.on("end", resolve);
      zip.on("entry", (entry) => {
        total += entry.uncompressedSize;
        if (!safeEntry.test(entry.fileName) || seen.has(entry.fileName) || seen.size >= 40
          || entry.uncompressedSize > 4 * 1024 * 1024 || total > 16 * 1024 * 1024) {
          return fail(Error("Workbook chứa thành phần không hỗ trợ hoặc vượt giới hạn giải nén."));
        }
        seen.add(entry.fileName);
        if (entry.fileName.endsWith("/") && entry.uncompressedSize === 0) return zip.readEntry();
        zip.openReadStream(entry, (streamError, stream) => {
          if (streamError) return fail(streamError);
          const chunks = [];
          stream.on("data", (chunk) => chunks.push(chunk));
          stream.on("error", fail);
          stream.on("end", () => {
            const xml = Buffer.concat(chunks).toString("utf8");
            if (/<!\s*(?:DOCTYPE|ENTITY)|TargetMode\s*=\s*['"]External|<(?:[\w.-]+:)?f(?:\s|>|\/)/i.test(xml)) {
              return fail(Error("Workbook có công thức, liên kết ngoài hoặc XML không được phép."));
            }
            zip.readEntry();
          });
        });
      });
      zip.readEntry();
    });
  });
}

async function readWorkbook(path) {
  const issues = [];
  const issue = (sheet, row, field, code, message) => issues.push({ sheet, row, field, code, severity: "ERROR", message });
  const buffer = await fs.readFile(path);
  await checkArchive(buffer);
  const workbook = new Excel.Workbook();
  await workbook.xlsx.load(buffer);
  const sheets = {};
  const allowed = new Set(Object.values(sheetNames));
  for (const sheet of workbook.worksheets) {
    if (!allowed.has(sheet.name)) issue(sheet.name, 1, null, "UNKNOWN_SHEET", "Tên sheet không được hỗ trợ.");
  }
  if (workbook.getWorksheet(sheetNames.Instructions)?.getCell("B2").value !== marker) {
    issue("Instructions", 2, "B2", "TEMPLATE_VERSION", "Phiên bản mẫu không hợp lệ.");
  }
  for (const [name, [limit, labels]] of Object.entries(definitions)) {
    const sheet = workbook.getWorksheet(sheetNames[name]);
    const keys = Object.keys(labels);
    sheets[name] = [];
    if (!sheet) {
      if (name === "Products" || name === "Variants") issue(name, 1, null, "MISSING_SHEET", "Thiếu sheet bắt buộc.");
      continue;
    }
    if (sheet.rowCount > limit + 1 || sheet.columnCount > keys.length) {
      issue(name, 1, null, "SHEET_LIMIT", "Sheet vượt giới hạn hàng hoặc cột.");
      continue;
    }
    keys.forEach((key, index) => {
      if (sheet.getRow(1).getCell(index + 1).value !== labels[key]) issue(name, 1, key, "HEADER_MISMATCH", "Tiêu đề cột thiếu, trùng hoặc sai thứ tự.");
    });
    sheet.eachRow((row, index) => {
      if (index === 1) return;
      const values = {};
      keys.forEach((key, column) => {
        const value = row.getCell(column + 1).value;
        if (value == null || value === "") return;
        if ((typeof value !== "string" && typeof value !== "number") || (typeof value === "string" && value.length > 10000)) {
          issue(name, index, key, "CELL_TYPE", "Chỉ nhận giá trị tĩnh dạng text hoặc số.");
          return;
        }
        const normalized = typeof value === "string" ? value.trim().normalize("NFC") : value;
        if (normalized === "") return;
        if (enums[key] && !Object.hasOwn(enums[key], normalized)) {
          issue(name, index, key, "INVALID_OPTION", "Hãy chọn giá trị trong danh sách.");
          return;
        }
        if (key === "supported_fields" && typeof normalized === "string") {
          const fields = normalized.split(";").map((field) => specFieldsByLabel.get(field.trim()));
          if (fields.some((field) => !field)) issue(name, index, key, "INVALID_SUPPORTED_FIELDS", "Dùng đúng tên thông số tiếng Việt trong sheet Thông số vợt.");
          else values[key] = fields.join(";");
        } else values[key] = enums[key] ? enums[key][normalized] : normalized;
      });
      if (Object.keys(values).length) sheets[name].push({ row: index, values });
    });
  }
  return { sheets, issues };
}

function parseWorkbook(path) {
  return new Promise((resolve, reject) => {
    const worker = new Worker(__filename, { workerData: path, resourceLimits: { maxOldGenerationSizeMb: 96 } });
    const timeout = setTimeout(() => {
      void worker.terminate();
      reject(Error("Vượt thời gian đọc workbook."));
    }, 8000);
    worker.once("message", (result) => result.error ? reject(Error(result.error)) : resolve(result));
    worker.once("error", reject);
    worker.once("exit", (code) => {
      clearTimeout(timeout);
      if (code) reject(Error("Không thể đọc workbook trong giới hạn cho phép."));
    });
  });
}

async function generateTemplate(executor) {
  const workbook = new Excel.Workbook();
  workbook.addWorksheet(sheetNames.Instructions).addRows([
    ["Mục", "Hướng dẫn"], ["Phiên bản", marker],
    ["Nhập liệu", "Giữ tên sheet và tiêu đề dòng 1. Nhập dữ liệu tĩnh từ dòng 2. Cột vàng là bắt buộc. Tối đa 150 sản phẩm."],
    ["Khóa", "Mã liên kết nối các sheet. Mã biến thể duy nhất trong sản phẩm. SKU và kích cỡ nhập dạng văn bản."],
    ["Danh mục / thương hiệu", "Chọn tên trong danh sách. Tên đang trùng không xuất hiện. Yêu cầu quản trị viên đối chiếu tên trước khi nhập."],
    ["Đường dẫn", "Có thể để trống để hệ thống tạo từ tên sản phẩm. Kiểm tra đường dẫn cuối cùng khi xem trước."],
    ["Ảnh", "Tải tệp từ máy. Chọn ảnh chính sản phẩm hoặc biến thể. Tên tệp phải khớp tệp đã tải lên."],
    ["Thông số vợt", "Đơn vị nằm trong tiêu đề. Đo điểm cân bằng từ đáy cán. Không quy đổi khối lượng trung bình thành khoảng."],
    ["Nguồn", "Ngày dạng YYYY-MM-DD. Nhập tên thông số cần chứng minh như trên sheet Thông số vợt, cách nhau bằng dấu chấm phẩy."],
    ["Trạng thái", "Sản phẩm ngừng bán, hồ sơ DRAFT, nguồn PENDING."],
  ]);
  for (const [name, [limit, labels, required]] of Object.entries(definitions)) {
    const sheet = workbook.addWorksheet(sheetNames[name], { views: [{ state:"frozen", ySplit:1, showGridLines:false }] });
    sheet.columns = Object.entries(labels).map(([key, header]) => ({
      key, header, width: Math.max(17, header.length + 5),
      style: { numFmt: /_(g|mm)$|^(swing|twist)_weight$/.test(key) ? "0.00"
        : /^(price_vnd|old_price_vnd|stock)$/.test(key) ? "#,##0" : "@" },
    }));
    sheet.autoFilter = { from: { row:1,column:1 }, to: { row:1,column:Object.keys(labels).length } };
    Object.keys(labels).forEach((key, i) => {
      const cell = sheet.getRow(1).getCell(i+1);
      const mandatory = required.split(" ").includes(key);
      cell.font = { bold:true, color:{ argb:mandatory?"FF322601":"FFFFFFFF" } };
      cell.fill = { type:"pattern", pattern:"solid", fgColor:{ argb:mandatory?"FFF7D976":"FF145641" } };
      let formula;
      if (enums[key]) formula = `"${Object.keys(enums[key]).join(",")}"`;
      if (key === "category_id") formula = "LuzzCategories";
      if (key === "brand_id") formula = "LuzzBrands";
      if (formula) sheet.dataValidations.add(`${cell.address.replace("1","")}2:${cell.address.replace("1","")}${limit+1}`,
        { type:"list", allowBlank:true, formulae:[formula], showErrorMessage:true, errorTitle:"Giá trị không hợp lệ", error:"Hãy chọn tên hoặc giá trị trong danh sách." });
    });
  }
  const reference = workbook.addWorksheet(sheetNames["Reference Data"]);
  const [categories] = await executor.query("SELECT category_name name FROM categories WHERE status=1 ORDER BY category_name");
  const [brands] = await executor.query("SELECT brand_name name FROM brands WHERE status=1 ORDER BY brand_name");
  const { uniqueNames } = require("./productImportValidation");
  const a = uniqueNames(categories), b = uniqueNames(brands);
  reference.columns = [{ header:"Danh mục đang hoạt động",width:34 },{ header:"Thương hiệu đang hoạt động",width:34 }];
  for (let i=0;i<Math.max(a.length,b.length);i++) reference.addRow([a[i],b[i]]);
  workbook.definedNames.add(`'${reference.name}'!$A$2:$A$${Math.max(a.length+1,2)}`, "LuzzCategories");
  workbook.definedNames.add(`'${reference.name}'!$B$2:$B$${Math.max(b.length+1,2)}`, "LuzzBrands");
  workbook.getWorksheet(sheetNames.Instructions).columns = [{ width:28 },{ width:105, style:{ alignment:{ wrapText:true,vertical:"middle" } } }];
  workbook.getWorksheet(sheetNames.Instructions).eachRow((row,index)=>{ if(index>1)row.height=30; });
  return workbook.xlsx.writeBuffer();
}

if (!isMainThread) readWorkbook(workerData)
  .then((result) => parentPort.postMessage(result))
  .catch(() => parentPort.postMessage({ error: "Workbook không đọc được hoặc chứa nội dung không hỗ trợ." }));

module.exports = { VERSION, parseWorkbook, generateTemplate };
