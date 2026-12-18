// Ana sayfa içerikleri — Figma tasarımındaki metin ve görseller.
// Görseller public/home/ altında (tasarımdan 2x çözünürlükte kesildi).

/** Hero (tasarım "Hero B · bilet fiyatına denize çık"): metinler ve sekmeler. */
export const HERO = {
  chip: "Şimdi İstanbul'da: Boğaz, Haliç, Adalar",
  title: ['Bilet fiyatına', 'denize çık.'],
  lede: 'Gün batımı turuna bir biletle başla, sonra kendi tekneni saatlik kirala. Denizde herkesin bütçesine göre bir şey var.',
  trust: ['Sahada kontrol edilmiş tekneler', "Ödemen Ahoyboats'ta güvende", '7/24 destek'],
  /** Fotoğraf kartı: en ucuz kişi başı gün batımı turunun fiyatı (lib/experienceFormat). */
  ticket: { label: 'Deneyim', title: 'Gün batımı turu', href: '/deneyimler?tur=gun-batimi', img: '/home/auth-boat.webp' },
} as const

/** Hero C (deneme): tam genişlik koy fotoğrafı, üstünde aynı sekmeli arama ve popüler rotalar. */
export const HERO_C = {
  chip: 'Ege ve Akdeniz kıyılarında',
  title: ['Mavi koylara', 'bugün demir at.'],
  lede: 'Saatlik tekne kiralama ve gün batımı turları. Hepsi kaptanıyla, tek yerde.',
  /**
   * Arka planda sırayla değişen fotoğraflar (2880 px, 1440 px retina ekranı karşılar).
   * İlki sayfayla yüklenir; diğerleri sonradan. pos: masaüstü, mob: telefon (≤860 px) kadrajı.
   */
  slides: [
    // Unsplash RR9Hb83E_fw (Kaan Kosemen), Kissebükü Koyu, Bodrum — Unsplash Lisansı. Yatayda aynalandı.
    { img: '/home/hero-bodrum-koy.webp', pos: '50% 50%', mob: '65% 50%' },
    // Pexels 34762532, Boğaz'da Türk bayraklı yat; yalılar ve köprü arkada — Pexels Lisansı.
    { img: '/home/hero-istanbul-bogaz.webp', pos: '50% 55%', mob: '82% 50%' },
    // Pexels 13353070, Kekova tekne turu: tekneden atlayan ve çevresinde yüzenler — Pexels Lisansı.
    { img: '/home/hero-kekova-tekne-turu.webp', pos: '50% 40%', mob: '85% 50%' },
  ],
  places: ['Bodrum', 'Göcek', 'Fethiye', 'Marmaris', 'Kaş', 'Çeşme'],
  trust: ['Doğrulanmış kaptanlar', 'Kaptan onaylamadan ödeme yok', '7/24 destek'],
} as const

export const HERO_TABS = [
  { key: 'rental', label: 'Tekneler', search: 'Tekne ara', place: 'İstanbul' },
  { key: 'experience', label: 'Deneyimler', search: 'Deneyim ara', place: 'İstanbul' },
] as const

export type HeroTab = (typeof HERO_TABS)[number]['key']

export const HERO_SUGGESTIONS = [
  { label: 'İstanbul', sub: 'Boğaz, Haliç, Adalar' },
  { label: 'Göcek', sub: 'Muğla, Türkiye' },
  { label: 'Bodrum', sub: 'Muğla, Türkiye' },
  { label: 'Marmaris', sub: 'Muğla, Türkiye' },
  { label: 'Fethiye', sub: 'Muğla, Türkiye' },
  { label: 'Kaş', sub: 'Antalya, Türkiye' },
  { label: 'Çeşme', sub: 'İzmir, Türkiye' },
]

export const PROMOS = [
  // Fotoğraflar (Pexels Lisansı, 1600 px): 17580433 Antalya'da koyda demirli yelkenli (drone, 90° çevrildi),
  // 32591534 Kelebekler Vadisi'nde tur teknesi ve yüzenler, 28542713 Göcek Yassıca adaları.
  { img: '/home/promo-tekne-koy.webp', title: ['Tekneni kirala,', 'koyunu sen seç.'], cta: 'Hemen tekne kirala', href: '/tekne-kiralama' },
  { img: '/home/promo-deneyim-kelebekler.webp', title: ['Unutulmaz bir', 'deniz günü yaşa.'], cta: 'Deneyimleri keşfet', href: '/deneyimler' },
  { img: '/home/promo-gocek-koylar.webp', title: ['En güzel koylar', 'seni bekliyor.'], cta: 'Lokasyonlara göz at', href: '/#lokasyonlar' },
]

