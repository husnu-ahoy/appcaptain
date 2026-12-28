import assert from "node:assert/strict";
import test from "node:test";
import { createBookingSchema, limitPhoneText, phoneFits } from "../src/index";

test("a Turkish number stops at ten digits, however it starts", () => {
  assert.equal(limitPhoneText("532 123 45 67 89"), "532 123 45 67");
  assert.equal(limitPhoneText("0532 123 45 67 89"), "0532 123 45 67");
  assert.equal(limitPhoneText("+90 532 123 45 67 89"), "+90 532 123 45 67");
  assert.equal(limitPhoneText("0090 532 123 45 67 8"), "0090 532 123 45 67");
  assert.equal(limitPhoneText("abc532x"), "532");
  assert.equal(limitPhoneText("+49 1512 3456789 0123456"), "+49 1512 3456789 01");
});

test("the API refuses numbers that are too long and keeps the ones it took before", () => {
  for (const ok of ["+90 532 123 45 67", "05321234567", "5321234567", "+44 7911 123456"]) assert.ok(phoneFits(ok), ok);
  for (const bad of ["+90 532 123 45 678", "053212345678", "1234567890123456", "+4915123456789012"]) assert.ok(!phoneFits(bad), bad);
  const day = new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10);
  const request = { boatId: "b1", guestName: "Test Misafir", guestEmail: "a@example.com", guestCount: 2, rentalType: "DAILY", startDate: day, endDate: day };
  assert.ok(createBookingSchema.safeParse({ ...request, guestPhone: "+90 532 123 45 67" }).success);
  assert.ok(!createBookingSchema.safeParse({ ...request, guestPhone: "+90 532 123 45 67 8" }).success);
});
