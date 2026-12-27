import { HttpError } from "./errors.js";

/**
 * Heavy swearing, threats and sexual harassment (Turkish and English) in what a
 * guest and a captain write to each other. Mild words pass: people do argue
 * about a boat.
 *
 * Whole words and word beginnings only, never the middle of a word. Turkish is
 * full of innocent neighbours ("sıkıntı", "sıkıştık", "götürür", "piknik"), also
 * typed without Turkish letters ("sikinti", "sik sik"), so the ambiguous ones are listed
 * with their exact letters and the rest compared after folding ş→s, ı→i …
 */

/** Compared as typed (lower case). */
const EXACT_LETTERS = new Set(["oç", "piç", "piçi", "piçin", "piçler", "piçsin", "piçlik", "göt", "götü", "götün", "götüne", "götünü"]);
const EXACT_LETTER_STARTS = ["sikiş", "siktiğim"];

/** Compared after folding to plain a-z. */
const WORDS = new Set(["amk", "amq", "aq", "amcik", "yarak", "sakso", "memelerin", "cunt", "cunts", "whore", "whores", "slut", "sluts", "nudes"]);
const STARTS = [
  "siktir", "hassiktir", "sikerim", "sikeyim", "sikecegi", "sikik", "siktigimin",
  "aminako", "aminakoy", "amcikla", "yarrak", "yarrag", "orospu", "orosbu", "ibne", "kahpe", "pezevenk", "gavat", "kaltak",
  "serefsiz", "surtuk", "fahise", "gotveren", "gotlek", "tecavuz", "gebertir", "gebertec", "porno", "sevisel",
  "fuck", "motherfuck", "bitch", "asshole", "nigger", "nigga", "faggot", "dickhead", "cocksuck", "blowjob",
];
const PHRASES = [
  "amina koya", "amina koyi", "amina koydug", "amina koyduk", "amina koyuy", "amina koyuc", "ananin am", "anani avrad", "ananizi", "anani sik",
  "seni oldurur", "seni oldurec", "sizi oldurur", "sizi oldurec", "ciplak foto", "seks yap",
  "i will kill you", "ill kill you", "gonna kill you", "i will rape", "rape you", "send nude",
];

const LEET: Record<string, string> = { "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "@": "a", $: "s" };

/** "s1kt1r" → "siktir"; a plain number ("15:30", "4 kişi") stays a number. */
const unleet = (word: string) => (/[a-zçğıöşü]/.test(word) ? word.replace(/[013457@$]/g, (c) => LEET[c]!) : word);

/** Plain a-z: "ORÇ" and "orc" are the same word. */
const fold = (word: string) =>
  word.replace(/ı/g, "i").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/(.)\1{2,}/g, "$1");

export function isObjectionable(text: string): boolean {
  const lower = text.normalize("NFC").toLocaleLowerCase("tr").replace(/[​-‍﻿'’]/g, "");
  const typed = lower.split(/[^\p{L}\p{N}@$]+/u).filter(Boolean).map(unleet);
  // "a m k", "s.i.k.t.i.r": three or more single letters in a row are read as one word.
  const words = typed.join(" ").replace(/(?<![\p{L}\p{N}])\p{L}(?: \p{L}){2,}(?![\p{L}\p{N}])/gu, (run) => run.replaceAll(" ", "")).split(" ");
  if (words.some((w) => EXACT_LETTERS.has(w) || EXACT_LETTER_STARTS.some((s) => w.startsWith(s)))) return true;

  const plain = words.map(fold);
  if (plain.some((w) => WORDS.has(w) || STARTS.some((s) => w.startsWith(s)))) return true;
  const line = ` ${plain.join(" ")}`;
  return PHRASES.some((p) => line.includes(` ${p}`));
}

export function assertAcceptable(text: string): void {
  if (isObjectionable(text)) {
    throw new HttpError(422, "Bu mesaj hakaret, tehdit ya da uygunsuz ifade içeriyor. Lütfen düzenleyip tekrar gönder.", "MESSAGE_REJECTED");
  }
}
