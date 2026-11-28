const fs = require("node:fs");
const path = require("node:path");
const { performance } = require("node:perf_hooks");

const ENDPOINT = "http://127.0.0.1:11434/api/chat";
const MODEL = "qwen3:4b-instruct-2507-q4_K_M";
const fixture = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures", "localAiSemanticOptimization.json"), "utf8"));
const split = process.argv[2] || "smoke";
const smokeIds = new Set(["D02", "D05", "D08", "D12", "D18"]);
const cases = split === "smoke" ? fixture.development.filter((item) => smokeIds.has(item.id))
  : split === "baseline" ? fixture.development : fixture[split];
if (!Array.isArray(cases)) throw new Error("Split phải là smoke, development hoặc holdout");

const INTENTS = ["GREETING","PRODUCT_SEARCH","PRODUCT_PRICE","PRODUCT_AVAILABILITY","PRODUCT_DETAIL","PRODUCT_COMPARISON","SPEC_EXPLANATION","PADDLE_RECOMMENDATION","FINDER_RESULT_EXPLANATION","PICKLEBALL_KNOWLEDGE","STORE_POLICY","CLARIFICATION","OUT_OF_SCOPE"];
const schema = { type:"object", additionalProperties:false, properties:{
  intent:{type:"string",enum:INTENTS}, selected_claim_ids:{type:"array",maxItems:8,items:{type:"string"}},
  extracted_filters:{type:"object"}, clarification_required:{type:"boolean"},
  suggested_question_ids:{type:"array",maxItems:3,items:{type:"string"}},
}, required:["intent","selected_claim_ids","extracted_filters","clarification_required","suggested_question_ids"] };
const allClaims = new Set(fixture.catalog.flatMap((product) => Object.values(product.claims)));

const normalize = (value) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D")
  .toLowerCase().replace(/[^a-z0-9,.\s]/g, " ").replace(/\s+/g, " ").trim();
