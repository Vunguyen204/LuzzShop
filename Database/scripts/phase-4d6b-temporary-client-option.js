/* Create/delete a short-lived MariaDB option file without printing credentials. */
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { execFileSync } = require("node:child_process");

require("../../Backend/node_modules/dotenv").config({
  path: path.resolve(__dirname, "../../Backend/.env"),
  quiet: true,
});

const mode = process.argv[2];
const requested = process.argv[3] ? path.resolve(process.argv[3]) : null;
const prefix = path.join(os.tmpdir(), "luzzshop-4d6b-deploy-");

if (mode === "create") {
  const directory = fs.mkdtempSync(prefix);
  if (process.platform === "win32") {
    const principal = execFileSync("whoami.exe", [], { encoding: "utf8", windowsHide: true }).trim();
    execFileSync("icacls.exe", [directory, "/inheritance:r", "/grant:r", `${principal}:(OI)(CI)(F)`], { stdio: "ignore", windowsHide: true });
  }
  const file = path.join(directory, "client.cnf");
  fs.writeFileSync(file, [
    "[client]",
    `user=${process.env.DB_USER}`,
    `password=${process.env.DB_PASSWORD}`,
    "",
  ].join("\n"), { encoding: "utf8", mode: 0o600, flag: "wx" });
  process.stdout.write(`${file}\n`);
} else if (mode === "delete") {
  if (!requested || path.basename(requested) !== "client.cnf" || !path.dirname(requested).startsWith(prefix)) {
    throw new Error("Safety stop: invalid temporary client option path");
  }
  const directory = path.dirname(requested);
  if (process.platform === "win32") {
    try { execFileSync("icacls.exe", [directory, "/inheritance:e", "/T", "/C"], { stdio: "ignore", windowsHide: true }); } catch {}
  }
  fs.rmSync(directory, { recursive: true, force: true });
  process.stdout.write(`${JSON.stringify({ removed: !fs.existsSync(requested) })}\n`);
} else {
  throw new Error("Usage: create | delete <client.cnf>");
}
