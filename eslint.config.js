import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'
import i18next from 'eslint-plugin-i18next'
import { defineConfig, globalIgnores } from 'eslint/config'

// All API calls go through ApiClient / '@/lib/axios': base URL from VITE_API_BASE_URL, bearer
// token, 401/403 handling and ProblemDetails parsing. A relative fetch('/api/...') hits the
// Vercel SPA rewrite and gets index.html back (A9-21).
const NO_DIRECT_FETCH =
  "Use ApiClient (src/api/client.ts) or '@/lib/axios' instead of fetch: base URL, auth and error handling live there."

const NO_UNSANITIZED_HTML =
  "dangerouslySetInnerHTML must be { __html: sanitizeHtml(html) } with sanitizeHtml from '@/lib/sanitize-html'."

// XSS (A8-08): HTML injected with dangerouslySetInnerHTML always goes through the DOMPurify
// allowlist of '@/lib/sanitize-html', written inline as { __html: sanitizeHtml(...) }.
const NO_UNSANITIZED_HTML_SYNTAX = [
  {
    selector:
      "JSXAttribute[name.name='dangerouslySetInnerHTML'] > JSXExpressionContainer > ObjectExpression > Property[key.name='__html']:not([value.type='CallExpression'][value.callee.name='sanitizeHtml'])",
    message: NO_UNSANITIZED_HTML,
  },
  {
    selector: "JSXAttribute[name.name='dangerouslySetInnerHTML'] > JSXExpressionContainer > :not(ObjectExpression)",
    message: NO_UNSANITIZED_HTML,
  },
]

// Dates (QA-CLOCK-FE): the date part of toISOString() is the UTC date, i.e. yesterday in Rome between
// midnight and 02:00, and the day before for a local midnight. "Today" and stay dates come from '@/lib/stay-dates'.
const NO_UTC_DATE_PART =
  "The date part of an ISO string is the UTC date: use todayInRome(), toStayDate(), utcStayDate() or addDays() from '@/lib/stay-dates'."

const NO_UTC_DATE_PART_SYNTAX = [
  {
    // x.toISOString().slice(0, 10), .substring(...), .substr(...), .split('T')
    selector:
      "CallExpression[callee.property.name=/^(slice|substring|substr|split)$/][callee.object.type='CallExpression'][callee.object.callee.property.name='toISOString']",
    message: NO_UTC_DATE_PART,
  },
  {
    // anything.split('T')[0]
    selector:
      "MemberExpression[computed=true][property.value=0][object.type='CallExpression'][object.callee.property.name='split'][object.arguments.0.value='T']",
    message: NO_UTC_DATE_PART,
  },
  {
    // const [date] = anything.split('T')
    selector:
      "VariableDeclarator[id.type='ArrayPattern'] > CallExpression.init[callee.property.name='split'][arguments.0.value='T']",
    message: NO_UTC_DATE_PART,
  },
]

export default defineConfig([
  globalIgnores(['dist', 'integrations/**']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    // Exception: tests may stub or spy on the global fetch and log freely.
    ignores: ['src/**/__tests__/**', 'src/**/*.test.{ts,tsx}', 'src/test/**'],
    rules: {
      // No debug logging in the shipped bundle (A9-36, A1-34): console.log/info/debug may leak tokens or personal
      // data into the browser console of every user. warn/error stay for real problems, without secrets.
      'no-console': ['error', { allow: ['warn', 'error'] }],
      'no-restricted-globals': ['error', { name: 'fetch', message: NO_DIRECT_FETCH }],
      // The all-in-one editor of the library mounts English menus that take no labels.
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: '@react-email/editor',
              importNames: ['EmailEditor'],
              message: 'Use the localized studio editor (src/features/marketing/studio/email-editor).',
            },
          ],
        },
      ],
      'no-restricted-properties': [
        'error',
        { object: 'window', property: 'fetch', message: NO_DIRECT_FETCH },
        { object: 'globalThis', property: 'fetch', message: NO_DIRECT_FETCH },
        { object: 'self', property: 'fetch', message: NO_DIRECT_FETCH },
      ],
    },
  },
  {
    // XSS (A8-08), tests included.
    files: ['src/**/*.tsx'],
    rules: {
      'no-restricted-syntax': ['error', ...NO_UNSANITIZED_HTML_SYNTAX],
    },
  },
  {
    // Dates (QA-CLOCK-FE) in the application code. A later block replaces 'no-restricted-syntax' instead of
    // merging it, so the XSS selectors are repeated here. Tests may build fixtures freely.
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/**/__tests__/**', 'src/**/*.test.{ts,tsx}', 'src/test/**'],
    rules: {
      'no-restricted-syntax': ['error', ...NO_UNSANITIZED_HTML_SYNTAX, ...NO_UTC_DATE_PART_SYNTAX],
    },
  },
  {
    // i18n (A9-25): user-visible text in JSX goes through t() with keys in it.json and en.json.
    // Warn only: it reports literal JSX text and literal values of user-visible attributes.
    files: ['src/**/*.tsx'],
    // supplier-shell.tsx is dead code deleted by task SU-16.
    ignores: ['src/**/__tests__/**', 'src/**/*.test.tsx', 'src/test/**', 'src/features/supplier/supplier-shell.tsx'],
    plugins: { i18next },
    rules: {
      'i18next/no-literal-string': [
        'warn',
        {
          mode: 'jsx-only',
          'jsx-attributes': {
            include: ['placeholder', 'title', 'alt', 'aria-label', 'aria-description', 'label', 'description', 'message'],
          },
          callees: {
            exclude: [
              'i18n(ext)?', 't', 'require', 'cn', 'clsx', 'register', 'watch', 'setValue', 'getValues', 'trigger',
              'navigate', 'format', 'formatDate', 'formatDateTime', 'formatCurrency', 'toLocale\\w*',
              'Intl\\.\\w+', 'Date', 'URLSearchParams', 'searchParams\\.\\w+', 'window\\.open',
              'setParams', 'includes', 'startsWith', 'endsWith', 'indexOf', 'split', 'join', 'replace',
              'querySelector\\w*', 'getElementById', 'addEventListener', 'removeEventListener', 'invalidateQueries',
            ],
          },
          'object-properties': {
            exclude: ['[A-Z_-]+', 'weekday', 'year', 'month', 'day', 'hour', 'minute', 'second', 'timeZone', 'style', 'currency', 'queryKey', 'variant', 'size', 'mode'],
          },
          words: {
            exclude: [
              // symbols, numbers and punctuation (including typographic ones)
              '[\\s\\d!-/:-@[-`{-~·•—–×✓✔○Δ€£%©→←↑↓]+',
              /^[\p{Extended_Pictographic}\s]+$/u,
              // constants, codes and identifiers (e.g. H501, IT-12345-0123456789)
              '[A-Z0-9_-]+',
              // URLs and domains used as examples
              '(https?://|www\\.)\\S*',
              // brand and product names
              'CasaZen', 'CASAZEN', 'Google Maps', 'Stripe', 'Auth0', 'Airbnb', 'Booking\\.com', 'iCal',
            ],
          },
        },
      ],
    },
  },
  {
    // Playwright code is not React: its fixtures receive a callback named `use`,
    // which react-hooks mistakes for React's use() hook.
    files: ['e2e/**/*.ts', 'playwright.config.ts'],
    rules: {
      'react-hooks/rules-of-hooks': 'off',
    },
  },
])
