// Ana sayfa içerikleri: sıra, görsel ve adresler. Metinler messages/tr.json ve en.json → `home`; buradaki `key` oradaki anahtardır.
// Yer adları (Bodrum, Bebek…) her dilde aynıdır ve aramada da kullanılır, bu yüzden burada durur.
// Görseller Sanity'den gelir ("Ana sayfa görselleri"); burada yalnız yerlerinin adı yazar. Yer → sitedeki yedek dosya:
// packages/shared/src/home-images.ts. Aşağıdaki fotoğraf kaynakları o yedek dosyalar içindir.

/** Hero (tasarım "Hero B · bilet fiyatına denize çık"); metinler: home.heroB. Fiyat: en ucuz kişi başı gün batımı turu (lib/experienceFormat). */
export const HERO = {
  trust: ['checked', 'payment', 'support'],
  ticket: { href: '/deneyimler?tur=gun-batimi', img: '/home/auth-boat.webp' },
} as const

/** Hero C (deneme): tam genişlik koy fotoğrafı, üstünde aynı sekmeli arama ve popüler rotalar. */
export const HERO_C = {
  /**
   * Arka planda sırayla değişen fotoğraflar (2880 px, 1440 px retina ekranı karşılar).
   * İlki sayfayla yüklenir; diğerleri sonradan. pos: masaüstü kadrajı. Telefonda (≤860 px) her slaytın kendi
   * DİKEY fotoğrafı vardır (phone, 1080×1620); mob o fotoğrafın kadrajı. Sanity'de odak noktası seçiliyse o geçerlidir. Tarayıcı yalnız ekranına uyanı indirir.
   */
  slides: [
    // Masaüstü: Unsplash c9XeS3QGhJg (Artem Bryzgalov), Ölüdeniz — Unsplash Lisansı (12-22'ye kadar /neden-ahoy kapağıydı).
    // Telefon: Ölüdeniz (tasarımcının görseli, hero-mobile-oludeniz.webp).
    { desktop: 'hero1Desktop', pos: '50% 60%', phone: 'hero1Mobile', mob: '50% 40%' },
    // Masaüstü: Pexels 34762532, Boğaz'da Türk bayraklı yat. Telefon: Pexels 34230163, Boğaz'da yat ve yamaçtaki yalılar (dikey).
    { desktop: 'hero2Desktop', pos: '50% 55%', phone: 'hero2Mobile', mob: '50% 50%' },
    // Hüsnü'nün gönderdiği fotoğraf (12-22): tekneden Ortaköy Camii ve Boğaz Köprüsü. Telefon: aynı fotoğrafın dikey kırpımı.
    { desktop: 'hero3Desktop', pos: '50% 60%', phone: 'hero3Mobile', mob: '50% 0%' },
  ],
  /** Yalnız İstanbul (Hüsnü, 12-23); hepsi panelde yayında olan lokasyonlar; basınca arama kutusuna yazılır. */
  places: ['Ortaköy', 'Bebek', 'Üsküdar', 'Kadıköy', 'Sarıyer', 'Beykoz'],
} as const

export const HERO_TABS = ['rental', 'experience'] as const

export type HeroTab = (typeof HERO_TABS)[number]

/** city: aramaya giden ad (ilanlardaki yazılışıyla). */
export const HERO_SUGGESTIONS = [
  { key: 'istanbul', city: 'İstanbul' },
  { key: 'gocek', city: 'Göcek' },
  { key: 'bodrum', city: 'Bodrum' },
  { key: 'marmaris', city: 'Marmaris' },
  { key: 'fethiye', city: 'Fethiye' },
  { key: 'kas', city: 'Kaş' },
  { key: 'cesme', city: 'Çeşme' },
] as const

export const PROMOS = [
  // Fotoğraflar (Pexels Lisansı, 1600 px): 17580433 Antalya'da koyda demirli yelkenli (drone, 90° çevrildi),
  // 32591534 Kelebekler Vadisi'nde tur teknesi ve yüzenler.
  { image: 'promoBoats', key: 'boats', href: '/tekne-kiralama' },
  // Pexels 5046354: yelkenlide kutlama yapan arkadaş grubu (Pexels lisansı) — 12-18, önceki Kelebekler Vadisi görseli yerine
  { image: 'promoExperiences', key: 'experiences', href: '/deneyimler' },
  // Hüsnü'nün gönderdiği fotoğraf (12-22): teknenin pruvasından Boğaz köprüsü — önceki Göcek koyları görseli yerine
  { image: 'promoLocations', key: 'locations', href: '/#lokasyonlar' },
] as const

