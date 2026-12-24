import type { Locale } from '@/i18n/config'
import en from '@/messages/profiles/en.json'
import tr from '@/messages/profiles/tr.json'

export type CaptainRegion = 'aegean' | 'mediterranean'

export interface CaptainBoat {
  id: string
  slug: string
  name: string
  type: string
  image: string
  location: string
  lengthM: number
  guests: number
  pricePerNight: number
  rating: number
}

export interface CaptainReview {
  id: string
  authorName: string
  authorAvatar: string
  /** Yıl ve ay: '2026-03' */
  date: string
  rating: number
  tripLabel: string
  text: string
}

export interface Captain {
  id: string
  slug: string
  name: string
  title: string
  avatar: string
  coverImage: string
  basePort: string
  region: CaptainRegion
  languages: string[]
  yearsExperience: number
  tripCount: number
  rating: number
  reviewCount: number
  verified: boolean
  superCaptain: boolean
  specialties: string[]
  bio: string
  license: string
  boats: CaptainBoat[]
  reviews: CaptainReview[]
}

type Texts = 'name' | 'title' | 'languages' | 'specialties' | 'bio' | 'license'
type CaptainInfo = Omit<Captain, Texts | 'slug' | 'boats' | 'reviews'> & {
  slug: keyof typeof tr.captains
  boats: Omit<CaptainBoat, 'type'>[]
  reviews: Omit<CaptainReview, 'tripLabel' | 'text'>[]
}

