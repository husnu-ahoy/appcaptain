import Image from 'next/image'
import Link from 'next/link'

/**
 * "ahoy! güvende" kutusu — ilan, deneyim ve tekne kiralama sayfalarındaki güvence bilgisi.
 * Ad, logonun kuruluşunu izler: marka kitinin "ahoy!" pill'i + logodaki lacivertle tek kelime
 * ("ahoy! boat" → "ahoy! güvende"). Vaatler önceki metinle aynı; yeni vaat eklenmedi.
 */
export default function AhoyGuarantee({ className }: { className?: string }) {
  return (
    <div className={className ? `sh-ag ${className}` : 'sh-ag'}>
      <p className="sh-ag-mark" aria-label="ahoy! güvende">
        <Image
          className="sh-ag-pill"
          src="/brand/ahoy-mark.png"
          alt=""
          width={1244}
          height={513}
          sizes="140px"
        />
        <span className="sh-ag-word" aria-hidden="true">
          güvende
        </span>
      </p>
      <div className="sh-ag-body">
        <p className="sh-ag-title">Denize gönül rahatlığıyla açıl.</p>
        <p className="sh-ag-text">
          Doğrulanmış kaptanlar, sigortalı tekneler ve 7/24 destekle rezervasyonun baştan sona güvende.{' '}
          <Link href="/neden-ahoy">Neden Ahoy Boat?</Link>
        </p>
      </div>
    </div>
  )
}
