/**
 * Every picture of the homepage that is managed in Sanity, by the name of its place, with
 * the file in apps/web/public it started from. The website shows that file whenever the
 * place is empty in Sanity or Sanity cannot be reached. What each place is called in the
 * Studio, and the size it needs: apps/studio/schemas/documents/homePage.ts.
 */
export const HOME_IMAGE_FILES = {
  hero1Desktop: "/pages/neden-oludeniz.webp",
  hero1Mobile: "/home/hero-mobile-oludeniz.webp",
  hero2Desktop: "/home/hero-istanbul-bogaz.webp",
  hero2Mobile: "/home/hero-m-istanbul.webp",
  hero3Desktop: "/home/hero-ortakoy.webp",
  hero3Mobile: "/home/hero-m-ortakoy.webp",
  promoBoats: "/home/promo-tekne-koy.webp",
  promoExperiences: "/home/promo-deneyim-kutlama.webp",
  promoLocations: "/home/promo-bogaz-kopru.webp",
  typeMotoryacht: "/home/motoryat-kiralama.webp",
  typeGulet: "/home/gulet-kiralama.webp",
  typeCatamaran: "/home/katamaran-kiralama.webp",
  typeSailboat: "/home/yelkenli-kiralama.webp",
  typeSpeedboat: "/home/surat-teknesi-kiralama.webp",
  typeTourBoat: "/home/gezi-teknesi-kiralama.webp",
  typeEventBoat: "/home/tip-davet.webp",
  experienceSunset: "/deneyimler/ornek/bogaz-gun-batimi.webp",
  experienceYoga: "/deneyimler/ornek/bogazda-yoga.webp",
  experienceProposal: "/deneyimler/ornek/evlilik-teklifi.webp",
  experienceCanoe: "/deneyimler/ornek/kano-izmir.webp",
  cashback: "/home/cashback-tekne.webp",
  ortakoyBoats: "/home/loc-ortakoy.webp",
  ortakoyExperiences: "/home/loc-ortakoy-deneyim.webp",
  bebekBoats: "/home/loc-bebek.webp",
  bebekExperiences: "/home/loc-bebek-deneyim.webp",
  uskudarBoats: "/home/loc-uskudar.webp",
  uskudarExperiences: "/home/loc-uskudar-deneyim.webp",
  sariyerBoats: "/home/loc-sariyer-sahil.webp",
  sariyerExperiences: "/home/loc-sariyer-deneyim.webp",
  kadikoyBoats: "/home/loc-kadikoy-haydarpasa.webp",
  kadikoyExperiences: "/home/loc-kadikoy-deneyim.webp",
  map: "/home/map-istanbul.webp",
  appCard: "/home/app-card-qr.webp",
  discover: "/home/discover.webp",
  testimonialAhmet: "/home/avatar-ahmet.webp",
  testimonialSelin: "/home/avatar-selin.webp",
  newsletterDesktop: "/home/newsletter.webp",
  newsletterMobile: "/home/newsletter-mobile.webp",
} as const;

export type HomeImageKey = keyof typeof HOME_IMAGE_FILES;
export const HOME_IMAGE_KEYS = Object.keys(HOME_IMAGE_FILES) as HomeImageKey[];

/** The document's type and its fixed id: there is exactly one. */
export const HOME_PAGE_TYPE = "homePage";

/** The map's pins are placed by the picture's proportions, so a new map has to keep them. */
export const HOME_MAP_SIZE = { width: 2048, height: 1058 } as const;
