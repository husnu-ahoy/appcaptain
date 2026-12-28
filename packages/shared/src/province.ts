/**
 * Which of Türkiye's 81 provinces a listing is in. Captains' records say it in different
 * places: the Istanbul wizard writes city "İstanbul" and region "Marmara", Google's
 * places give a town as the city and the province as the region.
 */
const PROVINCES = [
  "Adana", "Adıyaman", "Afyonkarahisar", "Ağrı", "Aksaray", "Amasya", "Ankara", "Antalya", "Ardahan", "Artvin", "Aydın",
  "Balıkesir", "Bartın", "Batman", "Bayburt", "Bilecik", "Bingöl", "Bitlis", "Bolu", "Burdur", "Bursa", "Çanakkale",
  "Çankırı", "Çorum", "Denizli", "Diyarbakır", "Düzce", "Edirne", "Elazığ", "Erzincan", "Erzurum", "Eskişehir", "Gaziantep",
  "Giresun", "Gümüşhane", "Hakkari", "Hatay", "Iğdır", "Isparta", "İstanbul", "İzmir", "Kahramanmaraş", "Karabük", "Karaman",
  "Kars", "Kastamonu", "Kayseri", "Kilis", "Kırıkkale", "Kırklareli", "Kırşehir", "Kocaeli", "Konya", "Kütahya", "Malatya",
  "Manisa", "Mardin", "Mersin", "Muğla", "Muş", "Nevşehir", "Niğde", "Ordu", "Osmaniye", "Rize", "Sakarya", "Samsun", "Siirt",
  "Sinop", "Sivas", "Şanlıurfa", "Şırnak", "Tekirdağ", "Tokat", "Trabzon", "Tunceli", "Uşak", "Van", "Yalova", "Yozgat", "Zonguldak",
] as const;

/** "ISTANBUL", "Istanbul" and "İstanbul" are the same place. */
const fold = (text: string) =>
  text
    .trim()
    .toLocaleLowerCase("tr")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ı/g, "i");
const BY_NAME = new Map(PROVINCES.map((name) => [fold(name), name as string]));

export interface PlaceFields {
  city?: string | null;
  region?: string | null;
  address?: string | null;
}

/** The province's usual spelling, or null when the record names none. */
export function provinceOf({ city, region, address }: PlaceFields): string | null {
  const named = (text: string | null | undefined) => (text ? BY_NAME.get(fold(text)) : undefined);
  // "Claros Blv. 170, 35472 Menderes/İzmir, Türkiye", "Bebek, Beşiktaş, İstanbul": the last province in it.
  const inAddress = (address ?? "").split(/[,/]/).reverse().map(named).find(Boolean);
  // The region first: a town may share a province's name (Ordu, Karaman), the region never means a town.
  return named(region) ?? inAddress ?? named(city) ?? null;
}
