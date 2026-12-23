import { CabinType, EngineType, WcType } from "./enums";

export const CABIN_TYPE_LABELS: Record<CabinType, string> = {
  [CabinType.SINGLE_CABIN]: "Single Cabin",
  [CabinType.DOUBLE_CABIN]: "Double Cabin",
  [CabinType.TWIN_CABIN]: "Twin Cabin",
  [CabinType.BUNK_BED]: "Bunk Bed",
  [CabinType.THREE_PLUS_BERTHS]: "3+ Berths",
  [CabinType.SALOON]: "Saloon",
  [CabinType.SHARED_BATHROOM]: "Shared Bathroom",
};

export const WC_TYPE_LABELS: Record<WcType, string> = {
  [WcType.EXTERNAL]: "External WC / Shower",
  [WcType.EN_SUITE]: "En Suite (in cabin)",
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
