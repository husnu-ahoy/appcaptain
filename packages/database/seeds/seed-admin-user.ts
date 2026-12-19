import { PrismaClient } from "../generated/client/index.js";
import bcrypt from "bcryptjs";

/**
 * Creates the first SUPER_ADMIN. Credentials come from the environment only:
 *   ADMIN_EMAIL=... ADMIN_PASSWORD=... [ADMIN_NAME=...] pnpm --filter @ahoy/database exec tsx seeds/seed-admin-user.ts
 * Nothing is printed back. Idempotent: an existing e-mail is left untouched
 * (change passwords from the admin panel, Ayarlar → Adminler).
 */
const prisma = new PrismaClient();

function required(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    console.error(`${name} is required (set it in the environment for this one command; never commit it)`);
    process.exit(1);
  }
  return value;
}

async function main() {
  const email = required("ADMIN_EMAIL").toLowerCase();
  const password = required("ADMIN_PASSWORD");
  if (password.length < 12) {
    console.error("ADMIN_PASSWORD must be at least 12 characters");
    process.exit(1);
  }
  const fullName = process.env.ADMIN_NAME?.trim() || "Super Admin";

  const existing = await prisma.adminUser.findUnique({ where: { email } });
  if (existing) {
    console.log("Admin user already exists; nothing changed.");
    return;
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const admin = await prisma.adminUser.create({
    data: { email, passwordHash, fullName, role: "SUPER_ADMIN", isActive: true },
  });
  console.log(`Created admin user (id: ${admin.id})`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
