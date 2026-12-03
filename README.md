# mnd-system-webapp

The platform operations control plane of the `com.mnd.store` platform: a React 19 + Vite single-page app (JavaScript, custom SCSS, TanStack Query) for system operators, security administrators and IT. It is a thin, permission-driven client of the real backends through one base URL, `/api`.

## Commands
| Command | What it does |
| --- | --- |
| `npm install` / `npm ci` | install dependencies |
| `npm run dev` | dev server; `/api/*` is proxied to `API_PROXY_TARGET` (default `http://localhost:8081`) |
| `npm run build` | production build into `dist/` |
| `npm run lint` | ESLint |
| `npm test` | Vitest (`npm run test:watch` to watch) |
| `npm run test:e2e` | Playwright with stubbed backends |

Copy `.env.example` to `.env.local` to change local settings. Never put credentials in a `VITE_*` value.

## Where to start
Read [`CONTEXT.md`](CONTEXT.md), then [`.rules/RULES.md`](.rules/RULES.md).
