import js from '@eslint/js';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';

// ADR-001: no CSS utility frameworks and no external UI component or icon libraries.
// Architecture boundaries (RULES.md §8) are added by SYS-002.
const UI_FRAMEWORK_IMPORTS = {
  group: [
    'tailwindcss', 'tailwindcss/*', '@tailwindcss/*', 'bootstrap', 'bootstrap/*', 'react-bootstrap',
    '@mui/*', '@material-ui/*', 'antd', 'antd/*', '@ant-design/*', '@chakra-ui/*', '@mantine/*', '@headlessui/*',
    '@radix-ui/*', 'react-aria', 'react-aria-components', '@react-aria/*', '@nextui-org/*', '@heroui/*',
    'primereact', 'primereact/*', '@fluentui/*', '@blueprintjs/*', 'semantic-ui-react', '@mdi/react', '@mdi/js',
  ],
  message: 'ADR-001: no UI or CSS frameworks. Build the widget in src/common/components/ui.',
};

export default [
  { ignores: ['dist/', 'node_modules/', '.rules/', 'test-results/', 'playwright-report/'] },

  js.configs.recommended,

  {
    files: ['**/*.{js,jsx}'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: globals.browser,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
  },

  {
    files: ['*.config.js', 'tests/**/*.{js,jsx}', 'e2e/**/*.js'],
    languageOptions: { globals: globals.node },
  },

  {
    files: ['src/**/*.{js,jsx}'],
    rules: { 'no-restricted-imports': ['error', { patterns: [UI_FRAMEWORK_IMPORTS] }] },
  },

  {
    files: ['src/**/*.{js,jsx}'],
    ...reactHooks.configs.flat.recommended,
  },
];
