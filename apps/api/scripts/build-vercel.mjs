import * as esbuild from "esbuild";
import { execSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const apiRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const monorepoRoot = existsSync(join(apiRoot, "../../packages/database"))
  ? join(apiRoot, "../..")
  : process.cwd();

const prismaClientDir = join(monorepoRoot, "packages/database/generated/client");
const engineFile = "libquery_engine-rhel-openssl-3.0.x.so.node";

console.log("Monorepo root:", monorepoRoot);

execSync("pnpm --filter @ahoy/shared build", {
  cwd: monorepoRoot,
  stdio: "inherit",
});
execSync("pnpm --filter @ahoy/database build", {
  cwd: monorepoRoot,
  stdio: "inherit",
});

function copyPrismaEngines() {
  const enginePath = join(prismaClientDir, engineFile);
  if (!existsSync(enginePath)) {
    throw new Error(
      `Missing Prisma engine at ${enginePath}. Run pnpm --filter @ahoy/database db:generate first.`
    );
  }

  // Copy only the query engine binary — not the full generated/client tree
  // (Vercel rejects query_engine_bg.js + query_engine_bg.wasm as conflicting paths).
  const destFile = join(apiRoot, "api", engineFile);
  mkdirSync(dirname(destFile), { recursive: true });
  cpSync(enginePath, destFile);
  console.log("Copied Prisma engine ->", destFile);

  if (!existsSync(destFile)) {
    throw new Error(`Prisma engine missing after copy: ${destFile}`);
  }
}

await esbuild.build({
  entryPoints: [join(apiRoot, "scripts/handler.ts")],
  outfile: join(apiRoot, "api/handler.cjs"),
  bundle: true,
  platform: "node",
  target: "node20",
  format: "cjs",
  sourcemap: true,
  logLevel: "info",
  external: [
    "@prisma/client",
    "bcryptjs",
    // Photo conversion: packages of their own, traced into the function by Vercel and loaded on first use.
    "sharp",
    "heic-decode",
    "pino-pretty",
    "bufferutil",
    "utf-8-validate",
  ],
  alias: {
    "@ahoy/database": join(monorepoRoot, "packages/database/dist/index.cjs"),
    "@ahoy/shared": join(monorepoRoot, "packages/shared/dist/index.js"),
  },
});

copyPrismaEngines();

console.log("Vercel handler bundled to api/handler.cjs");
