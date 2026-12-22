import { BLOG_DEFAULT_AUTHOR, blogReadingMinutes, type BlogPostPublic } from '@ahoy/shared'

/**
 * The one fully written post of the old static blog, kept as a fallback so /blog is not
 * empty before the team publishes posts from the admin panel. lib/blog.ts lists it under
 * the API's posts and drops it as soon as the API has a published post with the same slug.
 * Text rewritten 2026-12-22 to the brand guide; the body is in the Markdown subset of @ahoy/shared.
 */

const BODY = `İlk kez yelkenli kiralayacaksan nereden başlayacağını bilememen çok doğal. Aşağıdaki on başlık, tekneni seçerken ve ilk gününe hazırlanırken işini kolaylaştırmak için.

> [!not] Başlamadan önce
> Kaptanlı kiralamada tekneyi kaptan kullanır; denizcilik deneyimin olması gerekmez. Kaptansız kiralamada ise geçerli bir kaptanlık belgesi istenir.

## 1. Grubuna uygun bir tekne seç

Tekne seçiminde en sık yapılan hata kapasiteyi zorlamaktır. Üst sınırı 10 kişi olan bir tekneye 10 kişi binmek mümkündür ama pek rahat olmaz. **Kapasitenin biraz altında kal:** 8 kişilik bir grup için 10 kişilik bir tekne iyi bir başlangıçtır.

Teknede kalacaksan kabin sayısına da bak. Katamaranlar geniş güverteleri ve az yalpalamalarıyla rahattır; yelkenliler rüzgârla, daha sessiz bir seyir sunar.

![Ege'de seyir halinde bir yelkenli](https://images.unsplash.com/photo-1544551763-46a013bb70d5?auto=format&fit=crop&w=1200&q=85 "Doğru tekne, grubunun büyüklüğüne ve gününü nasıl geçirmek istediğine göre değişir.")

## 2. Kaptanını önceden tanı

Tekneyi bilen, bölgeyi tanıyan ve misafirleriyle iyi iletişim kuran bir kaptan gününü çok kolaylaştırır. Rezervasyondan önce ilanı baştan sona oku, aklına takılanı mesajla sor.

AhoyBoat’ta kaptanlar tekne belgelerini yükler; ilanlar ekibimiz inceledikten sonra yayına girer.

## 3. Rotayı esnek tut

Saat saat bir program yerine **genel bir çerçeve** belirle ve kaptanın önerilerine açık ol. Hava ve deniz koşulları rotayı değiştirebilir; son karar güvenlik için her zaman kaptanındır.

## 4. Güneşi hafife alma

Suyun yansıttığı ışık güneşin etkisini artırır; esinti yüzünden yandığını geç fark edebilirsin. **Yüksek korumalı güneş kremi**, şapka ve güneş gözlüğü al, öğle saatlerinde gölgede kal.

- Suya dayanıklı, yüksek korumalı güneş kremi
- Geniş kenarlı bir şapka
- UV korumalı güneş gözlüğü
- Uzun kollu, ince bir üst
- Dudaklar için koruyucu

## 5. Deniz tutmasına hazırlıklı ol

İlk kez açılıyorsan seni deniz tutabileceğini hesaba kat. İlaç kullanmayı düşünüyorsan yola çıkmadan önce doktoruna ya da eczacına danış. Ufka bakmak ve açık havada, güvertede durmak da iyi gelebilir.

> [!not] Kaptana söyle
> Deniz tutmasına yatkınsan bunu baştan paylaş. Kaptan, koşullar uygunsa daha sakin suları tercih edebilir.

## 6. Bagajını küçük tut

Teknelerde depolama alanı sınırlıdır. Sert bavul yerine **katlanabilir, yumuşak bir çanta** tercih et. Bir günlük turda mayo, havlu, ince bir üst ve güneş kremi çoğu zaman yeterlidir.

![Berrak Ege suları](https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1200&q=85 "Az eşya, güvertede daha çok yer demektir.")

## 7. Tatlı suyu dikkatli kullan

Teknedeki tatlı su tankının bir sınırı vardır. **Kısa duş al**, musluğu açık bırakma. İçme suyunu yanına ayrıca almak pratiktir; fiyata dahil olup olmadığını ilandan kontrol et.

## 8. Koşulları okumadan onaylama

İptal politikasını, fiyata dahil olanları, varsa depozitoyu ve sigorta kapsamını rezervasyondan önce oku. **Anlamadığın bir madde varsa sor;** iyi bir ev sahibi bu sorulara alışıktır.

## 9. Geceleyeceksen yerini önceden konuş

Teknede kalacağın bir plan yapıyorsan nerede demirleneceğini kaptanla baştan konuş. Yoğun dönemlerde marinalar ve korunaklı koylar dolabilir; marinada kalmanın ek ücreti olabilir.

## 10. Kendine alışma süresi tanı

İlk saatlerde teknenin hareketine, seslerine ve dar alanlarına alışman gerekebilir. Acele etme, kaptanın yönlendirmelerini dinle, can yeleklerinin yerini öğren.

Son olarak: denize ve kıyıya saygılı ol, çöpünü karaya geri getir. İyi seyirler!

---

> [!not] Sıra kendi planında
> Tekneleri fiyat, süre ve koşullarıyla karşılaştırabilir, sorularını kaptana rezervasyondan önce sorabilirsin.
`

const PUBLISHED_AT = '2026-04-24T09:00:00.000Z'

export const LEGACY_BLOG_POSTS: readonly BlogPostPublic[] = [
  {
    id: 'legacy-yelkenli-kiralama-ipuclari',
    slug: 'yelkenli-kiralama-ipuclari',
    title: 'İlk Kez Yelkenli Kiralayacaklar İçin 10 Altın İpucu',
    excerpt: 'Tekne seçiminden bagaja, ilk kez yelkenli kiralarken işini kolaylaştıracak on kısa öneri.',
    category: 'kiralama-rehberi',
    coverImageUrl: 'https://images.unsplash.com/photo-1559827260-dc66d52bef19?auto=format&fit=crop&w=1400&q=85',
    coverImageAlt: null,
    authorName: BLOG_DEFAULT_AUTHOR,
    featured: false,
    readingMinutes: blogReadingMinutes(BODY),
    publishedAt: PUBLISHED_AT,
    body: BODY,
    seoTitle: null,
    seoDescription: null,
    updatedAt: PUBLISHED_AT,
    preview: false,
  },
]
