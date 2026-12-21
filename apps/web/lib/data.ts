// ============================================================
// Static data layer — ready for Sanity swap
//
// TODO: Replace each function with a Sanity GROQ query, e.g.:
//   import { client } from '@/sanity/lib/client'
//   import { groq } from 'next-sanity'
//   export async function getBoatTypes() {
//     return client.fetch(groq`*[_type == "boatType"] | order(order asc)`)
//   }
// ============================================================

import type {
  BoatType, Experience, Location,
  Testimonial,
  EcosystemFeature, TrustFeature,
} from '@/types/content'

// ── Boat Types (Kiralama browse) ──────────────────────────────
export function getBoatTypes(): BoatType[] {
  return [
    { id: 'gulet',     emoji: '🏮', name: 'Gulet',          description: 'Geniş yaşam alanlarıyla geleneksel mavi yolculuk deneyimi',    count: 58,  href: '/listing', image: 'https://images.unsplash.com/photo-1505118380757-91f5f5632de0?auto=format&fit=crop&w=500&q=80' },
    { id: 'sail',      emoji: '⛵', name: 'Yelkenli',        description: 'Rüzgar odaklı, daha doğal ve sportif seyir deneyimi',           count: 348, href: '/listing', image: 'https://images.unsplash.com/photo-1546214755-c5d22447b43b?auto=format&fit=crop&w=500&q=80' },
    { id: 'catamaran', emoji: '🚤', name: 'Katamaran',       description: 'Geniş güverte ve dengeli konfor arayanlar için ideal',          count: 92,  href: '/listing', image: 'https://images.unsplash.com/photo-1544551763-46a013bb70d5?auto=format&fit=crop&w=500&q=80' },
    { id: 'motor',     emoji: '🛥️', name: 'Motor Yat',       description: 'Hız ve konforu bir araya getiren deniz yolculuğu',              count: 214, href: '/listing', image: 'https://images.unsplash.com/photo-1567899378494-47b22a2ae96a?auto=format&fit=crop&w=500&q=80' },
    { id: 'speed',     emoji: '💨', name: 'Sürat Teknesi',   description: 'Adrenalin ve özgürlük için tasarlanmış hızlı tekne',            count: 167, href: '/listing', image: 'https://images.unsplash.com/photo-1520942702018-0862200e6873?auto=format&fit=crop&w=500&q=80' },
    { id: 'luxury',    emoji: '👑', name: 'Lüks Yat',        description: 'Beş yıldızlı hizmet ve eşsiz konforu denizde yaşayın',         count: 43,  href: '/listing', image: 'https://images.unsplash.com/photo-1569263979104-865ab7cd8d13?auto=format&fit=crop&w=500&q=80' },
    { id: 'party',     emoji: '🥳', name: 'Parti Teknesi',   description: 'Arkadaşlarla unutulmaz deniz partisi için mükemmel seçim',      count: 76,  href: '/listing', image: 'https://images.unsplash.com/photo-1678122878190-b8a567929f6d?auto=format&fit=crop&w=500&q=80' },
    { id: 'fishing',   emoji: '🎣', name: 'Balıkçı Tekne',   description: 'Sessiz koylarda balık tutmanın keyfini çıkarın',               count: 131, href: '/listing', image: 'https://images.unsplash.com/photo-1527685609591-44b0aef2400b?auto=format&fit=crop&w=500&q=80' },
    { id: 'dive',      emoji: '🤿', name: 'Dalış Teknesi',   description: 'Sualtı dünyasını keşfetmek için donanımlı tekne',              count: 49,  href: '/listing', image: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=500&q=80' },
  ]
}

// ── Experiences (Deneyim browse) ─────────────────────────────
export function getExperiences(): Experience[] {
  return [
    { id: 'sunset',   emoji: '🌅', name: 'Gün Batımı Turu',    description: 'Yelkenler altında eşsiz bir gün batımı anısı edinin',         count: 52, href: '/deneyimler', image: 'https://images.unsplash.com/photo-1622219969983-45589eae5637?auto=format&fit=crop&w=500&q=80' },
    { id: 'dive',     emoji: '🤿', name: 'Dalış Kursu',         description: 'Sualtı dünyasını profesyonel rehberlerle keşfedin',           count: 37, href: '/deneyimler', image: 'https://images.unsplash.com/photo-1576091160550-2173dba999ef?auto=format&fit=crop&w=500&q=80' },
    { id: 'islands',  emoji: '🏝️', name: 'Adalar Turu',        description: 'Saklı koyları ve el değmemiş adaları birlikte gezin',         count: 44, href: '/deneyimler', image: 'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=500&q=80' },
    { id: 'yoga',     emoji: '🧘', name: 'Yoga Workshop',       description: 'Dalgaların ritmiyle deniz üzerinde beden ve zihin dengesi',   count: 24, href: '/deneyimler', image: 'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?auto=format&fit=crop&w=500&q=80' },
    { id: 'fishing',  emoji: '🎣', name: 'Balıkçılık Dersi',    description: 'Sabah saatlerinde sessiz koyda geleneksel balıkçılık',        count: 29, href: '/deneyimler', image: 'https://images.unsplash.com/photo-1593508512255-86ab42a8e620?auto=format&fit=crop&w=500&q=80' },
    { id: 'photo',    emoji: '📸', name: 'Fotoğraf Turu',       description: 'Deniz ve doğayı rehber eşliğinde fotoğraflayın',             count: 16, href: '/deneyimler', image: 'https://images.unsplash.com/photo-1486325212027-8081e485255e?auto=format&fit=crop&w=500&q=80' },
    { id: 'chef',     emoji: '👨‍🍳', name: 'Şef ile Yemek',     description: 'Teknede şef eşliğinde taze deniz ürünleri deneyimi',         count: 11, href: '/deneyimler', image: 'https://images.unsplash.com/photo-1414235077428-338989a2e8c0?auto=format&fit=crop&w=500&q=80' },
    { id: 'ceramic',  emoji: '🏺', name: 'Seramik Workshop',    description: 'Deniz ilhamıyla el sanatlarını öğrenin ve yaratın',           count: 18, href: '/deneyimler', image: 'https://images.unsplash.com/photo-1565193566173-7a0ee3dbe261?auto=format&fit=crop&w=500&q=80' },
  ]
}

// ── Locations ────────────────────────────────────────────────
export function getRentalLocations(): Location[] {
  return [
    { id: 'bodrum',   name: 'Bodrum',   count: 128, countUnit: 'tekne',   href: '/listing', image: 'https://images.unsplash.com/photo-1559827260-dc66d52bef19?auto=format&fit=crop&w=600&q=80' },
    { id: 'marmaris', name: 'Marmaris', count: 94,  countUnit: 'tekne',   href: '/listing', image: 'https://images.unsplash.com/photo-1569263979104-865ab7cd8d13?auto=format&fit=crop&w=600&q=80' },
    { id: 'gocek',    name: 'Göcek',    count: 67,  countUnit: 'tekne',   href: '/listing', image: 'https://images.unsplash.com/photo-1505118380757-91f5f5632de0?auto=format&fit=crop&w=600&q=80' },
    { id: 'cesme',    name: 'Çeşme',    count: 54,  countUnit: 'tekne',   href: '/listing', image: 'https://images.unsplash.com/photo-1678122878190-b8a567929f6d?auto=format&fit=crop&w=600&q=80' },
  ]
}

export function getExperienceLocations(): Location[] {
  return [
    { id: 'bodrum-b', name: 'Bodrum Koyları', count: 42, countUnit: 'deneyim', href: '/listing', image: 'https://images.unsplash.com/photo-1622219969983-45589eae5637?auto=format&fit=crop&w=600&q=80' },
    { id: 'izmir',    name: 'İzmir Marina',   count: 31, countUnit: 'deneyim', href: '/listing', image: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=600&q=80' },
    { id: 'kas',      name: 'Kaş Cennet Koyu',count: 28, countUnit: 'deneyim', href: '/listing', image: 'https://images.unsplash.com/photo-1527685609591-44b0aef2400b?auto=format&fit=crop&w=600&q=80' },
    { id: 'antalya',  name: 'Antalya Sahil',  count: 19, countUnit: 'deneyim', href: '/listing', image: 'https://images.unsplash.com/photo-1544551763-46a013bb70d5?auto=format&fit=crop&w=600&q=80' },
  ]
}

// ── Ecosystem features ────────────────────────────────────────
export function getEcosystemFeatures(): EcosystemFeature[] {
  return [
    {
      id: 'ecosystem',
      icon: '🌊',
      colorClass: 'blue',
      title: 'Eksiksiz Deniz Ekosistemi',
      description: 'Yelkenliden lüks yata, günlük turdan haftalık kiralığa, yoga atölyesinden dalış kursuna kadar tüm deniz deneyimleri tek çatı altında.',
    },
    {
      id: 'safety',
      icon: '🛡️',
      colorClass: 'coral',
      title: 'Güvenle Kirala, Emin Ol',
      description: 'Lisanslı ve onaylı kaptanlar, sigortalı tekneler, gerçek kullanıcı değerlendirmeleri ve 7/24 aktif destek hattımızla her yolculuk tam güvende.',
    },
    {
      id: 'price',
      icon: '💎',
      colorClass: 'green',
      title: 'En İyi Fiyat + Cashback',
      description: 'Fiyat farkı iadesi garantisi ve özel cashback programımızla her kiralama sizi bir adım öne taşır. İlk kiralama %5, ikinci kiralama %15 geri kazanın.',
    },
  ]
}

// ── Trust features ────────────────────────────────────────────
export function getTrustFeatures(): TrustFeature[] {
  return [
    {
      id: 'captains',
      icon: '🧑‍✈️',
      colorClass: 'orange',
      title: 'Onaylı Kaptanlar',
      description: 'Tüm kaptanlarımız lisanslı, kimlik doğrulamalı ve deneyim geçmişleri kontrol edilmiş bireylerdir.',
    },
    {
      id: 'insurance',
      icon: '⚓',
      colorClass: 'blue',
      title: 'Sigortalı Tekneler',
      description: 'Platformumuzdaki tüm tekneler kapsamlı deniz sigortasına sahiptir. Olası durumlarda tam koruma altındasınız.',
    },
    {
      id: 'support',
      icon: '💬',
      colorClass: 'green',
      title: '7/24 Destek Hattı',
      description: 'Denizde veya karada, gece veya gündüz — uzman destek ekibimiz her an ulaşılabilir. Türkçe ve İngilizce hizmet.',
    },
    {
      id: 'protection',
      icon: '🛡️',
      colorClass: 'purple',
      title: 'Misafir Koruması',
      description: 'Son dakika iptallerinde tam iade garantisi. Güvenli ödeme ve kişisel verilerin şifreli koruması.',
    },
  ]
}

// ── Testimonials ──────────────────────────────────────────────
export function getTestimonials(): Testimonial[] {
  return [
    {
      id: 't1',
      rating: 5,
      text: 'Rezervasyonlarımız düzenli; müşteri erişimi ve dijital altyapı gerçekten işimizi kolaylaştırdı.',
      authorName: 'Ahmet Yıldız',
      authorRole: 'Genel Müdür',
      authorCompany: 'Mavi Rüzgar Yatçılık',
      authorAvatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=96&q=80',
    },
    {
      id: 't2',
      rating: 5,
      text: 'Deneyim turlarımızı listeledikten sonra doluluk belirgin şekilde arttı; entegrasyon sorunsuzdu.',
      authorName: 'Selin Çelik',
      authorRole: 'Kurucu Ortak',
      authorCompany: 'Ege Deniz Akademisi',
      authorAvatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=96&q=80',
    },
    {
      id: 't3',
      rating: 5,
      text: 'Görünürlük ve güven açısından denediğimiz platformların önünde; cashback de ilgi görüyor.',
      authorName: 'Mert Kaya',
      authorRole: 'Operasyon Direktörü',
      authorCompany: 'Bodrum Charter Group',
      authorAvatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=96&q=80',
    },
    {
      id: 't4',
      rating: 5,
      text: 'Sigorta ve güvenlik tarafını entegre etmek kolay; tekne sahibi ve misafir güveni için doğru yer.',
      authorName: 'Deniz Arslan',
      authorRole: 'Satış & Pazarlama Müdürü',
      authorCompany: 'Türkiye Deniz Sigorta A.Ş.',
      authorAvatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=96&q=80',
    },
    {
      id: 't5',
      rating: 5,
      text: 'Eğitim programlarımız AhoyBoat topluluğuyla buluşunca güçlü bir sinerji oluştu.',
      authorName: 'Özge Demir',
      authorRole: 'Eğitim Koordinatörü',
      authorCompany: 'Türk Yelken Federasyonu',
      authorAvatar: 'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?auto=format&fit=crop&w=96&q=80',
    },
    {
      id: 't6',
      rating: 5,
      text: 'Rezervasyon, iletişim ve ödeme tek yerde; ortaklık süreci hızlı ve profesyoneldi.',
      authorName: 'Tarık Bozkurt',
      authorRole: 'Filo Müdürü',
      authorCompany: 'Fethiye Blue Voyages',
      authorAvatar: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=96&q=80',
    },
  ]
}

export { getForumCategories, getForumThreads } from './forumData'
