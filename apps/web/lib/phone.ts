import { getExampleNumber, parsePhoneNumberFromString, type CountryCode } from 'libphonenumber-js'
import examples from 'libphonenumber-js/mobile/examples'
import { INTL_LOCALE, type Locale } from '@/i18n/config'

/** Telefon: seçilen ülke ve ülke kodu olmadan yazılan numara. Yalnız biçim denetlenir, SMS gönderilmez. */
export interface PhoneValue {
  country: CountryCode
  national: string
}

/** Hesaptaki kayıtlı numara → seçici değeri; boşsa Türkiye. */
export function phoneFromStored(stored: string): PhoneValue {
  const parsed = parsePhoneNumberFromString(stored, 'TR')
  return parsed?.country ? { country: parsed.country, national: parsed.formatNational() } : { country: 'TR', national: stored.trim() }
}

/** Geçerliyse "+90 532 123 45 67" biçiminde, değilse null. */
export function internationalPhone(phone: PhoneValue): string | null {
  const parsed = parsePhoneNumberFromString(phone.national, phone.country)
  return parsed?.isValid() ? parsed.formatInternational() : null
}

/** Ülkenin örnek cep numarası; boş kutuda gösterilir. */
export function phoneExample(country: CountryCode): string | undefined {
  return country === 'TR' ? '532 123 45 67' : getExampleNumber(country, examples)?.formatNational()
}

/** "Almanya" / "Germany" */
export function countryName(code: CountryCode, locale: Locale): string {
  try {
    return new Intl.DisplayNames([INTL_LOCALE[locale]], { type: 'region' }).of(code) ?? code
  } catch {
    return code
  }
}
