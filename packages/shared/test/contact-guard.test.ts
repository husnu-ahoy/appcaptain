import { test } from "node:test";
import assert from "node:assert/strict";
import { asksForMoney, blockedLeak, findContactLeaks, safeDisplayName } from "../src/index.ts";

const kinds = (text: string) => findContactLeaks(text);
const has = (text: string, kind: string) => assert.ok(kinds(text).includes(kind as never), `${kind} beklenirdi: "${text}" → [${kinds(text)}]`);
const clean = (text: string) => assert.deepEqual(kinds(text), [], `temiz olmalıydı: "${text}"`);

test("ordinary talk about a trip passes", () => {
  for (const text of [
    "Merhaba, 12 kişiyiz. 29.12.2026 günü 14:00-18:00 arası müsait misiniz?",
    "4 saat 9.975 TL mi, 5 saat 15.225 TL mi?",
    "14.00 18.00 arası 12 kişi için fiyat nedir?",
    "15:00-18:00 12 kişi olur mu",
    "Toplam 15000 TL bütçemiz var, 2 saat 5.775 TL yazıyor.",
    "İlan numaranız 10865 değil mi? Rezervasyon numaram 48213.",
    "12 numaralı iskeleden mi biniyoruz?",
    "Instagram'da gördüm tekneyi, çok beğendik.",
    "Fotoğrafları Instagram'da paylaşmak için çekim yapabilir miyiz?",
    "Teknede telefonumu şarj edebilir miyim? Telefonla müzik açmak istiyoruz.",
    "Kalanı teknede nakit ödeyebilir miyim, yoksa havale mi?",
    "Tamam. Site üzerinden ödeyeceğim. Net fiyat nedir?",
    "Yazın gece turu için iki saat üç kişi beş bin lira olur mu?",
    "Köprünün altı güzel oluyor, yedi gibi çıkalım, on beş dakika erken geliriz.",
    "Detaylar için www.ahoyboat.com/yardim-merkezi sayfasına bakabilirsiniz.",
    "We are 8 people, on 12.05.2027 at 16:00 for 3 hours. Is 12000 TL ok?",
    "Sizi aramızda görmek isteriz, araba ile geleceğiz.",
    "Konum: 41.0082, 28.9784",
    "12.05.27 14.00-18.00 arası olur mu",
    "Saat 14.00, tarih 12.05.2027",
    "3 saat 8.925 TL, 4 saat 9.975 TL, 5 saat 15.225 TL",
    "Saat 15.30'da 10 kişi, 2500 TL kapora uygun mu?",
    "5 yetişkin 2 çocuk 1 bebek, tekne 15.5 m, 2002 model, 310 hp",
    "Beni arabayla alır mısınız? Yüz yüze konuşuruz.",
    "Elli altmış kişilik bir davet için bin beş yüz lira ek ücret olur mu?",
    "Onay maili gelmedi, sosyal medyada paylaşabilir miyiz?",
    "Adres: Kuruçeşme Mah. 12. Sok. No: 5 doğru mu?",
  ]) clean(text);
});

test("phone numbers in every usual spelling", () => {
  for (const text of [
    "0532 123 45 67",
    "numaram 5321234567",
    "+90 (532) 123-45-67",
    "0 5 3 2 1 2 3 4 5 6 7",
    "0532.123.45.67",
    "05321234567 tl",
    "o532 123 45 67",
    "0532 123 45 67 TL gibi düşünün",
    "sıfır beş yüz otuz iki yüz yirmi üç kırk beş altmış yedi",
    "sıfır beş üç iki bir iki üç dört beş altı yedi",
    "zero five three two one two three four five six seven",
    "０５３２ １２３ ４５ ６７",
    "0212 555 44 33 ofis",
    "+49 171 2345678",
    "0532:123:45:67",
    "532 123 45 67",
    "0(532)1234567",
    "O5321234567",
    "0532 123 45 altmış yedi",
    "numaram: sıfır 532 yüz yirmi üç 45 67",
    "05 32 12 34 56 7",
    "0️⃣5️⃣3️⃣2️⃣1️⃣2️⃣3️⃣4️⃣5️⃣6️⃣7️⃣",
    "0532 12.05.27 99",
  ]) has(text, "PHONE");
});

test("e-mail addresses, also disguised", () => {
  for (const text of ["ali@ornek.com", "ali.veli @ gmail . com", "ali (at) ornek nokta com", "aliveli gmail", "ali at ornek nokta com", "bana hotmailden yazın"]) has(text, "EMAIL");
});

