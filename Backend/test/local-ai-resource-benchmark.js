const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawn, execFile } = require("node:child_process");

const model = process.argv[2];
const allowed = new Set(["qwen3:8b-q4_K_M"]);
if (!allowed.has(model)) throw new Error("Model không nằm trong allow-list resource benchmark");

const samples = [];
const startedAt = new Date();
const child = spawn(process.execPath, [path.join(__dirname, "local-ai-benchmark.js"), model], {
  stdio: ["ignore", "pipe", "pipe"],
  windowsHide: true,
});
let stdout = ""; let stderr = ""; let sampling = false;
child.stdout.on("data", (chunk) => { stdout += chunk; process.stdout.write(chunk); });
child.stderr.on("data", (chunk) => { stderr += chunk; process.stderr.write(chunk); });

const sample = () => {
  if (sampling) return;
  sampling = true;
  execFile("nvidia-smi", ["--query-gpu=memory.used,memory.free,utilization.gpu,temperature.gpu", "--format=csv,noheader,nounits"],
    { windowsHide: true, timeout: 5000 }, (error, output) => {
      const gpu = String(output || "").trim().split(",").map((value) => Number(value.trim()));
      samples.push({ at: new Date().toISOString(), ram_free_bytes: os.freemem(),
        vram_used_mib: gpu[0] ?? null, vram_free_mib: gpu[1] ?? null,
        gpu_util_pct: gpu[2] ?? null, gpu_temp_c: gpu[3] ?? null,
        nvidia_smi_error: error ? error.message : null });
      sampling = false;
    });
};
sample();
const timer = setInterval(sample, 1000);

child.on("exit", (code, signal) => {
  clearInterval(timer);
  setTimeout(() => {
    const numeric = (key) => samples.map((item) => item[key]).filter(Number.isFinite);
    const ram = numeric("ram_free_bytes"); const vram = numeric("vram_used_mib");
    const util = numeric("gpu_util_pct"); const temp = numeric("gpu_temp_c");
    const report = { model, started_at: startedAt.toISOString(), ended_at: new Date().toISOString(),
      exit_code: code, signal, sample_count: samples.length,
      summary: { ram_free_min_bytes: Math.min(...ram), ram_used_peak_bytes: os.totalmem() - Math.min(...ram),
        vram_used_peak_mib: Math.max(...vram), gpu_util_peak_pct: Math.max(...util), gpu_temp_peak_c: Math.max(...temp) },
      samples, benchmark_stdout: stdout.trim(), benchmark_stderr: stderr.trim() };
    const out = path.join(__dirname, "results", `local-ai-resource-${model.replace(/[^a-z0-9]+/gi, "-")}.json`);
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, JSON.stringify(report, null, 2));
    console.log(JSON.stringify({ resource_file: out, ...report.summary }, null, 2));
    process.exitCode = code || 0;
  }, 1200);
});
