/**
 * Yardım Merkezi makaleleri (/yardim-merkezi). Bilgiler sitenin kendi akışından gelir (Hakkımızda, Cashback,
 * Hediye kartı, Partner sayfaları ve Ahoy Asistan'ın bilgi metni); biri değişince buradaki de değişmeli.
 * İptal iade oranları bilerek yazılmaz: ilan sayfası da göstermiyor.
 * Misafir yazılarının metinleri messages/help/ altındadır; kaptan yazıları yalnızca Türkçedir ve İngilizce sayfada yoktur.
 */
import type { Locale } from '@/i18n/config'
import { CAPTAIN_APP_URL as PANEL } from '@/lib/siteLinks'
import en from '@/messages/help/en.json'
import tr from '@/messages/help/tr.json'
import type { HelpArticle, HelpBlock } from './help'

const TEXTS = { tr, en: en as typeof tr }

/** Sayfadaki sıra. links: messages/help içindeki düğme adlarının adresleri, aynı sırayla. */
const GUEST: { slug: keyof typeof tr.articles; topic: keyof typeof tr.topics; links?: string[] }[] = [
  { slug: 'tekne-kiralama-nasil-isler', topic: 'booking', links: ['/tekne-kiralama'] },
  { slug: 'rezervasyonum-ne-zaman-kesinlesir', topic: 'booking', links: ['/rezervasyonlarim'] },
  { slug: 'kaptan-talebimi-onaylamazsa', topic: 'booking', links: ['/tekne-kiralama'] },
  { slug: 'rezervasyonumu-degistirmek-istiyorum', topic: 'booking', links: ['/mesajlarim', '/iletisim'] },
  { slug: 'kaptana-nasil-soru-sorarim', topic: 'booking', links: ['/mesajlarim'] },
  { slug: 'deneyim-nasil-ayirtilir', topic: 'booking', links: ['/deneyimler'] },
  { slug: 'odeme-ne-zaman-alinir', topic: 'payment' },
  { slug: 'fiyata-neler-dahil', topic: 'payment' },
  { slug: 'cashback-nasil-calisir', topic: 'payment', links: ['/cashback'] },
  { slug: 'hediye-karti-nasil-alinir', topic: 'payment', links: ['/hediye-karti'] },
  { slug: 'iptal-politikasi', topic: 'safety', links: ['/mesajlarim', '/iletisim'] },
  { slug: 'guvenlik', topic: 'safety' },
  { slug: 'giris-yapamiyorum', topic: 'account', links: ['/iletisim'] },
  { slug: 'hesap-bilgilerimi-degistirmek', topic: 'account', links: ['/hesabim'] },
]

const CAPTAIN: HelpArticle[] = [
  {
    slug: 'ilan-nasil-verilir',
    audience: 'kaptan',
    topic: 'İlan',
    topicKey: 'listing',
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
    topicKey: 'listing',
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
    topicKey: 'booking',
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
    topicKey: 'booking',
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
    topicKey: 'booking',
    title: 'İndirim tanımlayabilir miyim?',
    summary: 'Evet, tarih ve saat bazlı indirimler ekleyebilirsin.',
    body: ['Panelin İndirimler ekranından tekne ve deneyimlerine tarih ya da saat aralığına göre indirim eklersin.'],
    links: [{ label: 'Kaptan Paneli', href: PANEL }],
  },
  {
    slug: 'iptal-politikasi-secimi',
    audience: 'kaptan',
    topic: 'Koşullar ve ödeme',
    topicKey: 'payment',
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
    topicKey: 'payment',
    title: 'Komisyon ve ödemeler için kime yazmalıyım?',
    summary: 'Destek ekibimiz sana özel koşulları paylaşır.',
    body: ['Kaptan panelinde hesap açmak ücretsizdir. Komisyon, ödemeler ve sözleşmeyle ilgili soruların için destek ekibimize yaz; konuyu “Tekne sahibi / kaptan” seçmen yeterli.'],
    links: [{ label: 'Destek ekibine yaz', href: '/iletisim' }],
  },
]

export function helpArticles(locale: Locale): HelpArticle[] {
  const { articles, topics } = TEXTS[locale]
  const guest = GUEST.map(({ slug, topic, links }): HelpArticle => {
    const text: { title: string; summary: string; body: HelpBlock[]; links?: string[] } = articles[slug]
    return { ...text, slug, audience: 'misafir', topic: topics[topic], topicKey: topic, links: links?.map((href, i) => ({ label: text.links?.[i] ?? '', href })) }
  })
  return locale === 'tr' ? [...guest, ...CAPTAIN] : guest
}

export const helpBySlug = (slug: string, locale: Locale) => helpArticles(locale).find(a => a.slug === slug)
