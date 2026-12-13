/** @type {import("eslint").Linter.Config} */
module.exports = {
  // The same rules the wizard was linted with while it lived in apps/captain.
  root: true,
  extends: ["next/core-web-vitals"],
  rules: {
    // A library has no pages/ folder for this rule to check links against.
    "@next/next/no-html-link-for-pages": "off",
  },
};
