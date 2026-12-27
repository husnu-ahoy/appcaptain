import { test } from "node:test";
import assert from "node:assert/strict";
import { isObjectionable } from "../src/lib/objectionable.ts";

/** The chat filter: what is stopped, and the ordinary Turkish that must never be. */

test("heavy swearing, threats and harassment are stopped, also when disguised", () => {
  for (const text of [
    "siktir git", "S1kt1r git", "s.i.k.t.i.r", "a m k", "AMK ya", "orospu çocuğu", "Şerefsiz herif", "seni öldürürüm",
    "çıplak foto at", "fuck you", "you are a bitch", "I will kill you", "piç kurusu",
  ]) {
    assert.equal(isObjectionable(text), true, text);
  }
});

test("everyday messages pass, with or without Turkish letters", () => {
  for (const text of [
    "Bir şikayetim var, sikayet etmek istiyorum", "Sıkıntı yok", "sikinti olmaz kaptan", "Program biraz sıkışık, sikisti",
    "Çok sıkıcı bir gündü", "sik sik geliriz", "Bisiklet alabilir miyiz?", "Amca bizi iskeleden götürür mü?", "Got it, thanks",
    "Can you send a picture?", "Yatta saksofon çalan olacak", "Fahiş fiyat", "Is there a cockpit shower?", "Grape juice please",
    "31 Aralık için 8 kişiyiz, 15:30 uygun mu?", "Amina koyda buluşalım dedi", "Piknik yapabilir miyiz?", "",
  ]) {
    assert.equal(isObjectionable(text), false, text);
  }
});
