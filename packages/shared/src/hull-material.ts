export const HULL_MATERIAL_FIELD_KEY = "hull_material";

export const HULL_MATERIAL_OPTIONS = [
  { value: "FIBERGLASS", label: "Fiberglas" },
  { value: "ALUMINUM", label: "Alüminyum" },
  { value: "STEEL", label: "Çelik" },
  { value: "WOOD", label: "Ahşap" },
  { value: "CARBON_FIBER", label: "Karbon fiber" },
  { value: "COMPOSITE", label: "Kompozit" },
  { value: "PVC", label: "PVC (şişme)" },
  { value: "OTHER", label: "Diğer" },
] as const;

export type HullMaterialValue = (typeof HULL_MATERIAL_OPTIONS)[number]["value"];
