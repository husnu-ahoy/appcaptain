import { HomeIcon } from "@sanity/icons/Home";
import { defineField, defineType } from "sanity";
import { HOME_MAP_SIZE, HOME_PAGE_TYPE, type HomeImageKey } from "@ahoy/shared";

/**
 * The homepage's pictures: one named place each, nothing else (texts and links stay in the
 * code). The list of places is shared with the website: packages/shared/src/home-images.ts.
 */
interface Place {
  title: string;
  /** Where it appears. */
  where: string;
  /** Recommended pixels; a narrower picture gets a warning. */
  size: [width: number, height: number];
  group: string;
  fieldset?: string;
  /** Shown whole: no crop and no focus point. */
  whole?: boolean;
  /** The proportions must match `size` exactly. */
  exact?: boolean;
  /** The picture's content is described to blind visitors in the Studio, not in the code. */
  describe?: boolean;
}

const GROUPS = [
  { name: "hero", title: "Hero" },
  { name: "promo", title: "Öne çıkanlar" },
  { name: "types", title: "Tekne türleri" },
  { name: "experiences", title: "Deneyimler" },
  { name: "cashback", title: "Cashback" },
  { name: "locations", title: "Lokasyonlar" },
  { name: "plan", title: "Harita ve uygulama" },
  { name: "discover", title: "Keşfet bandı" },
  { name: "testimonials", title: "Yorumlar" },
  { name: "newsletter", title: "Bülten" },
];

const PAIRS: [name: string, title: string][] = [
  ["hero1", "Hero 1. fotoğraf (sayfa bununla açılır)"],
  ["hero2", "Hero 2. fotoğraf"],
  ["hero3", "Hero 3. fotoğraf"],
  ["ortakoy", "Ortaköy"],
  ["bebek", "Bebek"],
  ["uskudar", "Üsküdar"],
  ["sariyer", "Sarıyer"],
  ["kadikoy", "Kadıköy"],
];

const heroDesktop = (fieldset: string): Place => ({ title: "Bilgisayar", where: "Geniş ekranlarda, yatay fotoğraf.", size: [2880, 1500], group: "hero", fieldset });
const heroMobile = (fieldset: string): Place => ({ title: "Telefon", where: "Telefonda, dikey fotoğraf.", size: [1080, 1620], group: "hero", fieldset });
const promo = (title: string, text: string): Place => ({ title, where: `Hero’nun altındaki kart: “${text}”.`, size: [1600, 950], group: "promo" });
const boatType = (title: string): Place => ({ title, where: "“Tekne türüne göre seç” bölümündeki kart.", size: [1200, 900], group: "types" });
const experience = (title: string): Place => ({ title, where: "“Tercihlerine uygun deneyimler” bölümündeki kart.", size: [1200, 900], group: "experiences" });
const locationBoats = (fieldset: string, note = ""): Place => ({ title: "Tekneler sekmesi", where: `Kartın ilk açılan yüzü.${note}`, size: [1200, 900], group: "locations", fieldset });
const locationExperiences = (fieldset: string): Place => ({ title: "Deneyimler sekmesi", where: "Kart dönünce görünen yüzü.", size: [1200, 900], group: "locations", fieldset });

