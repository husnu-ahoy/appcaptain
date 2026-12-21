import { BLOG_DEFAULT_AUTHOR, blogReadingMinutes, type BlogPostPublic } from '@ahoy/shared'

/**
 * The one fully written post of the old static blog, kept as a fallback so /blog is not
 * empty before the team publishes posts from the admin panel. lib/blog.ts lists it under
 * the API's posts and drops it as soon as the API has a published post with the same slug.
 * Text as it was on the old page; the body is in the Markdown subset of @ahoy/shared.
 */

const BODY = `Denizin çağrısına kapılan ama nereden başlayacağını bilmeyenler için bu rehber tam size göre. Yelkenli kiralamak göründüğünden çok daha kolay — tek yapmanız gereken doğru bilgilere sahip olmak. Yıllarca denizde geçirdiğimiz deneyimlerden süzülen bu 10 altın ipucu, ilk yolculuğunuzu hem güvenli hem de unutulmaz kılacak.

> [!not] Bilmeden Önce
> Türkiye'de tekne kiralama için özel bir lisans gerekmez. Kaptan dahil kiralama (skippered charter) ile deneyimsiz gruplar da rahatlıkla çıkabilir.

## 1. Grup Büyüklüğünüze Uygun Tekne Seçin

Tekne seçiminde en sık yapılan hata, kapasiteyi zorlamaktır. Üretici maksimum kapasitesi 10 kişi yazan bir tekneye 10 kişi bindirirseniz konforsuz bir yolculuk geçirirsiniz. **Genel kural:** maksimum kapasitenin %70-80'ini hedefleyin. 8 kişilik grubunuz varsa en az 10 kişilik bir tekne arayın.

Kabin sayısına da dikkat edin: her çift için ayrı kabin olmasına özen gösterin. Katamaranlar geniş güverteleri ve stabiliteleriyle aileler için idealdir; yelkenliler ise daha otantik bir deneyim sunar.

![Ege'de seyir halinde bir yelkenli](https://images.unsplash.com/photo-1544551763-46a013bb70d5?auto=format&fit=crop&w=1200&q=85 "Ege'nin turkuaz sularında yelken açmak için doğru tekne seçimi her şeyden önce gelir.")

## 2. Kaptanı Önceden Araştırın

Kaptan, tatilinizdeki en kritik unsurdur. Tekneyi bilen, bölgeyi tanıyan ve misafirlerle iyi iletişim kuran bir kaptan sıradan bir tatili efsaneye dönüştürür. Kiralama öncesinde kaptanın **değerlendirmelerini mutlaka okuyun**, mümkünse bir ön görüşme yapın.

AhoyBoat platformunda tüm kaptanlar kimlik doğrulaması ve lisans kontrolünden geçmektedir. Profil sayfalarındaki yorumlar gerçek misafirlerden geliyor.

> İyi bir kaptan size yalnızca tekneyi değil, denizi tanıtır. Gizli koyları, en taze balığın çıktığı limanları ve güneşin en güzel battığı noktaları bilir.
> — Kaptan Mehmet Yılmaz — 15 yıllık denizci

## 3. Rotayı Esnek Tutun

Önceden çok katı bir rota planlamak yerine **genel bir çerçeve** belirleyin ve kaptanın önerilerine açık olun. Hava durumu, deniz koşulları ve beklenmedik güzellikler her gün rotayı değiştirebilir — bu değişkenlik aslında mavi yolculuğun en büyük sürprizlerinden biridir.

## 4. Güneş Korumasını Abartın

Denizde yansıma nedeniyle kara toprağına kıyasla UV maruziyeti %25-30 daha fazladır. **SPF 50+ güneş kremi**, şapka ve güneş gözlüğü zorunlu. Özellikle öğle saatlerinde gölgede kalmayı unutmayın. Denizde güneş çarpması ciddi bir sağlık riski oluşturabilir.

- SPF 50+ su geçirmez güneş kremi (en az 2 adet, büyük boy)
- Geniş kenarlı şapka veya denizci şapkası
- UV korumalı polarize güneş gözlüğü
- Uzun kollu hafif UV koruyucu mayo/sörf kıyafeti
- Güneş kremi çubuğu (yüz ve dudak için)

## 5. Deniz Tutmasına Hazırlıklı Olun

İlk kez denize çıkıyorsanız deniz tutması ihtimalini göz ardı etmeyin. **Çıkmadan 1-2 saat önce** eczaneden alınabilecek deniz tutması ilaçlarını (Dramin, Bonine vb.) kullanabilirsiniz. Doğal yöntem olarak ufku izlemek, güverteye çıkmak ve zencefil şekeri tüketmek de yardımcı olur.

> [!not] Kaptana Sorun
> Deniz tutma eğilimindeyseniz kaptana söyleyin. Dalgaya göre demir yeri seçimi ve rotayı yumuşak sularda tutma gibi önlemler alabiliriz.

## 6. Bagajınızı Küçük Tutun

Teknelerin depolama alanı sınırlıdır. Büyük bavullar yerine **katlanabilir çantalar veya duffel bag** tercih edin. İhtiyaçlarınızı gerçekçi bir şekilde değerlendirin; denizde ihtiyaç duyacağınız şeyler yerde taşıdıklarınızdan çok farklıdır.

![Berrak Ege suları](https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1200&q=85 "Ege'nin berrak ve turkuaz suları sizi bekliyor.")

## 7. Su Tüketimine Dikkat Edin

Teknelerdeki tatlı su tankları sınırlıdır. **Deniz suyu ile duş alınmaz**, bu yüzden tatlı suyu tasarruflu kullanın. Kıyı bağlantılarında veya marinada su ikmali yapılabilir. İçme suyu olarak pet şişe tercih etmek daha pratiktir.

## 8. Sigortayı Detaylı Okuyun

Kiralama sözleşmesindeki sigorta kapsamını anlamadan imzalamayın. **Hasar teminatı (damage deposit)**, teknik arıza sorumluluğu, üçüncü şahıslara zarar ve kişisel kaza sigortası maddelerini mutlaka kontrol edin. Şüphe duyduğunuz maddeleri kiralamadan önce sorun.

## 9. Marinayı Önceden Rezerve Edin

Yaz aylarında popüler koylar ve marinalar dolup taşabilir. **Gece demireceğiniz yerleri önceden planlayın** ve mümkünse rezervasyon yapın. Marinalarda elektrik, su ve duş gibi imkanlardan yararlanabilirsiniz.

## 10. Tekneye Alışmak İçin Zaman Tanıyın

İlk saatler yeni çevre, yeni hisler ve yeni sorumluluklarla doludur. **Paniğe kapılmayın, kaptana güvenin** ve tekneye alışmak için kendinize zaman tanıyın. İkinci günden itibaren çoğu kişi denizi ikinci evi gibi hissediyorum diyor.

Son olarak: Deniz her şeyin üstündedir. Kurallara uyun, saygı gösterin ve bu büyüleyici ortamın tadını çıkarın. Bereketli denizler dileriz!

---

> [!not] Hazır mısınız?
> AhoyBoat'ta 900'den fazla tekne sizi bekliyor. Tarih ve lokasyon seçin, rüya yolculuğunuzu planlayın.
`

const PUBLISHED_AT = '2026-04-24T09:00:00.000Z'

export const LEGACY_BLOG_POSTS: readonly BlogPostPublic[] = [
  {
    id: 'legacy-yelkenli-kiralama-ipuclari',
    slug: 'yelkenli-kiralama-ipuclari',
    title: 'İlk Kez Yelkenli Kiralayacaklar İçin 10 Altın İpucu',
    excerpt: 'Deneyimsiz olmanız sizi durduramaz. Doğru tekne, doğru kaptan ve bu ipuçlarıyla ilk deniz yolculuğunuz unutulmaz olacak.',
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
