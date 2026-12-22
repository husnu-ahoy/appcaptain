import maps from './routeMaps.json'

/**
 * Rota haritaları (/rotalar). Rotalar öneridir, satılan bir paket değildir; puan ya da yorum gösterilmez.
 * Harita çizimleri: public/rotalar/{slug}-harita.webp (ana sayfa haritasıyla aynı stil, OpenStreetMap verisi) ve
 * routeMaps.json (800x600 üzerinde deniz yolu, durakların yeri, etiket yönleri, yaklaşık deniz mili). İkisi aynı
 * betikten çıkar (docs/rotalar-2026-12-22); durak eklenince ya da adı değişince yeniden çalıştırılmalı.
 */
export type RouteTag = 'Yüzme molası' | 'Tarih' | 'Sakin koylar' | 'Şehir manzarası' | 'Doğa'
export type RouteRegion = 'İstanbul' | 'Göcek ve Fethiye' | 'Bodrum' | 'Marmaris' | 'Kaş ve Kekova'

export interface RouteStop {
  name: string
  text: string
  /** Çok günlük rotalarda kaçıncı gün. */
  day?: number
}

interface RouteBase {
  slug: string
  title: string
  region: RouteRegion
  /** 0: birkaç saat, 1: günübirlik, >1: gün sayısı */
  days: number
  duration: string
  airport: string
  summary: string
  tags: RouteTag[]
  /** Başladığı yere dönen rota. */
  loop: boolean
  stops: RouteStop[]
  /** Teknelere giden sayfa: /tekne-kiralama/{slug} */
  place: { slug: string; name: string }
  photos: [{ alt: string }, { alt: string }]
  tip: string
}

export interface SeaRoute extends RouteBase {
  miles: number
  path: string
  points: number[][]
  /** Duraklar arası yaklaşık deniz mili; dönüş ayağı sonda. */
  legs: number[]
  /** Etiket yönleri: geniş ve küçük harita; null = yalnız nokta. */
  wide: (LabelSide | null)[]
  small: (LabelSide | null)[]
}

export type LabelSide = 'left' | 'right' | 'top' | 'bottom'

const ISTANBUL = { slug: 'istanbul', name: 'İstanbul' }
const DALAMAN = 'Dalaman'

