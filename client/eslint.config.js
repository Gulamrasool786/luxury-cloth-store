import js from "@eslint/js";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";

import {
  defineConfig,
  globalIgnores,
} from "eslint/config";

export default defineConfig([
  globalIgnores([
    "dist",
  ]),

  {
    files: [
      "**/*.{js,jsx}",
    ],

    extends: [
      js.configs.recommended,
      reactHooks.configs
        .flat
        .recommended,
      reactRefresh.configs
        .vite,
    ],

    languageOptions: {
      globals:
        globals.browser,

      parserOptions: {
        ecmaFeatures: {
          jsx: true,
        },
      },
    },

    rules: {
      /*
       * These React Compiler advisory rules are
       * disabled to preserve the existing working
       * component structure.
       */
      "react-hooks/set-state-in-effect":
        "off",

      "react-hooks/preserve-manual-memoization":
        "off",

      "react-hooks/refs":
        "off",

      /*
       * The application already converts API errors
       * into user-friendly messages. Error.cause is
       * not required for browser functionality.
       */
      "preserve-caught-error":
        "off",
    },
  },
]);