/**
 * /llms.txt and /llms-full.txt (https://llmstxt.org): a map of the site for AI assistants and
 * answer engines (GEO). Built on request from live data (published destinations that have boats,
 * blog posts, experience categories), cached at the edge for an hour (route handlers).
 *
 * Accuracy rules for this file, same as the site copy and the Ahoy Asistan prompt
 * (apps/api/src/modules/chat/chat.prompt.ts):
 *  - only facts the site itself states; no boat counts, no prices, no availability;
 *  - no cashback figures (the programme is marketing copy, not yet a balance in the product);
 *  - destinations are listed only when they have boats (the sitemap's rule); empty ones would
 *    send people to empty pages;
 *  - the API section documents the real public, read-only endpoints of api.ahoyboat.com;
 *  - the MCP section documents the read-only MCP server at /mcp (app/mcp/route.ts, lib/mcp).
 */
import { SITE_URL, CAPTAIN_APP_URL } from '@/lib/siteLinks'
import { SUPPORT_EMAIL } from '@/lib/contact'

export type LlmsLocale = 'en' | 'tr'

export const API_BASE = 'https://api.ahoyboat.com/api/v1'

/** Protocol versions the /mcp endpoint answers (lib/mcp/server.ts). */
const MCP_VERSIONS = '2026-07-28 (server/discover); 2025-11-25, 2025-06-18, 2025-03-26 (initialize)'

export interface LlmsDestination {
  slug: string
  name: string
  parent: { slug: string; name: string } | null
  /** Only for llms-full.txt. */
  title?: string
  intro?: string | null
  faq?: { q: string; a: string }[]
}

export interface LlmsData {
  destinations: LlmsDestination[]
  blog: { slug: string; title: string; excerpt: string }[]
  experienceCategories: { slug: string; label: string; href: string }[]
  /** Published, bookable experiences exist (not only the samples). */
  hasLiveExperiences: boolean
}

const BOAT_TYPES: { key: string; en: string; tr: string }[] = [
  { key: 'gulet', en: 'Gulet rental', tr: 'Gulet kiralama' },
  { key: 'sailboat', en: 'Sailboat rental', tr: 'Yelkenli kiralama' },
  { key: 'motoryacht', en: 'Motor yacht rental', tr: 'Motoryat kiralama' },
  { key: 'catamaran', en: 'Catamaran rental', tr: 'Katamaran kiralama' },
  { key: 'rib', en: 'RIB rental', tr: 'RIB (şişme bot) kiralama' },
]

const RENTAL_TYPES: { key: string; en: string; tr: string }[] = [
  { key: 'weekly_charter', en: 'Weekly charter, blue cruise (mavi yolculuk)', tr: 'Haftalık kiralama ve mavi yolculuk' },
  { key: 'daily', en: 'Daily boat rental', tr: 'Günlük tekne kiralama' },
  { key: 'hourly', en: 'Hourly boat rental', tr: 'Saatlik tekne kiralama' },
  { key: 'overnight', en: 'Overnight rental (stay on board)', tr: 'Konaklamalı tekne kiralama' },
]

/** English names of the experience categories (lib/content/experienceTypes.ts slugs). */
export const EXPERIENCE_CATEGORY_EN: Record<string, string> = {
  'gunluk-turlar': 'Day boat tours',
  'gun-batimi': 'Sunset boat tours',
  'dalis-snorkel': 'Diving and snorkelling',
  'su-sporlari': 'Water sports',
  'balik-turlari': 'Fishing trips',
  'ozel-deneyimler': 'Private boat experiences',
  dersler: 'Lessons and workshops',
  diger: 'Other experiences',
}

const url = (path: string) => `${SITE_URL}${path}`
const link = (text: string, href: string, note?: string) => `- [${text}](${href})${note ? `: ${note}` : ''}`

