import Image from 'next/image'

/** Bir özellik: public/pages altındaki 3D görsel (kendi modellerimiz), başlık ve kısa metin. */
export type Feature = { art: string; title: string; text: string }

/** Airbnb düzeni: ortada 3D görsel, altında başlık ve gri metin. Kurallar ahoy-pages.css'te (sh-pc-feats). */
export default function Features({ items, label, cols = 4 }: { items: Feature[]; label?: string; cols?: 3 | 4 }) {
  return (
    <ul className={`sh-pc-feats${cols === 3 ? ' sh-pc-feats--3' : ''}`} aria-label={label}>
      {items.map(({ art, title, text }) => (
        <li key={art}>
          <Image src={`/pages/${art}.webp`} alt="" width={480} height={480} sizes="176px" />
          <h3>{title}</h3>
          <p>{text}</p>
        </li>
      ))}
    </ul>
  )
}