/** Kampanya bandı (tanıtım kartlarının altında). Oran ve tarih yürürlükteki kampanyayla aynı olmalı. */
export const DEAL = {
  title: 'İndirimler bitiyor: Rezervasyonlar şimdi %24 daha fırsatlı.',
  text: 'Zaman daralıyor. Sen de indirimlerden hemen yararlanmak için 7 Ekim öncesine kadar rezervasyonunu oluştur.',
  cta: 'Şimdi oluştur',
  href: '/tekne-kiralama',
}

/**
 * Ana sayfa "Tekne seçenekleri" kartları. Fotoğraflar tek tip: her tekne aynı turkuaz su zemininde, yukarıdan
 * yarı yandan, aynı boyda ve aynı gölgeyle (2026-12-17). Tekneler Pexels fotoğraflarından kesildi — motoryat
 * 13680386, gulet 33196774, katamaran 4784477, yelkenli 4600769 — zemin Pexels 4783700 (Pexels lisansı).
 */
export const BOAT_TYPES = [
  {
    key: 'motoryacht', img: '/home/tip-motoryat.webp', title: 'Motoryat', meta: '850 tekne mevcut', href: '/tekne-kiralama?type=motoryacht',
    back: 'Hızlı ve konforlu: kısa sürede koydan koya, geniş güneşlenme alanı ve kamaralarla.',
    facts: ['Hız ve konfor bir arada', 'Günlük ve saatlik kiralama', 'Kalabalık gruplara uygun'],
  },
  {
    key: 'gulet', img: '/home/tip-gulet.webp', title: 'Gulet', meta: '400 tekne mevcut', href: '/tekne-kiralama?type=gulet',
    back: 'Geleneksel ahşap tekne: mavi yolculuğun klasiği, geniş güverte ve mürettebatlı seyir.',
    facts: ['Mürettebatlı mavi yolculuk', 'Geniş güverte, çok kamara', 'Haftalık kiralama'],
  },
  {
    key: 'catamaran', img: '/home/tip-katamaran.webp', title: 'Katamaran', meta: '275 tekne mevcut', href: '/tekne-kiralama?type=catamaran',
    back: 'Çift gövde, az yalpa: sakin seyir, geniş yaşam alanı ve sığ koylara girebilme.',
    facts: ['Dengeli ve geniş', 'Aileler için rahat', 'Sığ koylara girebilir'],
  },
  {
    key: 'sailboat', img: '/home/tip-yelkenli.webp', title: 'Yelkenli', meta: '380 tekne mevcut', href: '/tekne-kiralama?type=sailboat',
    back: 'Rüzgârla seyir: sessiz, sportif ve ekonomik; denizi hissetmek isteyenlere.',
    facts: ['Rüzgârla sessiz seyir', 'Sportif ve ekonomik', 'Kaptanlı ya da kaptansız'],
  },
]

export const EXPERIENCES = [
  { img: '/deneyimler/ornek/gunbatimi.webp', badge: '52 deneyim mevcut', title: 'Gün Batımı Turu', desc: 'Yelkenler altında eşsiz bir gün batımı anısı edinin', href: '/deneyimler?tur=gun-batimi' },
  { img: '/home/exp-dalis-v2.webp', badge: '37 deneyim mevcut', title: 'Dalış Kursu', desc: 'Sualtı dünyasını profesyonel rehberlerle keşfedin', href: '/deneyimler?tur=dalis-snorkel' },
  { img: '/home/newsletter-mobile.webp', badge: '44 deneyim mevcut', title: 'Adalar', desc: 'Saklı koyları ve el değmemiş adaları birlikte gezin', href: '/deneyimler?tur=gunluk-turlar' },
  { img: '/deneyimler/ornek/balik-tutma.webp', badge: '24 deneyim mevcut', title: 'Balıkçılık Dersi', desc: 'Sabah saatlerinde sessiz koyda geleneksel balıkçılık deneyimleyin', href: '/deneyimler?tur=balik-turlari' },
]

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

