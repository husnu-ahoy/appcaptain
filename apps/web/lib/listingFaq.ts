import {
  ApprovalType,
  FUEL_INCLUDED_NOTE,
  ISTANBUL_CONDITIONS,
  ISTANBUL_PAYMENT_METHOD_LABELS,
  ISTANBUL_SHORE_LABELS,
  getIstanbulHarbour,
  isIstanbulBoat,
  readIstanbulProfile,
  toBoatDetailViewModel,
  slugifyDestination,
  type SerializedBoatDTO,
} from '@ahoy/shared'
import { cleanText, listingModelLabel, prettyValue } from '@/lib/boatFormat'

/**
 * "Sıkça sorulan sorular" at the bottom of a listing. İstanbul boats get hourly,
 * Bosphorus questions; Aegean and Mediterranean boats get day trips, overnight stays
 * and the transit log. Answers use the listing's own facts (minimum time, hours, guests,
 * fuel, payment, cancellation) where the captain gave them, and otherwise point to the
 * section of the page that has them. Never prices, counts or promises the site cannot keep.
 */

export interface FaqItem {
  q: string
  a: string
}

export type FaqRegion = 'istanbul' | 'coastal'

type Rules = Record<string, unknown>

/** İstanbul: the boat was listed in the İstanbul flow, or it lies in or is registered in İstanbul. */
export function faqRegion(boat: SerializedBoatDTO, destinationSlugs: string[] = []): FaqRegion {
  const rules = boat.structuredRules as Rules | null
  if (isIstanbulBoat(rules)) return 'istanbul'
  if (destinationSlugs.includes('istanbul')) return 'istanbul'
  const city = boat.features.find(f => f.key === 'city')?.value
  return city && slugifyDestination(city) === 'istanbul' ? 'istanbul' : 'coastal'
}

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '')
const sentence = (s: string) => (s ? s.replace(/[.!?]*$/, '.') : '')
const join = (...parts: Array<string | false | null | undefined>) => parts.filter(Boolean).join(' ')

function facts(boat: SerializedBoatDTO) {
  const rules = (boat.structuredRules ?? {}) as Rules
  const model = toBoatDetailViewModel(boat)
  const feature = (key: string) => boat.features.find(f => f.key === key)?.value?.trim() || null
  const count = (key: string) => {
    const n = Number(feature(key))
    return Number.isFinite(n) && n > 0 ? Math.round(n) : null
  }
  const fuelKnown = model.contactForFuelCost || !!model.fuelCostNote
  const fuel = model.contactForFuelCost
    ? 'Yakıt ücreti rotana göre değişir; tutarı kaptanla netleştirirsin.'
    : model.fuelCostNote === FUEL_INCLUDED_NOTE
      ? 'Bu ilanda yakıt fiyata dahil.'
      : model.fuelCostNote
        ? `Yakıt fiyata dahil değil; kaptanın belirttiği tüketim: ${cleanText(model.fuelCostNote)}.`
        : 'Yakıtın fiyata dahil olup olmadığı ilanın Ücret ve koşullar bölümünde yazar.'
  const deposit = str(rules.deposit_type_payment_before)
  return {
    rules,
    model,
    capacity: count('capacity'),
    berths: count('maximum_sleeps_berths'),
    cabins: count('number_of_cabins_for_customer_without_crew'),
    crew: count('number_of_crew_members'),
    minDuration: str(rules.min_rental_duration),
    weeklyDay: str(rules.weekly_check_in_out_day),
    fuel,
    fuelKnown,
    deposit,
    instant: boat.approvalType === ApprovalType.INSTANT,
    cancellation: model.cancellationLabel,
    cancellationText: model.cancellationText ?? null,
    models: boat.listingModels.map(m => listingModelLabel(m.key, m.label)),
    bareboat: boat.listingModels.some(m => m.key === 'bareboat'),
    place: cleanText(model.location?.marina || model.location?.city || ''),
    city: cleanText(model.location?.city || ''),
  }
}

