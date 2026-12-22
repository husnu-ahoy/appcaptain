/** Loaded before the integration tests: a local database only, no outside service. */
const url = process.env.DATABASE_URL ?? "";
if (!/@(127\.0\.0\.1|localhost):\d+\//.test(url)) {
  throw new Error("Refusing to run: DATABASE_URL must point at a local throwaway database");
}
Object.assign(process.env, {
  NODE_ENV: "test",
  JWT_SECRET: "integration-captain-value-0123456789abcdef01",
  ADMIN_JWT_SECRET: "integration-admin-value-0123456789abcdef0123",
  SUPABASE_JWT_SECRET: "integration-customer-value-0123456789abcdef",
});
for (const key of ["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY", "RESEND_API_KEY", "ANTHROPIC_API_KEY", "TURNSTILE_SECRET_KEY"]) {
  delete process.env[key];
}
