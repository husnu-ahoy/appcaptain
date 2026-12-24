/** @type {import("eslint").Linter.Config} */
module.exports = {
  root: true,
  extends: ["next/core-web-vitals"],
  rules: {
    // Bağlantı ve yönlendirme aktif dilin adresine gitsin (i18n/routes.ts).
    "no-restricted-imports": [
      "error",
      {
        paths: [
          { name: "next/link", message: "@/i18n/Link kullan." },
          { name: "next/navigation", importNames: ["useRouter", "usePathname"], message: "@/i18n/navigation kullan." },
        ],
      },
    ],
  },
  overrides: [{ files: ["i18n/**"], rules: { "no-restricted-imports": "off" } }],
};
