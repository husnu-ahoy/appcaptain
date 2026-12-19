import { PrismaClient } from "../generated/client/index.js";

/**
 * Shows whether an admin account exists and is active. Usage:
 *   ADMIN_EMAIL=... pnpm --filter @ahoy/database exec tsx seeds/check-admin-user.ts
 * It never takes or prints a password.
 */
const prisma = new PrismaClient();

async function main() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  if (!email) {
    console.error("ADMIN_EMAIL is required");
    process.exit(1);
  }
  const admin = await prisma.adminUser.findUnique({
    where: { email },
    select: { id: true, fullName: true, role: true, isActive: true, createdAt: true, sessionsRevokedAt: true },
  });
  if (!admin) {
    console.log("No admin user found with that email.");
    return;
  }
  console.log("Admin user found:", admin);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