type Facts = ReturnType<typeof facts>

const REQUEST =
  'Tarihini seçip rezervasyon talebini gönderirsin; bu adımda ödeme alınmaz, kart bilgisi de istenmez.'

function approvalLine(f: Facts) {
  return f.instant
    ? 'Bu ilanda anında onay var: talebin hemen onaylanır ve ödeme adımına geçersin.'
    : 'Kaptan talebini onayladığında ödeme adımına geçersin.'
}

function cancellationLine(f: Facts) {
  if (f.cancellation && f.cancellationText) return `Bu ilanda “${f.cancellation}” koşulu geçerli: ${f.cancellationText}`
  return f.cancellation
    ? `Bu ilanda “${f.cancellation}” koşulu geçerli; ayrıntılar ilanın Ücret ve koşullar bölümünde yazar.`
    : 'İptal koşulunu kaptan belirler ve ilanın Ücret ve koşullar bölümünde yazar.'
}

const ASK =
  'Giriş yaptıktan sonra “Kaptana mesaj gönder” ile rotanı, biniş noktasını ya da özel isteklerini sorabilirsin; yanıtlar Mesajlarım bölümüne gelir.'

/* ------------------------------------------------------------------ */
/* İstanbul: saatlik, Boğaz                                            */
/* ------------------------------------------------------------------ */

