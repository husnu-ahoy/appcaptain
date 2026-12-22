import { test } from "node:test";
import assert from "node:assert/strict";
import { suggestEmailCorrection } from "../src/email-typo.ts";

test("common provider typos get a suggestion", () => {
  const cases: Array<[string, string]> = [
    ["ahmet@gmial.com", "ahmet@gmail.com"],
    ["ahmet@gamil.com", "ahmet@gmail.com"],
    ["ahmet@gmail.con", "ahmet@gmail.com"],
    ["ahmet@gmail.co", "ahmet@gmail.com"],
    ["ahmet@gmial.con", "ahmet@gmail.com"],
    ["ahmet@hotmial.com", "ahmet@hotmail.com"],
    ["ahmet@hotmal.com", "ahmet@hotmail.com"],
    ["ahmet@outlok.com", "ahmet@outlook.com"],
    ["ahmet@yaho.com", "ahmet@yahoo.com"],
    ["ahmet@iclod.com", "ahmet@icloud.com"],
    ["ahmet@hotmail.co.ukk", "ahmet@hotmail.co.uk"],
  ];
  for (const [typed, expected] of cases) assert.equal(suggestEmailCorrection(typed), expected, typed);
});

test("the part before @ is kept as typed; the domain is matched case-insensitively", () => {
  assert.equal(suggestEmailCorrection("  Kaptan.Ahmet@GMIAL.COM "), "Kaptan.Ahmet@gmail.com");
});

test("correct, company and other-country addresses get no suggestion", () => {
  for (const email of [
    "ahmet@gmail.com",
    "ahmet@hotmail.co.uk",
    "info@ahoyboat.com",
    "ahmet@firma.com.tr",
    "ahmet@yandex.ua",
    "ahmet@yandex.com.tr",
    "ahmet@outlook.com.tr",
    "ahmet@hotmail.de",
    "ahmet@outlook.de",
    "ahmet@yahoo.co.jp",
    "ahmet@gmx.at",
  ]) {
    assert.equal(suggestEmailCorrection(email), null, email);
  }
});

test("incomplete input gets no suggestion", () => {
  for (const email of ["", "ahmet", "ahmet@", "@gmial.com"]) assert.equal(suggestEmailCorrection(email), null, email);
});
