import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import * as db from "@ahoy/database";
import { revokeAdminSessions, signAdminToken, verifyAdminToken } from "../src/plugins/admin-auth.ts";

/** Prisma delegates are replaced; nothing reaches a database. */
type Stubbed = Record<string, (...args: never[]) => unknown>;
const stub = (delegate: unknown) => delegate as Stubbed;

const ADMIN = { id: "11111111-1111-1111-1111-111111111111", email: "mod@example.com", role: "MODERATOR" as const };
let row: Record<string, unknown> | null;
let revoked = new Set<string>();

beforeEach(() => {
  row = { ...ADMIN, isActive: true, sessionsRevokedAt: null };
  revoked = new Set();
  stub(db.prisma.adminUser).findUnique = async () => row;
  stub(db.prisma.adminUser).update = async (args: never) => {
    const { data } = args as unknown as { data: { sessionsRevokedAt: Date } };
    row = row ? { ...row, ...data } : row;
    return row;
  };
  stub(db.prisma.systemSetting).findUnique = async (args: never) => {
    const { where } = args as unknown as { where: { key: string } };
    return revoked.has(where.key) ? { key: where.key, value: "x" } : null;
  };
});

test("role and active state come from the database, not from the token (A-15)", async () => {
  const token = signAdminToken({ ...ADMIN, role: "SUPER_ADMIN" }); // forged/stale role claim
  const user = await verifyAdminToken(token);
  assert.equal(user?.role, "MODERATOR");

  row = { ...row!, isActive: false };
  assert.equal(await verifyAdminToken(token), null, "deactivated admins are refused at once");

  row = null;
  assert.equal(await verifyAdminToken(token), null);
});

test("revoking sessions invalidates earlier tokens but not later ones", async () => {
  const old = jwt.sign({ sub: ADMIN.id, email: ADMIN.email, role: ADMIN.role, jti: "a", iat: Math.floor(Date.now() / 1000) - 120 }, process.env.ADMIN_JWT_SECRET!, { expiresIn: "1h" });
  assert.ok(await verifyAdminToken(old));
  await revokeAdminSessions(ADMIN.id);
  assert.equal(await verifyAdminToken(old), null);
  const fresh = jwt.sign({ sub: ADMIN.id, email: ADMIN.email, role: ADMIN.role, jti: "b", iat: Math.floor(Date.now() / 1000) + 1 }, process.env.ADMIN_JWT_SECRET!, { expiresIn: "1h" });
  assert.ok(await verifyAdminToken(fresh));
});

test("a revoked jti is still refused", async () => {
  const token = signAdminToken(ADMIN);
  const { jti } = jwt.decode(token) as { jti: string };
  revoked.add(`revoked_jti_${jti}`);
  assert.equal(await verifyAdminToken(token), null);
});
