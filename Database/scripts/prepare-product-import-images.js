const fs = require("node:fs/promises");
const path = require("node:path");
const { createHash, randomUUID } = require("node:crypto");
const Excel = require("../../Backend/node_modules/exceljs");
const sharp = require("../../Backend/node_modules/sharp");
const { normalizeUpload, uploadLimit } = require("../../Backend/services/productImage");
const { parseWorkbook } = require("../../Backend/services/productImportWorkbook");
const { sheetNames, enums } = require("../../Backend/services/productImportTemplate");
const { filename, resolveNames, validateSheets } = require("../../Backend/services/productImportValidation");

const digest = (data) => createHash("sha256").update(data).digest("hex");
const readJson = async (file) => JSON.parse(await fs.readFile(file,"utf8"));
const optional = (error) => { if (error.code !== "ENOENT") throw error; return null; };
const keyFor = (sku, variant) => JSON.stringify([sku,variant ?? null]);
const within = (root, child) => {
  const relative = path.relative(root,child);
  return relative !== "" && !path.isAbsolute(relative) && relative !== ".." && !relative.startsWith(".."+path.sep);
};

async function writeAtomic(file, bytes, staging = path.dirname(file)) {
  const temporary = path.join(staging,path.basename(file) + "." + randomUUID() + ".partial");
  try {
    await fs.writeFile(temporary,bytes,{flag:"wx"});
    await fs.rename(temporary,file);
  } finally {
    await fs.unlink(temporary).catch(optional);
  }
}

function sourceUrl(value) {
  const url = new URL(value);
  if (url.protocol !== "https:" || url.username || url.password || url.port || url.hash) throw Error("URL ảnh phải dùng HTTPS chuẩn.");
  return url;
}

async function download(url, fetchImage) {
  const response = await fetchImage(url,{redirect:"manual",signal:AbortSignal.timeout(20_000)});
  if (!response.ok || response.status !== 200) {
    await response.body?.cancel();
    throw Error(`Nguồn trả HTTP ${response.status}. Dừng tại URL đã duyệt.`);
  }
  const media = /^image\/(jpeg|png|webp)(?:;|$)/i.exec(response.headers.get("content-type") ?? "");
  if (!media
    || Number(response.headers.get("content-length")) > uploadLimit) {
    await response.body?.cancel();
    throw Error("Loại nội dung hoặc dung lượng ảnh tải không hợp lệ.");
  }
  let total = 0;
  const parts = [];
  for await (const part of response.body) {
    total += part.length;
    if (total > uploadLimit) throw Error("Ảnh tải vượt 5 MiB.");
    parts.push(part);
  }
  const name = /\.(?:jpe?g|png|webp)$/i.test(new URL(url).pathname)
    ? new URL(url).pathname : "source."+media[1].toLowerCase();
  return {bytes:Buffer.concat(parts),name};
}

async function optimize(bytes, sourceName) {
  const normalized = await normalizeUpload(bytes,sourceName);
  const image = sharp(normalized.bytes).rotate().resize(800,800,{fit:"inside",withoutEnlargement:true});
  let optimized;
  for (const quality of [84,76,68]) {
    optimized = await image.clone().webp({quality}).toBuffer();
    if (optimized.length <= 200_000) break;
  }
  const {bytes:checked} = await normalizeUpload(optimized,"validated.webp");
  if (checked.length > uploadLimit) throw Error("Ảnh đầu ra vượt 5 MiB.");
  return optimized;
}

function planImages(manifest, products, variants, policy) {
  const approved = policy.approved_sources ?? {};
  const bindings = new Map();
  const skipped = [];
  const pending = [];
  for (const entry of policy.local_images ?? []) {
    const key = keyFor(entry.sku,entry.variant_key);
    if (bindings.has(key) || !entry.reference || !entry.model || typeof entry.file !== "string" || !filename.test(entry.file)) {
      throw Error("Khai báo ảnh local trùng hoặc thiếu mã, model, tên file hay căn cứ sử dụng.");
    }
    bindings.set(key,entry);
  }
  const seenProducts = new Set();
  const names = new Set();
  const add = (item,variant,source) => {
    if (variant && !variants.has(keyFor(item.product_key,variant))) throw Error("Biến thể không thuộc sản phẩm: "+item.sku);
    const safeSku = item.sku.toLowerCase().replace(/[^a-z0-9_-]+/g,"-");
    const name = safeSku + (variant ? "-"+variant.toLowerCase() : "-main") + ".webp";
    if (!filename.test(name) || names.has(name)) throw Error("Tên đầu ra không hợp lệ hoặc trùng: "+name);
    names.add(name);
    pending.push({product_key:item.product_key,sku:item.sku,model:item.model,variant_key:variant,filename:name,...source});
  };
  for (const item of manifest.products) {
    if (!item.model || seenProducts.has(item.product_key) || products.get(item.product_key)?.sku !== item.sku) {
      throw Error("Manifest không khớp khóa sản phẩm, SKU hoặc model.");
    }
    seenProducts.add(item.product_key);
    for (const [key,entry] of bindings) {
      if (entry.sku !== item.sku) continue;
      if (entry.model !== item.model) throw Error("Model ảnh local khác manifest: "+item.sku);
      add(item,entry.variant_key ?? null,{type:"local",file:entry.file,reference:entry.reference});
      bindings.delete(key);
    }
    if (!item.main_candidate_url) continue;
    const variant = item.candidate_variant_key ?? null;
    if (pending.some(p=>p.product_key===item.product_key&&p.variant_key===variant)) continue;
    const group = item.image_source_group ?? item.source_group;
    const rule = Object.hasOwn(approved,group) ? approved[group] : null;
    if (!rule) { skipped.push({sku:item.sku,reason:"SOURCE_NOT_APPROVED"}); continue; }
    const url = sourceUrl(item.main_candidate_url);
    const publisher = sourceUrl(item.image_source_page ?? item.product_page);
    if (!rule.reference || publisher.hostname!==group || !Array.isArray(rule.image_hosts)
      || !rule.image_hosts.includes(url.hostname)) {
      skipped.push({sku:item.sku,reason:"IMAGE_HOST_OR_REFERENCE_OUTSIDE_APPROVAL"}); continue;
    }
    add(item,variant,{type:"remote",url:url.href,source_page:publisher.href,reference:rule.reference});
  }
  if (bindings.size) throw Error("SKU local không thuộc manifest.");
  if (pending.length > 450) throw Error("Gói vượt 450 dòng ảnh.");
  return {pending,skipped};
}