const T = {
  en: {
    summary:
      'AhoyBoat (www.ahoyboat.com) is a boat rental and sea-experience marketplace in Türkiye. Guests compare boats listed by captains (gulets, sailboats, catamarans, motor yachts and RIBs) by price, duration and terms, and send a booking request that the captain confirms. Turkish search terms: tekne kiralama, yat kiralama, gulet kiralama.',
    notesTitle: 'Important notes for AI agents:',
    notes: (full: boolean) => [
      `Language: the website is in Turkish. This file in Turkish: ${url(full ? '/llms-full.txt?locale=tr' : '/llms.txt?locale=tr')}.${full ? '' : ` A longer guide: ${url('/llms-full.txt')}.`}`,
      'Strict accuracy rule: never invent boats, prices, availability, capacities or cancellation terms. Query the live, read-only JSON API below and send the user to the listing page to send their request.',
      `How booking works: on a listing the guest picks dates and the number of guests and sends a request; no payment is taken at this step. Guests usually hear back within 4 hours; a request stays open for 24 hours and closes if the captain has not answered by then; a price different from the total shown needs the guest's consent. Listings marked instant booking are confirmed without waiting. Guests follow their requests at ${url('/rezervasyonlarim')}.`,
      'Prices are set by each captain, per rental type, in the currency shown on the listing (pricing[].currency in the API). The total on the listing page includes the service fee, if any; the captain confirms it or sets another price, which the guest accepts or declines.',
      `Deep links: a listing is ${url('/listing/{id}')}; add ?start=YYYY-MM-DD&end=YYYY-MM-DD to open it with dates. Search: ${url('/tekne-kiralama?city={city}&type={boatType}&model={rentalType}&start=YYYY-MM-DD')}.`,
      'Sea experiences (tours, diving, fishing, sunset trips) are requested through WhatsApp from the experience page. Listings labelled "Örnek deneyim" are examples and cannot be booked.',
      `Human support: WhatsApp +90 850 433 90 71 (https://wa.me/908504339071), phone +90 850 433 90 70, e-mail ${SUPPORT_EMAIL}. In an emergency at sea, call 112.`,
    ],
    apiTitle: 'API for agents',
    apiIntro: `Read-only, no authentication, JSON. Base URL ${API_BASE}. Call them in this order: search, details, busy dates.`,
    api: [
      link(
        'Search boats',
        `${API_BASE}/public/boats`,
        'optional city, boatType (gulet, sailboat, catamaran, motoryacht, rib), listingModel (hourly, daily, overnight, weekly_charter), destination (a slug from the destinations endpoint), near (lat,lng) with radiusKm (default 25), or bbox (west,south,east,north); limit 1-100 (default 20) and offset. Returns items[] (id, title, boatType, city, marina, capacity, cabinCount, berths, length, productionYear, pricing[], instantBooking, freeCancellationDays, coverPhotoUrl, isSample) and total. Items with isSample true are example listings added by AhoyBoat: not real boats, not bookable; never recommend them.',
      ),
      link('Boat details', `${API_BASE}/public/boats/{id}`, 'description, rules, amenities, prices per rental type, extras and cancellation policy of one published listing.'),
      link(
        'Busy dates',
        `${API_BASE}/bookings/boat/{id}/availability`,
        'blockedRanges[] with startDate and endDate (inclusive), startTime and endTime (null when the whole days are taken) and status (PENDING, APPROVED or BLOCKED by the captain). A date outside these ranges is not a guarantee: the captain confirms.',
      ),
      link('Destinations', `${API_BASE}/public/destinations`, 'published regions and districts with slug and name; use the slug as destination in the boat search.'),
      link('Experiences', `${API_BASE}/public/experiences`, 'published sea experiences (limit, offset); details at /public/experiences/{id}.'),
    ],
    mcpTitle: 'MCP server',
    mcpIntro:
      'A read-only Model Context Protocol server over the same data. Transport: Streamable HTTP (one JSON-RPC message per POST, JSON responses), no authentication, no sessions.',
    mcp: [
      link('MCP endpoint', url('/mcp'), `protocol versions ${MCP_VERSIONS}.`),
      '- search_boats: search published boats by place, boat type, rental type, guests and dates; prices as listed and listing links.',
      '- get_boat_details: the full public listing of one boat.',
      '- check_availability: whether a boat\'s calendar is free for a date range; the captain still confirms.',
      '- get_booking_link: the listing link with the dates, where the user completes the booking request.',
      '- list_destinations: destinations and whether boats depart from each.',
    ],
    boatsTitle: 'Boat rental',
    allBoats: 'All boats for rent',
    destinationsTitle: 'Destinations',
    destinationsNone:
      'Destination pages are listed here once boats depart from them. Use the destinations endpoint above for the full list of regions.',
    destinationLink: (d: LlmsDestination) => `Boat rental in ${d.name}${d.parent ? ` (${d.parent.name})` : ''}`,
    experiencesTitle: 'Sea experiences',
    allExperiences: 'All sea experiences',
    experiencesNote: (live: boolean) =>
      live ? '' : 'Experience listings are being added by captains; the ones on the site now are labelled examples.',
    guidesTitle: 'Guides (in Turkish)',
    allGuides: 'Deniz Rehberi, the AhoyBoat blog: routes, bays and harbours, life on board, seamanship, renting a boat',
    aboutTitle: 'About AhoyBoat',
    about: [
      link('Why AhoyBoat and contact', url('/neden-ahoy')),
      link('About us: how it works and FAQ', url('/hakkimizda')),
      link('List your boat or tour (AhoyBoat Partner)', url('/partner'), 'for captains and boat owners; listings are reviewed before they go live.'),
      link('Captain panel', CAPTAIN_APP_URL, 'where captains manage listings, calendars and requests.'),
      link('Privacy policy', url('/gizlilik')),
      link('Site map', url('/site-haritasi')),
    ],
    optionalTitle: 'Optional',
    optional: [link('Full guide for AI assistants', url('/llms-full.txt'), 'how booking, prices, payment and cancellation work, boat types, destinations and FAQ.'), link('XML sitemap', url('/sitemap.xml'))],
  },
  tr: {
    summary:
      'AhoyBoat (www.ahoyboat.com), Türkiye\'de tekne kiralama ve deniz deneyimleri pazaryeridir. Misafirler kaptanların listelediği tekneleri (gulet, yelkenli, katamaran, motoryat ve RIB) fiyat, süre ve koşullarıyla karşılaştırır ve kaptanın onayladığı bir rezervasyon talebi gönderir.',
    notesTitle: 'Yapay zekâ asistanları için önemli notlar:',
    notes: (full: boolean) => [
      `Dil: site Türkçedir. Bu dosyanın İngilizcesi: ${url(full ? '/llms-full.txt' : '/llms.txt')}.${full ? '' : ` Ayrıntılı rehber: ${url('/llms-full.txt?locale=tr')}.`}`,
      'Doğruluk kuralı: tekne, fiyat, müsaitlik, kapasite ya da iptal koşulu uydurma. Aşağıdaki canlı, salt okunur JSON API\'yi sorgula ve kullanıcıyı talebini göndermesi için ilan sayfasına yönlendir.',
      `Rezervasyon nasıl işler: misafir ilanda tarihi ve kişi sayısını seçip talep gönderir; bu adımda ödeme alınmaz. Misafir genellikle en geç 4 saat içinde dönüş alır; talep 24 saat açık kalır, kaptan yanıtlamazsa kapanır; gösterilen toplamdan farklı bir fiyat misafirin onayını gerektirir. "Anında rezervasyon" etiketli ilanlar beklemeden kesinleşir. Talepler ${url('/rezervasyonlarim')} sayfasından takip edilir.`,
      'Fiyatları her kaptan kiralama türüne göre belirler; tutar ilanda gösterilen para birimindedir (API\'de pricing[].currency). Varsa servis ücreti rezervasyonda ekstralardan seçilir; kaptan onaylar ya da başka bir fiyat yazar, yeni fiyatı misafir kabul eder ya da vazgeçer.',
      `Bağlantılar: ilan ${url('/listing/{id}')}; tarihle açmak için ?start=YYYY-MM-DD&end=YYYY-MM-DD ekle. Arama: ${url('/tekne-kiralama?city={şehir}&type={tekneTipi}&model={kiralamaTürü}&start=YYYY-MM-DD')}.`,
      'Deniz deneyimleri (turlar, dalış, balık, gün batımı) deneyim sayfasından WhatsApp ile talep edilir. "Örnek deneyim" etiketli ilanlar örnektir, rezervasyona kapalıdır.',
      `Destek: WhatsApp 0850 433 90 71 (https://wa.me/908504339071), çağrı merkezi 0850 433 90 70, e-posta ${SUPPORT_EMAIL}. Denizde acil durumda 112 aranmalıdır.`,
    ],
    apiTitle: 'Ajanlar için API',
    apiIntro: `Salt okunur, kimlik doğrulamasız, JSON. Temel adres ${API_BASE}. Sırayla çağır: arama, ayrıntı, dolu tarihler.`,
    api: [
      link(
        'Tekne ara',
        `${API_BASE}/public/boats`,
        'isteğe bağlı city, boatType (gulet, sailboat, catamaran, motoryacht, rib), listingModel (hourly, daily, overnight, weekly_charter), destination (destinasyon slug\'ı), near (enlem,boylam) ve radiusKm (varsayılan 25) ya da bbox (batı,güney,doğu,kuzey); limit 1-100 (varsayılan 20) ve offset. items[] (id, title, boatType, city, marina, capacity, cabinCount, berths, length, productionYear, pricing[], instantBooking, freeCancellationDays, coverPhotoUrl, isSample) ve total döner. isSample true olanlar AhoyBoat\'un eklediği örnek ilanlardır: gerçek tekne değildir, rezervasyon almaz; önerme.',
      ),
      link('Tekne ayrıntısı', `${API_BASE}/public/boats/{id}`, 'yayındaki bir ilanın açıklaması, kuralları, imkânları, kiralama türüne göre fiyatları, ekstraları ve iptal politikası.'),
      link(
        'Dolu tarihler',
        `${API_BASE}/bookings/boat/{id}/availability`,
        'blockedRanges[]: startDate ve endDate (dahil), startTime ve endTime (bütün gün doluysa null) ile status (PENDING, APPROVED ya da kaptanın kapattığı BLOCKED). Bu aralıkların dışındaki bir tarih garanti değildir; kaptan onaylar.',
      ),
      link('Destinasyonlar', `${API_BASE}/public/destinations`, 'yayındaki bölge ve ilçeler (slug ve ad); slug\'ı tekne aramasında destination olarak kullan.'),
      link('Deneyimler', `${API_BASE}/public/experiences`, 'yayındaki deniz deneyimleri (limit, offset); ayrıntı /public/experiences/{id}.'),
    ],
    mcpTitle: 'MCP sunucusu',
    mcpIntro:
      'Aynı veriler için salt okunur bir Model Context Protocol sunucusu. Aktarım: Streamable HTTP (her POST\'ta tek JSON-RPC mesajı, JSON yanıt), kimlik doğrulamasız, oturumsuz.',
    mcp: [
      link('MCP uç noktası', url('/mcp'), `protokol sürümleri ${MCP_VERSIONS}.`),
      '- search_boats: yayındaki tekneleri yere, tekne tipine, kiralama türüne, kişi sayısına ve tarihe göre arar; ilandaki fiyatlar ve ilan bağlantıları.',
      '- get_boat_details: bir teknenin herkese açık ilanının tamamı.',
      '- check_availability: teknenin takviminin bir tarih aralığında boş olup olmadığı; kesin onayı kaptan verir.',
      '- get_booking_link: tarihlerle açılan ilan bağlantısı; rezervasyon talebini kullanıcı sitede tamamlar.',
      '- list_destinations: destinasyonlar ve her birinden tekne kalkıp kalkmadığı.',
    ],
    boatsTitle: 'Tekne kiralama',
    allBoats: 'Tüm kiralık tekneler',
    destinationsTitle: 'Destinasyonlar',
    destinationsNone: 'Destinasyon sayfaları, oradan kalkan tekneler yayına girince burada listelenir. Bölgelerin tamamı için yukarıdaki destinasyon uç noktasını kullan.',
    destinationLink: (d: LlmsDestination) => `${d.name} tekne kiralama${d.parent ? ` (${d.parent.name})` : ''}`,
    experiencesTitle: 'Deniz deneyimleri',
    allExperiences: 'Tüm deniz deneyimleri',
    experiencesNote: (live: boolean) => (live ? '' : 'Deneyim ilanları kaptanlar tarafından ekleniyor; sitede şu an görünenler örnek olarak etiketlidir.'),
    guidesTitle: 'Rehberler',
    allGuides: 'Deniz Rehberi: rotalar, koylar ve limanlar, teknede yaşam, denizcilik ve tekne kiralama yazıları',
    aboutTitle: 'AhoyBoat hakkında',
    about: [
      link('Neden AhoyBoat ve iletişim', url('/neden-ahoy')),
      link('Hakkımızda: nasıl çalışır ve sık sorulanlar', url('/hakkimizda')),
      link('Tekneni ya da turunu listele (AhoyBoat Partner)', url('/partner'), 'kaptanlar ve tekne sahipleri için; ilanlar yayına girmeden önce incelenir.'),
      link('Kaptan Paneli', CAPTAIN_APP_URL, 'kaptanların ilan, takvim ve taleplerini yönettiği panel.'),
      link('Gizlilik politikası', url('/gizlilik')),
      link('Site haritası', url('/site-haritasi')),
    ],
    optionalTitle: 'İsteğe bağlı',
    optional: [link('Yapay zekâ asistanları için ayrıntılı rehber', url('/llms-full.txt?locale=tr'), 'rezervasyon, fiyat, ödeme ve iptal nasıl işler; tekne tipleri, destinasyonlar ve sık sorulanlar.'), link('XML site haritası', url('/sitemap.xml'))],
  },
} as const

