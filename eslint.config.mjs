import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { FlatCompat } from "@eslint/eslintrc";
import { globalIgnores } from "eslint/config";

const compat = new FlatCompat({ baseDirectory: dirname(fileURLToPath(import.meta.url)) });

const eslintConfig = [
  globalIgnores([".next/**", "node_modules/**", "src/generated/prisma/**", "next-env.d.ts", ".npm-cache/**", ".npm-tmp/**"]),
  ...compat.extends("next/core-web-vitals", "next/typescript"),
];

export default eslintConfig;
