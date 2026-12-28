/**
 * İstanbul teknelerinin hazır menü ve paketleri. İçerik sabittir: kaptan yalnız fiyat verir,
 * hem kaptan hem misafir aynı içeriği görür. Kayıtta yalnız ad durur, içerik addan bulunur;
 * bu yüzden bir adı değiştirmek eski kayıtların içeriğini koparır.
 */
import type { IstanbulOfferKind, IstanbulOfferUnit } from "./istanbul";

export interface IstanbulOfferContent {
  sections: ReadonlyArray<{ title: string; items: readonly string[] }>;
  /** Misafire yazılmış kısa not. */
  note?: string;
}

const section = (title: string, ...items: string[]) => ({ title, items });

const EXTRA_GUESTS =
  "Rezervasyondaki kişi sayısından fazla misafir gelecekse kaptana önceden haber ver; menü ücreti kişi başı ayrıca hesaplanır ve kaptana ödenir.";
/** Her yemek menüsünün notunda geçer: misafir içeriğin değişebileceğini baştan bilir. */
const MAY_CHANGE = "Menünün içeriği tedarik durumuna göre değişebilir.";
const MAIN_CHOICE = "Ana yemek seçimini rezervasyondan sonra kaptana bildirirsin.";
const LASER =
  "Lazerle yazılacak metni (genelde 1-3 cümle) rezervasyondan sonra kaptanla kararlaştırırsın. Gösteri, müsaitliğe göre Boğaziçi Köprüsü'nde ya da Fatih Sultan Mehmet Köprüsü'nde yapılır.";

const WELCOME = section("Hoş geldin ikramı", "Cips", "Karışık çerez", "Krudite");
const SOFT_DRINKS = section("İçecek", "Alkolsüz içecekler");
const UNLIMITED_SOFT_DRINKS = section("İçecek", "Sınırsız alkolsüz içecek");
const SHARED_FRUIT = section("Tatlı", "Meyve tabağı (masalara serpme)");

/** Izgara ve balık menüleri yalnız ana yemekte ayrılır. */
const grillMenu = (main: string): IstanbulOfferContent => ({
  sections: [
    section("Mezeler", "Haydari", "Şakşuka", "Acılı ezme", "Süzme yoğurt", "Humus"),
    section("Ara sıcaklar", "Sigara böreği", "Patates kızartması"),
    section("Salata", "Mevsim salatası"),
    section("Ana yemek", main),
    section("Tatlı", "Meyve tabağı"),
    SOFT_DRINKS,
  ],
  note: `Mezeler (genelde 5 çeşit) ve ara sıcaklar (2 çeşit) tedarik durumuna göre değişebilir. ${EXTRA_GUESTS}`,
});

const LASER_SHOW = "Boğaz'da lazer gösterisi (volkanlar eşliğinde)";
const DECORATION = "Masa ve balon süsleme";
const SHOOTING = "Fotoğraf ve video çekimi (en fazla 2 saat)";
const CEREMONY = "Volkanlı karşılama seremonisi";
const proposal = (...items: string[]): IstanbulOfferContent => ({ sections: [section("Paket içeriği", ...items)], note: LASER });

/** Kaptanın listesinde görünen sırayla. */
export const ISTANBUL_MENU_CONTENTS: Readonly<Record<string, IstanbulOfferContent>> = {
  "Klasik Yemek Menü": {
    sections: [
      WELCOME,
      section(
        "Ordövr tabağı",
        "Kısır",
        "Patates salatası",
        "Acılı ezme",
        "Şakşuka",
        "Havuç tarator",
        "Haydari",
        "Domates söğüş",
        "Salatalık söğüş"
      ),
      section("Ana yemek", "Tereyağlı pilav eşliğinde tavuk ızgara, köfte ızgara ya da mevsim balığı ızgara"),
      UNLIMITED_SOFT_DRINKS,
    ],
    note: `${MAY_CHANGE} ${MAIN_CHOICE} ${EXTRA_GUESTS}`,
  },
  "Lüks Balık Menü": grillMenu("Levrek ızgara"),
  "Lüks İftar Menü": {
    sections: [
      section(
        "İftariyelikler",
        "Ekmek ve pide çeşitleri",
        "Beyaz peynir",
        "Burgu peynir",
        "Pastırma",
        "Hurma",
        "Domates söğüş",
        "Salatalık söğüş"
      ),
      section("Çorba", "Süzme mercimek çorbası ya da düğün çorbası"),
      section("Ara sıcak", "Pastırmalı paçanga böreği"),
      section("Mezeler", "Şakşuka", "Zeytinyağlı yaprak sarma", "Patates salatası"),
      section("Salata", "Mevsim salatası (kişi başı)"),
      section("Ana yemek", "Hünkar beğendi ya da çoban kavurma"),
      section("Tatlı", "Mevsim meyveleri ya da Türk tatlıları"),
      section("İçecek", "Sınırsız çay ve meşrubat"),
    ],
    note: `${MAY_CHANGE} ${MAIN_CHOICE} ${EXTRA_GUESTS}`,
  },
  "Serpme Kahvaltı": {
    sections: [],
    note: `Kahvaltının içeriği tedarik durumuna göre değişebilir. ${EXTRA_GUESTS}`,
  },
  "Klasik Atıştırmalık Menü": {
    sections: [
      WELCOME,
      section("Atıştırmalıklar", "Kuruyemiş", "Sigara böreği", "Mitite köfte", "Nugget"),
      SHARED_FRUIT,
      UNLIMITED_SOFT_DRINKS,
    ],
    note: `${MAY_CHANGE} ${EXTRA_GUESTS}`,
  },
  "Karışık Izgara Menü": grillMenu("Karışık ızgara (tavuk ve köfte)"),
  "Mevsim Balığı Izgara Menü": grillMenu("Mevsim balığı ızgara"),
  "Tavuk Izgara Menü": grillMenu("Tavuk ızgara"),
  "Dana Antrikot Menü": grillMenu("Dana antrikot"),
  "Atıştırmalık Menü": {
    sections: [section("Atıştırmalıklar", "Cips", "Çerez", "Kuruyemiş", "Meyve tabağı"), SOFT_DRINKS],
    note: `${MAY_CHANGE} ${EXTRA_GUESTS}`,
  },
  // Atıştırmalık menüleri aşağıdan yukarı genişler: Ekonomik < Atıştırmalık < Klasik < Lüks.
  "Ekonomik Atıştırmalık Menü": {
    sections: [section("Atıştırmalıklar", "Cips", "Çerez", "Kuruyemiş"), SOFT_DRINKS],
    note: `${MAY_CHANGE} ${EXTRA_GUESTS}`,
  },
  "Lüks Atıştırmalık Menü": {
    sections: [
      WELCOME,
      section("Atıştırmalıklar", "Kuruyemiş", "Peynir tabağı", "Kanepe çeşitleri", "Sigara böreği", "Mitite köfte", "Nugget"),
      SHARED_FRUIT,
      UNLIMITED_SOFT_DRINKS,
    ],
    note: `${MAY_CHANGE} ${EXTRA_GUESTS}`,
  },
};