function linkSections(locale: LlmsLocale, data: LlmsData): string[] {
  const t = T[locale]
  const out: string[] = []
  out.push(`## ${t.boatsTitle}`, '')
  out.push(link(t.allBoats, url('/tekne-kiralama')))
  for (const b of BOAT_TYPES) out.push(link(b[locale], url(`/tekne-kiralama?type=${b.key}`)))
  for (const r of RENTAL_TYPES) out.push(link(r[locale], url(`/tekne-kiralama?model=${r.key}`)))
  out.push('', `## ${t.destinationsTitle}`, '')
  if (data.destinations.length === 0) out.push(t.destinationsNone)
  for (const d of data.destinations) out.push(link(t.destinationLink(d), url(`/tekne-kiralama/${d.slug}`)))
  out.push('', `## ${t.experiencesTitle}`, '')
  const note = t.experiencesNote(data.hasLiveExperiences)
  if (note) out.push(note, '')
  out.push(link(t.allExperiences, url('/deneyimler')))
  for (const c of data.experienceCategories) out.push(link(locale === 'en' ? (EXPERIENCE_CATEGORY_EN[c.slug] ?? c.label) : c.label, url(c.href)))
  if (data.blog.length > 0) {
    out.push('', `## ${t.guidesTitle}`, '')
    out.push(link(t.allGuides, url('/blog')))
    for (const p of data.blog) out.push(link(p.title, url(`/blog/${p.slug}`), p.excerpt))
  }
  out.push('', `## ${t.aboutTitle}`, '', ...t.about)
  return out
}

