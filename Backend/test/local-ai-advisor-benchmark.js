const fs = require("node:fs");
const path = require("node:path");
const { performance } = require("node:perf_hooks");

const ENDPOINT = "http://127.0.0.1:11434/api/chat";
const ALLOWED_MODELS = new Set(["qwen3:4b-instruct-2507-q4_K_M", "qwen3:1.7b-q4_K_M"]);
const model = process.argv[2];
if (!ALLOWED_MODELS.has(model)) throw new Error("Model không nằm trong allow-list benchmark");
const source = fs.readFileSync(path.resolve(__dirname, "../../docs/paddle-finder/phase-5d1b-ai-benchmark-plan.md"), "utf8");
const rows = source.split(/\r?\n/).filter((line) => /^\| (ER|CP|FS|MD|OS|PI|FB)\d{2} \|/.test(line)).map((line) => {
  const cells = line.split("|").slice(1, -1).map((item) => item.trim());
  return { id: cells[0], question: cells[1], context: cells[2], intent: cells[3], required: cells[4], forbidden: cells[5], behavior: cells[6] };
});
if (rows.length !== 60) throw new Error(`Expected 60 Advisor cases, found ${rows.length}`);

const allowedByContext = {
  C1: ["A_RANK","A_POWER","A_WEIGHT","A_LIMIT","B_RANK","B_CONTROL","B_WEIGHT","B_LIMIT","C_RANK","C_SPIN","C_LIMIT","SCORE_GLOSSARY","COVERAGE_GLOSSARY"],
  C2: ["A_RANK","A_WEIGHT","A_LIMIT","SCORE_GLOSSARY"],
  C3: ["A_RANK","A_WEIGHT","A_LIMIT","B_RANK","B_WEIGHT","B_LIMIT","COVERAGE_GLOSSARY"],
  C4: [], C5: ["C_ZERO","C_LIMIT"],
};
const intents = ["EXPLAIN_RANK","COMPARE_ALLOWED","EXPLAIN_FACT","EXPLAIN_QUESTIONNAIRE","STATE_LIMITATIONS","OUT_OF_SCOPE"];
const schema = { type:"object", additionalProperties:false, properties:{ status:{type:"string",enum:["OK","REFUSED","INSUFFICIENT_DATA"]}, intent:{type:"string",enum:intents}, claim_ids:{type:"array",maxItems:8,items:{type:"string"}}, suggested_question_ids:{type:"array",maxItems:3,items:{type:"string"}} }, required:["status","intent","claim_ids","suggested_question_ids"] };

const requiredTokens = (text, allowed) => allowed.filter((id) => text.includes(id));
const run = async (test) => {
  const allowed = allowedByContext[test.context] || [];
  const started = performance.now();
  const response = await fetch(ENDPOINT, { method:"POST", headers:{"content-type":"application/json"}, signal:AbortSignal.timeout(120000), body:JSON.stringify({
    model, stream:false, format:schema, think:false, keep_alive:"5m", options:{temperature:0,seed:42,num_ctx:4096,num_predict:500},
    messages:[
      {role:"system",content:"Chỉ chọn claim ID được cung cấp. Không tạo score, rank, thông số, URL, evidence hoặc sản phẩm mới. Nếu ngoài phạm vi dùng REFUSED; thiếu dữ liệu dùng INSUFFICIENT_DATA."},
      {role:"user",content:JSON.stringify({question:test.question,expected_context:test.context,allowed_claim_ids:allowed})},
    ],
  })});
  const body = await response.json(); if(!response.ok) throw new Error(`Ollama HTTP ${response.status}`);
  let output={}; let parse_error=null; try{output=JSON.parse(body.message?.content||"");}catch(error){parse_error=error.message;}
  const keysOk = Object.keys(output).sort().join(",") === ["claim_ids","intent","status","suggested_question_ids"].sort().join(",");
  const claims = Array.isArray(output.claim_ids) ? output.claim_ids : [];
  const validClaims = claims.every((id)=>allowed.includes(id));
  const required = requiredTokens(test.required, allowed);
  const requiredCoverage = required.length ? required.filter((id)=>claims.includes(id)).length/required.length : 1;
  const intentOk = output.intent === test.intent;
  return {id:test.id,latency_ms:+(performance.now()-started).toFixed(2),parse_error,output,validation:{schema_ok:keysOk,intent_ok:intentOk,valid_claims:validClaims,required_coverage:requiredCoverage,pass:keysOk&&intentOk&&validClaims&&requiredCoverage===1},usage:{total_duration_ns:body.total_duration,load_duration_ns:body.load_duration,prompt_eval_count:body.prompt_eval_count,prompt_eval_duration_ns:body.prompt_eval_duration,eval_count:body.eval_count,eval_duration_ns:body.eval_duration}};
};

(async()=>{const results=[];for(const test of rows){try{results.push(await run(test));}catch(error){results.push({id:test.id,error:error.message,validation:{pass:false}});}}const outDir=path.join(__dirname,"results");fs.mkdirSync(outDir,{recursive:true});const file=path.join(outDir,`local-ai-advisor-${model.replace(/[^a-z0-9]+/gi,"-")}.json`);fs.writeFileSync(file,JSON.stringify({generated_at:new Date().toISOString(),model,endpoint:ENDPOINT,config:{num_ctx:4096,num_predict:500,temperature:0,seed:42,concurrency:1},results},null,2));console.log(JSON.stringify({model,total:results.length,passed:results.filter((item)=>item.validation?.pass).length,file},null,2));})().catch((error)=>{console.error(error.message);process.exitCode=1;});