/** Kampanya bandı (tanıtım kartlarının altında). Metin: home.deal; tarih yürürlükteki kampanyayla aynı olmalı. */
export const DEAL_HREF = '/tekne-kiralama'

/**
 * Ana sayfa "Tekne seçenekleri" kartları. Davet teknesi dışındaki altı fotoğraf aynı seridendir (2026-12-25;
 * dosya adları arama motorları için: gulet-kiralama.webp). Fotoğraflar asıl kadrajında durur, yalnızca yanları
 * karta göre kesilir; her teknenin su hattı kartın altından aynı uzaklıktadır (yükseklikten %86), yeni fotoğraf
 * eklerken bu hiza korunur.
 * Eski tip-motoryat, tip-gulet, tip-katamaran ve tip-yelkenli dosyaları örnek tekne sahibi profillerinde ve örnek
 * ilanlarda kullanılır, silinmez.
 * Davet teknesinin yedeği home/hero-parti-gunbatimi.webp fotoğrafının kırpımıdır.
 */
export const BOAT_TYPES = [
  { key: 'motoryacht', image: 'typeMotoryacht', href: '/tekne-kiralama?type=motoryacht' },
  { key: 'gulet', image: 'typeGulet', href: '/tekne-kiralama?type=gulet' },
  { key: 'catamaran', image: 'typeCatamaran', href: '/tekne-kiralama?type=catamaran' },
  { key: 'sailboat', image: 'typeSailboat', href: '/tekne-kiralama?type=sailboat' },
  { key: 'speedboat', image: 'typeSpeedboat', href: '/tekne-kiralama?type=speedboat' },
  { key: 'tour_boat', image: 'typeTourBoat', href: '/tekne-kiralama?type=tour_boat' },
  // "Davet teknesi" ayrı bir tekne tipi değildir: davetlere uygun iki tipi birlikte açar.
  { key: 'event_boat', image: 'typeEventBoat', href: '/tekne-kiralama?type=tour_boat,motoryacht' },
] as const

/** Fotoğraflar kullanıcıdan (2026-12-22). Kartlar aynı deneyimin örnek sayfasına gider (lib/content/sampleExperiences). */
export const EXPERIENCES = [
  { key: 'sunset', image: 'experienceSunset', href: '/deneyimler/ornek-bogaz-gun-batimi' },
  { key: 'yoga', image: 'experienceYoga', href: '/deneyimler/ornek-bogaz-yoga' },
  { key: 'proposal', image: 'experienceProposal', href: '/deneyimler/ornek-bogaz-evlilik-teklifi' },
  { key: 'canoe', image: 'experienceCanoe', href: '/deneyimler/ornek-izmir-kano' },
] as const

export interface HomeLocation {
  slug: string
  name: string
  region: string
  img: string
  thumbs: [string, string]
  rentals: number
  experiences: number
  large?: boolean
}

/*
 * Kapak fotoğrafları: loc-kas.webp — Unsplash vZLwx1pBk3A (Arthur Shuraev, Kaş); loc-aksu.webp — Unsplash U_9jy9LZzBI
 * (Sara Calado, Antalya limanı); ikisi de Unsplash Lisansı. loc-fethiye.webp — Ölüdeniz (home/hero-mobile-oludeniz.webp'den),
 * loc-gocek.webp — partner/gocek-marina.webp. Eski dosyalarda tasarım dışa aktarımından kalan bulanık kutular vardı.
 */
