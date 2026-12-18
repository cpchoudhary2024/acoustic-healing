import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const config = [
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      "@typescript-eslint/no-explicit-any": "error",
      "no-console": ["error", { allow: ["warn", "error"] }],
      // Strict CSP forbids inline style attributes (style-src-attr 'none'); use classes.
      "react/forbid-dom-props": ["error", { forbid: [{ propName: "style", message: "Inline styles are blocked by CSP; use a CSS class." }] }],
    },
  },
  { files: ["scripts/**"], rules: { "no-console": "off" } },
  { ignores: [".next/**", ".next-*/**", ".open-next/**", ".wrangler/**", "node_modules/**", "public/worklets/**", "playwright-report/**", "test-results/**", "next-env.d.ts"] },
];

export default config;