/* Fotoğraflar Unsplash; kimlikleri rota başına yorumda. */
const ROUTES: RouteBase[] = [
  {
    slug: 'gocek-koylari', // O_dhaF9b_YI, uB1FrFKCZdY
    title: 'Göcek Koyları',
    region: 'Göcek ve Fethiye',
    days: 1,
    duration: 'Tam gün',
    airport: DALAMAN,
    summary: 'Birbirine yakın adalar ve çam ormanının suya indiği koylar. Yol kısa, yüzmeye bolca vakit kalır.',
    tags: ['Yüzme molası', 'Sakin koylar'],
    loop: true,
    stops: [
      { name: 'Göcek', text: 'Marinadan sabah çıkılır; ilk ada yarım saat bile sürmez.' },
      { name: 'Yassıca Adaları', text: 'Yan yana duran küçük adalar. Aralarındaki sığ su çocuklar için rahattır.' },
      { name: 'Tersane Adası', text: 'Eski yapı kalıntılarının önünde korunaklı bir koy.' },
      { name: 'Hamam Koyu', text: 'Kıyısında, bir bölümü su altında kalmış eski yapı kalıntıları var.' },
      { name: 'Bedri Rahmi Koyu', text: 'Adını, Bedri Rahmi Eyüboğlu’nun buradaki kayaya çizdiği balıktan alır.' },
      { name: 'Boynuzbükü', text: 'Rüzgâra kapalı, ağaçlarla çevrili son yüzme molası.' },
    ],
    place: { slug: 'gocek', name: 'Göcek' },
    photos: [{ alt: 'Göcek’te demirli bir yelkenlinin yukarıdan görünümü' }, { alt: 'Göcek’te kayalık kıyıya yakın demirli tekne' }],
    tip: 'Koylar yazın öğleye doğru kalabalıklaşır. Erken çıkarsan en güzel yerlere demir atarsın.',
  },
  {
    slug: 'istanbul-bogaz-turu', // um_LYM56oDg, Srp8pIro8BA
    title: 'İstanbul Boğaz Turu',
    region: 'İstanbul',
    days: 0,
    duration: '2–3 saat',
    airport: 'İstanbul ya da Sabiha Gökçen',
    summary: 'Avrupa kıyısından çıkıp Anadolu kıyısından dönen klasik tur. Yalılar, hisarlar ve saraylar iki yanında.',
    tags: ['Şehir manzarası', 'Tarih'],
    loop: true,
    stops: [
      { name: 'Ortaköy', text: 'Tur, köprünün yanındaki cami ve meydanın önünden başlar.' },
      { name: 'Bebek', text: 'Kıyıya sıralanan yalıların en iyi göründüğü koy.' },
      { name: 'Rumeli Hisarı', text: '1452’de yapılan hisar, Boğaz’ın en dar yerindedir.' },
      { name: 'Küçüksu', text: 'Karşı kıyıya geçilir; Küçüksu Kasrı suyun hemen kenarında.' },
      { name: 'Beylerbeyi', text: '19. yüzyıldan kalma Beylerbeyi Sarayı’nın önünden geçilir.' },
      { name: 'Kız Kulesi', text: 'Gün batımını burada izlemek için saatini kaptanla ayarla.' },
    ],
    place: ISTANBUL,
    photos: [{ alt: 'Rumeli Hisarı ve Boğaz’ın yukarıdan görünümü' }, { alt: 'Kız Kulesi' }],
    tip: 'Gün batımı turu istiyorsan yola batıştan iki saat önce çık.',
  },
  {
    slug: 'bodrum-gokova-mavi-tur', // 6B3UMRDzQ9A, 3LHbb1Kr-GM
    title: 'Bodrum’dan Gökova Mavi Turu',
    region: 'Bodrum',
    days: 7,
    duration: '7 gün',
    airport: 'Milas–Bodrum',
    summary: 'Gökova Körfezi’ni baştan sona dolaşan bir haftalık mavi yolculuk. Her sabah başka bir koyda uyanırsın.',
    tags: ['Sakin koylar', 'Doğa', 'Yüzme molası'],
    loop: true,
    stops: [
      { day: 1, name: 'Bodrum', text: 'Limandan çıkılır, kale arkada kalır.' },
      { day: 1, name: 'Orak Adası', text: 'Berrak suyuyla bilinen adada ilk yüzme molası.' },
      { day: 2, name: 'Kissebükü', text: 'Kıyısında eski yapı kalıntıları bulunan sessiz bir koy.' },
      { day: 2, name: 'Çökertme', text: 'Türküsüyle tanınan küçük sahil köyü; akşam yemeği için iyi bir durak.' },
      { day: 3, name: 'Akbük', text: 'Dağların dibinde, çamların suya kadar indiği uzun bir koy.' },
      { day: 4, name: 'Sedir Adası', text: 'Antik kent kalıntıları ve ince kumuyla ünlü Kleopatra Plajı.' },
      { day: 5, name: 'İngiliz Limanı', text: 'Her yanı kapalı, göl gibi sakin bir koy.' },
      { day: 6, name: 'Yedi Adalar', text: 'Adacıkların ardında demir yeri çok, kalabalık azdır.' },
    ],
    place: { slug: 'bodrum', name: 'Bodrum' },
    photos: [{ alt: 'Gün batımında Bodrum limanındaki guletler' }, { alt: 'Gökova kıyısında iskele ve balıkçı tekneleri' }],
    tip: 'Yazın öğleden sonra rüzgâr sertleşebilir. Uzun geçişleri sabaha bırakmak yolculuğu rahatlatır.',
  },
  {
    slug: 'oludeniz-kelebekler-vadisi', // tvGtwGDglT8, eyVcvwszby8
    title: 'Ölüdeniz ve Kelebekler Vadisi',
    region: 'Göcek ve Fethiye',
    days: 1,
    duration: 'Tam gün',
    airport: DALAMAN,
    summary: 'Yüksek kayalıkların arasındaki vadiden Bizans kalıntılarıyla dolu bir adaya, bir günde altı mola.',
    tags: ['Doğa', 'Yüzme molası', 'Tarih'],
    loop: true,
    stops: [
      { name: 'Ölüdeniz', text: 'Lagünün hemen dışından yola çıkılır.' },
      { name: 'Kelebekler Vadisi', text: 'Dik kayalıkların arasında, çoğu ziyaretçinin denizden geldiği plaj.' },
      { name: 'Soğuk Su Koyu', text: 'Dipten çıkan kaynak suyu denizi serinletir.' },
      { name: 'Gemiler Adası', text: 'Tepeye doğru Bizans döneminden kilise kalıntıları sıralanır.' },
      { name: 'Akvaryum Koyu', text: 'Şnorkel için berrak, sakin su.' },
      { name: 'Deve Plajı', text: 'Dönüşten önceki son yüzme molası.' },
    ],
    place: { slug: 'fethiye', name: 'Fethiye' },
    photos: [{ alt: 'Kelebekler Vadisi’nin yukarıdan görünümü' }, { alt: 'Kelebekler Vadisi yakınında denize inen kayalıklar' }],
    tip: 'Dalga varsa Kelebekler Vadisi’ne yanaşmak mümkün olmayabilir; son kararı kaptan verir.',
  },
  {
    slug: 'kekova-batik-kent', // cx1b8v62bUk, lYtRA6Xk_Qo
    title: 'Kekova ve Batık Kent',
    region: 'Kaş ve Kekova',
    days: 1,
    duration: 'Tam gün',
    airport: 'Dalaman ya da Antalya',
    summary: 'Suyun altında kalmış Likya kalıntıları, kaleli bir köy ve korunaklı koylar. Sular genellikle sakindir.',
    tags: ['Tarih', 'Sakin koylar'],
    loop: true,
    stops: [
      { name: 'Üçağız', text: 'Küçük balıkçı köyünün iskelesinden çıkılır.' },
      { name: 'Tersane Koyu', text: 'Kekova Adası’nda, kıyısında eski bir yapının kalıntısı olan koy.' },
      { name: 'Batık Kent', text: 'Suya gömülü duvar ve merdivenler tekneden izlenir; burada yüzmek yasaktır.' },
      { name: 'Kaleköy (Simena)', text: 'Suyun içindeki lahit ve tepedeki kale. Kaleye çıkış kısa ama diktir.' },
      { name: 'Gökkaya Koyu', text: 'Adacıklarla çevrili, yüzmek ve öğle yemeği için rahat bir koy.' },
    ],
    place: { slug: 'kas', name: 'Kaş' },
    photos: [{ alt: 'Kaleköy ve koydaki teknelerin yukarıdan görünümü' }, { alt: 'Kekova’da demirli tekneler' }],
    tip: 'Kaleköy’de kaleye çıkacaksan yanına kaymayan bir ayakkabı al.',
  },
  {
    slug: 'fethiye-demre-mavi-tur', // 45Mid-5L_Gw, ha1uMWqW6UA
    title: 'Fethiye’den Demre’ye Mavi Tur',
    region: 'Göcek ve Fethiye',
    days: 4,
    duration: '4 gün',
    airport: 'Dalaman (dönüşte Antalya)',
    summary: 'Likya kıyısı boyunca tek yön bir mavi yolculuk. Ölüdeniz’den Kekova’ya her gün manzara değişir.',
    tags: ['Doğa', 'Tarih', 'Yüzme molası'],
    loop: false,
    stops: [
      { day: 1, name: 'Fethiye', text: 'Limandan çıkıp körfezin batısından dolaşılır.' },
      { day: 1, name: 'Ölüdeniz', text: 'Lagünün önünde ilk yüzme molası.' },
      { day: 1, name: 'Kelebekler Vadisi', text: 'Dik kayalıkların arasındaki plaj, deniz uygunsa.' },
      { day: 1, name: 'Gemiler Adası', text: 'Kalıntıların arasında gün batımı, koyda geceleme.' },
      { day: 2, name: 'Kaş', text: 'Rotanın en uzun geçişi, ardından akşam çarşıda yürüyüş.' },
      { day: 3, name: 'Kaleköy ve Batık Kent', text: 'Kekova’nın suya gömülü kalıntıları tekneden izlenir.' },
      { day: 3, name: 'Gökkaya Koyu', text: 'Adacıkların arasında sakin bir gece.' },
      { day: 4, name: 'Demre', text: 'Yolculuk Andriake’de biter. Myra ve Aziz Nikolaos Kilisesi yakındır.' },
    ],
    place: { slug: 'fethiye', name: 'Fethiye' },
    photos: [{ alt: 'Fethiye’de bir koyda demirli tekneler' }, { alt: 'Kaş’ın ve limanının yukarıdan görünümü' }],
    tip: 'Tek yön bir rota olduğu için dönüş yolunu baştan planla.',
  },
  {
    slug: 'istanbul-adalar-turu', // p8uR-e-Ho5Y, fjIpVDfpjB4
    title: 'Prens Adaları Turu',
    region: 'İstanbul',
    days: 1,
    duration: 'Tam gün',
    airport: 'Sabiha Gökçen ya da İstanbul',
    summary: 'Şehirden çıkmadan yaz tatili. Kalamış’tan kalkıp beş adada yüzme ve yemek molası verirsin.',
    tags: ['Yüzme molası', 'Şehir manzarası'],
    loop: true,
    stops: [
      { name: 'Kalamış', text: 'Marinadan çıkış; şehir silueti arkada kalır.' },
      { name: 'Kınalıada', text: 'Şehre en yakın ada, kısa bir yüzme molası için uygun.' },
      { name: 'Burgazada', text: 'Batı ucundaki Kalpazankaya, manzarasıyla bilinir.' },
      { name: 'Heybeliada', text: 'Adanın güneyindeki Çam Limanı, çamlarla çevrili geniş bir koy.' },
      { name: 'Büyükada', text: 'Yörükali kıyısında yüzme molası.' },
      { name: 'Sedef Adası', text: 'Dönüşten önce, adaların en sakinlerinden birinde son durak.' },
    ],
    place: ISTANBUL,
    photos: [{ alt: 'Büyükada açığında demirli bir yelkenli' }, { alt: 'Adalardan İstanbul silueti ve vapur' }],
    tip: 'Hafta içi hem koylar hem dönüş yolu daha sakindir.',
  },
  {
    slug: 'marmaris-fethiye-mavi-tur', // dwybKMUK1R0, GlicMDQiVzo
    title: 'Marmaris’ten Fethiye’ye Mavi Tur',
    region: 'Marmaris',
    days: 7,
    duration: '7 gün',
    airport: DALAMAN,
    summary: 'Çamlı Marmaris kıyısından Göcek adalarına, acele etmeden bir hafta. Yalnız üçüncü günün geçişi uzundur.',
    tags: ['Sakin koylar', 'Yüzme molası', 'Doğa'],
    loop: false,
    stops: [
      { day: 1, name: 'Marmaris', text: 'Limandan öğleden sonra çıkılır.' },
      { day: 1, name: 'Kumlubük', text: 'Körfezin dışındaki uzun koyda ilk gece.' },
      { day: 2, name: 'Ekincik', text: 'Dalyan ve Kaunos’a nehir tekneleriyle buradan gidilebilir.' },
      { day: 3, name: 'Hamam Koyu', text: 'Kıyısında, bir bölümü su altında kalmış eski yapı kalıntıları var.' },
      { day: 4, name: 'Tersane Adası', text: 'Eski yapı kalıntılarının önünde korunaklı bir koy.' },
      { day: 5, name: 'Göcek', text: 'Karaya çıkıp alışveriş yapmak ve yürümek için iyi bir gün.' },
      { day: 6, name: 'Yassıca Adaları', text: 'Küçük adaların arasında yüzme molası.' },
      { day: 7, name: 'Fethiye', text: 'Yolculuk Fethiye limanında biter.' },
    ],
    place: { slug: 'marmaris', name: 'Marmaris' },
    photos: [{ alt: 'Marmaris’te denize inen kayalık kıyı' }, { alt: 'Fethiye’de koydaki yelkenliler' }],
    tip: 'Ekincik’te bir gece fazla kalırsan Dalyan’a tam bir gün ayırabilirsin.',
  },
  {
    slug: 'hisaronu-bozburun', // cHyFZQzlsLw, EOkcvEcfndI
    title: 'Hisarönü’nden Bozburun’a',
    region: 'Marmaris',
    days: 4,
    duration: '4 gün',
    airport: DALAMAN,
    summary: 'Marmaris’in batısındaki sakin yarımada. Küçük köyler, sahil sofraları ve yolu olmayan koylar.',
    tags: ['Sakin koylar', 'Doğa'],
    loop: false,
    stops: [
      { day: 1, name: 'Orhaniye', text: 'Denizin içine uzanan Kızkumu’nun önünden yola çıkılır.' },
      { day: 1, name: 'Bencik Koyu', text: 'Datça yarımadasının içine giren dar ve uzun bir koy.' },
      { day: 2, name: 'Selimiye', text: 'Kıyıya dizilen sofralarıyla sakin bir köy.' },
      { day: 3, name: 'Dirsekbükü', text: 'Tepelerle çevrili, teknelerin gecelemeyi sevdiği korunaklı bir koy.' },
      { day: 4, name: 'Bozburun', text: 'Gulet yapımıyla tanınan kasaba.' },
      { day: 4, name: 'Söğüt', text: 'Yolculuk, adacıklara bakan bu küçük köyde biter.' },
    ],
    place: { slug: 'marmaris', name: 'Marmaris' },
    photos: [{ alt: 'Dirsekbükü’nün yukarıdan görünümü' }, { alt: 'Datça’da akşam vakti demirli gulet' }],
    tip: 'Bazı koylarda market yok; suyunu ve erzakını yola çıkmadan tamamla.',
  },
]

export const SEA_ROUTES: SeaRoute[] = ROUTES.map(r => {
  const m = maps[r.slug as keyof typeof maps]
  return {
    ...r,
    miles: m.nm,
    path: m.path,
    points: m.points,
    legs: m.legs,
    wide: m.wide as SeaRoute['wide'],
    small: m.small as SeaRoute['small'],
  }
})

export const routeHref = (slug: string) => `/rotalar/${slug}`
export const routeBySlug = (slug: string) => SEA_ROUTES.find(r => r.slug === slug)
export const routePhoto = (slug: string, n: 1 | 2) => `/rotalar/${slug}-${n}.webp`