function istanbulFaq(f: Facts): FaqItem[] {
  const profile = readIstanbulProfile(f.rules)
  const harbour = profile.ports?.[0] ? getIstanbulHarbour(profile.ports[0]) : undefined
  const schedule = profile.schedule
  const minHours = schedule?.minHours ?? null
  const conditions = profile.conditions ?? {}
  const conditionLine = (key: string) => {
    const answer = conditions[key]
    const line = answer ? ISTANBUL_CONDITIONS.find(c => c.key === key)?.lines[answer] : undefined
    return line ? sentence(line) : ''
  }
  const menus = profile.menus?.length ?? 0
  const packages = profile.packages?.length ?? 0
  const methods = (profile.payment?.remainingMethods ?? []).map(m => ISTANBUL_PAYMENT_METHOD_LABELS[m].toLocaleLowerCase('tr'))
  const dining = profile.capacity?.dining ?? null

  const foodLines = join(conditionLine('outside_food'), conditionLine('alcohol'), conditionLine('outside_alcohol'), conditionLine('barbecue'))

  return [
    {
      q: 'Boğaz turu için tekneyi en az kaç saat kiralayabilirim?',
      a: join(
        minHours
          ? `Bu teknede en kısa kiralama ${minHours} saat${schedule?.specialDayMinHours ? `; yılbaşı, bayram gibi özel günlerde ${schedule.specialDayMinHours} saat` : ''}.`
          : f.minDuration
            ? `Bu teknede en kısa kiralama: ${cleanText(f.minDuration)}.`
            : 'İstanbul’daki tekneler saatlik kiralanır; en kısa süreyi kaptan belirler ve ilanın Ücret ve koşullar bölümünde yazar.',
        'Ortaköy, Bebek, Rumeli Hisarı ve Kız Kulesi önünden geçen klasik bir Boğaz turu genelde 2 saat sürer; yemekli bir akşam ya da gün batımı turu için 3–4 saat ayırmak daha rahattır.',
      ),
    },
    {
      q: 'Tekneye nereden biniyoruz?',
      a: join(
        harbour
          ? `Tekne ${harbour.name} iskelesinden kalkar (${ISTANBUL_SHORE_LABELS[harbour.shore]}).`
          : f.place
            ? `Tekne ${f.place} çevresinden kalkar; yeri ilanın Konum bölümünde haritada görebilirsin.`
            : 'Kalkış yeri ilanın Konum bölümünde haritada gösterilir.',
        'Kesin biniş noktasını ve saatini kaptan, talebini onayladıktan sonra mesajla iletir. Başka bir iskeleden binmek istersen kaptana sorabilirsin.',
      ),
    },
    {
      q: 'Boğaz’da hangi rotayı izleyeceğiz?',
      a: 'Rotayı süreye ve havaya göre kaptanla birlikte belirlersin. Kısa turlarda iki yakadaki yalılar, Ortaköy Camii, Rumeli Hisarı ve Kız Kulesi önü gezilir; daha uzun turlarda Boğaz’ın Karadeniz’e açılan ağzına ya da Adalar’a kadar gidilebilir. Görmek istediğin yerleri rezervasyon talebindeki nota yazabilirsin.',
    },
    {
      q: 'Turu günün hangi saatlerinde yapabilirim?',
      a: join(
        schedule
          ? `Bu tekne ${schedule.startTime}–${schedule.endTime} saatleri arasında çalışır; turun başlangıç ve bitiş saatini rezervasyon sırasında sen seçersin.`
          : 'Saatlik kiralamada turun başlangıç ve bitiş saatini rezervasyon sırasında sen seçersin.',
        'Yaz akşamları gün batımı ve akşam yemeği turları için en güzel zamandır; kış aylarında gündüz turları daha rahat geçer.',
      ),
    },
    {
      q: 'Kaç kişi binebiliriz? Çocuklar da sayıya dahil mi?',
      a: join(
        f.capacity ? `Bu tekne en fazla ${f.capacity} misafir alır${dining ? `; masada en fazla ${dining} kişi yemek yiyebilir` : ''}.` : 'Teknenin alabileceği en fazla misafir sayısı ilanın üst kısmında yazar.',
        'Bebekler ve çocuklar da kişi sayısına dahildir; güvenlik nedeniyle teknenin kapasitesi aşılamaz.',
      ),
    },
    {
      q: 'Doğum günü ya da evlilik teklifi gibi bir organizasyon yapabilir miyim?',
      a: join(
        packages > 0 ? `Kaptanın hazırladığı ${packages === 1 ? 'paket' : 'paketler'} rezervasyon sırasında seçilebilir.` : '',
        'Süsleme, pasta, müzik ya da fotoğrafçı gibi isteklerini kaptana mesajla iletebilirsin; ücretli hizmetlerin tutarını kaptan bildirir.',
      ),
    },
    {
      q: 'Yiyecek ve içecek getirebilir miyim?',
      a: join(
        foodLines || 'Yiyecek, içecek ve alkol kuralları ilanın Tekne kuralları bölümünde yazar.',
        menus > 0 ? `Kaptanın sunduğu ${menus === 1 ? 'menü' : 'menüler'} rezervasyon sırasında seçilebilir; tutarı toplam fiyata eklenir.` : '',
      ),
    },
    {
      q: 'Fiyata neler dahil?',
      a: join(
        'Fiyata dahil olanlar ve ekstralar ilanın Ücret ve koşullar bölümünde tek tek yazar.',
        f.fuelKnown && f.fuel,
        profile.pricing?.serviceFee && (profile.pricing.serviceFee.charged ? 'Bu teknede ayrıca servis ücreti alınır.' : 'Bu teknede servis ücreti alınmaz.'),
        menus + packages > 0 || (profile.extras?.length ?? 0) > 0
          ? 'Menüler, paketler ve ek hizmetler ayrıca ücretlendirilir; seçtiklerin rezervasyon özetinde toplam tutara eklenir.'
          : '',
      ),
    },
    {
      q: 'Ödemeyi nasıl ve ne zaman yapıyorum?',
      a: join(
        REQUEST,
        approvalLine(f),
        f.deposit === 'percent_20'
          ? `Bu ilanda tutarın %20’si onaydan sonra AhoyBoat üzerinden, kalan %80’i teknede kaptana ödenir${methods.length ? ` (${methods.join(', ')})` : ''}.`
          : f.deposit === 'full'
            ? 'Bu ilanda tutarın tamamı onaydan sonra AhoyBoat üzerinden ödenir; teknede ödeme yapılmaz.'
            : '',
      ),
    },
    {
      q: 'Rezervasyonu iptal edersem ya da hava bozarsa ne olur?',
      a: join(
        cancellationLine(f),
        'Rüzgâr ya da yağmur yüzünden tur yapılamazsa kaptanla yeni bir gün ya da saat belirleyebilirsin; anlaşamazsanız AhoyBoat destek ekibine yazabilirsin.',
      ),
    },
    {
      q: 'Teknedeyken süreyi uzatabilir miyim?',
      a: 'Teknenin sonraki saatleri boşsa kaptanla anlaşarak süreyi uzatabilirsin. Ek sürenin ücretini kaptanla netleştirirsin.',
    },
    {
      q: 'Rezervasyondan önce kaptanla konuşabilir miyim?',
      a: `Evet. ${ASK}`,
    },
  ]
}

