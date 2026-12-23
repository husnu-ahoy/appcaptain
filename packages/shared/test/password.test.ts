import assert from "node:assert/strict";
import test from "node:test";
import { captainSignupSchema, passwordSchema } from "../src/validation/auth.js";

const problem = (value: string) => {
  const result = passwordSchema.safeParse(value);
  return result.success ? null : result.error.issues.map((issue) => issue.message);
};

test("a Turkish capital letter counts as a capital letter", () => {
  for (const value of ["Şifrem123", "Ömer12345", "İzmir2026", "Çeşme2026", "Kaptan123"]) assert.equal(problem(value), null, value);
});

test("everything that is missing is named in one message", () => {
  assert.deepEqual(problem("abc"), ["Şifrende eksik olan: en az 8 karakter, bir büyük harf ve bir rakam."]);
  assert.deepEqual(problem("kaptan123"), ["Şifrende eksik olan: bir büyük harf."]);
  assert.deepEqual(problem("Kaptanlar"), ["Şifrende eksik olan: bir rakam."]);
});

test("spaces around the e-mail and the name do not stop a sign-up", () => {
  const parsed = captainSignupSchema.parse({ email: " kaptan@example.com ", password: "Kaptan123", fullName: " Ali Kaya " });
  assert.equal(parsed.email, "kaptan@example.com");
  assert.equal(parsed.fullName, "Ali Kaya");
});
