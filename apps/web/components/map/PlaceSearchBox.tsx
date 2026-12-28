'use client'

import { useLocale, useTranslations } from 'next-intl'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { Anchor, Loader2, MapPin, X } from 'lucide-react'
import { isOurPlace, matchOurPlaces, toOurPlace, type OurPlace } from '@ahoy/ui/our-places'
import { HARBOUR_PLACE_TYPES, isSpecificSpot, usePlaceAutocomplete, type PlaceSuggestion } from '@ahoy/ui/places'
import { placeName } from '@/i18n/text'
import { fetchPlaces } from '@/lib/api'
import { bboxAround, widenBBox, type GeoArea } from '@/lib/geoArea'

interface Props {
  area: GeoArea | null
  onPick: (area: GeoArea) => void
  /** One of our own places: it has a page with exactly its boats. */
  onPickPlace: (slug: string) => void
  onClear: () => void
  placeholder?: string
  /** Shown above the input for screen readers and as a visible label. */
  label?: string
}

/** "Beşiktaş/İstanbul, Türkiye" → "Beşiktaş/İstanbul": the part that tells same-named places apart. */
function detailOf(secondary: string): string | undefined {
  const text = secondary.replace(/,\s*(Türkiye|Turkey)$/i, '').trim()
  return text || undefined
}

type Option = { key: string; name: string; sub: string } & ({ ours: OurPlace } | { ours?: undefined; google: PlaceSuggestion })

/**
 * Place search for boat search: first our own published places, then Google's (Places API
 * (New)) towns, neighbourhoods, marinas and islands in Türkiye. Must render inside <MapsProvider>.
 * A picked place becomes a map area: a marina gets 10 km around it, an area at least 12 km.
 */
export default function PlaceSearchBox({ area, onPick, onPickPlace, onClear, placeholder, label }: Props) {
  const t = useTranslations('rental')
  const [query, setQuery] = useState(area?.label ?? '')
  const [open, setOpen] = useState(false)
  const [highlight, setHighlight] = useState(0)
  const [resolving, setResolving] = useState(false)
  const [places, setPlaces] = useState<OurPlace[]>([])
  const locale = useLocale()
  const { suggestions, loading, error, resolve } = usePlaceAutocomplete(open ? query : '', { primaryTypes: HARBOUR_PLACE_TYPES, language: locale })
  const listId = useId()
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    setQuery(area?.label ?? '')
  }, [area?.label])

  useEffect(() => {
    let alive = true
    fetchPlaces()
      .then(items => alive && setPlaces(items.map(toOurPlace)))
      .catch(() => {}) // Google's own suggestions still work
    return () => {
      alive = false
    }
  }, [])

  const options = useMemo<Option[]>(() => {
    if (query.trim().length < 2) return []
    return [
      ...matchOurPlaces(places, query).map(p => ({ key: p.key, name: placeName(p.name, locale), sub: placeName(p.sub, locale), ours: p })),
      ...suggestions
        .filter(s => !isOurPlace(places, s.primaryText, s.secondaryText))
        .map(s => ({ key: s.placeId, name: s.primaryText, sub: s.secondaryText, google: s })),
    ]
  }, [places, query, suggestions, locale])

  useEffect(() => {
    setHighlight(0)
  }, [options])

  async function choose(o: Option) {
    setOpen(false)
    if (o.ours) {
      setQuery(o.name)
      onPickPlace(o.ours.key)
      return
    }
    const s = o.google
    setQuery(s.primaryText)
    setResolving(true)
    const place = await resolve(s)
    setResolving(false)
    if (!place) return
    const bbox = isSpecificSpot(place.types)
      ? bboxAround(place.lat, place.lng, 10)
      : place.viewport
        ? widenBBox([place.viewport.west, place.viewport.south, place.viewport.east, place.viewport.north], 12)
        : bboxAround(place.lat, place.lng, 15)
    onPick({ label: s.primaryText, detail: detailOf(s.secondaryText), bbox })
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowDown' && options.length) {
      e.preventDefault()
      setOpen(true)
      setHighlight(h => (h + 1) % options.length)
    } else if (e.key === 'ArrowUp' && options.length) {
      e.preventDefault()
      setHighlight(h => (h - 1 + options.length) % options.length)
    } else if (e.key === 'Enter') {
      const o = options[highlight]
      if (open && o) {
        e.preventDefault()
        void choose(o)
      }
    } else if (e.key === 'Escape') {
      setOpen(false)
    }
  }

  const showList = open && query.trim().length >= 2

  return (
    <div className="sh-plc">
      <label className="sh-plc-label" htmlFor={`${listId}-input`}>
        {label ?? t('placeSearch.label')}
      </label>
      <div className="sh-plc-field">
        <MapPin size={18} strokeWidth={2} aria-hidden="true" className="sh-plc-ico" />
        <input
          ref={inputRef}
          id={`${listId}-input`}
          className="sh-plc-input"
          value={query}
          placeholder={placeholder ?? t('placeSearch.placeholder')}
          autoComplete="off"
          role="combobox"
          aria-expanded={showList}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={showList && options[highlight] ? `${listId}-${highlight}` : undefined}
          onChange={e => {
            setQuery(e.target.value)
            setOpen(true)
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onKeyDown={onKeyDown}
        />
        {resolving ? (
          <Loader2 size={18} className="sh-plc-spin" aria-label={t('placeSearch.resolving')} />
        ) : query ? (
          <button
            type="button"
            className="sh-plc-clear"
            aria-label={t('placeSearch.clear')}
            onClick={() => {
              setQuery('')
              onClear()
              inputRef.current?.focus()
            }}
          >
            <X size={16} strokeWidth={2.2} />
          </button>
        ) : null}
      </div>
      {showList && (
        <ul id={listId} className="sh-plc-list" role="listbox" onMouseDown={e => e.preventDefault()}>
          {loading && options.length === 0 && <li className="sh-plc-note">{t('searching')}</li>}
          {!loading && !error && options.length === 0 && <li className="sh-plc-note">{t('placeSearch.none')}</li>}
          {error && options.length === 0 && <li className="sh-plc-note">{t('placeSearch.error')}</li>}
          {options.map((o, i) => (
            <li
              key={o.key}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === highlight}
              className={`sh-plc-item${i === highlight ? ' is-hl' : ''}`}
              onMouseEnter={() => setHighlight(i)}
              onClick={() => void choose(o)}
            >
              {o.ours ? <Anchor size={15} aria-hidden="true" /> : <MapPin size={15} aria-hidden="true" />}
              <span>
                <b>{o.name}</b>
                {o.sub && <small>{o.sub}</small>}
              </span>
            </li>
          ))}
          {options.some(o => !o.ours) && <li className="sh-plc-attr" aria-hidden="true">Google Maps</li>}
        </ul>
      )}
    </div>
  )
}