export const LOCATIONS: HomeLocation[] = [
  { slug: 'marmaris', name: 'Marmaris', region: 'Muğla, Türkiye', img: '/home/blog-1.webp', thumbs: ['/home/loc-fethiye-t1.webp', '/home/loc-kas-t2.webp'], rentals: 287, experiences: 64, large: true },
  { slug: 'bodrum', name: 'Bodrum', region: 'Muğla, Türkiye', img: '/pages/sailboat.webp', thumbs: ['/home/loc-kas-t1.webp', '/home/loc-bodrum-t2.webp'], rentals: 113, experiences: 48, large: true },
  { slug: 'aksu', name: 'Aksu', region: 'Antalya, Türkiye', img: '/home/loc-aksu.webp', thumbs: ['/home/loc-aksu-t1.webp', '/home/loc-aksu-t2.webp'], rentals: 189, experiences: 37 },
  { slug: 'fethiye', name: 'Fethiye', region: 'Muğla, Türkiye', img: '/home/loc-fethiye.webp', thumbs: ['/home/loc-fethiye-t1.webp', '/home/loc-fethiye-t2.webp'], rentals: 136, experiences: 52 },
  { slug: 'kas', name: 'Kaş', region: 'Antalya, Türkiye', img: '/home/loc-kas.webp', thumbs: ['/home/loc-kas-t1.webp', '/home/loc-kas-t2.webp'], rentals: 212, experiences: 44 },
]

export const PLAN_STEPS = ['ecosystem', 'host', 'everyone'] as const

/** Kayan şerit (/hakkimizda ve /neden-ahoy fotoğraf bandı; ana sayfada yerini güven maddeleri aldı). */
export const MARQUEE = [
  { icon: 'sailboat', text: 'Hayalindeki Tekneyi Kirala' },
  { icon: 'anchor', text: "Türkiye'nin Popüler Koylarını Keşfet" },
  { icon: 'ship', text: 'Sana Uygun Tekneyi Kolayca Bul' },
  { icon: 'sunset', text: 'Gün Batımından Dalışa, Her Şey Denizde' },
  { icon: 'waves', text: 'Deniz Tutkunları İçin Tek Adres' },
] as const

export const TRUST_FEATURES = [
  { key: 'captains', icon: 'shield' },
  { key: 'insurance', icon: 'ship' },
  { key: 'support', icon: 'headset' },
  { key: 'protection', icon: 'user' },
] as const

export const TESTIMONIALS = [
  { key: 'ahmet', name: 'Ahmet Yıldız', company: 'Mavi Rüzgar Yatçılık', avatar: 'testimonialAhmet', tone: 'blue' },
  { key: 'selin', name: 'Selin Çelik', company: 'Ege Deniz Akademisi', avatar: 'testimonialSelin', tone: 'green' },
] as const

/** Popüler aramalar: metinler home.searches.<sekme>.<key>. */
export const BOAT_SEARCHES = ['catamaran', 'speedboat', 'diving', 'gulet', 'luxury', 'offshore', 'sailboat', 'party', 'aftCockpit', 'motorYacht', 'fishing', 'cabin'] as const
/** tur: /deneyimler sayfasındaki deneyim türü sekmesi (lib/content/experienceTypes) */
export const EXPERIENCE_SEARCHES = [
  { key: 'sunset', tur: 'gun-batimi' },
  { key: 'diving', tur: 'dalis-snorkel' },
  { key: 'island', tur: 'gunluk-turlar' },
  { key: 'fishing', tur: 'balik-turlari' },
  { key: 'snorkel', tur: 'dalis-snorkel' },
  { key: 'sailing', tur: 'dersler' },
  { key: 'party', tur: 'ozel-deneyimler' },
  { key: 'yoga', tur: null },
] as const
export const RENTAL_SEARCHES = ['captain', 'bareboat', 'daily', 'weekly', 'hourly', 'cabin', 'event', 'corporate'] as const

/** [şehir, altındaki yer adları]; şehir hem yazılır hem aranır. */
export const DESTINATION_SEARCHES = [
  ['Göcek', 'Muğla'], ['Bodrum', 'Muğla'], ['Marmaris', 'Muğla'], ['Fethiye', 'Muğla'],
  ['Kaş', 'Antalya'], ['Kemer', 'Antalya'], ['Çeşme', 'İzmir'], ['Datça', 'Muğla'],
] as const
export const LOCATION_SEARCHES = [
  ['Muğla', 'Bodrum, Marmaris, Göcek'], ['Antalya', 'Kaş, Kemer, Aksu'], ['İzmir', 'Çeşme, Urla'], ['Aydın', 'Kuşadası, Didim'],
  ['Balıkesir', 'Ayvalık'], ['Çanakkale', 'Bozcaada, Gökçeada'], ['İstanbul', null], ['Mersin', 'Kızkalesi'],
] as const
export const POPULAR_RENTAL_LOCATIONS = [
  ['Bodrum', 'Göcek'], ['Marmaris', 'Datça'], ['Göcek', 'Kaş'], ['Bozcaada', 'Çanakkale'],
  ['Kaş', 'Antalya'], ['Fethiye', 'Marmaris'], ['Bodrum', 'Marmaris'], ['Gökçeada', 'Çanakkale'],
  ['İzmir', 'Çeşme'], ['Datça', 'Bodrum'], ['Didim', 'Kuşadası'], ['Ayvalık', 'Midilli'],
] as const

