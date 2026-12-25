import Image from 'next/image'

/** Fotoğraf + numaralı satırlar: /tekne-sahipleri ve /tanitim-ortagi sayfalarının "nasıl" bölümü. Telefonda fotoğraf gizlenir. */
export default function PartnerHow({ title, steps, photo, id }: { title: string; steps: { title: string; text: string }[]; photo: string; id?: string }) {
  return (
    <section className="sh-container sh-to-how" id={id} aria-label={title}>
      <div className="sh-to-how-photo">
        <Image src={photo} alt="" fill sizes="(max-width: 860px) 1px, 560px" />
      </div>
      <div>
        <h2 className="sh-to-h2">{title}</h2>
        <ol>
          {steps.map((s, i) => (
            <li key={s.title}>
              <span aria-hidden="true">{i + 1}</span>
              <h3>{s.title}</h3>
              <p>{s.text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
