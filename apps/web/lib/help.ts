/**
 * Yardım Merkezi makaleleri (/yardim-merkezi). Bilgiler sitenin kendi akışından gelir (Hakkımızda, Cashback,
 * Hediye kartı, Partner sayfaları ve Ahoy Asistan'ın bilgi metni); biri değişince buradaki de değişmeli.
 * İptal iade oranları bilerek yazılmaz: ilan sayfası da göstermiyor.
 */
import { CAPTAIN_APP_URL as PANEL } from '@/lib/siteLinks'

export type HelpAudience = 'misafir' | 'kaptan'
export type HelpBlock = string | { steps: string[] } | { list: string[] }

export interface HelpArticle {
  slug: string
  audience: HelpAudience
  topic: string
  title: string
  summary: string
  body: HelpBlock[]
  links?: { label: string; href: string }[]
}


export const HELP_ARTICLES: HelpArticle[] = [
  /* ---------- misafir: rezervasyon ---------- */
  {
    slug: 'tekne-kiralama-nasil-isler',
    audience: 'misafir',
    topic: 'Rezervasyon',
    title: 'Tekne kiralama nasıl işler?',
    summary: 'Tekneni bulmaktan denize açılmaya kadar dört adım.',
    body: [
      { steps: [
        'Tekneni bul: konuma, tekne tipine, kiralama türüne ve bütçene göre filtrele.',
        'Kaptana sor: aklına takılanı ilandaki “Kaptana mesaj gönder” ile yaz.',
        'Talebini gönder: tarihini ve kişi sayısını seç. Bu aşamada ödeme yapmazsın.',
        'Denize açıl: kaptan onaylayınca rezervasyonun kesinleşir.',
      ] },
      'Kiralama süresi ilana göre değişir. Her ilan kendi seçeneklerini ve fiyatlarını gösterir.',
    ],
    links: [{ label: 'Teknelere bak', href: '/tekne-kiralama' }],
  },
  {
    slug: 'rezervasyonum-ne-zaman-kesinlesir',
    audience: 'misafir',
    topic: 'Rezervasyon',
    title: 'Rezervasyonum ne zaman kesinleşir?',
    summary: 'Kaptan talebini onayladığında. Bazı teknelerde beklemen gerekmez.',
    body: [
      'Gönderdiğin talep önce kaptana gider. Kaptan onayladığında rezervasyonun kesinleşir.',
      '“Anında rezervasyon” etiketli teknelerde kaptan onayı beklenmez; rezervasyon hemen kesinleşir.',
      'Talebinin durumunu Rezervasyonlarım sayfasından takip edebilirsin.',
    ],
    links: [{ label: 'Rezervasyonlarım', href: '/rezervasyonlarim' }],
  },
  {
    slug: 'kaptan-talebimi-onaylamazsa',
    audience: 'misafir',
    topic: 'Rezervasyon',
    title: 'Kaptan talebimi onaylamazsa ne olur?',
    summary: 'Ödeme alınmaz; başka bir tarih ya da tekne seçebilirsin.',
    body: [
      'Ödeme ancak onaydan sonra alındığı için onaylanmayan bir talepte senden ücret alınmaz.',
      'Onaylanmayan talepler Rezervasyonlarım sayfasında ayrı bir başlıkta görünür. Kaptana mesaj yazıp uygun bir tarih sorabilir ya da başka bir tekneye talep gönderebilirsin.',
    ],
    links: [{ label: 'Başka teknelere bak', href: '/tekne-kiralama' }],
  },
  {
    slug: 'rezervasyonumu-degistirmek-istiyorum',
    audience: 'misafir',
    topic: 'Rezervasyon',
    title: 'Tarihi ya da kişi sayısını nasıl değiştiririm?',
    summary: 'Değişikliği önce kaptanına yaz; destek ekibi de yardımcı olur.',
    body: [
      'Tarih ve kişi sayısı şimdilik siteden kendin değiştiremediğin bilgiler. Mesajlarım sayfasından kaptanına yaz; yeni tarihin uygunluğunu ve fiyatı o netleştirir.',
      'Kaptana ulaşamazsan destek ekibimize yaz. Tekne adını ve tarihini eklemen işi hızlandırır.',
    ],
    links: [{ label: 'Mesajlarım', href: '/mesajlarim' }, { label: 'Destek ekibine yaz', href: '/iletisim' }],
  },
  {
    slug: 'kaptana-nasil-soru-sorarim',
    audience: 'misafir',
    topic: 'Rezervasyon',
    title: 'Rezervasyondan önce kaptana soru sorabilir miyim?',
    summary: 'Evet, ilan sayfasındaki mesaj düğmesiyle.',
    body: [
      'İlan sayfasında “Kaptana mesaj gönder”e bas ve sorunu yaz. Mesaj göndermek için giriş yapman gerekir.',
      'Yanıtlar Mesajlarım sayfasına gelir.',
    ],
    links: [{ label: 'Mesajlarım', href: '/mesajlarim' }],
  },
  {
    slug: 'deneyim-nasil-ayirtilir',
    audience: 'misafir',
    topic: 'Rezervasyon',
    title: 'Deneyim için nasıl talep gönderirim?',
    summary: 'Tur, dalış ve dersler için talepler WhatsApp’tan alınır.',
    body: [
      'Deneyim sayfasındaki “WhatsApp ile talep gönder” düğmesi hazır bir mesaj açar. Bu aşamada ödeme yapmazsın.',
      '“Örnek deneyim” etiketli ilanlar yalnızca örnektir ve rezervasyona kapalıdır.',
      'İptal koşulu her deneyimin kendi sayfasında yazar.',
    ],
    links: [{ label: 'Deneyimlere bak', href: '/deneyimler' }],
  },
  /* ---------- misafir: ödeme ---------- */
  {
    slug: 'odeme-ne-zaman-alinir',
    audience: 'misafir',
    topic: 'Ödeme ve fiyat',
    title: 'Ödeme ne zaman ve nasıl alınır?',
    summary: 'Talep gönderirken değil, rezervasyonun onaylandıktan sonra.',
    body: [
      'Talep gönderirken kart bilgisi istenmez. Rezervasyonun onaylandıktan sonra ödeme adımı için seninle iletişime geçeriz.',
      { list: [
        'İlanda ön ödeme koşulu varsa önce ön ödemeyi, kalanını daha sonra ödersin.',
        'İstersen onaydan sonra tutarın tamamını da ödeyebilirsin.',
        'Kart ya da havale/EFT tercihini talep formunda belirtirsin.',
      ] },
    ],
  },
  {
    slug: 'fiyata-neler-dahil',
    audience: 'misafir',
    topic: 'Ödeme ve fiyat',
    title: 'Fiyata neler dahil?',
    summary: 'Tekneden tekneye değişir; dahil olanlar ilanda yazar.',
    body: [
      'Fiyatları kaptan belirler. Yakıt, liman ücreti ya da son temizlik gibi kalemlerin dahil olup olmadığını ilandaki “Ücret ve koşullar” bölümünde görürsün.',
      'Sitede gördüğün toplam bir tahmindir. Kesin tutarı kaptan onay sırasında belirler.',
    ],
  },
  {
    slug: 'cashback-nasil-calisir',
    audience: 'misafir',
    topic: 'Ödeme ve fiyat',
    title: 'Cashback nasıl çalışır?',
    summary: 'Anında %4 indirim ya da sonraki rezervasyonun için %10 cashback.',
    body: [
      'Mevcut sistemde iki seçenek var: anında %4 indirim ya da sonraki rezervasyonunda kullanabileceğin %10 cashback. Tekne kiralamaları da deneyimler de sisteme dahildir. Oranlar kampanya dönemine göre değişebilir.',
      'Cashback, ödemen tamamlanıp iptal süresi geçtikten sonra hesaplanır. Bakiyeni sonraki uygun rezervasyonunda indirim olarak kullanırsın.',
    ],
    links: [{ label: 'Cashback programı', href: '/cashback' }],
  },
  {
    slug: 'hediye-karti-nasil-alinir',
    audience: 'misafir',
    topic: 'Ödeme ve fiyat',
    title: 'Hediye kartı nasıl alınır?',
    summary: 'Tasarımı ve tutarı seç, talebini gönder; gerisini ekibimiz iletir.',
    body: [
      { steps: [
        'Kart tasarımını ve tutarı seç, istersen bir mesaj yaz.',
        'Talebini gönder. Şu an siteden ödeme alınmıyor; ekibimiz ödeme adımını e-postayla iletir.',
        'Ödeme tamamlanınca kart kodu alıcıya, onun e-postasını yazmadıysan sana gönderilir.',
      ] },
    ],
    links: [{ label: 'Hediye kartı', href: '/hediye-karti' }],
  },
  /* ---------- misafir: iptal ve güvenlik ---------- */
  {
    slug: 'iptal-politikasi',
    audience: 'misafir',
    topic: 'İptal ve güvenlik',
    title: 'Rezervasyonumu iptal edersem ne olur?',
    summary: 'Teknenin iptal politikası geçerlidir: esnek, orta ya da katı.',
    body: [
      'İptal politikasını her tekne için kaptan seçer ve seçtiği politika ilan sayfasında yazar. Talep göndermeden önce koşulları kaptana sormanı öneririz.',
      'İptal etmek için kaptanına mesaj yaz ya da destek ekibimize ulaş. Tekne adını ve tarihini eklemeyi unutma.',
    ],
    links: [{ label: 'Mesajlarım', href: '/mesajlarim' }, { label: 'Destek ekibine yaz', href: '/iletisim' }],
  },
  {
    slug: 'guvenlik',
    audience: 'misafir',
    topic: 'İptal ve güvenlik',
    title: 'Güvenle denize çıkmak için',
    summary: 'İlanları nasıl inceliyoruz, sen nelere dikkat etmelisin?',
    body: [
      'Kaptanlar ruhsat ve sigorta gibi tekne belgelerini AhoyBoat’a yükler. İlanlar, ekibimiz inceledikten sonra yayına girer.',
      { list: [
        'Yazışmalarını AhoyBoat mesajlarında tut.',
        'Kart bilgisi, şifre ya da kimlik numaranı mesajla paylaşma.',
        'Teknede can yeleklerinin yerini kaptana sor ve yönlendirmelerine uy.',
        'Denizde acil bir durumda önce 112’yi ara, sonra bize haber ver.',
      ] },
    ],
  },
  /* ---------- misafir: hesap ---------- */
  {
    slug: 'giris-yapamiyorum',
    audience: 'misafir',
    topic: 'Hesabım',
    title: 'Hesabıma giremiyorum',
    summary: 'Şifreni giriş penceresinden sıfırlayabilirsin.',
    body: [
      { steps: [
        'Giriş penceresinde e-postanı yaz ve devam et.',
        '“Şifremi unuttum”a bas.',
        'E-postana gelen bağlantıyla yeni şifreni belirle. Göremezsen gereksiz kutusuna da bak.',
      ] },
      'Google ile üye olduysan şifre yerine Google ile giriş yap.',
    ],
    links: [{ label: 'Hâlâ giremiyorsan bize yaz', href: '/iletisim' }],
  },
  {
    slug: 'hesap-bilgilerimi-degistirmek',
    audience: 'misafir',
    topic: 'Hesabım',
    title: 'Hesap bilgilerimi nasıl değiştiririm?',
    summary: 'Bilgilerin, şifren ve bildirimlerin Hesabım sayfasında.',
    body: [
      'Kişisel bilgilerini, şifreni ve bildirim tercihlerini Hesabım sayfasından düzenlersin.',
      'E-posta adresin rezervasyonlarına ve mesajlarına bağlı olduğu için buradan değiştirilemez. Değiştirmen gerekirse destek ekibimize yaz.',
    ],
    links: [{ label: 'Hesabım', href: '/hesabim' }],
  },
  /* ---------- kaptan ---------- */
  {
    slug: 'ilan-nasil-verilir',
    audience: 'kaptan',
    topic: 'İlan',
    title: 'Teknemi nasıl listelerim?',
    summary: 'Ücretsiz hesabını aç, tekneni tanıt, belgelerini yükle.',
    body: [
      { steps: [
        'Kaptan Paneli’nde ücretsiz hesabını aç.',
        '“Yeni tekne”ye bas ve bölgeni seç: İstanbul ya da Ege ve Akdeniz.',
        'Tekne bilgilerini, fotoğraflarını ve fiyatlarını ekle.',
        'Ruhsat ve sigorta gibi belgelerini yükle, ilanını incelemeye gönder.',
      ] },
      'Tur ve deneyimlerini de aynı hesaptan ayrı ilan olarak ekleyebilirsin.',
    ],
    links: [{ label: 'Kaptan Paneli', href: PANEL }, { label: 'AhoyBoat Partner', href: '/partner' }],
  },
  {
    slug: 'ilanim-ne-zaman-yayinlanir',
    audience: 'kaptan',
    topic: 'İlan',
    title: 'İlanım ne zaman yayınlanır?',
    summary: 'Ekibimiz inceledikten sonra; ortalama 24–48 saat sürer.',
    body: [
      'Gönderdiğin ilanı ekibimiz bilgiler, fotoğraflar ve belgeler açısından inceler. İnceleme ortalama 24–48 saat sürer.',
      'İnceleme sırasında ilanını düzenlemeye devam edebilirsin.',
    ],
    links: [{ label: 'Kaptan Paneli', href: PANEL }],
  },
  {
    slug: 'talepleri-yanitlama',
    audience: 'kaptan',
    topic: 'Rezervasyonlar',
    title: 'Rezervasyon taleplerini nasıl yanıtlarım?',
    summary: 'Talepler panelde Rezervasyonlar ekranına düşer.',
    body: [
      'Misafir tarih ve kişi sayısını seçip talep gönderir. Talebi Rezervasyonlar ekranından onaylayabilir ya da reddedebilirsin; reddederken istersen gerekçeni yazarsın.',
      'Misafirin sorularını Mesajlar ekranından yanıtlarsın.',
    ],
    links: [{ label: 'Kaptan Paneli', href: PANEL }],
  },
  {
    slug: 'takvim-ve-fiyat',
    audience: 'kaptan',
    topic: 'Rezervasyonlar',
    title: 'Takvimimi ve fiyatlarımı nasıl yönetirim?',
    summary: 'Müsait olmadığın günleri kapat, fiyatlarını güncelle.',
    body: [
      'Takvim ekranından günleri kapalı ya da açık olarak işaretlersin. Kapalı günler için misafirler talep gönderemez.',
      'Fiyatları sen belirlersin ve dilediğin zaman panelden güncellersin.',
    ],
    links: [{ label: 'Kaptan Paneli', href: PANEL }],
  },
  {
    slug: 'indirim-tanimlama',
    audience: 'kaptan',
    topic: 'Rezervasyonlar',
    title: 'İndirim tanımlayabilir miyim?',
    summary: 'Evet, tarih ve saat bazlı indirimler ekleyebilirsin.',
    body: ['Panelin İndirimler ekranından tekne ve deneyimlerine tarih ya da saat aralığına göre indirim eklersin.'],
    links: [{ label: 'Kaptan Paneli', href: PANEL }],
  },
  {
    slug: 'iptal-politikasi-secimi',
    audience: 'kaptan',
    topic: 'Koşullar ve ödeme',
    title: 'İptal politikamı nasıl seçerim?',
    summary: 'Esnek, orta ve katı arasından; seçimin ilanında görünür.',
    body: [
      'İlanını hazırlarken esnek, orta ya da katı iptal politikasından birini seçersin. Her seçeneğin koşulu seçim ekranında yanında yazar.',
      'Seçtiğin politika ilan sayfanda misafirlere gösterilir.',
    ],
    links: [{ label: 'Kaptan Paneli', href: PANEL }],
  },
  {
    slug: 'komisyon-ve-kaptan-odemeleri',
    audience: 'kaptan',
    topic: 'Koşullar ve ödeme',
    title: 'Komisyon ve ödemeler için kime yazmalıyım?',
    summary: 'Destek ekibimiz sana özel koşulları paylaşır.',
    body: ['Kaptan panelinde hesap açmak ücretsizdir. Komisyon, ödemeler ve sözleşmeyle ilgili soruların için destek ekibimize yaz; konuyu “Tekne sahibi / kaptan” seçmen yeterli.'],
    links: [{ label: 'Destek ekibine yaz', href: '/iletisim' }],
  },
]

