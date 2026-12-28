'use client'

import { useLocale, useTranslations } from 'next-intl'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { ChevronDown, Search } from 'lucide-react'
import { getCountries, getCountryCallingCode, parsePhoneNumberFromString, type CountryCode } from 'libphonenumber-js'
import { INTL_LOCALE } from '@/i18n/config'
import { foldText } from '@/i18n/text'
import { countryName, limitNational, nationalText, phoneExample, type PhoneValue } from '@/lib/phone'

/** Resmî adından farklı aranan ülkeler. */
const OTHER_NAMES: Partial<Record<CountryCode, string>> = { GB: 'ingiltere england uk', US: 'amerika abd usa', NL: 'holland', AE: 'dubai' }

/** Bayraklar yalnız bu alan açılınca, ayrı parça olarak yüklenir. */
type FlagSet = Record<string, string>
let flagSet: Promise<FlagSet> | null = null
const loadFlags = () => (flagSet ??= import('country-flag-icons/string/3x2').then(m => m as unknown as FlagSet))

function Flag({ code, flags }: { code: string; flags: FlagSet | null }) {
  const svg = flags?.[code]
  if (!svg) return <span className="sh-ph-flag" aria-hidden="true" />
  // eslint-disable-next-line @next/next/no-img-element
  return <img className="sh-ph-flag" src={`data:image/svg+xml;utf8,${encodeURIComponent(svg)}`} alt="" />
}

/** Telefon numarası: solda bayraklı ülke kodu seçici, sağda o ülkenin biçimiyle numara. */
export default function PhoneInput({
  id,
  value,
  onChange,
  invalid,
  optional,
  className,
}: {
  id: string
  value: PhoneValue
  onChange: (v: PhoneValue) => void
  invalid?: boolean
  optional?: boolean
  /** Alanın kendi kutusu yoksa çerçeve sınıfı: "sh-ph--box". */
  className?: string
}) {
  const t = useTranslations('phone')
  const locale = useLocale()
  const [flags, setFlags] = useState<FlagSet | null>(null)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const listId = useId()
  const box = useRef<HTMLDivElement>(null)
  const toggle = useRef<HTMLButtonElement>(null)
  const number = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLUListElement>(null)

  useEffect(() => {
    let alive = true
    loadFlags().then(set => alive && setFlags(set), () => {})
    return () => {
      alive = false
    }
  }, [])

  // Türkiye en üstte, kalanı alfabe sırasıyla.
  const countries = useMemo(() => {
    const order = new Intl.Collator(INTL_LOCALE[locale])
    return getCountries()
      .map(code => ({ code, name: countryName(code, locale), dial: `+${getCountryCallingCode(code)}` }))
      .sort((a, b) => (a.code === 'TR' ? -1 : b.code === 'TR' ? 1 : order.compare(a.name, b.name)))
  }, [locale])

  const shown = useMemo(() => {
    // 'en' katlaması aksanları da siler: "cek" yazınca Çekya bulunur.
    const q = foldText(query, 'en')
    if (!q) return countries
    const digits = q.replace(/\D/g, '')
    return countries.filter(c => `${foldText(c.name, 'en')} ${OTHER_NAMES[c.code] ?? ''}`.includes(q) || c.code.toLowerCase() === q || (digits && c.dial.slice(1).startsWith(digits)))
  }, [countries, query])

  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
  }, [open])

  useEffect(() => {
    // Yalnız liste kayar; scrollIntoView sayfayı da oynatırdı.
    const ul = list.current
    const li = ul?.querySelector<HTMLElement>(`[data-index="${active}"]`)
    if (!ul || !li) return
    const top = li.offsetTop - ul.offsetTop
    if (top < ul.scrollTop) ul.scrollTop = top
    else if (top + li.offsetHeight > ul.scrollTop + ul.clientHeight) ul.scrollTop = top + li.offsetHeight - ul.clientHeight
  }, [active, open])

  const show = () => {
    setQuery('')
    setActive(0)
    setOpen(true)
  }

  const pick = (country: CountryCode) => {
    onChange({ country, national: limitNational(value.national, country) })
    setOpen(false)
    number.current?.focus()
  }

  /** "+44 7911…" yapıştırılır ya da tarayıcı doldurursa ülke de ona göre değişir. */
  const type = (text: string) => {
    const parsed = text.trim().startsWith('+') ? parsePhoneNumberFromString(text) : undefined
    onChange(parsed?.country && parsed.isValid() ? { country: parsed.country, national: nationalText(parsed) } : { ...value, national: limitNational(text, value.country) })
  }

  const tidy = () => {
    const parsed = parsePhoneNumberFromString(value.national, value.country)
    if (!parsed?.isValid()) return
    const next = { country: parsed.country ?? value.country, national: nationalText(parsed) }
    if (next.country !== value.country || next.national !== value.national) onChange(next)
  }

  const dial = `+${getCountryCallingCode(value.country)}`

  return (
    <div className={className ? `sh-ph ${className}` : 'sh-ph'} ref={box}>
      <button
        type="button"
        ref={toggle}
        className="sh-ph-country"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={t('country', { country: countryName(value.country, locale), dial })}
        onClick={() => (open ? setOpen(false) : show())}
      >
        <Flag code={value.country} flags={flags} />
        <span>{dial}</span>
        <ChevronDown size={16} strokeWidth={2.2} aria-hidden="true" />
      </button>
      <input
        id={id}
        ref={number}
        className="sh-ph-number"
        type="tel"
        inputMode="tel"
        autoComplete="tel-national"
        required={!optional}
        aria-invalid={invalid || undefined}
        placeholder={phoneExample(value.country)}
        maxLength={30}
        value={value.national}
        onChange={e => type(e.target.value)}
        onBlur={tidy}
      />
      {open && (
        <div className="sh-ph-pop">
          <div className="sh-ph-search">
            <Search size={18} strokeWidth={2} aria-hidden="true" />
            <input
              autoFocus
              role="combobox"
              aria-expanded
              aria-autocomplete="list"
              aria-controls={listId}
              aria-activedescendant={shown[active] ? `${listId}-${shown[active].code}` : undefined}
              aria-label={t('search')}
              placeholder={t('search')}
              autoComplete="off"
              value={query}
              onChange={e => {
                setQuery(e.target.value)
                setActive(0)
              }}
              onKeyDown={e => {
                if (e.key === 'ArrowDown') setActive(i => Math.min(i + 1, shown.length - 1))
                else if (e.key === 'ArrowUp') setActive(i => Math.max(i - 1, 0))
                else if (e.key === 'Enter') {
                  if (shown[active]) pick(shown[active].code)
                } else if (e.key === 'Escape') {
                  setOpen(false)
                  toggle.current?.focus()
                } else if (e.key === 'Tab') {
                  setOpen(false)
                  return
                } else return
                e.preventDefault()
              }}
            />
          </div>
          <ul className="sh-ph-list" role="listbox" id={listId} ref={list} aria-label={t('countries')}>
            {shown.length === 0 && <li className="is-empty">{t('none')}</li>}
            {shown.map((c, i) => (
              <li
                key={c.code}
                id={`${listId}-${c.code}`}
                data-index={i}
                role="option"
                aria-selected={c.code === value.country}
                className={i === active ? 'is-active' : undefined}
                onPointerMove={() => i !== active && setActive(i)}
                onMouseDown={e => e.preventDefault()}
                onClick={() => pick(c.code)}
              >
                <Flag code={c.code} flags={flags} />
                <b>{c.name}</b>
                <span>{c.dial}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
