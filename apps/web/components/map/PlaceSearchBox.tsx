'use client'

import { useTranslations } from 'next-intl'
import { useEffect, useId, useRef, useState } from 'react'
import { Loader2, MapPin, X } from 'lucide-react'
import { isSpecificSpot, usePlaceAutocomplete, type PlaceSuggestion } from '@ahoy/ui/places'
import { bboxAround, widenBBox, type GeoArea } from '@/lib/geoArea'

interface Props {
  area: GeoArea | null
  onPick: (area: GeoArea) => void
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

/**
 * Place search for boat search (Google Places API (New)): neighbourhoods, districts,
 * cities and marinas in Türkiye. Must render inside <MapsProvider>.
 * A picked place becomes a map area: a marina gets 10 km around it, an area at least 12 km.
 */
export default function PlaceSearchBox({ area, onPick, onClear, placeholder, label }: Props) {
  const t = useTranslations('rental')
  const [query, setQuery] = useState(area?.label ?? '')
  const [open, setOpen] = useState(false)
  const [highlight, setHighlight] = useState(0)
  const [resolving, setResolving] = useState(false)
  const { suggestions, loading, error, resolve } = usePlaceAutocomplete(open ? query : '')
  const listId = useId()
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    setQuery(area?.label ?? '')
  }, [area?.label])

  useEffect(() => {
    setHighlight(0)
  }, [suggestions])

  async function choose(s: PlaceSuggestion) {
    setOpen(false)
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
    if (e.key === 'ArrowDown' && suggestions.length) {
      e.preventDefault()
      setOpen(true)
      setHighlight(h => (h + 1) % suggestions.length)
    } else if (e.key === 'ArrowUp' && suggestions.length) {
      e.preventDefault()
      setHighlight(h => (h - 1 + suggestions.length) % suggestions.length)
    } else if (e.key === 'Enter') {
      const s = suggestions[highlight]
      if (open && s) {
        e.preventDefault()
        void choose(s)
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
          aria-activedescendant={showList && suggestions[highlight] ? `${listId}-${highlight}` : undefined}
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
          {loading && suggestions.length === 0 && <li className="sh-plc-note">{t('searching')}</li>}
          {!loading && !error && suggestions.length === 0 && <li className="sh-plc-note">{t('placeSearch.none')}</li>}
          {error && <li className="sh-plc-note">{t('placeSearch.error')}</li>}
          {suggestions.map((s, i) => (
            <li
              key={s.placeId}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === highlight}
              className={`sh-plc-item${i === highlight ? ' is-hl' : ''}`}
              onMouseEnter={() => setHighlight(i)}
              onClick={() => void choose(s)}
            >
              <MapPin size={15} aria-hidden="true" />
              <span>
                <b>{s.primaryText}</b>
                {s.secondaryText && <small>{s.secondaryText}</small>}
              </span>
            </li>
          ))}
          {suggestions.length > 0 && <li className="sh-plc-attr" aria-hidden="true">Google Maps</li>}
        </ul>
      )}
    </div>
  )
}