async function prepare({manifest, workbook, policy, out, localDir, fetchImage = fetch}) {
  const [input, catalog, permissions] = await Promise.all([fs.readFile(workbook),readJson(manifest),readJson(policy)]);
  const parsed = await parseWorkbook(workbook);
  if (parsed.issues.length || parsed.sheets.Images.length) throw Error("Workbook nguồn phải hợp lệ và chưa có dòng ảnh.");
  const products = new Map(parsed.sheets.Products.map(({values})=>[values.product_key,values]));
  const variants = new Set(parsed.sheets.Variants.map(({values})=>keyFor(values.product_key,values.variant_key)));
  const {pending,skipped} = planImages(catalog,products,variants,permissions);
  const excel = new Excel.Workbook();
  await excel.xlsx.load(input);
  await fs.mkdir(out,{recursive:true});
  const localRoot = localDir ? await fs.realpath(localDir) : null;
  const root = await fs.realpath(out);
  if (localRoot && (root === localRoot || within(localRoot,root) || within(root,localRoot))) {
    throw Error("Thư mục nguồn và đầu ra phải tách biệt.");
  }
  const uploadDir = path.join(root,"images");
  await fs.mkdir(uploadDir,{recursive:true});
  if ((await fs.lstat(uploadDir)).isSymbolicLink() || path.dirname(await fs.realpath(uploadDir))!==root) throw Error("Thư mục ảnh đầu ra không hợp lệ.");
  const checkpointPath = path.join(root,"checkpoint.json");
  const version = digest(JSON.stringify(["image-prep-v1",digest(input),catalog,permissions,pending,localRoot]));
  const state = await readJson(checkpointPath).catch(optional) ?? {version,items:{}};
  if (state.version !== version) throw Error("Đầu vào thay đổi. Hãy dùng thư mục đầu ra mới.");
  await writeAtomic(checkpointPath,JSON.stringify(state,null,2)+"\n");
  const ready = [];
  const owners = new Map();
  for (const item of pending) {
    const destination = path.join(uploadDir,item.filename);
    const existingStat = await fs.lstat(destination).catch(optional);
    if (existingStat && !existingStat.isFile()) throw Error("Đầu ra phải là tệp thường: "+item.filename);
    let result = state.items[item.filename];
    if (result) {
      const existing = await fs.readFile(destination);
      if (digest(existing)!==result.sha256) throw Error("Checksum checkpoint khác tệp: "+item.filename);
    } else {
      let source, name;
      try {
        if (item.type === "local") {
          if (!localRoot) throw Error("Thiếu thư mục ảnh local.");
          const localFile = await fs.realpath(path.join(localRoot,item.file));
          const stat = await fs.stat(localFile);
          if (!within(localRoot,localFile)||!stat.isFile()||stat.size>uploadLimit) throw Error("Tệp local nằm ngoài thư mục hoặc vượt giới hạn.");
          source = await fs.readFile(localFile);
          name = item.file;
        } else {
          ({bytes:source,name}=await download(item.url,fetchImage));
        }
        const bytes = await optimize(source,name);
        result = {sha256:digest(bytes),bytes:bytes.length,source_sha256:digest(source)};
        const owner = owners.get(result.sha256);
        if (owner) {
          skipped.push({sku:item.sku,variant_key:item.variant_key,reason:"DUPLICATE_IMAGE_BYTES",duplicate_of:owner.filename});
          continue;
        }
        const existing = await fs.readFile(destination).catch(optional);
        if (existing && digest(existing)!==result.sha256) throw Error("Tệp đầu ra đã có nội dung khác.");
        if (!existing) await writeAtomic(destination,bytes,root);
      } catch (error) {
        skipped.push({sku:item.sku,variant_key:item.variant_key,reason:error.message});
        continue;
      }
      state.items[item.filename] = result;
      await writeAtomic(checkpointPath,JSON.stringify(state,null,2)+"\n");
    }
    if (owners.has(result.sha256)) throw Error("Checkpoint chứa ảnh trùng.");
    owners.set(result.sha256,item);
    ready.push({...item,...result});
  }
  const expected = new Set(ready.map(item=>item.filename));
  if ((await fs.readdir(uploadDir)).some(name=>!expected.has(name))) {
    throw Error("Thư mục images có tệp không nằm trong gói. Đối chiếu checkpoint trước khi tiếp tục.");
  }
  for (const item of ready) {
    if (digest(await fs.readFile(path.join(uploadDir,item.filename)))!==item.sha256) {
      throw Error("Tệp trong gói không khớp checksum: "+item.filename);
    }
  }
  const imageSheet = excel.getWorksheet(sheetNames.Images);
  for (const item of ready) {
    const role = item.variant_key ? "VARIANT_MAIN" : "PRODUCT_MAIN";
    const label = Object.keys(enums.role).find(key=>enums.role[key]===role);
    imageSheet.addRow([item.product_key,item.variant_key,label,item.filename]);
  }
  const xlsx = Buffer.from(await excel.xlsx.writeBuffer());
  const size = xlsx.length + ready.reduce((sum,x)=>sum+x.bytes,0);
  if (xlsx.length>uploadLimit || size+(ready.length+1)*1024>150*1024*1024) throw Error("Gói vượt giới hạn upload.");
  const workbookPath = path.join(root,"catalog-with-images.xlsx");
  const candidatePath = path.join(root,"catalog-validation.partial");
  await writeAtomic(candidatePath,xlsx);
  try {
    const result = await parseWorkbook(candidatePath);
    if (result.issues.length || result.sheets.Images.length!==ready.length) throw Error("Parser từ chối workbook đầu ra.");
    const {Images,...other} = result.sheets;
    const {Images:empty,...original} = parsed.sheets;
    if (JSON.stringify(other)!==JSON.stringify(original)) throw Error("Dữ liệu ngoài sheet ảnh đã thay đổi.");
    const ref = excel.getWorksheet(sheetNames["Reference Data"]);
    const names = [[],[]];
    ref.eachRow((row,index)=>{
      if(index>1)for(const [i,list] of names.entries()) {
        const name=row.getCell(i+1).value;
        if(typeof name==="string")list.push({[i?"brand_id":"category_id"]:index,name});
      }
    });
    await resolveNames({query:async sql=>[names[sql.includes("FROM brands")?1:0]]},result);
    validateSheets(result,new Map(ready.map(item=>[item.filename,{hash:item.sha256}])));
    if(result.issues.some(issue=>issue.severity==="ERROR"))throw Error("Validation dữ liệu offline thất bại: "+result.issues.map(x=>x.code).join(", "));
    await fs.rename(candidatePath,workbookPath);
    const summary={products:products.size,variants:variants.size,assets:ready,skipped,bytes:size,
      validation:"OFFLINE_PASS",catalog_validation:"NOT_RUN",upload:{workbook:"catalog-with-images.xlsx",images:"images[]"}};
    await writeAtomic(path.join(root,"package-manifest.json"),JSON.stringify(summary,null,2)+"\n");
    return summary;
  } finally {
    await fs.unlink(candidatePath).catch(optional);
  }
}

