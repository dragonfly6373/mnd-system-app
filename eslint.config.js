import js from '@eslint/js';
import boundaries from 'eslint-plugin-boundaries';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';

// ADR-001: no CSS utility frameworks and no external UI component or icon libraries.
// Architecture boundaries (RULES.md §8), see below.
const PUBLIC_API = 'index.js';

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
  { ignores: ['tests/architecture/fixture/', 'dist/', 'node_modules/', '.rules/', 'test-results/', 'playwright-report/'] },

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
    files: ['*.config.js', 'scripts/**/*.mjs', 'tests/**/*.{js,jsx}', 'e2e/**/*.js'],
    languageOptions: { globals: globals.node },
  },

  {
    files: ['src/**/*.{js,jsx}'],
    rules: { 'no-restricted-imports': ['error', { patterns: [UI_FRAMEWORK_IMPORTS] }] },
  },

  // Transport and query-client modules (SYS-004) are plain JS so they can run outside React:
  // (this block replaces the rule's options for these files, so it repeats UI_FRAMEWORK_IMPORTS)
  // they may not import React or any hook.
  {
    files: ['src/common/api/**/*.js', 'src/common/query/**/*.js'],
    ignores: ['**/*.test.js'],
    rules: {
      'no-restricted-imports': ['error', {
        paths: [
          { name: 'react', message: 'Plain transport/query modules must not use React. Put React code in a .jsx provider or hook.' },
          { name: 'react-dom', message: 'Plain transport/query modules must not use React.' },
        ],
        patterns: [UI_FRAMEWORK_IMPORTS, {
          group: ['@tanstack/react-query'],
          importNamePattern: '^use',
          message: 'Hooks may only be called inside React components or hooks, not in plain modules.',
        }],
      }],
    },
  },

  {
    files: ['src/**/*.{js,jsx}'],
    ...reactHooks.configs.flat.recommended,
  },

  {
    files: ['src/**/*.{js,jsx}'],
    plugins: { boundaries },
    settings: {
      'import/resolver': { typescript: { project: './jsconfig.json' } },
      // The Vite entry is a single file, so it is classified by file category rather than as an element.
      'boundaries/files': [{ pattern: 'src/main.jsx', category: 'entry' }],
      'boundaries/elements': [
        { type: 'styles', pattern: 'src/styles', partialMatch: false },
        { type: 'app', pattern: 'src/app', partialMatch: false },
        { type: 'common', pattern: 'src/common', partialMatch: false },
        { type: 'feature', pattern: 'src/features/*', partialMatch: false, capture: ['feature'] },
      ],
    },
    rules: {
      'boundaries/dependencies': ['error', {
        default: 'disallow',
        message: '"{{ from.element.types.[0] }}" code may not import "{{ to.element.types.[0] }}" code. See .rules/RULES.md §8.',
        policies: [
          { from: { file: { categories: 'entry' } }, allow: { to: { element: { types: ['app', 'styles'] } } } },
          { from: { element: { types: ['app', 'feature'] } }, allow: { to: { element: { type: 'common' } } } },
          {
            from: { element: { types: ['app', 'feature'] } },
            allow: { to: { element: { type: 'feature', fileInternalPath: PUBLIC_API } } },
          },
          {
            from: { element: { types: ['app', 'feature'] } },
            disallow: { to: { element: { type: 'feature', fileInternalPath: `!${PUBLIC_API}` } } },
            message: 'Import the "{{ to.element.captured.feature }}" feature only through its public API: @features/{{ to.element.captured.feature }}',
          },
        ],
      }],
      // Every source file must belong to a declared layer, and every local import must resolve.
      'boundaries/no-unknown-files': 'error',
      'boundaries/no-unknown-dependencies': 'error',
    },
  },
];