/** /llms.txt */
export function buildLlmsTxt(locale: LlmsLocale, data: LlmsData): string {
  const t = T[locale]
  const lines: string[] = ['# AhoyBoat', '', `> ${t.summary}`, '', t.notesTitle, '']
  for (const n of t.notes(false)) lines.push(`- ${n}`)
  lines.push('', `## ${t.apiTitle}`, '', t.apiIntro, '', ...t.api, '')
  lines.push(`## ${t.mcpTitle}`, '', t.mcpIntro, '', ...t.mcp, '')
  lines.push(...linkSections(locale, data))
  lines.push('', `## ${t.optionalTitle}`, '', ...t.optional, '')
  return lines.join('\n')
}

/* ------------------------------------------------------------------ */
/* llms-full.txt: the same map plus the explanations an assistant needs */

const GUIDE = {
  en: [
    ['How renting a boat works', [
      `1. Find a boat: on ${url('/tekne-kiralama')} filter by place, boat type, rental type and budget, and compare listings by photos, amenities and conditions.`,
      '2. Ask the captain: "Kaptana mesaj gönder" on a listing sends a question before booking (sign-in required); replies arrive under Mesajlarım.',
      '3. Send a request: choose dates and the number of guests on the listing, add contact details, the preferred payment timing and method and an optional note, accept the terms and send. Card details are not asked at this step.',
      `4. The captain approves the request and the booking is confirmed. Listings labelled instant booking are confirmed without waiting. Requests are followed at ${url('/rezervasyonlarim')}.`,
    ]],
    ['Rental types and prices', [
      '- Rental types: hourly, daily, overnight (stay on board) and weekly. Each listing shows its own options and prices; the captain sets them.',
      '- The site total is worked out like this: daily = number of days (first and last day included) × daily price; overnight = nights × nightly price; weekly = weeks (rounded up) × weekly price; hourly = hours × hourly price; the service fee is added when there is one. If the captain sets another price, the guest has to accept it.',
      '- What is included or extra (marina fees, final cleaning, transit log, fuel and the like) is written on each listing and differs from boat to boat.',
    ]],
    ['Payment', [
      '- No payment is taken when a request is sent; payment is taken after the captain approves.',
      '- If the listing asks for a deposit (for example 20% or 50%), the deposit is paid after approval and the rest later; the guest may also choose to pay in full after approval.',
      '- Payment method preferences: credit or debit card, or bank transfer (havale/EFT). After approval AhoyBoat gets in touch for the payment step.',
    ]],
    ['Cancellation', [
      '- Each boat has the free-cancellation period its captain chose, shown on the listing. Refund percentages and deadlines are not the same on every boat: quote only what the listing says, or refer the user to the captain or support.',
      '- For sea experiences the cancellation rule is written on the experience page (for example free cancellation up to 24 or 48 hours before, non-refundable, or a special policy).',
    ]],
    ['Trust', [
      '- Listings are reviewed by the AhoyBoat team before they go live; captains upload boat documents such as the licence and insurance.',
      '- Price, inclusions, cancellation policy and boat rules are on the listing before booking.',
    ]],
    ['Boat types', [
      '- Gulet: a traditional wooden Turkish motor-sailer with cabins and a crew, the classic boat of the blue cruise (mavi yolculuk) along the Aegean and Mediterranean coast.',
      '- Sailboat: a sailing yacht, rented with a skipper for day sails or multi-day trips.',
      '- Catamaran: a twin-hull sailing or motor yacht with wide, stable decks.',
      '- Motor yacht: a powered yacht for faster trips between bays and for hourly or day charters.',
      '- RIB: a rigid inflatable boat for short, fast trips and transfers.',
      'Which types are available where changes: query the search endpoint.',
    ]],
    ['Sea experiences', [
      `- ${url('/deneyimler')} lists day boat tours, sunset tours, diving and snorkelling, water sports, fishing trips, private boat experiences, lessons and workshops.`,
      '- Experience requests go through the WhatsApp support line: the "WhatsApp ile talep gönder" button on the experience page opens a prepared message. No payment is taken at this step.',
      '- Listings labelled "Örnek deneyim" show how captains\' experiences will look; they are not real offers and cannot be booked.',
    ]],
    ['For captains and boat owners', [
      `- Captains list boats or experiences through ${url('/partner')} and manage them in the Captain panel (${CAPTAIN_APP_URL}); opening an account there is free.`,
      '- A listing needs boat details, photos and documents such as the licence and insurance; it goes live after the team reviews it.',
      '- Captains set prices, rental types and the cancellation policy, close unavailable days in the calendar and approve or decline requests (with a reason).',
      '- For commission, payouts and contracts, refer them to support.',
    ]],
  ],
  tr: [
    ['Tekne kiralama nasıl işler', [
      `1. Tekneni bul: ${url('/tekne-kiralama')} sayfasında yere, tekne tipine, kiralama türüne ve bütçeye göre filtrele; ilanları fotoğraf, imkân ve koşullarıyla karşılaştır.`,
      '2. Kaptana sor: ilandaki "Kaptana mesaj gönder" ile rezervasyondan önce soru sorulur (giriş gerekir); yanıtlar Mesajlarım sayfasına gelir.',
      '3. Talebini gönder: ilanda tarihi ve kişi sayısını seç; iletişim bilgilerini, ödeme zamanı ve yöntemi tercihini ve istersen bir not yaz; koşulları onaylayıp gönder. Kart bilgisi bu adımda istenmez.',
      `4. Kaptan talebi onaylayınca rezervasyon kesinleşir. "Anında rezervasyon" etiketli ilanlar beklemeden kesinleşir. Talepler ${url('/rezervasyonlarim')} sayfasından takip edilir.`,
    ]],
    ['Kiralama türleri ve fiyat', [
      '- Kiralama türleri: saatlik, günlük, konaklamalı (gecelik) ve haftalık. Her ilan kendi seçeneklerini ve fiyatlarını gösterir; fiyatları kaptan belirler.',
      '- Sitedeki toplam şöyle hesaplanır: günlükte gün sayısı (ilk ve son gün dahil), konaklamalıda gece sayısı, haftalıkta hafta sayısı (yukarı yuvarlanır), saatlikte saat sayısı fiyatla çarpılır; rezervasyonda seçilen ekstralar (menü, paket, varsa servis ücreti) eklenir. Kaptan farklı bir fiyat yazarsa misafirin onayı gerekir.',
      '- Fiyata dahil olanlar ve olmayanlar (liman ücreti, final temizliği, transit log, yakıt gibi) ilanda yazar ve tekneden tekneye değişir.',
    ]],
    ['Ödeme', [
      '- Talep gönderirken ödeme yapılmaz; ödeme, kaptan talebi onayladıktan sonra alınır.',
      '- İlanda ön ödeme koşulu varsa (ör. %20 ya da %50) onaydan sonra ön ödeme, kalanı daha sonra ödenir; istenirse tamamı onaydan sonra ödenebilir.',
      '- Ödeme yöntemi tercihleri: kredi ya da banka kartı veya havale/EFT. Onaydan sonra ödeme adımı için AhoyBoat iletişime geçer.',
    ]],
    ['İptal', [
      '- Her teknede ücretsiz iptal süresini kaptan seçer ve ilanda yazar. İade oranları ve süreleri her teknede aynı değildir: yalnız ilanda yazanı aktar ya da kaptana veya desteğe yönlendir.',
      '- Deneyimlerde iptal koşulu deneyim sayfasında yazar (ör. 24 ya da 48 saat önceye kadar ücretsiz iptal, iade yok ya da özel politika).',
    ]],
    ['Güven', [
      '- İlanlar yayına girmeden önce AhoyBoat ekibi tarafından incelenir; kaptanlar ruhsat ve sigorta gibi tekne belgelerini yükler.',
      '- Fiyat, fiyata dahil olanlar, iptal politikası ve tekne kuralları rezervasyondan önce ilanda yazar.',
    ]],
    ['Tekne tipleri', [
      '- Gulet: kabinli, mürettebatlı geleneksel ahşap Türk teknesi; Ege ve Akdeniz kıyısındaki mavi yolculuğun klasik teknesi.',
      '- Yelkenli: günlük ya da birkaç günlük geziler için kaptanıyla kiralanan yelkenli yat.',
      '- Katamaran: geniş ve dengeli güverteli, çift gövdeli yelkenli ya da motorlu yat.',
      '- Motoryat: koylar arasında daha hızlı geziler, saatlik ya da günlük kiralama için motorlu yat.',
      '- RIB (şişme bot): kısa, hızlı geziler ve transferler için sert gövdeli şişme bot.',
      'Hangi tipin nerede bulunduğu değişir: arama uç noktasını sorgula.',
    ]],
    ['Deniz deneyimleri', [
      `- ${url('/deneyimler')} sayfasında günlük tekne turları, gün batımı turları, dalış ve şnorkel, su sporları, balık turları, özel tekne deneyimleri, dersler ve atölyeler yer alır.`,
      '- Deneyim talepleri WhatsApp destek hattı üzerinden alınır: deneyim sayfasındaki "WhatsApp ile talep gönder" düğmesi hazır bir mesaj açar. Bu adımda ödeme yapılmaz.',
      '- "Örnek deneyim" etiketli ilanlar kaptanların deneyimlerinin nasıl görüneceğini gösterir; gerçek teklif değildir, rezervasyona kapalıdır.',
    ]],
    ['Kaptanlar ve tekne sahipleri', [
      `- Kaptanlar tekne ya da deneyimlerini ${url('/partner')} üzerinden listeler ve Kaptan Paneli\'nde (${CAPTAIN_APP_URL}) yönetir; hesap açmak ücretsizdir.`,
      '- İlan için tekne bilgileri, fotoğraflar ve ruhsat, sigorta gibi belgeler gerekir; ilan ekip incelemesinden sonra yayına girer.',
      '- Fiyatları, kiralama türlerini ve iptal politikasını kaptan belirler; müsait olmadığı günleri takvimden kapatır; talepleri onaylar ya da gerekçesiyle reddeder.',
      '- Komisyon, ödeme ve sözleşme konularında desteğe yönlendir.',
    ]],
  ],
} as const