test("links and handles; our own site is fine", () => {
  for (const text of ["www.ornektekne.com", "ornektekne.com.tr", "https://ornek.co/abc", "ornektekne nokta com", "wa.me/905321234567", "linktr.ee/kaptan", "sitemiz ornektekne . com"]) has(text, "LINK");
  has("bana @kaptan.ali yaz", "HANDLE");
  clean("https://www.ahoyboat.com/tekne-kiralama adresinden bakın");
});

test("messaging apps and social accounts", () => {
  for (const text of ["WhatsApp'tan yazar mısınız", "wp den yazın", "watsaptan konuşalım", "w h a t s a p p", "wh4ts4pp var mı", "telegramdan ulaşın", "dm atın", "Instagram hesabımız kaptanali", "instadan yaz bana", "Facebook sayfamıza bakın", "ig: kaptanali ekle", "insta: kaptan_ali", "İnstagramım kaptanali", "instamız kaptanali", "sosyal medya hesabınız var mı", "whats app var mı"]) has(text, "APP");
});

test("asking for a number or a call", () => {
  for (const text of ["Numaranızı alabilir miyim?", "numaramı vereyim", "telefon numarası paylaşır mısınız", "Telefonda görüşelim mi", "tel no yazar mısın", "beni arar mısınız", "Sizi arayayım mı", "numara bırakın", "can you call me", "what is your phone number", "mail adresinizi yazar mısınız", "e-posta atın lütfen", "mailinizi verin"]) has(text, "CONTACT_REQUEST");
});

test("payment outside the platform", () => {
  has("TR12 0006 2000 1230 0006 2987 65", "IBAN");
  has("iban atayım mı", "IBAN");
  for (const text of ["Dışarıdan ödeme yaparsanız indirim yaparım", "komisyonsuz hallederiz", "platform dışı anlaşalım", "we can avoid the fee"]) has(text, "OFF_PLATFORM_PAYMENT");
  for (const text of ["kaporayı bana gönderin", "hesabıma atın", "pay me directly", "papara var mı"]) has(text, "DIRECT_PAYMENT");
  // Paying the rest on board is part of some listings; asking about it is ordinary talk.
  for (const text of ["Kalanı teknede nakit ödeyebilir miyim?", "Teknede kartla ödeme oluyor mu?", "Ödeme ne zaman yapılıyor?"]) clean(text);
});

test("after approval contact and payment details pass; going around AhoyBoat never does", () => {
  const iban = "IBAN: TR12 0006 2000 1230 0006 2987 65";
  assert.equal(blockedLeak("0532 123 45 67 arayın", { contactShared: false })?.code, "CONTACT_BLOCKED");
  assert.equal(blockedLeak("0532 123 45 67 arayın", { contactShared: true }), null);
  // Nobody asks for money before the booking stands; afterwards the two sides settle it.
  assert.equal(blockedLeak(iban, { contactShared: false })?.code, "PAYMENT_BLOCKED");
  assert.equal(blockedLeak("kaporayı bana gönderin", { contactShared: false })?.code, "PAYMENT_BLOCKED");
  assert.equal(blockedLeak(iban, { contactShared: true }), null);
  assert.equal(blockedLeak("kaporayı bana gönderin", { contactShared: true }), null);
  assert.equal(asksForMoney(iban), true, "the reader of a delivered IBAN is cautioned");
  assert.equal(asksForMoney("Saat 14:00 uygun mu?"), false);
  for (const contactShared of [false, true]) {
    assert.equal(blockedLeak("komisyonsuz anlaşalım, 0532 123 45 67", { contactShared })?.code, "PAYMENT_BLOCKED");
    assert.equal(blockedLeak("rezervasyonu iptal edin, AhoyBoat dışı yapalım", { contactShared })?.code, "PAYMENT_BLOCKED");
  }
  assert.equal(blockedLeak("Saat 14:00 uygun mu?", { contactShared: false }), null);
});

test("a number split over several messages is found when they are read together", () => {
  assert.deepEqual(kinds("0532"), []);
  has(["0532", "123", "45 67"].join("\n"), "PHONE");
});

test("display names", () => {
  assert.equal(safeDisplayName("Ali 0532 123 45 67", "Misafir"), "Misafir");
  assert.equal(safeDisplayName("Ali Veli", "Misafir"), "Ali Veli");
});
