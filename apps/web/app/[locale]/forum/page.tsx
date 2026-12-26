import type { Metadata } from 'next'
import Image from 'next/image'
import Link from '@/i18n/Link'
import { ChatBubble, FileCheck, ShieldCheck, Smile, Tag } from '@/components/icons/ahoyIcons'
import ForumBoard from '@/components/forum/ForumBoard'
import DolphinMascot from '@/components/sh/DolphinMascot'
import { getForumCategories, getForumThreads } from '@/lib/forumData'

export const metadata: Metadata = {
  title: 'Denizci Forumu — AhoyBoat',
  description: 'Denizle yeni tanışanlardan kaptanlara, denizi seven herkesin soru sorduğu ve bildiğini paylaştığı AhoyBoat topluluğu.',
}

const RULES = [
  { icon: Smile, text: 'Saygılı ve yapıcı bir dil kullan.' },
  { icon: ShieldCheck, text: 'Telefon, adres gibi kişisel bilgileri paylaşma.' },
  { icon: Tag, text: 'Ticari paylaşımları ilgili kategoriye ekle.' },
  { icon: ChatBubble, text: 'Yeni konu açmadan önce benzer konulara göz at.' },
  { icon: FileCheck, text: 'Fotoğraf ve videolarda telif haklarına dikkat et.' },
]

export default function ForumPage() {
  const categories = getForumCategories().map(({ id, title, description }) => ({ id, title, description }))
  const threads = getForumThreads()
    .map(({ id, categoryId, categoryLabel, title, excerpt, isPinned, author }) => ({
      id,
      categoryId,
      categoryLabel,
      title,
      excerpt,
      isPinned,
      author: { name: author.name, location: author.location },
    }))
    .sort((a, b) => Number(b.isPinned) - Number(a.isPinned))

  return (
    <div className="sh-fm">
      <div className="sh-fm-col">
        <header className="sh-fm-head">
          <div>
            <h1>Denizci Forumu</h1>
            <p>İster ilk kez denize açılacak ol ister yıllardır dümende: sorunu sor, bildiğini anlat, aynı merakı paylaşan insanlarla buluş.</p>
          </div>
          <div className="sh-fm-photos">
            <span>
              <Image src="/pages/hakkimizda/guverte.webp" alt="Yelkenlinin güvertesinde yan yana oturup denizi izleyen arkadaşlar" fill sizes="(max-width: 860px) 66vw, 470px" priority />
            </span>
            <span>
              <Image src="/rotalar/gocek-koylari-1.webp" alt="Göcek'te turkuaz suda demirli yelkenli, havadan" fill sizes="(max-width: 860px) 33vw, 230px" priority />
            </span>
            <span>
              <Image src="/deneyimler/ornek/aksam-sofrasi.webp" alt="Gün batımında teknede kurulmuş akşam sofrası" fill sizes="(max-width: 860px) 33vw, 230px" priority />
            </span>
          </div>
        </header>

        <ForumBoard
          categories={categories}
          threads={threads}
          guide={
            <>
              <DolphinMascot mood="help" className="sh-fm-dolphin" />
              <h3>Yeni mi başlıyorsun?</h3>
              <p>Deniz Rehberi iyi bir ilk durak.</p>
              <Link href="/blog" className="sh-btn sh-btn--white">
                Rehbere göz at
              </Link>
            </>
          }
        />

        <section className="sh-fm-rules" aria-labelledby="fm-rules">
          <h2 id="fm-rules">Forum kuralları</h2>
          <ul>
            {RULES.map(({ icon: Icon, text }) => (
              <li key={text}>
                <Icon size={26} />
                {text}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  )
}
