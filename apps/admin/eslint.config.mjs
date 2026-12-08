// Flat ESLint config for Next.js 15.
//
// eslint-config-next 15.x still ships legacy (eslintrc-style) configs, so
// FlatCompat bridges them into ESLint 9 flat config. The `next/typescript`
// entry adds the TypeScript rules; `next/core-web-vitals` adds the React
// and Next.js rules.
import { FlatCompat } from "@eslint/eslintrc";
import { fileURLToPath } from "node:url";

const compat = new FlatCompat({
  baseDirectory: fileURLToPath(new URL(".", import.meta.url)),
});

const eslintConfig = [
  ...compat.extends("next/core-web-vitals", "next/typescript"),
  {
    ignores: [".next/**", "node_modules/**", "out/**", "next-env.d.ts"],
  },
];

export default eslintConfig;
