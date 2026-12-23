/**
 * Veritabanındaki tanım tabloları (tekne tipi, donanım) İngilizce etiket taşır.
 * Panelde Türkçe gösterebilmek için anahtara göre karşılıklar; listede olmayan
 * anahtar veritabanındaki etiketiyle görünür. Kelimeler web sitesindeki
 * sözlükle aynıdır (apps/web: amenityCatalog.ts, boatFormat.ts).
 */

export const BOAT_TYPE_LABELS_TR: Record<string, string> = {
  motoryacht: "Motoryat",
  sailboat: "Yelkenli",
  catamaran: "Katamaran",
  gulet: "Gulet",
  rib: "Şişme bot",
  tour_boat: "Gezi teknesi",
};

/**
 * Yalnız İstanbul ilanlarında sunulan tekne tipleri (Boğaz gezi tekneleri). Ege ve
 * Akdeniz akışında listelenmez. Veritabanına eklenmesi gerekir (boat_type_options).
 */
export const ISTANBUL_ONLY_BOAT_TYPES: readonly string[] = ["tour_boat"];

export function getBoatTypeLabel(key: string, fallback: string): string {
  return BOAT_TYPE_LABELS_TR[key] ?? fallback;
}

export const AMENITY_LABELS_TR: Record<string, string> = {
  air_conditioning: "Klima",
  bbq: "Barbekü",
  coffee_machine: "Kahve makinesi",
  cooker: "Ocak",
  dishwasher: "Bulaşık makinesi",
  freezer: "Dondurucu",
  fridge: "Buzdolabı",
  heating_isinma_webasto: "Isıtma (Webasto)",
  ice_maker: "Buz makinesi",
  kitchen_utensils: "Mutfak gereçleri",
  microwave: "Mikrodalga",
  outside_shower: "Dış duş",
  oven: "Fırın",
  shower: "Duş",
  towels: "Havlular",
  usb_socket: "USB priz",
  wi_fi: "Wi-Fi",
  fans: "Vantilatör",
  water_maker: "Su yapıcı",
  audio_system_hoparlor: "Ses sistemi",
  sprayhood: "Sprayhood",
  lazy_bag: "Lazy bag",
  hair_dryer: "Saç kurutma makinesi",
  cockpit_cushion: "Kokpit minderi",
  teak_cockpit: "Tik kokpit",
  cockpit_table: "Kokpit masası",
  usb_aux_connection: "USB/AUX bağlantısı",
  usb_mp3: "USB MP3 çalar",
  bar: "Bar",
  tv: "Televizyon",
  autopilot: "Otopilot",
  bimini: "Bimini (güneşlik)",
  bow_thruster: "Baş pervanesi",
  dinghy: "Bot (dinghy)",
  dinghy_s_motor: "Bot motoru",
  electric_winches: "Elektrikli vinçler",
  flybridge: "Flybridge",
  generator: "Jeneratör",
  inverter: "İnverter",
  outside_gps_plotter: "Dış GPS plotter",
  radar: "Radar",
  solar_panels: "Güneş panelleri",
  teak_deck: "Tik güverte",
  "220v_power_outlet": "220V priz",
  gps: "GPS",
  sun_deck: "Güneşlenme güvertesi",
  vhf: "VHF telsiz",
  depth_sounder: "İskandil",
  bathing_ladder: "Yüzme merdiveni",
  guides_and_maps: "Rehber ve haritalar",
  hot_water: "Sıcak su",
  swim_platform: "Yüzme platformu",
  life_jackets: "Can yelekleri",
  life_belts: "Can simidi",
  safety_lines: "Emniyet halatları",
  life_raft: "Can salı",
  signal_flags: "İşaret bayrakları",
  epirb_emergency_position_indicating_radio_beacons: "EPIRB acil durum vericisi",
  outdoor_speakers: "Dış mekân hoparlörü",
  guest_wc: "WC",
  kitchen: "Mutfak",
  indoor_seating: "Kapalı oturma alanı",
  emergency_tiller: "Acil durum yekesi",
  distress_flares: "Tehlike işaret fişeği",
  fire_extinguisher: "Yangın söndürücü",
  flashlight: "Cep feneri",
  first_aid_kit: "İlk yardım çantası",
};

export function getAmenityLabel(key: string, fallback: string): string {
  return AMENITY_LABELS_TR[key] ?? fallback;
}