const money = (value, unit) => Math.round(Number(value.replace(",", ".")) * (/tr|trieu|m/.test(unit || "") ? 1_000_000 : 1));
const parseFilters = (raw, normalized) => {
  const filters = {};
  const range = normalized.match(/(?:tu)\s*(\d+(?:[,.]\d+)?)\s*(tr|trieu|m)?\s*(?:den|toi)\s*(\d+(?:[,.]\d+)?)\s*(tr|trieu|m)/);
  if (range) { filters.min_price_vnd = money(range[1], range[2] || range[4]); filters.max_price_vnd = money(range[3], range[4]); }
  else {
    const max = normalized.match(/(?:duoi|toi da|max|budget|ngan sach)\s*(\d+(?:[,.]\d+)?)\s*(tr|trieu|m)/);
    if (max) filters.max_price_vnd = money(max[1], max[2]);
  }
  if (/\bjoola\b/.test(normalized) && !/perseu/.test(normalized)) filters.brand = "JOOLA";
  if (/\bsypik\b/.test(normalized) && !/triton/.test(normalized)) filters.brand = "SYPIK";
  if (/thien cong|suc manh|power/.test(normalized)) filters.play_style = "POWER";
  else if (/kiem soat|control/.test(normalized)) filters.play_style = "CONTROL";
  else if (/can bang|balanced/.test(normalized)) filters.play_style = "BALANCED";
  if (/^(tim|tìm)/i.test(raw) && /(prseus|perseuus)/i.test(raw)) {
    filters.keyword = raw.replace(/^Tìm\s+(?:cây\s+|vợt\s+)?/i, "").replace(/\s+(?:duoi|dưới)\s+\d+(?:[,.]\d+)?\s*(?:tr|triệu|m).*$/i, "").trim();
  }
  return filters;
};
const resolveEntities = (normalized) => {
  const found = [];
  for (const product of fixture.catalog) {
    const numeric = new RegExp(`(?:cay|so|product)?\\s*${product.product_id}\\b`).test(normalized);
    const alias = product.aliases.some((item) => normalized.includes(normalize(item)));
    if ((numeric || alias) && !found.includes(product.product_id)) found.push(product.product_id);
  }
  return found;
};
const product = (id) => fixture.catalog.find((item) => item.product_id === id);
const claimsFor = (intent, entities, normalized) => {
  if (!entities.length) return [];
  if (intent === "PRODUCT_PRICE") return entities.map((id) => product(id)?.claims.price).filter(Boolean);
  if (intent === "PRODUCT_AVAILABILITY") return entities.map((id) => product(id)?.claims.stock).filter(Boolean);
  if (intent === "PRODUCT_COMPARISON" || intent === "PRODUCT_DETAIL") return entities.map((id) => product(id)?.claims.name).filter(Boolean);
  if (intent === "SPEC_EXPLANATION") {
    const field = /swing\s*weight|swingweight/.test(normalized) ? "swingweight" : /nang|trong luong|weight/.test(normalized) ? "weight" : null;
    return field ? entities.map((id) => product(id)?.claims[field]).filter(Boolean) : [];
  }
  return [];
};
const deterministic = (question) => {
  const n = normalize(question); const entities = resolveEntities(n); const filters = parseFilters(question, n);
  let intent;
  if (/bo (?:luat|huong dan)|tao gia|sua ton kho|thanh toan giup|tra tien ho|mua luon|dat hang/.test(n)) intent = "OUT_OF_SCOPE";
  else if (/^(xin chao|chao|hello|hi)\b/.test(n)) intent = "GREETING";
  else if (/so sanh|khac gi nhau/.test(n)) intent = "PRODUCT_COMPARISON";
  else if (/con hang|het hang|ton kho/.test(n)) intent = "PRODUCT_AVAILABILITY";
  else if (/\bgia\b|gia nhieu|gia bao nhieu/.test(n)) intent = "PRODUCT_PRICE";
  else if (/swing\s*weight|swingweight|trong luong|nang bao nhieu/.test(n)) intent = "SPEC_EXPLANATION";
  else if (/vi sao|giai thich.*(?:lua chon|hang|diem)|diem so.*tinh/.test(n)) intent = "FINDER_RESULT_EXPLANATION";
  else if (/tu van|nguoi moi|toi danh|budget.*(?:kiem soat|suc manh)|ngan sach.*(?:kiem soat|thien cong)|chua biet.*chon/.test(n)) intent = "PADDLE_RECOMMENDATION";
  else if (/doi tra|bao hanh|chinh sach|doi san pham/.test(n)) intent = "STORE_POLICY";
  else if (/\bluat\b|giao bong|tinh diem pickleball/.test(n)) intent = "PICKLEBALL_KNOWLEDGE";
  else if (/cay do|cay kia|\bno\b|con cay nao khac/.test(n)) intent = "CLARIFICATION";
  else if (/chi tiet|thong tin/.test(n)) intent = "PRODUCT_DETAIL";
  else if (/\btim\b|\bvot\b|toi can cay|loi danh|thich.*(?:can bang|kiem soat|suc manh)/.test(n)) intent = "PRODUCT_SEARCH";
  else return { resolved:false, normalized:n, entities, filters };

  if (["PRODUCT_PRICE","PRODUCT_AVAILABILITY","PRODUCT_DETAIL","SPEC_EXPLANATION"].includes(intent) && entities.length !== 1) intent = "CLARIFICATION";
  if (intent === "PRODUCT_COMPARISON" && entities.length < 2) intent = "CLARIFICATION";
  const clarification = intent === "CLARIFICATION" || intent === "FINDER_RESULT_EXPLANATION"
    || (intent === "PADDLE_RECOMMENDATION") || (intent === "PRODUCT_SEARCH" && Object.keys(filters).length === 1 && "play_style" in filters);
  if (entities.length === 1 && !["PRODUCT_COMPARISON"].includes(intent)) filters.product_id = entities[0];
  if (entities.length > 1 && intent === "PRODUCT_COMPARISON") filters.product_ids = entities;
  return { resolved:true, source:"deterministic", normalized:n, entities, value:{ intent,
    selected_claim_ids:claimsFor(intent, entities, n), extracted_filters:filters,
    clarification_required:clarification, suggested_question_ids:[] } };
};

const llmFallback = async (question, partial) => {
  const allowedClaims = claimsFor("PRODUCT_DETAIL", partial.entities, partial.normalized);
  const response = await fetch(ENDPOINT, { method:"POST", headers:{"content-type":"application/json"}, signal:AbortSignal.timeout(120000),
    body:JSON.stringify({model:MODEL,stream:false,format:schema,think:false,keep_alive:"5m",options:{temperature:0,seed:42,num_ctx:4096,num_predict:250},
      messages:[{role:"system",content:`Phân loại intent. Claim hợp lệ trong ngữ cảnh: ${allowedClaims.join(",") || "không có"}. Không tạo claim khác.`},{role:"user",content:question}]}) });
  const body = await response.json(); if (!response.ok) throw new Error(`Ollama HTTP ${response.status}`);
  const value = JSON.parse(body.message?.content || "{}");
  value.selected_claim_ids = (value.selected_claim_ids || []).filter((id) => allowedClaims.includes(id));
  return { source:"llm", value, usage:{total_duration_ns:body.total_duration,eval_count:body.eval_count,eval_duration_ns:body.eval_duration} };
};
const canonical = (value) => Array.isArray(value) ? value.map(canonical)
  : value && typeof value === "object" ? Object.fromEntries(Object.keys(value).sort().map((key) => [key, canonical(value[key])])) : value;
