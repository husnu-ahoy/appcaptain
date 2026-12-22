// Fails when a package that ships with a deployed app has a known critical vulnerability.
// `pnpm audit` alone reports the whole workspace, including apps/studio (Sanity) and
// apps/playground, which are not deployed anywhere; those are listed but do not fail the build.
import { spawnSync } from "node:child_process";

const NOT_DEPLOYED = ["apps/studio", "apps/playground"];
const run = spawnSync("pnpm", ["audit", "--prod", "--json"], { encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
let report;
try {
  report = JSON.parse(run.stdout.slice(run.stdout.indexOf("{")));
} catch {
  console.error("pnpm audit gave no readable report:", (run.stderr || run.stdout).slice(0, 500));
  process.exit(1);
}
if (!report.advisories || report.error) {
  console.error("pnpm audit failed:", JSON.stringify(report.error ?? {}).slice(0, 500));
  process.exit(1);
}

// Path form: "apps/web > next@15.5.29 > postcss@8.4.31" ("__" for "/" in some versions).
const app = (path) => path.split(">")[0].trim().replaceAll("__", "/");
let blocking = 0;
for (const a of Object.values(report.advisories)) {
  if (a.severity !== "critical" && a.severity !== "high") continue;
  const apps = [...new Set(a.findings.flatMap((f) => f.paths.map(app)))];
  const deployed = apps.filter((name) => !NOT_DEPLOYED.includes(name));
  if (deployed.length === 0) continue;
  if (a.severity === "critical") blocking++;
  console.log(`${a.severity.toUpperCase()} ${a.module_name}: ${a.title} (fixed in ${a.patched_versions}) - ${deployed.join(", ")}`);
}
console.log(`Whole workspace: ${JSON.stringify(report.metadata?.vulnerabilities ?? {})}`);
if (blocking > 0) {
  console.error(`${blocking} critical advisory(ies) in deployed apps`);
  process.exit(1);
}
console.log("No critical advisory in a deployed app.");