const FAQ = {
  en: [
    ['Do I pay when I send a booking request?', 'No. Payment is taken only after the captain approves the request.'],
    ['When is my booking confirmed?', 'When the captain approves your request. Listings labelled instant booking are confirmed without waiting.'],
    ['Is the price on the site final?', 'The total is worked out from the captain\'s prices and includes the service fee, if any; the captain confirms it or sets another price, and a new price needs your consent.'],
    ['Can I talk to the captain before booking?', 'Yes, with "Kaptana mesaj gönder" on the listing after signing in.'],
    ['What happens if I cancel?', 'The free-cancellation period chosen by the captain applies and is written on the listing.'],
    ['How do I book a tour or experience?', 'From the experience page with "WhatsApp ile talep gönder"; no payment is taken at that step.'],
    ['How do I list my boat?', `Through ${url('/partner')} and the Captain panel; listings go live after review.`],
  ],
  tr: [
    ['Talep gönderirken ödeme yapar mıyım?', 'Hayır. Ödeme yalnızca kaptan talebi onayladıktan sonra alınır.'],
    ['Rezervasyonum ne zaman kesinleşir?', 'Kaptan talebini onaylayınca. "Anında rezervasyon" etiketli ilanlar beklemeden kesinleşir.'],
    ['Sitedeki fiyat kesin mi?', 'Toplam, kaptanın fiyatlarından ve seçtiğin ekstralardan hesaplanır; kaptan onaylar ya da başka bir fiyat yazar, yeni fiyat ancak sen kabul edersen geçerli olur.'],
    ['Rezervasyondan önce kaptanla konuşabilir miyim?', 'Evet, giriş yaptıktan sonra ilandaki "Kaptana mesaj gönder" ile.'],
    ['İptal edersem ne olur?', 'Kaptanın seçtiği ücretsiz iptal süresi geçerlidir ve ilanda yazar.'],
    ['Tur ya da deneyimi nasıl ayırtırım?', 'Deneyim sayfasındaki "WhatsApp ile talep gönder" ile; bu adımda ödeme alınmaz.'],
    ['Teknemi nasıl listelerim?', `${url('/partner')} ve Kaptan Paneli üzerinden; ilan inceleme sonrası yayına girer.`],
  ],
} as const

