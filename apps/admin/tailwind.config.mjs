import panel from "@ahoy/config/tailwind/panel";

/**
 * Admin paneli — Ahoy Boat panel ön ayarı (lacivert/gök mavisi/krem, Manrope).
 * @type {import("tailwindcss").Config}
 */
const config = {
  presets: [panel],
  // Utilities win over the shared panel classes (cp-*), so a page can say "cp-input w-auto".
  important: ".cp-admin",
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "../../packages/ui/src/**/*.{ts,tsx}",
    "../../packages/boat-wizard/src/**/*.{ts,tsx}",
  ],
  // The captain panel's look for the classes the older pages use: white ground, 16px corners,
  // thin lines instead of shadows, two weights.
  theme: {
    extend: {
      colors: { cream: { DEFAULT: "#FFFFFF", 100: "#FAF8F5", 200: "#F3F0EC" } },
      borderRadius: { card: "16px" },
      boxShadow: { card: "none", sm: "none" },
      fontWeight: { medium: "500", semibold: "600", bold: "600", extrabold: "600" },
    },
  },
};

export default config;