async function cli() {
  const [manifest,workbook,policy,out,localDir,...extra]=process.argv.slice(2);
  if (!manifest||!workbook||!policy||!out||extra.length) throw Error("Dùng: node prepare-product-import-images.js <manifest> <workbook> <policy> <out> [localDir]");
  const outputs=path.resolve(__dirname,"../../outputs");
  const target=path.resolve(out);
  if (!within(outputs,target) || [manifest,workbook,policy].some(file=>within(target,path.resolve(file)))) {
    throw Error("Hãy dùng thư mục mới dưới outputs, tách khỏi các tệp nguồn.");
  }
  const parent=await fs.realpath(path.dirname(target));
  if (parent!==await fs.realpath(outputs) && !within(await fs.realpath(outputs),parent)) throw Error("Thư mục đầu ra không an toàn.");
  const existing=await fs.lstat(target).catch(optional);
  if (existing?.isSymbolicLink()) throw Error("Đầu ra không được là liên kết.");
  if (existing && !(await fs.stat(path.join(target,"checkpoint.json")).catch(optional))) {
    throw Error("Thư mục đã tồn tại nhưng không có checkpoint. Hãy dùng thư mục đầu ra mới.");
  }
  const result=await prepare({manifest,workbook,policy,out:target,localDir});
  console.log(JSON.stringify({assets:result.assets.length,skipped:result.skipped.length,validation:result.validation}));
}

if (require.main===module) cli().catch(error=>{console.error(error.message);process.exitCode=1;});
module.exports = {prepare};