export const PLAN_STEPS = [
  {
    title: 'Haritadan tekne veya deneyim keşfet',
    desc: 'Ege ve Akdeniz kıyılarındaki tekne ve deneyimleri harita üzerinden keşfet, ikonlara tıklayarak seçenekleri anında görüntüle.',
  },
  {
    title: 'Hızlı ve güvenli rezervasyon',
    desc: 'Tek hesapla tüm rezervasyonlarını yönet. Kaptanınla mesajlaş, e-biletini indir ve ödemeni güvenle yap.',
  },
  {
    title: 'Rehber eşliğinde aktiviteler',
    desc: 'Sertifikalı rehberler ve yerel uzmanlarla unutulmaz anlar yaşa. Her deneyim güvenlik standartlarına uygun.',
  },
]

/** Kayan şerit (/hakkimizda ve /neden-ahoy fotoğraf bandı; ana sayfada yerini güven maddeleri aldı). */
export const MARQUEE = [
  { icon: 'sailboat', text: 'Hayalindeki Tekneyi Kirala' },
  { icon: 'anchor', text: "Türkiye'nin Popüler Koylarını Keşfet" },
  { icon: 'ship', text: 'Sana Uygun Tekneyi Kolayca Bul' },
  { icon: 'sunset', text: 'Gün Batımından Dalışa, Her Şey Denizde' },
  { icon: 'waves', text: 'Deniz Tutkunları İçin Tek Adres' },
] as const

export const TRUST_FEATURES = [
  {
    icon: 'shield',
    title: 'Onaylı Kaptanlar',
    desc: 'Tüm kaptanlarımız lisanslı, kimlik doğrulamalı ve deneyim geçmişleri kontrol edilmiş bireylerdir.',
  },
  {
    icon: 'ship',
    title: 'Sigortalı Tekneler',
    desc: 'Platformumuzdaki tüm tekneler kapsamlı deniz sigortasına sahiptir. Olası durumlarda tam koruma altındasınız.',
  },
  {
    icon: 'headset',
    title: '7/24 Destek Hattı',
    desc: 'Denizde veya karada, gece veya gündüz, destek ekibimiz her an ulaşılabilir. Türkçe ve İngilizce hizmet.',
  },
  {
    icon: 'user',
    title: 'Misafir Koruması',
    desc: 'Son dakika iptallerinde tam iade garantisi. Güvenli ödeme ve kişisel verilerin şifreli koruması.',
  },
] as const

export const TESTIMONIALS = [
  {
    name: 'Ahmet Yıldız',
    role: 'CEO',
    company: 'Mavi Rüzgar Yatçılık',
    avatar: '/home/avatar-ahmet.webp',
    quote: 'Rezervasyonlarımız düzenli; müşteri erişimi ve dijital altyapı gerçekten işimizi kolaylaştırdı.',
    stat: '%27',
    statDesc: 'Tatil günlerinde daha hızlı rezervasyon ve randevu.',
    tone: 'blue',
  },
  {
    name: 'Selin Çelik',
    role: 'Görevli',
    company: 'Ege Deniz Akademisi',
    avatar: '/home/avatar-selin.webp',
    quote: 'Deneyim turlarımızı listeledikten sonra doluluk belirgin şekilde arttı; entegrasyon sorunsuzdu.',
    stat: '%50',
    statDesc: 'Daha fazla doluluk oranı ve hızlı entegrasyon süreci.',
    tone: 'green',
  },
] as const

export const BLOG_POSTS = [
  { img: '/home/blog-1.webp', title: 'İlk Kez Yelkenli Kiralayacaklar İçin 10 Altın İpucu', date: '24 Nisan 2026', href: '/blog/yelkenli-kiralama-ipuclari' },
  { img: '/home/blog-2.webp', title: "Bodrum'dan Göcek'e:\nEge'nin 15 Gizli Koyu", date: '30 Nisan 2026', href: '/blog/ege-gizli-koylar' },
  // Fotoğraf: Unsplash (SEpYd2sr0xM, Pawel Kostelnik) — Unsplash Lisansı. Eskisi küçük bir parçaydı, kartın sağı bulanık dolgu kalıyordu.
  { img: '/home/blog-kas-dalis.webp', title: "Kaş'ta Dalış:\nAkdeniz'in En İyi Dalış Noktaları", date: '12 Mayıs 2026', href: '/blog/kas-dalis' },
]

export type LinkItem = { title: string; sub: string; href: string }