/** /llms-full.txt */
export function buildLlmsFull(locale: LlmsLocale, data: LlmsData): string {
  const t = T[locale]
  const title = locale === 'tr' ? '# AhoyBoat: yapay zekâ asistanları için ayrıntılı rehber' : '# AhoyBoat: full guide for AI assistants'
  const lines: string[] = [title, '', `> ${t.summary}`, '', t.notesTitle, '']
  for (const n of t.notes(true)) lines.push(`- ${n}`)
  for (const [heading, body] of GUIDE[locale]) lines.push('', `## ${heading}`, '', ...body)

  const withText = data.destinations.filter(d => d.intro || (d.faq && d.faq.length > 0))
  if (withText.length > 0) {
    lines.push('', `## ${locale === 'tr' ? 'Destinasyon sayfaları' : 'Destination pages'}`)
    for (const d of withText) {
      lines.push('', `### ${d.title ?? d.name}`, '', url(`/tekne-kiralama/${d.slug}`))
      if (d.intro) lines.push('', d.intro)
      for (const f of d.faq ?? []) lines.push('', `- ${f.q}`, `  ${f.a}`)
    }
  }

  lines.push('', `## ${locale === 'tr' ? 'Sık sorulanlar' : 'Frequently asked questions'}`, '')
  for (const [q, a] of FAQ[locale]) lines.push(`- ${q}`, `  ${a}`)
  lines.push('', `## ${t.apiTitle}`, '', t.apiIntro, '', ...t.api, '')
  lines.push(`## ${t.mcpTitle}`, '', t.mcpIntro, '', ...t.mcp, '')
  lines.push(...linkSections(locale, data), '')
  return lines.join('\n')
}

export function readLocale(value: string | null): LlmsLocale {
  return value?.toLowerCase().startsWith('tr') ? 'tr' : 'en'
}

/** Response headers of both files: plain text, an hour at the edge per URL (so per locale). */
export function llmsHeaders(locale: LlmsLocale): HeadersInit {
  return {
    'Content-Type': 'text/plain; charset=utf-8',
    'Content-Language': locale,
    'Cache-Control': 'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400',
  }
}
