import { getExampleNumber, parsePhoneNumberFromString, validatePhoneNumberLength, type CountryCode, type PhoneNumber } from 'libphonenumber-js'
import examples from 'libphonenumber-js/mobile/examples'
import { TR_PHONE_DIGITS } from '@ahoy/shared'
import { INTL_LOCALE, type Locale } from '@/i18n/config'

/** Telefon: seçilen ülke ve ülke kodu olmadan yazılan numara. Yalnız biçim denetlenir, SMS gönderilmez. */
export interface PhoneValue {
  country: CountryCode
  national: string
}

/** Kutudaki yazılış. Türkiye'de başa 0 konmaz: +90 yanında yazar, numara 10 hanedir. */
export function nationalText(phone: PhoneNumber): string {
  return phone.countryCallingCode === '90' ? phone.formatNational().replace(/^0/, '') : phone.formatNational()
}

/** Yazılanı ülkenin numara uzunluğunda keser: Türkiye'de 10 hane, ötekilerde o ülkenin en uzun numarası. */
export function limitNational(text: string, country: CountryCode): string {
  let out = text.replace(/[^\d\s()/-]/g, '')
  if (country === 'TR') {
    const digits = out.replace(/\D/g, '').replace(/^(00)?90(?=\d{10})/, '').replace(/^0+/, '').slice(0, TR_PHONE_DIGITS)
    if (digits.length < TR_PHONE_DIGITS && !/^[\s(]*0/.test(out)) return out
    return digits.replace(/^(\d{3})(\d{3})(\d{2})(\d{2})$/, '$1 $2 $3 $4')
  }
  while (out && validatePhoneNumberLength(out, country) === 'TOO_LONG') out = out.replace(/\d\D*$/, '')
  return out
}

/** Hesaptaki kayıtlı numara → seçici değeri; boşsa Türkiye. */
export function phoneFromStored(stored: string): PhoneValue {
  const parsed = parsePhoneNumberFromString(stored, 'TR')
  return parsed?.country ? { country: parsed.country, national: nationalText(parsed) } : { country: 'TR', national: stored.trim() }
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
