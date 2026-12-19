/**
 * One-time script: create a SUPER_ADMIN user in the database.
 * Usage: ADMIN_EMAIL=... ADMIN_PASSWORD=... [ADMIN_NAME=...] node scripts/create-admin.mjs
 * Both variables are required; the password is never printed or stored in the repo.
 *
 * Reads DATABASE_URL / DIRECT_URL from the root .env file.
 */
import { config } from "dotenv";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";
import bcrypt from "bcryptjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
config({ path: resolve(__dirname, "../.env") });

const { PrismaClient } = await import("../packages/database/generated/client/index.js");
const prisma = new PrismaClient();

function required(name) {
  const value = process.env[name]?.trim();
  if (!value) {
    console.error(`${name} is required`);
    process.exit(1);
  }
  return value;
}

const EMAIL = required("ADMIN_EMAIL").toLowerCase();
const PASSWORD = required("ADMIN_PASSWORD");
if (PASSWORD.length < 12) {
  console.error("ADMIN_PASSWORD must be at least 12 characters");
  process.exit(1);
}
const FULL_NAME = process.env.ADMIN_NAME ?? "Super Admin";

const existing = await prisma.adminUser.findUnique({ where: { email: EMAIL } });
if (existing) {
  console.log(`Admin user already exists: ${EMAIL}`);
  process.exit(0);
}

const passwordHash = await bcrypt.hash(PASSWORD, 12);
const admin = await prisma.adminUser.create({
  data: {
    email: EMAIL,
    passwordHash,
    fullName: FULL_NAME,
    role: "SUPER_ADMIN",
  },
});

console.log(`Created admin user:`);
console.log(`  ID:    ${admin.id}`);
console.log(`  Email: ${admin.email}`);
console.log(`  Role:  ${admin.role}`);

await prisma.$disconnect();
