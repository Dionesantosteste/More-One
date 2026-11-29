// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require("eslint-config-expo/flat");

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ["dist/*"],
  },
  {
    rules: {
      // O projeto usa `import theme from '...'` + `theme.colors`; aviso excessivo.
      "import/no-named-as-default-member": "off",
    },
  },
]);