export const helpHref = (slug: string) => `/yardim-merkezi/${slug}`
export const helpBySlug = (slug: string) => HELP_ARTICLES.find(a => a.slug === slug)

/** Konular, makalelerin sırasıyla. */
export function helpTopics(audience: HelpAudience): { topic: string; articles: HelpArticle[] }[] {
  const list = HELP_ARTICLES.filter(a => a.audience === audience)
  return [...new Set(list.map(a => a.topic))].map(topic => ({ topic, articles: list.filter(a => a.topic === topic) }))
}

const fold = (s: string) =>
  s
    .toLocaleLowerCase('tr')
    .replace(/ı/g, 'i')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')

/** Her kelimesi geçen makaleler ("odeme iade" da "ödeme" bulur); başlıkta geçenler önce. */
export function searchHelp(query: string): HelpArticle[] {
  const words = fold(query).split(/\s+/).filter(Boolean)
  if (words.length === 0) return []
  const has = (text: string) => words.every(w => fold(text).includes(w))
  const full = (a: HelpArticle) =>
    [a.title, a.summary, a.topic, ...a.body.map(b => (typeof b === 'string' ? b : ('steps' in b ? b.steps : b.list).join(' ')))].join(' ')
  return HELP_ARTICLES.filter(a => has(full(a))).sort((a, b) => Number(has(b.title)) - Number(has(a.title)))
}