const PLACES: Record<HomeImageKey, Place> = {
  hero1Desktop: heroDesktop("hero1"),
  hero1Mobile: heroMobile("hero1"),
  hero2Desktop: heroDesktop("hero2"),
  hero2Mobile: heroMobile("hero2"),
  hero3Desktop: heroDesktop("hero3"),
  hero3Mobile: heroMobile("hero3"),
  promoBoats: promo("1. kart: Tekneler", "Karaya bir süre veda et."),
  promoExperiences: promo("2. kart: Deneyimler", "Sosyal hayatı suya indirdik."),
  promoLocations: promo("3. kart: Lokasyonlar", "Aynı şehir, farklı manzara."),
  typeMotoryacht: boatType("Motoryat"),
  typeGulet: boatType("Gulet"),
  typeCatamaran: boatType("Katamaran"),
  typeSailboat: boatType("Yelkenli"),
  typeSpeedboat: boatType("Sürat teknesi"),
  typeTourBoat: boatType("Gezi teknesi"),
  typeEventBoat: boatType("Davet teknesi"),
  experienceSunset: experience("Gün batımı turu"),
  experienceYoga: experience("Yoga workshopu"),
  experienceProposal: experience("Evlilik teklifi"),
  experienceCanoe: experience("Kano dersi"),
  cashback: {
    title: "Cashback teknesi",
    where: "“Rezervasyonlarına özel” kartındaki tekne; bilgisayar ve tablette görünür. Arka planı şeffaf olmalı (PNG ya da WebP). Site görseli aynalar: dosyada sola bakan tekne sitede sağa bakar.",
    size: [2640, 1132],
    group: "cashback",
    whole: true,
    describe: true,
  },
  ortakoyBoats: locationBoats("ortakoy"),
  ortakoyExperiences: locationExperiences("ortakoy"),
  bebekBoats: locationBoats("bebek"),
  bebekExperiences: locationExperiences("bebek"),
  uskudarBoats: locationBoats("uskudar"),
  uskudarExperiences: locationExperiences("uskudar"),
  sariyerBoats: locationBoats("sariyer"),
  sariyerExperiences: locationExperiences("sariyer"),
  kadikoyBoats: locationBoats("kadikoy", " Bu fotoğrafı değiştirirsen Site Haritası sayfasındaki fotoğrafçı adı da kaldırılmalı."),
  kadikoyExperiences: locationExperiences("kadikoy"),
  map: {
    title: "İstanbul haritası",
    where: "“Seyahatini planla” bölümü. Tekne işaretleri bu çizime göre yerleşir: başka bir harita koyarsan işaretler yanlış yerde durur.",
    size: [HOME_MAP_SIZE.width, HOME_MAP_SIZE.height],
    group: "plan",
    whole: true,
    exact: true,
  },
  appCard: { title: "Uygulama kartı", where: "Mobil uygulama kartı. Görselin içinde çalışan bir QR kod var: yenisinde de olmalı.", size: [802, 873], group: "plan", whole: true },
  discover: { title: "Keşfet bandı", where: "“AhoyBoat ile denize bir adım daha yakın.” yazısının arkası.", size: [2552, 1032], group: "discover" },
  testimonialAhmet: { title: "Ahmet Yıldız", where: "“Partnerlerimiz ne diyor?” bölümündeki portre.", size: [195, 223], group: "testimonials" },
  testimonialSelin: { title: "Selin Çelik", where: "“Partnerlerimiz ne diyor?” bölümündeki portre.", size: [195, 223], group: "testimonials" },
  newsletterDesktop: { title: "Bilgisayar", where: "Deniz Bülteni bandı, geniş ekranlarda.", size: [2552, 1160], group: "newsletter" },
  newsletterMobile: { title: "Telefon", where: "Deniz Bülteni bandı, telefonda.", size: [1200, 663], group: "newsletter" },
};

/** Sanity writes a picture's size into its id: image-<hash>-2880x1528-webp. */
function sizeOf(value: unknown): [number, number] | null {
  const match = /-(\d+)x(\d+)-[a-z0-9]+$/.exec((value as { asset?: { _ref?: string } } | undefined)?.asset?._ref ?? "");
  return match ? [Number(match[1]), Number(match[2])] : null;
}

function placeField(name: string, { title, where, size: [width, height], group, fieldset, whole, exact, describe }: Place) {
  return defineField({
    name,
    title,
    description: `${where} Önerilen boyut: ${width} × ${height} piksel.`,
    type: "image",
    group,
    ...(fieldset ? { fieldset } : {}),
    options: { hotspot: !whole, accept: "image/jpeg,image/png,image/webp,image/avif" },
    fields: describe
      ? [defineField({ name: "alt", title: "Görselde ne var?", description: "Görme engelli ziyaretçiler için kısa bir tarif.", type: "string", validation: (rule) => rule.max(200) })]
      : [],
    validation: (rule) => [
      rule.custom((value) => {
        const size = sizeOf(value);
        return !exact || !size || Math.abs(size[0] / size[1] / (width / height) - 1) < 0.01 ? true : `Bu görselin oranı ${width} × ${height} ile aynı olmalı`;
      }),
      rule
        .custom((value) => {
          const size = sizeOf(value);
          if (!size) return true;
          if (size[0] < width * 0.9) return `Görsel küçük (${size[0]} piksel geniş), bulanık görünebilir. En az ${width} piksel öneririz.`;
          if (height > width !== size[1] > size[0]) return height > width ? "Burada dikey bir fotoğraf daha iyi durur" : "Burada yatay bir fotoğraf daha iyi durur";
          return true;
        })
        .warning(),
    ],
  });
}

export const homePage = defineType({
  name: HOME_PAGE_TYPE,
  title: "Ana sayfa görselleri",
  type: "document",
  icon: HomeIcon,
  groups: GROUPS.map((g, i) => ({ ...g, default: i === 0 })),
  fieldsets: PAIRS.map(([name, title]) => ({ name, title, options: { columns: 2 } })),
  fields: Object.entries(PLACES).map(([name, place]) => placeField(name, place)),
  preview: { prepare: () => ({ title: "Ana sayfa görselleri" }) },
});
