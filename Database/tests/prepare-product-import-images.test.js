const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const path = require("node:path");
const os = require("node:os");
const sharp = require("../../Backend/node_modules/sharp");
const { prepare } = require("../scripts/prepare-product-import-images");
const { parseWorkbook } = require("../../Backend/services/productImportWorkbook");

test("packages approved local and mock HTTPS assets, validates mapping and resumes", async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(),"luzzshop-image-prep-"));
  try {
    const localDir = path.join(root,"local");
    const out = path.join(root,"out");
    const workbook = path.resolve(__dirname,"../../outputs/phase-6d0d3/catalog-112-products-with-images.xlsx");
    const manifest = path.join(root,"manifest.json");
    const policy = path.join(root,"policy.json");
    const parsed = await parseWorkbook(workbook);
    const [one,two,three,four,five] = parsed.sheets.Products.map(row=>row.values);
    const variant = parsed.sheets.Variants.find(row=>row.values.product_key===one.product_key).values.variant_key;
    const models = [one,two,three,four,five].map(product=>({
      product_key:product.product_key,sku:product.sku,model:product.product_name,
      image_source_group:product===four?"unapproved.example":"source.example",
      image_source_page:"https://source.example/catalog",
      main_candidate_url:`https://cdn.example/${product.product_key}.png`,
    }));
    await fs.mkdir(localDir);
    const sample = (background) => sharp({create:{width:960,height:480,channels:3,background}}).png().toBuffer();
    const local = await sample("#8157ac");
    const remote = await sample("#346aaf");
    await fs.writeFile(path.join(localDir,"local.png"),local);
    await fs.writeFile(manifest,JSON.stringify({products:models}));
    const approval = {
      approved_sources:{"source.example":{reference:"SYNTHETIC TEST",image_hosts:["cdn.example"]}},
      local_images:[{sku:one.sku,model:models[0].model,variant_key:variant,file:"local.png",reference:"SYNTHETIC TEST"}],
    };
    await fs.writeFile(policy,JSON.stringify(approval));
    const requested = [];
    let restricted = true;
    const fetchImage = async (url,options) => {
      assert.equal(options.redirect,"manual");
      requested.push(url);
      if (url===models[1].main_candidate_url && restricted) return new Response("Forbidden",{status:403});
      if (url===models[4].main_candidate_url) return new Response("Not an image",{headers:{"content-type":"image/png"}});
      return new Response(url===models[1].main_candidate_url ? local : remote,{headers:{"content-type":"image/png"}});
    };
    const entry = {manifest,workbook,policy,out,localDir,fetchImage};
    const first = await prepare(entry);
    assert.equal(first.products,112);
    assert.equal(first.variants,258);
    assert.equal(first.assets.length,2);
    assert.ok(first.skipped.some(row=>row.reason.includes("403")));
    assert.ok(first.skipped.some(row=>row.reason==="SOURCE_NOT_APPROVED"));
    assert.ok(first.skipped.some(row=>row.reason==="DUPLICATE_IMAGE_BYTES"));
    assert.ok(first.skipped.some(row=>row.sku===five.sku));
    const image = await sharp(await fs.readFile(path.join(out,"images",first.assets[0].filename))).metadata();
    assert.deepEqual([image.format,image.width,image.height],["webp",800,400]);
    const result = await parseWorkbook(path.join(out,"catalog-with-images.xlsx"));
    assert.deepEqual(result.sheets.Images.map(row=>row.values.role),["VARIANT_MAIN","PRODUCT_MAIN"]);
    restricted=false;
    requested.length=0;
    const second = await prepare(entry);
    assert.equal(second.assets.length,2);
    assert.equal(requested.includes(models[0].main_candidate_url),false);
    assert.equal(requested.includes(models[3].main_candidate_url),false);
    await fs.writeFile(path.join(out,"images",first.assets[0].filename),"changed");
    await assert.rejects(prepare(entry),/Checksum/);
    approval.local_images[0].model="Wrong model";
    await fs.writeFile(policy,JSON.stringify(approval));
    await assert.rejects(prepare({...entry,out:path.join(root,"wrong")}),/Model ảnh local/);
  } finally {
    await fs.rm(root,{recursive:true,force:true,maxRetries:4});
  }
});
