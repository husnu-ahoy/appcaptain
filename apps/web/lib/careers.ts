import { SUPPORT_EMAIL } from '@/lib/contact'

/**
 * Açık pozisyonlar (/kariyer). İlan eklemek ya da kapatmak için bu listeyi düzenlemek yeter:
 * sayılar, filtreler, ilan sayfaları ve sitemap buradan gelir.
 */
export interface Job {
  slug: string
  title: string
  team: string
  location: string
  /** "Tam zamanlı" */
  type: string
  /** "Hibrit", "Uzaktan", "Ofiste" */
  workplace: string
  intro: string
  tasks: string[]
  wants: string[]
}

export const JOBS: Job[] = [
  {
    slug: 'yardim-merkezi-uzmani',
    title: 'Yardım Merkezi Uzmanı',
    team: 'Destek',
    location: 'İstanbul',
    type: 'Tam zamanlı',
    workplace: 'Hibrit',
    intro: 'Misafirlerimizin ve kaptanlarımızın ilk konuştuğu kişi olacaksın.',
    tasks: [
      'Telefon, WhatsApp ve e-postadan gelen soruları yanıtlamak',
      'Rezervasyon ve ödeme sorunlarını sonuna kadar takip etmek',
      'Sık gelen soruları ekiple paylaşıp siteyi daha anlaşılır yapmak',
    ],
    wants: ['Sakin ve anlaşılır bir iletişim dili', 'Misafir ya da müşteri desteğinde deneyim', 'Yazışacak kadar İngilizce'],
  },
  {
    slug: 'account-manager',
    title: 'Account Manager',
    team: 'İş Ortaklıkları',
    location: 'İstanbul',
    type: 'Tam zamanlı',
    workplace: 'Hibrit',
    intro: 'Kaptanların ve tekne sahiplerinin AhoyBoat’taki yol arkadaşı olacaksın.',
    tasks: [
      'Yeni kaptanlarla tanışmak ve ilk ilanlarını birlikte hazırlamak',
      'İlanların fotoğraf, fiyat ve takvim bilgilerini güncel tutmalarına yardım etmek',
      'Kaptanlardan gelen geri bildirimi ürün ekibine taşımak',
    ],
    wants: ['Satış ya da iş ortağı yönetiminde deneyim', 'Sahada ve marinada olmaktan keyif almak', 'Verdiği sözü takip eden bir çalışma düzeni'],
  },
  {
    slug: 'full-stack-developer',
    title: 'Full Stack Developer',
    team: 'Yazılım',
    location: 'Türkiye',
    type: 'Tam zamanlı',
    workplace: 'Uzaktan',
    intro: 'Tekne aramadan rezervasyona kadar misafirin ve kaptanın kullandığı her ekranda payın olacak.',
    tasks: [
      'Web sitesini ve kaptan panelini geliştirmek',
      'Arama, takvim ve rezervasyon servislerini hızlı ve güvenilir tutmak',
      'Tasarım ve destek ekipleriyle küçük, sık yayınlar yapmak',
    ],
    wants: ['TypeScript, React ve Node.js deneyimi', 'PostgreSQL ile rahat çalışmak', 'Yazdığı kodu test etme alışkanlığı'],
  },
  {
    slug: 'urun-tasarimcisi',
    title: 'Ürün Tasarımcısı',
    team: 'Tasarım',
    location: 'Türkiye',
    type: 'Tam zamanlı',
    workplace: 'Uzaktan',
    intro: 'Denize çıkmayı birkaç dokunuşa indiren ekranları tasarlayacaksın.',
    tasks: [
      'Site ve kaptan paneli için akışlar ve ekranlar tasarlamak',
      'Tasarım sistemimizi büyütmek ve tutarlı tutmak',
      'Fikirleri gerçek kullanıcılarla denemek',
    ],
    wants: ['Yayında ürünler içeren bir portfolyo', 'Figma’da ileri düzey kullanım', 'Mobil ekranı önce düşünmek'],
  },
  {
    slug: 'dijital-pazarlama-uzmani',
    title: 'Dijital Pazarlama Uzmanı',
    team: 'Pazarlama',
    location: 'İstanbul',
    type: 'Tam zamanlı',
    workplace: 'Hibrit',
    intro: 'Denizi seven insanların AhoyBoat’u bulmasını sağlayacaksın.',
    tasks: [
      'Arama ve sosyal medya kampanyalarını yönetmek',
      'Blog ve sosyal medya için içerik planlamak',
      'Sonuçları ölçüp bütçeyi doğru yere taşımak',
    ],
    wants: ['Google ve Meta reklamlarında deneyim', 'İyi Türkçe yazmak', 'Sayılarla arası iyi olmak'],
  },
]

export const jobBySlug = (slug: string) => JOBS.find(j => j.slug === slug)

/** Başvuru e-postası; iş ilanı verilmezse açık başvuru. */
export const applyHref = (job?: Job) =>
  `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(job ? `Başvuru: ${job.title}` : 'Açık başvuru')}`