const boat = (title: string, sub: string): LinkItem => ({ title, sub, href: '/tekne-kiralama' })
/** tur: /deneyimler sayfasındaki deneyim türü sekmesi (lib/content/experienceTypes) */
const exp = (title: string, sub: string, tur?: string): LinkItem => ({ title, sub, href: tur ? `/deneyimler?tur=${tur}` : '/deneyimler' })
const city = (title: string, sub: string): LinkItem => ({ title, sub, href: `/tekne-kiralama?city=${encodeURIComponent(title)}` })

export const POPULAR_SEARCH_TABS: { key: string; label: string; items: LinkItem[] }[] = [
  {
    key: 'boat',
    label: 'Tekne tipi',
    items: [
      boat('Katamaran', '850 tekne mevcut'), boat('Sürat Teknesi', '250 tekne mevcut'), boat('Dalış Teknesi', '120 tekne mevcut'), boat('Gulet', '160 tekne mevcut'),
      boat('Lüks Yat', '44 yat mevcut'), boat('Açık Deniz Yatı', '62 yat mevcut'), boat('Yelkenli', '12 yelkenli mevcut'), boat('Parti Teknesi', '67 tekne mevcut'),
      boat('Kıç Kokpit Yelkenli', '8 yelkenli mevcut'), boat('Motor Yat', '14 yat mevcut'), boat('Balıkçı Teknesi', '21 tekne mevcut'), boat('Kamarota Yat', '55 yat mevcut'),
    ],
  },
  {
    key: 'experience',
    label: 'Deneyim tipi',
    items: [
      exp('Gün Batımı Turu', '52 deneyim mevcut', 'gun-batimi'), exp('Dalış Kursu', '37 deneyim mevcut', 'dalis-snorkel'), exp('Ada Turu', '44 deneyim mevcut', 'gunluk-turlar'), exp('Balıkçılık Dersi', '24 deneyim mevcut', 'balik-turlari'),
      exp('Şnorkel Turu', '31 deneyim mevcut', 'dalis-snorkel'), exp('Yelken Eğitimi', '18 deneyim mevcut', 'dersler'), exp('Tekne Partisi', '26 deneyim mevcut', 'ozel-deneyimler'), exp('Yoga Turu', '9 deneyim mevcut'),
    ],
  },
  {
    key: 'destinations',
    label: 'Popüler destinasyonlar',
    items: [
      city('Göcek', 'Muğla'), city('Bodrum', 'Muğla'), city('Marmaris', 'Muğla'), city('Fethiye', 'Muğla'),
      city('Kaş', 'Antalya'), city('Kemer', 'Antalya'), city('Çeşme', 'İzmir'), city('Datça', 'Muğla'),
    ],
  },
  {
    key: 'rental',
    label: 'Kiralama türü',
    items: [
      boat('Kaptanlı Kiralama', 'Kaptan ve mürettebat dahil'), boat('Kaptansız Kiralama', 'Bareboat, lisans gerekli'), boat('Günlük Kiralama', 'Sabahtan akşama'), boat('Haftalık Kiralama', 'Mavi yolculuk'),
      boat('Saatlik Kiralama', 'Kısa turlar için'), boat('Kabin Kiralama', 'Kabin bazlı rezervasyon'), boat('Organizasyon', 'Doğum günü ve kutlamalar'), boat('Kurumsal Etkinlik', 'Şirket gezileri'),
    ],
  },
  {
    key: 'location',
    label: 'Konuma göre',
    items: [
      city('Muğla', 'Bodrum, Marmaris, Göcek'), city('Antalya', 'Kaş, Kemer, Aksu'), city('İzmir', 'Çeşme, Urla'), city('Aydın', 'Kuşadası, Didim'),
      city('Balıkesir', 'Ayvalık'), city('Çanakkale', 'Bozcaada, Gökçeada'), city('İstanbul', 'Boğaz turları'), city('Mersin', 'Kızkalesi'),
    ],
  },
]

export const POPULAR_RENTAL_LOCATIONS: LinkItem[] = [
  city('Bodrum', 'Göcek'), city('Marmaris', 'Datça'), city('Göcek', 'Kaş'), city('Bozcaada', 'Çanakkale'),
  city('Kaş', 'Antalya'), city('Fethiye', 'Marmaris'), city('Bodrum', 'Marmaris'), city('Gökçeada', 'Çanakkale'),
  city('İzmir', 'Çeşme'), city('Datça', 'Bodrum'), city('Didim', 'Kuşadası'), city('Ayvalık', 'Midilli'),
]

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

