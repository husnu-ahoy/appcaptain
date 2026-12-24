# Çeviri sözlüğü (TR → EN)

`tr.json` kaynaktır, `en.json` onun çevirisidir. Anahtarlar, `{değişkenler}` ve `<etiketler>` iki dosyada aynı olmalıdır
(`node scripts/check-messages.mjs`, her build'de çalışır).

## Terimler

| Türkçe | İngilizce | Not |
|---|---|---|
| tekne | boat | "vessel" kullanılmaz |
| tekne kiralama | boat rental | gezi/tur satışı için "charter" değil |
| gulet | gulet | çevrilmez |
| mavi tur | blue cruise | |
| motoryat | motor yacht | |
| yelkenli | sailboat | |
| katamaran | catamaran | |
| sürat teknesi | speedboat | |
| şişme bot | RIB | |
| gezi teknesi | tour boat | |
| kaptanlı | with captain | |
| kaptansız | bareboat | |
| mürettebat | crew | |
| misafir | guest | "customer" değil |
| rezervasyon | booking | "reservation" değil |
| rezervasyon talebi | booking request | |
| ilan | listing | |
| deneyim | experience | |
| gün batımı turu | sunset tour | |
| koy | bay | |
| lokasyon | location | sayfa adı: Destinations |
| rota | route | |
| favoriler / istek listesi | wishlist | |
| tekne sahibi | boat owner | |
| tanıtım ortağı | affiliate | |
| hediye kartı | gift card | |
| cashback | cashback | |
| Deniz Rehberi | Sea Guide | blogun adı |
| Tekneni kaydet | List your boat | |
| mürettebatlı | with crew | |
| saatlik / günlük / konaklamalı / haftalık kiralama | hourly / daily / overnight / weekly rental | |
| ön ödeme | deposit | hasar depozitosu değil, tutarın baştan alınan kısmı |
| esnek / orta / katı iptal | flexible / moderate / strict cancellation | |
| anında rezervasyon | instant booking | |
| imkanlar | amenities | |
| teknik özellikler | boat details | |
| liman ücreti | harbour fee | |
| transit log | transit log | çevrilmez |
| teslim günü (haftalık) | changeover day | |
| iskele / biniş | pier / boarding | |
| yalı | waterside mansion | |
| denize elverişlilik belgesi | certificate of seaworthiness | |
| ilan no | listing no | |
| ekstralar | extras | |
| onay bekliyor / onaylandı / onaylanmadı | awaiting approval / approved / declined | rezervasyon durumları |
| iptal edildi / tamamlandı / yanıtlanmadı | cancelled / completed / no reply | |
| havale / EFT | bank transfer | |
| bugün ödenecek | due today | |
| fiyat dökümü | price breakdown | |
| giriş / çıkış (tekneye) | check-in / check-out | |
| kampanya izni | permission for campaigns | |
| güvende (ahoy! güvende) | safe | |
| buluşma noktası | meeting point | |
| otelden alınma | hotel pickup | |
| grup başı / kişi başı | per group / per person | |
| dalış / şnorkel | diving / snorkelling | |
| kano dersi | canoe lesson | |
| Kız Kulesi, Rumeli Hisarı, Kelebekler Vadisi | Maiden’s Tower, Rumeli Fortress, Butterfly Valley | yerleşik İngilizce adı olan yerler |
| meze, börek, köfte… | adı + parantezde açıklama | "Haydari (herbed yoghurt dip)" |
| Kaptan Paneli | Captain Panel | |
| tekne sahibi | boat owner | |
| tanıtım ortağı / ortaklığı | affiliate / affiliate programme | |
| hediye kartı | gift card | |
| davet kodu | invite code | |
| anında indirim | instant discount | |
| Süper Kaptan | Super Captain | |
| ruhsat | registration | tekne belgesi |
| esnek / orta / katı iptal | flexible / moderate / strict | |
| deniz mili | nautical mile | |
| durak (rota) | stop | |
| Boğaz, Haliç | Bosphorus, Golden Horn | |
| Ege / Akdeniz / Marmara kıyısı | Aegean / Mediterranean / Marmara coast | |
| Deniz Rehberi | Sea Guide | |

## Yazım

- Marka: **AhoyBoat** (bitişik). "ahoy!" ve AHOY aynen kalır.
- Sade, sıcak, ikinci tekil kişi ("you"). "luxury", "exclusive", "unforgettable" gibi abartılı sözler eklenmez.
- Yer adları Türkçe yazımıyla kalır (Göcek, Kaş, Beşiktaş); yalnızca **Istanbul** ve **Izmir** İngilizce yazılır.
- Tarih ve sayı biçimi dile göre değişir; para birimi ₺ kalır, kur çevrilmez.
- Tekne ve deneyim ilanlarının metinleri, ilan onaylanınca API'de otomatik çevrilir (`apps/api/src/modules/translations`);
  çevirisi hazır olmayan metin Türkçe görünür. Yorumlar ve mesajlar çevrilmez; blogun İngilizcesi Sanity'dedir.
  Kaptanın panelde listeden seçtiği değerler
  ("4 saat", "Cumartesi", "Fiyata dahil") ise çevrilir (`lib/boatFormat.ts` → `ruleValue`).
- İstanbul'un hazır menü, paket ve ekstra adları `boat.offerNames`, içerikleri `offers` bölümünden gelir; kaptanın kendi yazdığı ad ve
  açıklamalar ilanla birlikte otomatik çevrilir (`offerTexts`).
- Uzun içerikler ayrı klasördedir: `messages/help`, `routes`, `profiles`, `privacy`, `samples`. Kaptan yardım yazıları, forum ve kariyer
  yalnızca Türkçedir. İletişim ve tanıtım ortağı formlarının ekibe giden konu/kanal adları her dilde Türkçedir.
- Örnek deneyimlerin metinleri `messages/samples/` altındadır. Kaptanın eklediği gerçek deneyimin metinleri otomatik çevrilir;
  panelin önerdiği hazır değerler ("İngilizce", "Yakıt") `experience.values` bölümünden gelir.
- Rezervasyon talebinde kaptana giden ödeme notu her dilde Türkçedir (`lib/captainNote.ts`).
- Tekne tipi, özellik ve imkan adları veritabanındaki anahtarla `boat` bölümünden gelir; anahtar yoksa ilandaki ad yazılır.
- İngilizce başlıklar cümle düzenindedir: "Gulet rental in Bodrum".

## İnsan kontrolü gerekli

Hukuki, ödeme, iptal, güvence ve kampanya metinleri. İngilizce sayfalar arama motorlarına açılmadan önce bir kişi okumalı;
Türkçesindeki iddianın bugün geçerli olduğu da kontrol edilmeli.

| Anahtar | Konu |
|---|---|
| `auth.terms` | Kullanım koşulları ve gizlilik onayı |
| `footer.privacy`, `footer.terms`, `footer.cancellation` | Hukuki sayfa adları |
| `home.trust.captains.text`, `auth.perks.captains` | Kaptan belgesi ve kimlik doğrulama iddiası |
| `home.trust.insurance.text`, `auth.perks.captainsText` | Sigorta iddiası |
| `home.trust.protection.text` | Son dakika iptalinde tam iade güvencesi |
| `home.trust.support.text`, `home.trust.text`, `home.discover.text` | 7/24 destek ve güvenli ödeme iddiası |
| `home.heroB.trust.payment` | Ödeme güvencesi (şu an yayında olmayan tasarım) |
| `home.cashback.title`, `home.cashback.text`, `auth.perks.cashback`, `auth.perks.cashbackText` | Cashback oranı ve kullanımı |
| `home.deal.text` | Kampanya bitiş tarihi |
| `home.searches.rental.bareboat.sub` | Kaptansız kiralamada belge şartı |
| `assistant.legal` | Yapay zekâ uyarısı |
| `home.newsletter.note` | E-posta izni |
| `boat.cancellation*`, `listing.terms.cancellation*`, `listing.highlights.cancellationText`, `listingFaq.cancellation`, `listingFaq.istanbul.cancel`, `listingFaq.coastal.cancelWeather` | İptal ve iade koşulları |
| `boat.deposit`, `listing.terms.payment*`, `listing.booking.noPayment`, `listingFaq.request`, `listingFaq.approval`, `listingFaq.istanbul.payment`, `listingFaq.coastal.payment` | Ödeme adımları, ön ödeme oranı, ödemenin ne zaman alındığı |
| `listing.highlights.instantText`, `listing.highlights.requestText` | Anında onay ve yanıt süresi sözü |
| `listing.terms.fuel*`, `listing.terms.hourPrices*`, `boat.fees`, `listingFaq.fuel`, `listingFaq.istanbul.included`, `listingFaq.coastal.transit` | Yakıt, servis, liman ücreti ve transit log |
| `boat.docs`, `boat.docsIstanbul`, `listing.highlights.docs*` | Sigorta, ruhsat ve belge adları |
| `listingFaq.coastal.crew.bareboat` | Kaptansız kiralamada belge şartı |
| `listingFaq.istanbul.people`, `listingFaq.coastal.children` | Kapasite ve güvenlik kuralı |
| `boat.card.cashback*`, `boat.card.signInReason`, `listing.cashback` | Cashback oranı |
| `listing.message.safe` | "Ödemeyi her zaman AhoyBoat üzerinden yap" (İstanbul'da kalan %80 kaptana ödeniyor) |
| `rental.meta.placeDescription` | "Doğrulanmış kaptanlar" iddiası |
| `checkout.summary.*`, `checkout.pay.*`, `checkout.rules.*` | Ödeme zamanı, oranı ve yöntemi, "bugün ödenecek", tekne kuralları |
| `checkout.pay.agree`, `checkout.errors.agree` | Rezervasyon şartlarının kabulü |
| `checkout.notes.*`, `checkout.done.*` | Cashback oranı, onaydan önce ödeme alınmaması, sonraki adımlar |
| `bookings.status.*` | Onay, ret ve iptal açıklamaları |
| `inbox.panel.cancellationText`, `inbox.panel.price*` | İptal politikası ve fiyatın kesinleşmesi |
| `account.personal.seesText`, `account.personal.whyText` | Kaptanla paylaşılan kişisel bilgiler |
| `account.notifications.*` | Kampanya izni (ticari ileti onayı) |
| `account.security.closeHint` | Hesabın ve kişisel verilerin silinmesi |
| `offers`, `boat.offerNames` | Menü ve paket içerikleri (ne dahil, alkol, alerji açısından yemek adları) |
| `experience.cancellation.*`, `experience.availability.until`, `experience.availability.late`, `experience.booking.freeText`, `experience.detail.*refund*` | Deneyimlerde iptal ve iade koşulları |
| `experience.guarantee.*` | "Doğrulanmış kaptanlar, sigortalı tekneler, 7/24 destek" iddiası; "ahoy! safe" adı |
| `experience.booking.requestFirstText`, `experience.availability.note` | Talep sırasında ödeme alınmaması |
| `messages/samples` | Örnek deneyimlerde sağlık, yaş ve güvenlik uyarıları (dalış, jet ski) |
| `messages/privacy` (`en.json`), `privacy.otherLanguage` | Gizlilik politikasının ve KVKK metninin tamamı; bağlayıcı olan Türkçesi |
| `cashback.*` | Oranlar (%4 / %10), bakiyeye geçiş zamanı, iptalde ne olduğu |
| `giftCard.*` | Ödeme zamanı, kart kodu, tutar sınırları, geçerlilik koşulları |
| `invite.*` | Davetin ödülü olmadığı bilgisi |
| `affiliate.*` | Kazanç, bağlayıcılık ve reklam açıklaması yükümlülüğü |
| `partner.*`, `owners.*` | Belgeler, komisyon, iptal politikası, inceleme süresi (24–48 saat) |
| `about.*`, `why.*` | "Belgeler incelenir", "7/24 destek", cashback iddiaları |
| `captains.*`, `messages/profiles` | Kaptan belgeleri, puan, yorum ve sefer sayıları; tekne sahibi kampanyaları (örnek kayıtlar) |
| `messages/help` | Ödeme, iptal, cashback, hediye kartı ve güvenlik yazıları |
| `messages/routes`, `routes.*` | Mesafe, süre ve seyir güvenliği notları |
| `contact.*` | Acil durumda 112 uyarısı, yanıt sözü |