/** Örnek kaptanlar. Metinleri messages/profiles/ altındadır; tekneler ve yorumlar iki dosyada aynı sıradadır. */
const CAPTAINS: CaptainInfo[] = [
  {
    id: 'c1',
    slug: 'mehmet-yilmaz',
    avatar:
      'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&q=80',
    coverImage:
      'https://images.unsplash.com/photo-1544551763-46a013bb70d5?auto=format&fit=crop&w=1200&q=80',
    basePort: 'Bodrum',
    region: 'aegean',
    yearsExperience: 18,
    tripCount: 840,
    rating: 4.97,
    reviewCount: 186,
    verified: true,
    superCaptain: true,
    boats: [
      {
        id: 'b1',
        slug: 'bavaria-45-bodrum',
        name: 'Bavaria 45 Cruiser',
        image:
          'https://images.unsplash.com/photo-1567899378494-47b22a2ae96a?auto=format&fit=crop&w=800&q=80',
        location: 'Bodrum',
        lengthM: 14,
        guests: 8,
        pricePerNight: 28500,
        rating: 4.96,
      },
      {
        id: 'b2',
        slug: 'gulet-alev-bodrum',
        name: 'Gulet Alev',
        image:
          'https://images.unsplash.com/photo-1605281317010-fe5ffe798166?auto=format&fit=crop&w=800&q=80',
        location: 'Bodrum',
        lengthM: 24,
        guests: 12,
        pricePerNight: 52000,
        rating: 4.94,
      },
    ],
    reviews: [
      {
        id: 'r1',
        authorName: 'Ayşe & Can K.',
        authorAvatar:
          'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=80&q=80',
        date: '2026-03',
        rating: 5,
      },
      {
        id: 'r2',
        authorName: 'Thomas M.',
        authorAvatar:
          'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=80&q=80',
        date: '2026-02',
        rating: 5,
      },
      {
        id: 'r3',
        authorName: 'Selin D.',
        authorAvatar:
          'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?auto=format&fit=crop&w=80&q=80',
        date: '2026-01',
        rating: 5,
      },
    ],
  },
  {
    id: 'c2',
    slug: 'elif-kara',
    avatar:
      'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=200&q=80',
    coverImage:
      'https://images.unsplash.com/photo-1559494007-9f5847c49d94?auto=format&fit=crop&w=1200&q=80',
    basePort: 'Göcek',
    region: 'aegean',
    yearsExperience: 12,
    tripCount: 520,
    rating: 4.95,
    reviewCount: 124,
    verified: true,
    superCaptain: true,
    boats: [
      {
        id: 'b3',
        slug: 'lagoon-42-gocek',
        name: 'Lagoon 42',
        image:
          'https://images.unsplash.com/photo-1593351415075-3bac9f45c877?auto=format&fit=crop&w=800&q=80',
        location: 'Göcek',
        lengthM: 12,
        guests: 10,
        pricePerNight: 34800,
        rating: 4.93,
      },
      {
        id: 'b4',
        slug: 'fountaine-pajot-gocek',
        name: 'Fountaine Pajot Lucia 40',
        image:
          'https://images.unsplash.com/photo-1723037706467-18ba6d269666?auto=format&fit=crop&w=800&q=80',
        location: 'Göcek',
        lengthM: 12,
        guests: 8,
        pricePerNight: 31200,
        rating: 4.91,
      },
    ],
    reviews: [
      {
        id: 'r4',
        authorName: 'Familie Weber',
        authorAvatar:
          'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=80&q=80',
        date: '2026-03',
        rating: 5,
      },
      {
        id: 'r5',
        authorName: 'Burak A.',
        authorAvatar:
          'https://images.unsplash.com/photo-1463453091185-61582044d556?auto=format&fit=crop&w=80&q=80',
        date: '2026-02',
        rating: 5,
      },
    ],
  },
  {
    id: 'c3',
    slug: 'onur-demir',
    avatar:
      'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=200&q=80',
    coverImage:
      'https://images.unsplash.com/photo-1567899378494-47b22a2ae96a?auto=format&fit=crop&w=1200&q=80',
    basePort: 'Marmaris',
    region: 'aegean',
    yearsExperience: 15,
    tripCount: 610,
    rating: 4.92,
    reviewCount: 98,
    verified: true,
    superCaptain: false,
    boats: [
      {
        id: 'b5',
        slug: 'azimut-55-marmaris',
        name: 'Azimut 55 Fly',
        image:
          'https://images.unsplash.com/photo-1605281317010-fe5ffe798166?auto=format&fit=crop&w=800&q=80',
        location: 'Marmaris',
        lengthM: 17,
        guests: 10,
        pricePerNight: 78000,
        rating: 4.9,
      },
    ],
    reviews: [
      {
        id: 'r6',
        authorName: 'Marina L.',
        authorAvatar:
          'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=80&q=80',
        date: '2026-03',
        rating: 5,
      },
      {
        id: 'r7',
        authorName: 'Emre T.',
        authorAvatar:
          'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=80&q=80',
        date: '2026-01',
        rating: 4,
      },
    ],
  },
  {
    id: 'c4',
    slug: 'zeynep-arslan',
    avatar:
      'https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&w=200&q=80',
    coverImage:
      'https://images.unsplash.com/photo-1540946485063-a40da27545f8?auto=format&fit=crop&w=1200&q=80',
    basePort: 'Kaş',
    region: 'mediterranean',
    yearsExperience: 10,
    tripCount: 380,
    rating: 4.98,
    reviewCount: 72,
    verified: true,
    superCaptain: true,
    boats: [
      {
        id: 'b6',
        slug: 'jeanneau-349-kas',
        name: 'Jeanneau Sun Odyssey 349',
        image:
          'https://images.unsplash.com/photo-1559494007-9f5847c49d94?auto=format&fit=crop&w=800&q=80',
        location: 'Kaş',
        lengthM: 10,
        guests: 6,
        pricePerNight: 19800,
        rating: 4.97,
      },
      {
        id: 'b7',
        slug: 'beneteau-46-kas',
        name: 'Beneteau Oceanis 46',
        image:
          'https://images.unsplash.com/photo-1567899378494-47b22a2ae96a?auto=format&fit=crop&w=800&q=80',
        location: 'Kaş',
        lengthM: 14,
        guests: 8,
        pricePerNight: 26500,
        rating: 4.95,
      },
    ],
    reviews: [
      {
        id: 'r8',
        authorName: 'Özgür Y.',
        authorAvatar:
          'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=80&q=80',
        date: '2026-02',
        rating: 5,
      },
    ],
  },
  {
    id: 'c5',
    slug: 'hakan-ceylan',
    avatar:
      'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=200&q=80',
    coverImage:
      'https://images.unsplash.com/photo-1605281317010-fe5ffe798166?auto=format&fit=crop&w=1200&q=80',
    basePort: 'Fethiye',
    region: 'mediterranean',
    yearsExperience: 22,
    tripCount: 1100,
    rating: 4.96,
    reviewCount: 210,
    verified: true,
    superCaptain: true,
    boats: [
      {
        id: 'b8',
        slug: 'gulet-efe-fethiye',
        name: 'Gulet Efe',
        image:
          'https://images.unsplash.com/photo-1544551763-46a013bb70d5?auto=format&fit=crop&w=800&q=80',
        location: 'Fethiye',
        lengthM: 28,
        guests: 14,
        pricePerNight: 61000,
        rating: 4.96,
      },
      {
        id: 'b9',
        slug: 'gulet-ruzgar-fethiye',
        name: 'Gulet Rüzgar',
        image:
          'https://images.unsplash.com/photo-1593351415075-3bac9f45c877?auto=format&fit=crop&w=800&q=80',
        location: 'Fethiye',
        lengthM: 26,
        guests: 12,
        pricePerNight: 55000,
        rating: 4.94,
      },
    ],
    reviews: [
      {
        id: 'r9',
        authorName: 'Deniz & Melis',
        authorAvatar:
          'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?auto=format&fit=crop&w=80&q=80',
        date: '2026-03',
        rating: 5,
      },
      {
        id: 'r10',
        authorName: 'Klaus H.',
        authorAvatar:
          'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=80&q=80',
        date: '2025-12',
        rating: 5,
      },
    ],
  },
  {
    id: 'c6',
    slug: 'seda-nur',
    avatar:
      'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?auto=format&fit=crop&w=200&q=80',
    coverImage:
      'https://images.unsplash.com/photo-1559494007-9f5847c49d94?auto=format&fit=crop&w=1200&q=80',
    basePort: 'Çeşme',
    region: 'aegean',
    yearsExperience: 8,
    tripCount: 290,
    rating: 4.89,
    reviewCount: 56,
    verified: true,
    superCaptain: false,
    boats: [
      {
        id: 'b10',
        slug: 'axopar-37-cesme',
        name: 'Axopar 37 Sun-Top',
        image:
          'https://images.unsplash.com/photo-1723037706467-18ba6d269666?auto=format&fit=crop&w=800&q=80',
        location: 'Çeşme',
        lengthM: 11,
        guests: 8,
        pricePerNight: 22000,
        rating: 4.88,
      },
    ],
    reviews: [
      {
        id: 'r11',
        authorName: 'Pınar K.',
        authorAvatar:
          'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=80&q=80',
        date: '2026-03',
        rating: 5,
      },
    ],
  },
]

const TEXTS = { tr, en: en as typeof tr }

export const captains = (locale: Locale): Captain[] =>
  CAPTAINS.map(c => {
    const { boatTypes, reviews, ...text } = TEXTS[locale].captains[c.slug]
    return {
      ...c,
      ...text,
      boats: c.boats.map((b, i) => ({ ...b, type: boatTypes[i]! })),
      reviews: c.reviews.map((r, i) => ({ ...r, ...reviews[i]! })),
    }
  })

export const CAPTAIN_SLUGS: readonly string[] = CAPTAINS.map(c => c.slug)
