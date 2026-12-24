/**
 * Tekne olanakları ve teknik özellikler için ikon eşlemesi.
 *
 * 2026-12-21'den beri tüm ikonlar Ahoy'un kendi setinden (components/icons/ahoyIcons.tsx): ince tek renkli
 * çizgi piktogramlar. Eskiden lucide-react ve @tabler/icons-react karışığıydı.
 */

import * as I from '@/components/icons/ahoyIcons'

export type FeatureIconProps = I.AhoyIconProps
export type FeatureIcon = I.AhoyIcon

/* ---------------- olanaklar ---------------- */

export const AMENITY_ICONS: Record<string, FeatureIcon> = {
  // İç mekân
  air_conditioning: I.AirCon,
  heating_isinma_webasto: I.Heater,
  shower: I.Shower,
  towels: I.Towels,
  usb_socket: I.Usb,
  fans: I.Fan,
  tv: I.Tv,
  hot_water: I.HotWater,
  // Mutfak
  bbq: I.Grill,
  coffee_machine: I.Coffee,
  cooker: I.Cooktop,
  dishwasher: I.Dishwasher,
  freezer: I.Freezer,
  fridge: I.Fridge,
  ice_maker: I.IceMaker,
  kitchen_utensils: I.Utensils,
  microwave: I.Microwave,
  oven: I.Oven,
  water_maker: I.WaterMaker,
  bar: I.Cocktail,
  // Diğer
  outside_shower: I.Shower,
  wi_fi: I.Wifi,
  hair_dryer: I.HairDryer,
  dinghy_s_motor: I.Outboard,
  // Eğlence
  audio_system_hoparlor: I.Speaker,
  sprayhood: I.Sprayhood,
  usb_aux_connection: I.AuxCable,
  usb_mp3: I.Music,
  // Güverte
  lazy_bag: I.LazyBag,
  cockpit_cushion: I.Sofa,
  teak_cockpit: I.Teak,
  cockpit_table: I.CockpitTable,
  teak_deck: I.Teak,
  '220v_power_outlet': I.PowerOutlet,
  sun_deck: I.SunDeck,
  bathing_ladder: I.SwimLadder,
  swim_platform: I.Swimmer,
  // Navigasyon
  autopilot: I.Autopilot,
  bimini: I.Bimini,
  bow_thruster: I.Propeller,
  dinghy: I.Tender,
  electric_winches: I.Windlass,
  flybridge: I.Flybridge,
  generator: I.Generator,
  inverter: I.Battery,
  outside_gps_plotter: I.Plotter,
  radar: I.Radar,
  solar_panels: I.SolarPanel,
  gps: I.Gps,
  vhf: I.Vhf,
  depth_sounder: I.DepthSounder,
  guides_and_maps: I.Guidebook,
  // Güvenlik
  life_jackets: I.LifeJacket,
  life_belts: I.Lifebuoy,
  safety_lines: I.SafetyLine,
  life_raft: I.LifeRaft,
  signal_flags: I.SignalFlag,
  epirb_emergency_position_indicating_radio_beacons: I.Epirb,
  first_aid_kit: I.FirstAid,
  // Yalnız İstanbul ilanları
  outdoor_speakers: I.Speaker,
  guest_wc: I.Toilet,
  kitchen: I.Cooktop,
  indoor_seating: I.Sofa,
  emergency_tiller: I.ShipWheel,
  distress_flares: I.SignalFlag,
  fire_extinguisher: I.FireExtinguisher,
  flashlight: I.Flashlight,
}

/* ---------------- teknik özellikler ---------------- */

export const SPEC_ICONS: Record<string, FeatureIcon> = {
  year_of_manufacture: I.CalendarCheck,
  year_of_refit: I.CalendarRefit,
  length_ft_m: I.BoatLength,
  beam_width: I.Beam,
  draft: I.Draft,
  water_tank_capacity: I.WaterTank,
  waste_tank_capacity: I.WasteTank,
  hull_material: I.Hull,
  number_of_engines: I.Engine,
  total_engine_power_hp: I.EnginePower,
  engine_type_brand: I.Engine,
  fuel_type: I.FuelPump,
  fuel_tank_capacity: I.FuelTank,
  fuel_consumption: I.FuelCan,
  max_speed: I.Speed,
  capacity: I.Guests,
  number_of_crew_members: I.Crew,
  crew_members_included_in_the_price: I.CrewIncluded,
  number_of_cabins_for_customer_without_crew: I.CabinDoor,
  master_cabin: I.Bed,
  single_cabin: I.BedSingle,
  double_cabin: I.BedDouble,
  double_cabin_bunk_beds: I.BunkBed,
  beds_in_saloon: I.Sofa,
  maximum_sleeps_berths: I.Sleeps,
  total_toilets_just_for_customers: I.Toilet,
  shared_bathrooms: I.Bath,
  electric_toilets: I.ToiletElectric,
}

/** Tekne tipi anahtarı → ikon (dil dosyasındaki boat.types ile aynı anahtarlar). */
export function boatTypeIcon(key: string | null | undefined): FeatureIcon {
  switch (key) {
    case 'sailboat':
    case 'sailing_yacht':
      return I.Sailboat
    case 'catamaran':
      return I.Catamaran
    case 'gulet':
    case 'tour_boat':
      return I.Gulet
    case 'speedboat':
    case 'speed_boat':
      return I.Speedboat
    case 'rib':
      return I.Rib
    default:
      return I.Yacht
  }
}

export const DEFAULT_AMENITY_ICON: FeatureIcon = I.Anchor
export const DEFAULT_SPEC_ICON: FeatureIcon = I.Anchor

/** Teknik özellik grupları (popup'ta başlıklar altında listelenir; başlıklar: boat.specGroups). */
export const SPEC_GROUPS: { id: 'boat' | 'engine' | 'tanks' | 'cabins' | 'bathrooms' | 'crew'; keys: string[] }[] = [
  { id: 'boat', keys: ['year_of_manufacture', 'year_of_refit', 'length_ft_m', 'beam_width', 'draft', 'hull_material'] },
  {
    id: 'engine',
    keys: ['number_of_engines', 'total_engine_power_hp', 'engine_type_brand', 'max_speed', 'fuel_type', 'fuel_tank_capacity', 'fuel_consumption'],
  },
  { id: 'tanks', keys: ['water_tank_capacity', 'waste_tank_capacity'] },
  {
    id: 'cabins',
    keys: ['master_cabin', 'double_cabin', 'single_cabin', 'double_cabin_bunk_beds', 'beds_in_saloon', 'maximum_sleeps_berths'],
  },
  { id: 'bathrooms', keys: ['shared_bathrooms', 'electric_toilets'] },
  { id: 'crew', keys: ['number_of_crew_members', 'crew_members_included_in_the_price'] },
]
