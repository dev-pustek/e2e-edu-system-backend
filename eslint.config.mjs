// @ts-check
import eslint from '@eslint/js';
import tseslint from 'typescript-eslint';
import prettierRecommended from 'eslint-plugin-prettier/recommended';
import globals from 'globals';

// 🧩 Add the import plugin (you need to install it)
import importPlugin from 'eslint-plugin-import';

// optional: for nicer import sorting if you want
// import simpleImportSort from 'eslint-plugin-simple-import-sort';

export default tseslint.config(
  {
    ignores: ['eslint.config.mjs', 'dist/**', 'node_modules/**', 'coverage/**'],
  },
  eslint.configs.recommended,
  ...tseslint.configs.recommendedTypeChecked,
  prettierRecommended,
  {
    languageOptions: {
      globals: {
        ...globals.node,
        ...globals.jest,
      },
      sourceType: 'commonjs',
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    // 🔌 Register the plugins here
    plugins: {
      import: importPlugin,
      // 'simple-import-sort': simpleImportSort, // optional
    },
    rules: {
      // ✅ Import plugin rules
      'import/order': ['warn', { groups: [['builtin', 'external', 'internal']] }],
      // 'simple-import-sort/imports': 'warn', // optional
      // 'simple-import-sort/exports': 'warn', // optional

      // ✅ TypeScript rules
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/no-floating-promises': 'warn',
      '@typescript-eslint/no-unsafe-argument': 'warn',

      // ✅ Prettier integration
      'prettier/prettier': ['error', { endOfLine: 'auto' }],
    },
  },
);
