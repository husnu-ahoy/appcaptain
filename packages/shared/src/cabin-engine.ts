import { CabinType, EngineType, WcType } from "./enums";

export const CABIN_TYPE_LABELS: Record<CabinType, string> = {
  [CabinType.SINGLE_CABIN]: "Tek kişilik kabin",
  [CabinType.DOUBLE_CABIN]: "Çift kişilik kabin",
  [CabinType.TWIN_CABIN]: "İki yataklı kabin",
  [CabinType.BUNK_BED]: "Ranzalı kabin",
  [CabinType.THREE_PLUS_BERTHS]: "Üç ve daha fazla yataklı",
  [CabinType.SALOON]: "Salon",
  [CabinType.SHARED_BATHROOM]: "Ortak banyo",
};

export const WC_TYPE_LABELS: Record<WcType, string> = {
  [WcType.EXTERNAL]: "Kabinin dışında",
  [WcType.EN_SUITE]: "Kabinin içinde",
};

export const ENGINE_TYPE_LABELS: Record<EngineType, string> = {
  [EngineType.INBOARD]: "İçten takma",
  [EngineType.OUTBOARD]: "Dıştan takma",
  [EngineType.STERN_DRIVE]: "Kuyruklu (içten motorlu, dıştan tahrikli)",
  [EngineType.JET_DRIVE]: "Su jeti",
  [EngineType.ELECTRIC]: "Elektrikli",
  [EngineType.SAIL_NO_ENGINE]: "Yelkenli (motorsuz)",
};

export const FUEL_FIELDS_HIDDEN_FOR_ENGINE = new Set([
  "fuel_type",
  "fuel_tank_capacity",
  "fuel_consumption",
]);