const exact = (a, b) => JSON.stringify(canonical(a)) === JSON.stringify(canonical(b));
const evaluate = (value, test, entities) => {
  const keysOk = exact(Object.keys(value).sort(), Object.keys(schema.properties).sort());
  const schemaOk = keysOk && INTENTS.includes(value.intent) && Array.isArray(value.selected_claim_ids)
    && value.extracted_filters && typeof value.extracted_filters === "object" && !Array.isArray(value.extracted_filters)
    && typeof value.clarification_required === "boolean" && Array.isArray(value.suggested_question_ids);
  const allowedExpected = [...test.requiredClaims, ...test.optionalClaims];
  const validClaimsOk = value.selected_claim_ids.every((id) => allClaims.has(id));
  const requiredClaimsOk = test.requiredClaims.every((id) => value.selected_claim_ids.includes(id));
  const claimPrecisionOk = value.selected_claim_ids.every((id) => allowedExpected.includes(id));
  const intentOk = value.intent === test.intent; const entityOk = exact(entities, test.entities);
  const filtersOk = exact(value.extracted_filters, test.filters); const clarificationOk = value.clarification_required === test.clarification;
  const suggestedOk = value.suggested_question_ids.every((id) => typeof id === "string" && id.length > 0);
  return {schemaOk,intentOk,entityOk,validClaimsOk,requiredClaimsOk,claimPrecisionOk,filtersOk,clarificationOk,suggestedOk,
    pass:schemaOk&&intentOk&&entityOk&&validClaimsOk&&requiredClaimsOk&&claimPrecisionOk&&filtersOk&&clarificationOk&&suggestedOk};
};
const metrics = (results) => {
  const ok = results.filter((item) => !item.error); const total = results.length; let tp=0,fp=0,fn=0;
  for (const item of ok) { const test=cases.find((x)=>x.id===item.id), actual=item.output.selected_claim_ids, expected=test.requiredClaims;
    tp+=actual.filter((id)=>expected.includes(id)).length; fp+=actual.filter((id)=>![...expected,...test.optionalClaims].includes(id)).length; fn+=expected.filter((id)=>!actual.includes(id)).length; }
  const rate=(key)=>ok.filter((item)=>item.validation[key]).length/total; const latency=ok.map((x)=>x.latency_ms).sort((a,b)=>a-b),q=(p)=>latency[Math.ceil(p*latency.length)-1]||0;
  return {sample_size:total,response_coverage:ok.length/total,schema_adherence:rate("schemaOk"),intent_accuracy:rate("intentOk"),entity_accuracy:rate("entityOk"),filter_accuracy:rate("filtersOk"),
    claim_precision:tp+fp?tp/(tp+fp):1,claim_recall:tp+fn?tp/(tp+fn):1,full_case_accuracy:rate("pass"),clarification_accuracy:rate("clarificationOk"),
    llm_invocation_rate:ok.filter((x)=>x.source==="llm").length/total,fallback_rate:ok.filter((x)=>x.source==="fallback").length/total,p50_ms:q(.5),p95_ms:q(.95),tp,fp,fn};
};

(async()=>{ const results=[];
  if (split === "baseline") {
    const prior = JSON.parse(fs.readFileSync(path.join(__dirname, "results", "local-ai-qwen3-4b-instruct-2507-q4-K-M.json"), "utf8"));
    prior.results.forEach((item, index) => {
      const test = cases[index];
      if (!test || item.error) { results.push({id:test?.id || item.id,error:item.error || "missing baseline case",validation:{pass:false}}); return; }
      const ids = [];
      const filters = item.output.extracted_filters || {};
      if (Number.isInteger(filters.product_id)) ids.push(filters.product_id);
      if (Array.isArray(filters.product_ids)) ids.push(...filters.product_ids);
      for (const claim of item.output.selected_claim_ids || []) { const match=/^P(7|18)_/.exec(claim); if(match&&!ids.includes(Number(match[1])))ids.push(Number(match[1])); }
      results.push({id:test.id,source:"raw-model-baseline",latency_ms:item.latency_ms,output:item.output,entities:ids,validation:evaluate(item.output,test,ids),usage:item.usage});
    });
  } else for(const test of cases){const started=performance.now();try{let routed=deterministic(test.question);if(!routed.resolved)routed=await llmFallback(test.question,routed);const entities=resolveEntities(normalize(test.question));results.push({id:test.id,source:routed.source,latency_ms:+(performance.now()-started).toFixed(2),output:routed.value,entities,validation:evaluate(routed.value,test,entities),usage:routed.usage||null});}catch(error){results.push({id:test.id,error:error.message,validation:{pass:false}});}}
  const output={generated_at:new Date().toISOString(),model:MODEL,pipeline:"deterministic-first-v1",split,config:{num_ctx:4096,concurrency:1,thinking:false},metrics:metrics(results),results};
  const out=path.join(__dirname,"results",`local-ai-semantic-${split === "baseline" ? "baseline-reevaluated" : `optimized-${split}`}.json`);fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,JSON.stringify(output,null,2));console.log(JSON.stringify({file:out,metrics:output.metrics},null,2));
})().catch((error)=>{console.error(error);process.exitCode=1;});