/**
 * Ana sayfa haritasındaki Boğaz durakları: yönetim panelindeki İstanbul lokasyonlarından seçilenler
 * (koordinatlar panelde tanımlı merkezler). Yalnızca yayında olanlar çizilir; bağlantı lokasyon sayfasına gider.
 */
export const BOSPHORUS_PLACES = [
  // side: etiketin noktaya göre yeri (komşular çakışmasın); phone: dar ekranda da gösterilsin mi
  { slug: 'sariyer', name: 'Sarıyer', lat: 41.16716, lng: 29.05768, side: 'left', phone: true },
  { slug: 'beykoz', name: 'Beykoz', lat: 41.13465, lng: 29.09037, side: 'right', phone: true },
  { slug: 'istinye', name: 'İstinye', lat: 41.11352, lng: 29.06076, side: 'left', phone: true },
  { slug: 'anadolu-hisari', name: 'Anadolu Hisarı', lat: 41.08323, lng: 29.06664, side: 'right', phone: false },
  { slug: 'bebek', name: 'Bebek', lat: 41.077, lng: 29.0435, side: 'left', phone: true },
  { slug: 'ortakoy', name: 'Ortaköy', lat: 41.04728, lng: 29.02562, side: 'left', phone: true },
  { slug: 'beylerbeyi', name: 'Beylerbeyi', lat: 41.04497, lng: 29.04462, side: 'right', phone: false },
  { slug: 'karakoy', name: 'Karaköy', lat: 41.02143, lng: 28.97673, side: 'left', phone: false },
  { slug: 'uskudar', name: 'Üsküdar', lat: 41.02814, lng: 29.01529, side: 'right', phone: true },
] as const

/**
 * Ana sayfa "Popüler Lokasyonlar": İstanbul semtleri (panelde yayında olan lokasyonlar). Fotoğraflar semt
 * manzaraları (tekne fotoğrafı değil), Pexels lisansı: Ortaköy 12708069, Bebek 40802199, Üsküdar 10858556 (Kız Kulesi),
 * Sarıyer: Tarabya sahili (Unsplash 89_26ee3jRE, aydınlatıldı). Kadıköy: Haydarpaşa Garı (Allie_Caulfield, CC BY 2.0;
 * ad yazma şartı var: Site Haritası sayfasının altındaki satır kaldırılmasın). "Deneyimler" sekmesinde kart arkasını döner ve ikinci fotoğraf
 * görünür (imageExperience): Ortaköy gün batımı 19632405, Bebek sahil yürüyüşü 32435403, Kız Kulesi gün batımı 8848483,
 * Rumeli Feneri 11414160, Moda İskelesi 31159965. Tekne sayısı API'den (yayındaki lokasyon), deneyim sayısı yayındaki
 * gerçek deneyimlerden gelir; ikisi de yoksa 0 yazılır.
 */
export const ISTANBUL_LOCATIONS = [
  { slug: 'ortakoy', name: 'Ortaköy', region: 'Beşiktaş', image: 'ortakoyBoats', imageExperience: 'ortakoyExperiences', large: true },
  { slug: 'bebek', name: 'Bebek', region: 'Beşiktaş', image: 'bebekBoats', imageExperience: 'bebekExperiences', large: true },
  { slug: 'uskudar', name: 'Üsküdar', region: null, image: 'uskudarBoats', imageExperience: 'uskudarExperiences', large: false },
  { slug: 'sariyer', name: 'Sarıyer', region: null, image: 'sariyerBoats', imageExperience: 'sariyerExperiences', large: false },
  { slug: 'kadikoy', name: 'Kadıköy', region: null, image: 'kadikoyBoats', imageExperience: 'kadikoyExperiences', large: false },
] as const