/* ------------------------------------------------------------------ */
/* Ege ve Akdeniz: günlük tur, konaklama, transit log                  */
/* ------------------------------------------------------------------ */

function coastalFaq(boat: SerializedBoatDTO, f: Facts): FaqItem[] {
  const transit =
    f.rules.transit_log_included === true
      ? 'Bu ilanda transit log fiyata dahil.'
      : f.rules.transit_log_not_included === true
        ? 'Bu ilanda transit log fiyata dahil değil; tutarını kaptanla netleştirirsin.'
        : 'Bu ilanda fiyata dahil olup olmadığı Ücret ve koşullar bölümünde yazar.'
  const checkIn = cleanText(boat.checkInNotes ?? '')
  const checkOut = cleanText(boat.checkOutNotes ?? '')
  const notes = checkIn.length > 0 && checkIn.length <= 160 && checkOut.length <= 160
  const weeklyDay = f.weeklyDay ? prettyValue(f.weeklyDay) : ''
  const where = f.city || f.place || 'Kalkış limanından'
  const extras = boat.extras.slice(0, 2).map(e => cleanText(e.name)).filter(Boolean)

  return [
    {
      q: 'Günlük tur mu, konaklamalı kiralama mı seçmeliyim?',
      a: join(
        'Günlük turda sabah limandan çıkar, koylarda yüzerek günü denizde geçirir, akşamüstü dönersin. Konaklamalı kiralamada geceleri teknede, sakin bir koyda ya da limanda geçirirsin.',
        f.models.length > 0 ? `Bu teknenin seçenekleri: ${f.models.join(', ')}.` : '',
      ),
    },
    {
      q: 'Transit log nedir, fiyata dahil mi?',
      a: join(
        'Transit log, teknenin seyir bilgilerinin ve teknedeki kişilerin liman başkanlığına bildirildiği resmi seyir belgesidir. Kiralamalarda çoğunlukla kiralama başına bir kez ödenen bir masraf olarak karşına çıkar.',
        transit,
      ),
    },
    {
      q: 'Konaklamalı kiralamada biniş ve ayrılış saatleri nedir?',
      a: join(
        notes ? `Kaptanın notu: biniş ${sentence(checkIn).replace(/\.$/, '')}${checkOut ? `; ayrılış ${sentence(checkOut).replace(/\.$/, '')}` : ''}.` : '',
        weeklyDay ? `Haftalık kiralamalarda teslim günü: ${weeklyDay}.` : '',
        'Biniş genellikle öğleden sonra, ayrılış son gün sabah olur; kesin saatleri kaptan, talebini onayladıktan sonra iletir.',
      ),
    },
    {
      q: 'Kaç kişi konaklayabilir? Gündüz kapasitesiyle aynı mı?',
      a: join(
        f.capacity ? `Bu tekne gündüz en fazla ${f.capacity} misafir alır.` : '',
        f.berths
          ? `Gece ${f.cabins ? `${f.cabins} kabinde ` : ''}en fazla ${f.berths} kişi konaklayabilir.`
          : f.cabins
            ? `Teknede misafirlere ayrılmış ${f.cabins} kabin var.`
            : '',
        'Konaklama kapasitesi gündüz kapasitesinden düşük olabilir; kabin ve yatak sayıları ilanın teknik özelliklerinde yazar.',
      ),
    },
    {
      q: 'Çocuklar kapasiteye dahil mi?',
      a: 'Evet. Bebekler ve çocuklar da hem gündüz hem gece kapasitesine dahildir; güvenlik nedeniyle teknenin kapasitesi aşılamaz. Çocuk can yeleği gibi ihtiyaçlarını kaptana önceden yazman iyi olur.',
    },
    {
      q: 'Yakıt fiyata dahil mi?',
      a: join(f.fuel, 'Yakıt tüketimi motorla seyredilen süreye ve rotaya göre değişir; uzun rotalarda kaptanla önceden konuşmak iyi olur.'),
    },
    {
      q: 'Rotamı nasıl planlayabilirim?',
      a: join(
        `Rotayı bölgeyi ve rüzgârı iyi bilen kaptanla birlikte belirlersin. ${where === 'Kalkış limanından' ? where : `${where} çıkışlı`} günlük turlarda yakındaki koylar gezilir; daha uzun kiralamalarda duraklar süreye göre artar.`,
        'Görmek istediğin koyları rezervasyon talebindeki nota yazabilirsin.',
      ),
    },
    {
      q: 'Minimum kiralama süresi nedir?',
      a: join(
        f.minDuration ? `Bu teknede en kısa kiralama: ${cleanText(f.minDuration)}.` : 'Kaptanın belirlediği en kısa süre ilanın Ücret ve koşullar bölümünde yazar.',
        'Günlük turlar tek gün için kiralanır; konaklamalı kiralamada en kısa süre tekneye göre değişir.',
      ),
    },
    {
      q: 'Teknede kaptan ve mürettebat var mı?',
      a: join(
        f.crew ? `Bu teknede ${f.crew} kişilik mürettebat görev yapar.` : '',
        'Kaptanlı kiralamada tekneyi kaptan kullanır, sen günün tadını çıkarırsın.',
        f.bareboat ? 'Bu tekne kaptansız da kiralanabilir; bunun için geçerli bir kaptanlık belgesi gerekir.' : '',
      ),
    },
    {
      q: 'Rezervasyon ödemesini nasıl yapabilirim?',
      a: join(
        REQUEST,
        approvalLine(f),
        f.deposit === 'percent_20' || f.deposit === 'percent_50'
          ? `Bu ilanda onaydan sonra %${f.deposit === 'percent_20' ? 20 : 50} ön ödeme yaparsın, kalanını kaptanın belirttiği zamanda ödersin; dilersen tamamını onaydan sonra ödeyebilirsin.`
          : f.deposit === 'full'
            ? 'Bu ilanda tutarın tamamı onaydan sonra ödenir.'
            : '',
      ),
    },
    {
      q: 'Ek hizmetler ve ekstralar için nasıl ödeme yaparım?',
      a: join(
        extras.length > 0
          ? `İlandaki ekstraların (ör. ${extras.join(', ')}) fiyatları Ücret ve koşullar bölümünde yazar.`
          : 'Teknenin sunduğu ekstralar ilanın Ücret ve koşullar bölümünde yazar.',
        'İstediğin ekstraları rezervasyon talebindeki nota yazabilir ya da kaptana mesajla iletebilirsin; ödemesini kaptanla netleştirirsin.',
      ),
    },
    {
      q: 'Rezervasyonu iptal edersem ya da hava bozarsa ne olur?',
      a: join(
        cancellationLine(f),
        'Rüzgâr ya da deniz seyre uygun değilse kaptan güvenliği esas alır; rotayı değiştirebilir ya da tarihi kaydırmayı önerebilir. Anlaşamazsanız AhoyBoat destek ekibine yazabilirsin.',
      ),
    },
  ]
}

export function buildListingFaq(boat: SerializedBoatDTO, region: FaqRegion): FaqItem[] {
  const f = facts(boat)
  return (region === 'istanbul' ? istanbulFaq(f) : coastalFaq(boat, f)).filter(item => item.a.trim())
}