export const ISTANBUL_PACKAGE_CONTENTS: Readonly<Record<string, IstanbulOfferContent>> = {
  "Lüks Evlilik Teklifi Paketi": proposal(LASER_SHOW, DECORATION, SHOOTING, CEREMONY, "Gül buketi"),
  "Klasik Evlilik Teklifi Paketi": proposal(LASER_SHOW, DECORATION, SHOOTING, CEREMONY),
  "Ekonomik Evlilik Teklifi Paketi": proposal(LASER_SHOW, DECORATION),
  "Bekarlığa Veda Süsleme Paketi": {
    sections: [section("Paket içeriği", "Bride To Be balonları", "Masa ve balon süsleme")],
    note: "Süslemenin ayrıntılarını rezervasyondan sonra kaptanla konuşursun. Farklı bir süsleme istersen ücreti ayrıca belirlenir.",
  },
};

/**
 * Eskiden "Kokteyl" denen menüler: alkol çağrıştırdığı için adı değişti. Eski adla kayıtlı
 * ilanlar okunurken yeni ada çevrilir (readIstanbulProfile); kaptan yeniden kaydetmek zorunda kalmaz.
 */
const RENAMED_MENUS: Readonly<Record<string, string>> = {
  "Klasik Kokteyl Menü": "Klasik Atıştırmalık Menü",
  "Kokteyl Menü": "Atıştırmalık Menü",
  "Kokteyl menü": "Atıştırmalık menü",
  "Ekonomik Kokteyl Menü": "Ekonomik Atıştırmalık Menü",
  "Lüks Kokteyl Menü": "Lüks Atıştırmalık Menü",
};
export const currentMenuName = (name: string): string => (Object.hasOwn(RENAMED_MENUS, name) ? RENAMED_MENUS[name]! : name);
/** Aynı adlar, ilanın virgülle ayrılmış hizmet özetinde. */
export const currentMenuNames = (list: string): string => list.split(", ").map(currentMenuName).join(", ");

/** Hazır menünün ya da paketin içeriği; kaptanın eskiden kendi yazdığı kayıtlarda ve ekstralarda null. */
export function istanbulOfferContent(kind: IstanbulOfferKind, name: string): IstanbulOfferContent | null {
  const list = kind === "menus" ? ISTANBUL_MENU_CONTENTS : kind === "packages" ? ISTANBUL_PACKAGE_CONTENTS : {};
  return Object.hasOwn(list, name) ? (list[name] ?? null) : null;
}

/** Kaptanın listeden seçtiği hazır ekstralar, listedeki sırayla. */
export const ISTANBUL_READY_EXTRAS: ReadonlyArray<{ name: string; unit: IstanbulOfferUnit }> = [
  { name: "Özel DJ", unit: "hour" },
  { name: "Barbekü", unit: "booking" },
  { name: "Rehber", unit: "booking" },
  { name: "4-6 Kişilik Pasta", unit: "booking" },
  { name: "8-12 Kişilik Pasta", unit: "booking" },
  { name: "Doğum Günü Pastası", unit: "person" },
  { name: "Düğün Pastası", unit: "person" },
  { name: "Masa Süsleme", unit: "booking" },
  { name: "Balon Süsleme", unit: "booking" },
  { name: "Balon ve Masa Süsleme", unit: "booking" },
  { name: "Gül Buketi", unit: "booking" },
  { name: "Karışık Kır Çiçeği Buketi", unit: "booking" },
  { name: "Servis Hizmeti", unit: "person" },
  { name: "Servis Elemanı", unit: "booking" },
  { name: "Fasıl Ekibi", unit: "hour" },
  { name: "Kemancı", unit: "hour" },
  { name: "Boğazda Lazer Gösterisi", unit: "booking" },
  { name: "Volkanlı Karşılama Seremonisi", unit: "booking" },
  { name: "Fotoğraf ve Video Çekimi", unit: "hour" },
];

/** Hazır listeden seçilen ad mı? Bunların öteki dildeki karşılığı sitenin dil dosyasındadır. */
export function isReadyIstanbulOffer(name: string): boolean {
  return (
    Object.hasOwn(ISTANBUL_MENU_CONTENTS, name) ||
    Object.hasOwn(ISTANBUL_PACKAGE_CONTENTS, name) ||
    ISTANBUL_READY_EXTRAS.some((e) => e.name === name)
  );
}
