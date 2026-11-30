const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const { once } = require("node:events");
const { randomUUID } = require("node:crypto");
const backend = path.resolve(__dirname,"../../Backend");
const fromBackend = (name) => require(path.join(backend,"node_modules",name));
const mysql = fromBackend("mysql2/promise");
const Excel = fromBackend("exceljs");
const express = fromBackend("express");
const jwt = fromBackend("jsonwebtoken");
const sharp = fromBackend("sharp");
fromBackend("dotenv").config({path:path.join(backend,".env"),quiet:true});

const target = process.argv[2];
const remediationOnly = process.argv.includes("--remediation-only");
const clonePattern = remediationOnly
  ? /^luzzshop_4d6b_restore_\d+_\d+$/
  : /^luzzshop_5e_uat_\d+_\d+$/;
if (!clonePattern.test(target || "")) throw Error("Independent clone required");
const root = path.join(os.tmpdir(),"luzzshop-6d0b2-" + randomUUID());
const check = (message) => console.log("PASS " + message);
const migration = (name) => fs.readFile(path.join(__dirname,"../migrations",name + ".sql"),"utf8");

async function run() {
  const db = await mysql.createConnection({host:process.env.DB_HOST,user:process.env.DB_USER,password:process.env.DB_PASSWORD,database:target});
  let server;
  let pool;
  try {
    const [[identity]] = await db.query("SELECT DATABASE() db, VERSION() version");
    assert.equal(identity.db,target);
    assert.match(identity.version,/^11\.5\.2-MariaDB/);
    const count = async () => Number((await db.query("SELECT COUNT(*) n FROM products"))[0][0].n);
    const checksum = async () => (await db.query("CHECKSUM TABLE products, product_variants, paddle_specs, paddle_spec_sources"))[0].map(row=>row.Checksum);
    const baseline = await checksum();
    const oldCount = await count();
    if (!remediationOnly) {
      await db.query(await migration("007_unique_product_sku_slug.up"));
      await db.query(await migration("008_create_product_import_jobs.up"));
      assert.deepEqual(await checksum(),baseline);
      check("UP 007/008 and baseline checksums");
    }
    Object.assign(process.env,{DB_NAME:target,JWT_SECRET:randomUUID()});
    const { createProductImportService } = require(path.join(backend,"services/productImportService"));
    const { createProductImportRouter } = require(path.join(backend,"routes/productImportRoutes"));
    const { generateTemplate } = require(path.join(backend,"services/productImportWorkbook"));
    const { sheetNames } = require(path.join(backend,"services/productImportTemplate"));
    pool = require(path.join(backend,"config/db")).promise();
    const template = await generateTemplate(db);
    const [accounts] = await db.query("SELECT role_id,MIN(user_id) id FROM users GROUP BY role_id");
    const tokens = new Map(accounts.map(({role_id,id})=>[role_id,jwt.sign({id},process.env.JWT_SECRET,{expiresIn:"5m"})]));
    const [[refs]] = await db.query("SELECT (SELECT brand_name FROM brands WHERE status=1 ORDER BY brand_id LIMIT 1) brand,(SELECT category_name FROM categories WHERE slug='vot-pickleball') category");
    const data = (id) => [id,"SKU-"+id,null,"Vợt kiểm thử "+id,refs.category,refs.brand,12345,null,null,null];
    const make = async (prefix,n=1,edit) => {
      const book = new Excel.Workbook();
      await book.xlsx.load(template);
      for (let i=1;i<=n;i++) {
        const id=prefix+i;
        book.getWorksheet(sheetNames.Products).addRow(data(id));
        book.getWorksheet(sheetNames.Variants).addRow([id,"B1","Xanh",null,0]);
      }
      edit?.(book);
      return book.xlsx.writeBuffer();
    };
    const image = await sharp({create:{width:2,height:2,channels:3,background:"#efefef"}}).png().toBuffer();
    const imageSheet = (book, key) => book.getWorksheet(sheetNames.Images).addRow([key,null,"Ảnh chính sản phẩm","anh.png"]);
    let now=Date.now();
    const config={ root:path.join(root,"stage"),uploadRoot:path.join(root,"uploads"),now:()=>now };
    const stop = async () => { if(server) await new Promise(resolve=>server.close(resolve)); server=null; };
    const start = async () => {
      const service=createProductImportService(pool,config);
      server=express().use(express.json()).use("/imports",createProductImportRouter(service,pool))
        .use("/products",require(path.join(backend,"routes/productRoutes"))).listen(0,"127.0.0.1");
      await once(server,"listening");
      return service;
    };
    const request=async(url,options={},role=1)=>fetch("http://127.0.0.1:"+server.address().port+url,{
      ...options,headers:{ ...(role&&{authorization:"Bearer "+tokens.get(role)}),...options.headers },
    });
    const preview=async(bytes, uploaded, imageName="anh.png")=>{
      const form=new FormData();
      form.append("workbook",new Blob([bytes]),"import.xlsx");
      if(uploaded)form.append("images[]",new Blob([uploaded]),imageName);
      const r=await request("/imports/previews",{method:"POST",body:form});
      return {status:r.status,...await r.json()};
    };
    const confirm=(p,key=randomUUID(),digest=p.digest)=>request("/imports/previews/"+p.preview_id+"/confirm",{
      method:"POST",headers:{"content-type":"application/json","idempotency-key":key},
      body:JSON.stringify({mode:"CREATE_ONLY",digest}),
    });

    const service=await start();
    if (remediationOnly) {
      const bytes = await make("LOCK",1,w=>imageSheet(w,"LOCK1"));
      const result = await preview(bytes,image);
      assert.equal(result.status,201);
      assert.equal(result.can_confirm,true,JSON.stringify(result.issues));
      assert.equal(result.counts.images,1);
      const staged = await fs.readdir(path.join(config.root,result.preview_id));
      assert.equal(staged.length,2);
      assert.ok(staged.includes("preview.json"));
      assert.ok(staged.some(name=>name.endsWith(".png")));
      assert.deepEqual(await checksum(),baseline);
      check("preview releases raw upload handles and leaves DB unchanged");

      const [[active]] = await db.query("SELECT product_id,slug FROM products WHERE status=1 ORDER BY product_id LIMIT 1");
      const routes = ["/products/"+active.product_id,"/products/slug/"+encodeURIComponent(active.slug)];
      for (const url of routes) assert.equal((await request(url,{},null)).status,200);
      await db.execute("UPDATE products SET status=0 WHERE product_id=?",[active.product_id]);
      for (const url of routes) {
        assert.equal((await request(url,{},null)).status,404);
        assert.equal((await request(url)).status,404);
      }
      const detail = "/products/admin/"+active.product_id;
      assert.equal((await request(detail,{},null)).status,401);
      assert.equal((await request(detail,{},2)).status,403);
      const admin = await request(detail);
      assert.equal(admin.status,200);
      assert.equal((await admin.json()).product_id,active.product_id);
      check("public ID/slug visibility and protected Admin detail");
      return;
    }
    assert.equal((await request("/imports/template",{},null)).status,401);
    assert.equal((await request("/imports/template",{},2)).status,403);
    const download=await request("/imports/template");assert.equal(download.status,200);
    const book=new Excel.Workbook();await book.xlsx.load(await download.arrayBuffer());
    assert.deepEqual(book.worksheets.map(x=>x.name),Object.values(sheetNames));
    const products=book.getWorksheet(sheetNames.Products);
    assert.equal(products.getCell("B2").numFmt,"@");
    assert.equal(products.getCell("G2").numFmt,"#,##0");
    assert.deepEqual(products.getCell("E2").dataValidation.formulae,["LuzzCategories"]);
    assert.deepEqual(products.getCell("F2").dataValidation.formulae,["LuzzBrands"]);
    assert.ok(products.autoFilter);
    assert.equal(products.views[0].state,"frozen");
    check("authorization, Vietnamese 7 sheets, dropdown, format and freeze");

    for(const [mutate,code] of [
      [w=>w.getWorksheet(sheetNames.Products).getCell("A1").value=null,"HEADER_MISMATCH"],
      [w=>w.getWorksheet(sheetNames.Products).getCell("B1").value="Mã liên kết","HEADER_MISMATCH"],
      [w=>w.getWorksheet(sheetNames.Instructions).getCell("B2").value="Cũ","TEMPLATE_VERSION"],
      [w=>w.getWorksheet(sheetNames.Products).getCell("E2").value="Không có danh mục này","UNKNOWN_NAME"],
    ]) {
      const invalid=await preview(await make("LOI",1,mutate));
      assert.equal(invalid.can_confirm,false,JSON.stringify(invalid));
      assert.ok(invalid.issues.some(x=>x.code===code));
    }
    const formula=await preview(await make("CT",1,w=>w.getWorksheet(sheetNames.Products).getCell("G2").value={formula:"1+2",result:3}));
    assert.equal(formula.status,422);
    const badImage=await preview(await make("ANH",1,w=>imageSheet(w,"ANH1")),Buffer.from("not an image"));
    assert.equal(badImage.can_confirm,false);
    assert.ok(badImage.issues.some(x=>x.code==="INVALID_IMAGE"));
    const pathImage=await preview(await make("PATH",1,w=>imageSheet(w,"PATH1")),image,"../anh.png");
    assert.equal(pathImage.can_confirm,false);
    check("missing/duplicate headers, version, formula, missing reference and image checks");

    const p=await preview(await make("MOT",1,w=>{
      imageSheet(w,"MOT1");
      w.getWorksheet(sheetNames["Paddle Specs"]).addRow(["MOT1",null,null,null,16]);
      w.getWorksheet(sheetNames.Sources).addRow(["MOT1","Nhà sản xuất","Nguồn thử","https://example.invalid/spec",null,null,"2026-11-30","Độ dày lõi (mm)",null,"Có"]);
    }), image);
    assert.equal(p.can_confirm,true,JSON.stringify(p));
    assert.equal(p.products[0].product.slug,"vot-kiem-thu-mot1");
    assert.equal(await count(),oldCount);
    const key=randomUUID();
    assert.equal((await confirm(p,key,"0".repeat(64))).status,409);
    const pair=await Promise.all([confirm(p,key),confirm(p,key)]);
    assert.deepEqual(pair.map(r=>r.status).sort(),[200,201]);
    const result=await pair[0].json(), productId=result.products[0].product_id;
    assert.equal(await count(),oldCount+1);
    const [[row]]=await db.execute(`SELECT p.status,p.image_url,b.slug,s.verification_status,ss.verification_status source_status
      FROM products p JOIN brands b USING(brand_id) JOIN paddle_specs s USING(product_id)
      JOIN paddle_spec_sources ss USING(paddle_spec_id) WHERE p.product_id=?`,[productId]);
    assert.equal(row.status,0);assert.equal(row.verification_status,"DRAFT");assert.equal(row.source_status,"PENDING");
    assert.ok((await fs.stat(path.join(config.uploadRoot,row.slug,row.image_url))).isFile());
    await stop(); await start();
    assert.equal((await confirm(p,key)).status,200);
    assert.equal((await confirm(p,key,"1".repeat(64))).status,409);
    assert.equal((await request("/imports/jobs/"+p.preview_id)).status,200);
    check("preview read-only, wrong digest, concurrent replay, restart replay, saved image and draft status");

    const expired=await preview(await make("HETHAN"));
    assert.equal(expired.can_confirm,true);
    now+=31*60*1000;
    assert.equal((await confirm(expired)).status,410);
    await service.recover();
    assert.equal(await fs.stat(path.join(config.uploadRoot,row.slug,row.image_url)).then(x=>x.isFile()),true);
    await assert.rejects(fs.stat(path.join(config.root,expired.preview_id)),{code:"ENOENT"});
    check("TTL and recovery preserve committed image");

    const rollback=await preview(await make("ROLL",2));
    assert.equal(rollback.can_confirm,true);
    await db.query("CREATE TRIGGER uat_import_failure BEFORE INSERT ON product_variants FOR EACH ROW BEGIN IF (SELECT sku FROM products WHERE product_id=NEW.product_id)='SKU-ROLL2' THEN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='synthetic rollback'; END IF; END");
    try { assert.equal((await confirm(rollback)).status,500); }
    finally { await db.query("DROP TRIGGER uat_import_failure"); }
    assert.equal(await count(),oldCount+1);
    assert.equal((await db.execute("SELECT job_id FROM product_import_jobs WHERE job_id=?",[rollback.preview_id]))[0].length,0);
    check("mid-batch rollback leaves no product or ledger");

    const race=await preview(await make("RACE"));
    const crud=request("/products",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({
      category_id:race.products[0].product.category_id,brand_id:race.products[0].product.brand_id,
      product_name:"UAT concurrent",slug:"vot-kiem-thu-race1",sku:"SKU-RACE1",description:null,price:12345,image_url:null,
    })});
    const competing=await Promise.all([crud,confirm(race)]);
    assert.equal(competing.filter(r=>[200,201].includes(r.status)).length,1);
    assert.equal(competing.filter(r=>r.status===409).length,1);
    check("concurrent Product CRUD and import honor SKU/slug UNIQUE");

    const max=await preview(await make("MAX",150));
    assert.equal(max.can_confirm,true,JSON.stringify(max.issues));
    assert.equal((await confirm(max)).status,201);
    assert.equal(await count(),oldCount+152);
    const excessive=await preview(await make("OVER",151));
    assert.equal(excessive.can_confirm,false);
    check("150-product transaction and 151-row rejection");
    const beforeDown=await checksum();
    await db.query(await migration("008_create_product_import_jobs.down"));
    await db.query(await migration("007_unique_product_sku_slug.down"));
    assert.deepEqual(await checksum(),beforeDown);
    check("DOWN 008/007 leaves products, specs and sources intact");
  } finally {
    if (server) await new Promise(resolve=>server.close(resolve));
    if (pool) await pool.end();
    await db.end();
    await fs.rm(root,{recursive:true,force:true});
  }
}

run().catch((err)=>{ console.error(err.code || err.name,err.message,err.stack?.split("\n").find(line=>line.includes("phase-6d0b2"))); process.exitCode=1; });
