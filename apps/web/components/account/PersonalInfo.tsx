'use client'

import { useLocale, useTranslations } from 'next-intl'
import { useState, type FormEvent } from 'react'
import { MessageSquareText, UserRoundCheck } from 'lucide-react'
import { useSessionUser } from '@/lib/favorites'
import {
  AccountError,
  SUPPORT,
  fullName,
  readProfile,
  refreshSessionQuietly,
  saveMetadata,
} from '@/lib/account'
import PhoneInput from '@/components/sh/PhoneInput'
import { countryName, internationalPhone, phoneFromStored } from '@/lib/phone'
import SettingsRow, { Unset, useFlash } from './SettingsRow'

const clean = (s: string) => s.trim().replace(/\s+/g, ' ')

export default function PersonalInfo() {
  const t = useTranslations('account')
  const { user } = useSessionUser()
  const [editing, setEditing] = useState<string | null>(null)
  const flash = useFlash()
  if (!user) return null

  const profile = readProfile(user)
  const name = fullName(user)
  const saved = (message: string) => {
    setEditing(null)
    flash.show(message)
  }

  return (
    <>
      <header className="sh-set-head">
        <h2>{t('personal.title')}</h2>
        {flash.node}
      </header>

      <div className="sh-set-cols">
        <div className="sh-set-rows">
          <SettingsRow
            id="name"
            label={t('personal.name')}
            value={name || <Unset />}
            action={t(name ? 'edit' : 'add')}
            editing={editing}
            onEdit={setEditing}
            description={t('personal.nameText')}
          >
            <NameForm firstName={profile.firstName} lastName={profile.lastName} onSaved={() => saved(t('personal.nameSaved'))} />
          </SettingsRow>

          <SettingsRow
            id="email"
            label={t('personal.email')}
            value={user.email ?? <Unset />}
            editing={editing}
            onEdit={setEditing}
            hint={t.rich('personal.emailHint', {
              a: text => (
                <a href={SUPPORT.whatsapp.href} target="_blank" rel="noopener noreferrer">
                  {text}
                </a>
              ),
            })}
          />

          <SettingsRow
            id="phone"
            label={t('personal.phone')}
            value={profile.phone || <Unset />}
            action={t(profile.phone ? 'edit' : 'add')}
            editing={editing}
            onEdit={setEditing}
            description={t('personal.phoneText')}
          >
            <PhoneForm
              initial={profile.phone}
              onSaved={removed => saved(t(removed ? 'personal.phoneRemoved' : 'personal.phoneSaved'))}
            />
          </SettingsRow>
        </div>

        <aside className="sh-set-aside">
          <div className="sh-set-info">
            <div>
              <UserRoundCheck size={30} strokeWidth={1.4} aria-hidden="true" />
              <h3>{t('personal.whyTitle')}</h3>
              <p>{t('personal.whyText')}</p>
            </div>
            <div>
              <MessageSquareText size={30} strokeWidth={1.4} aria-hidden="true" />
              <h3>{t('personal.seesTitle')}</h3>
              <p>{t('personal.seesText')}</p>
            </div>
          </div>
        </aside>
      </div>
    </>
  )
}

function NameForm({ firstName, lastName, onSaved }: { firstName: string; lastName: string; onSaved: () => void }) {
  const t = useTranslations('account')
  const [first, setFirst] = useState(firstName)
  const [last, setLast] = useState(lastName)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const f = clean(first)
    const l = clean(last)
    if (!f) return setError(t('personal.nameMissing'))
    setSaving(true)
    setError(null)
    try {
      await saveMetadata({ first_name: f, last_name: l || null, full_name: `${f} ${l}`.trim() })
      await refreshSessionQuietly()
      onSaved()
    } catch (err) {
      setError(t(`errors.${err instanceof AccountError ? err.key : 'failed'}`))
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate>
      <div className="sh-set-fields sh-set-fields--2">
        <label className="sh-set-field">
          <small>{t('personal.firstName')}</small>
          <input value={first} onChange={e => setFirst(e.target.value)} maxLength={60} autoComplete="given-name" autoFocus />
        </label>
        <label className="sh-set-field">
          <small>{t('personal.lastName')}</small>
          <input value={last} onChange={e => setLast(e.target.value)} maxLength={60} autoComplete="family-name" />
        </label>
      </div>
      {error && (
        <p className="sh-auth-error sh-set-error" role="alert">
          {error}
        </p>
      )}
      <div className="sh-set-actions">
        <button type="submit" className="sh-set-save" disabled={saving}>
          {t(saving ? 'saving' : 'save')}
        </button>
      </div>
    </form>
  )
}

function PhoneForm({ initial, onSaved }: { initial: string; onSaved: (removed: boolean) => void }) {
  const t = useTranslations('account')
  const phoneT = useTranslations('phone')
  const locale = useLocale()
  const [value, setValue] = useState(() => phoneFromStored(initial))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const save = async (phone: string | null) => {
    setSaving(true)
    setError(null)
    try {
      await saveMetadata({ phone })
      onSaved(phone === null)
    } catch (err) {
      setError(t(`errors.${err instanceof AccountError ? err.key : 'failed'}`))
    } finally {
      setSaving(false)
    }
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const phone = internationalPhone(value)
    if (!phone) return setError(phoneT('invalid', { country: countryName(value.country, locale) }))
    void save(phone)
  }

  return (
    <form onSubmit={submit} noValidate>
      <div className="sh-set-phone">
        <label htmlFor="account-phone">{t('personal.phone')}</label>
        <PhoneInput id="account-phone" className="sh-ph--box" value={value} invalid={!!error} onChange={setValue} />
      </div>
      {error && (
        <p className="sh-auth-error sh-set-error" role="alert">
          {error}
        </p>
      )}
      <div className="sh-set-actions">
        <button type="submit" className="sh-set-save" disabled={saving}>
          {t(saving ? 'saving' : 'save')}
        </button>
        {initial && (
          <button type="button" className="sh-set-textbtn" onClick={() => void save(null)} disabled={saving}>
            {t('personal.removePhone')}
          </button>
        )}
      </div>
    </form>
  )
}
