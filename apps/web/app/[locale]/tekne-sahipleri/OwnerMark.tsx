import type { Owner } from './data'

/** Monogram: logo dosyası olmayan tekne sahipleri için Ahoy paletinden bir ton. */
export default function OwnerMark({ owner, size = 'md' }: { owner: Pick<Owner, 'logoText' | 'logoTone'>; size?: 'md' | 'lg' }) {
  return (
    <span className={`sh-ow-mark sh-ow-mark--${owner.logoTone}${size === 'lg' ? ' sh-ow-mark--lg' : ''}`} aria-hidden="true">
      {owner.logoText}
    </span>
  )
}
