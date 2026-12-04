# SYS-033: Production container image

- **Status:** Completed (2026-12-04, autopilot run 10) for the file and static-check scope; the image build and run checks are HOST-ONLY (no Docker in the sandbox)
- **Priority:** P2
- **Plan:** [Integration and readiness](../../plans/05-integration-and-readiness.md)
- **Specification:** SAD §17 delivery line (nginx static, CSP without inline scripts, `frame-ancestors 'none'`, referrer policy, no backend address in nginx)
- **Depends on:** SYS-001, SYS-005
- **Gates:** HOST (image build and run)
- **Copies from the admin app:** `Dockerfile`, `nginx/default.conf`, `.dockerignore` (admin commit `30c5d5d`; shared-code ledger rows)

## Objective
A production image of this app: the Vite build served by unprivileged nginx on 8080, with a health endpoint, correct caching and security headers.

## Scope / Non-scope
- In: multi-stage `Dockerfile` (Node 22 build, `nginxinc/nginx-unprivileged`), `nginx/default.conf.template` plus `scripts/render-nginx-conf.mjs` (renders the site config in the build stage), `.dockerignore`, `tests/nginx-conf.test.js`.
- Out: TLS, `/api` routing and HSTS (the gateway's job, one base URL), a runtime-configurable image (values are compile-time public build arguments), image publishing, CI.

## Acceptance criteria
1. `docker build` succeeds; the container runs as a non-root user and listens on 8080.
2. `GET /healthz` answers 200 `text/plain`; any other non-file path answers `index.html` (SPA fallback, `Cache-Control: no-cache`); `/assets/*` is `public, max-age=31536000, immutable` and a missing asset is 404.
3. Every content response carries `Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `X-Frame-Options: DENY`, `Permissions-Policy`; CSP has `frame-ancestors 'none'`, no `unsafe-inline`/`unsafe-eval`, and `connect-src` is exactly `'self'` + the API origin (only when `VITE_API_BASE_URL` is absolute) + the OIDC issuer origin.
4. Build arguments are public `VITE_*` values only; a malformed origin fails the build.
5. Static test parses the rendered config and the CSP; `npm run build` passes.

## Implementation steps
Copy the admin pattern; replace the static config with a template whose security block is generated from the same `VITE_*` values as the bundle; test the generator and the rendered config.

## Ledger
- 2026-12-04 (run 10): brief written and approved under autopilot; built as above.
- **Origin choice (documented):** the CSP origins are derived at BUILD time from the public `VITE_API_BASE_URL` and `VITE_OIDC_ISSUER` build arguments (`scripts/render-nginx-conf.mjs`, run in the build stage right after `npm run build`), not substituted at container start. Reason: the bundle already has those values compiled in, so the policy can never drift from the bundle, needs no `envsubst` entrypoint, and is unit-testable without Docker. Consequence: a different issuer means a rebuild (same as the bundle itself). A runtime-configurable image would need runtime config injection in the SPA; not adopted.
- **What `connect-src` covers:** the API is same-origin (`/api`, `'self'`); `oidc-client-ts` calls the issuer's discovery, token and revocation endpoints from the browser (needs the issuer's CORS to allow this app's origin, an IAM-side matter recorded under SR-01). The sign-in redirect and the end-session redirect are navigations, not governed by `connect-src`. The service chip reads `/health` same-origin.
- **Other directives:** `default-src 'none'`; `script-src 'self'`, `style-src 'self'` (the one runtime style use, `MenuButton`, sets CSS custom properties through the CSSOM, which CSP allows; the build has no inline `<style>`/`<script>`); `img-src 'self' data:`; `font-src 'self'` (fonts are self-hosted and hashed); `manifest-src`, `base-uri`, `form-action` `'self'`; `object-src 'none'`; `frame-ancestors 'none'`. Plus `X-Frame-Options: DENY` for old browsers.
- ASSUMPTION (needs user confirmation): the CSP directive set and origins above (`scripts/render-nginx-conf.mjs`, `buildCsp`), including `img-src ... data:` kept for safety and no `report-uri`/`report-to` (no collector exists).
- ASSUMPTION (needs user confirmation): header values `Referrer-Policy: strict-origin-when-cross-origin` and `Permissions-Policy: accelerometer=(), camera=(), geolocation=(), gyroscope=(), microphone=(), payment=(), usb=()` (`PERMISSIONS_POLICY` in the same script), and no HSTS/COOP/CORP headers here (TLS and transport headers belong to the gateway).
- ASSUMPTION (needs user confirmation): base images `node:22-bookworm-slim` and `nginxinc/nginx-unprivileged:1.28-alpine` as in the admin app; tag pinning by digest is a later hardening step.
- Additions over the admin image: `Cache-Control` also set on `/healthz` (`no-store`), the CSP and `Permissions-Policy` headers, `always` on every `add_header`, the template renderer, and the extra build arguments (`VITE_OIDC_POST_LOGOUT_REDIRECT_URI`, `VITE_IAM_ROUTES_LIVE`, `VITE_ENVIRONMENT_LABEL`; all public).
- Gates: `npx vitest run tests/nginx-conf.test.js --maxWorkers=2` 13 passed; `npx eslint scripts tests/nginx-conf.test.js` clean; `npm run build` pass (postbuild dev-adapter check clean); `dist/index.html` has no inline script or style. Full suite: not run (scoped per testing plan). No `src/styles/` change, no design-sync.
- **Tests to run later (HOST, needs Docker; the orchestrator runs them on the host gate):**
  ```
  docker build -t mnd-system-webapp:gate \
    --build-arg VITE_OIDC_ISSUER=https://idp.example.test --build-arg VITE_OIDC_CLIENT_ID=system-web .
  docker run --rm -d --name system-gate -p 18080:8080 mnd-system-webapp:gate
  curl -fsS localhost:18080/healthz                          # 200, body "ok"
  curl -sI localhost:18080/healthz | grep -i content-type    # text/plain
  curl -sI localhost:18080/ | grep -i content-security-policy   # connect-src 'self' https://idp.example.test, frame-ancestors 'none'
  curl -sI localhost:18080/ | grep -iE 'x-content-type-options|referrer-policy|x-frame-options|permissions-policy|cache-control'
  curl -fsS localhost:18080/events | grep -c '<div id="root">'  # deep-link fallback: 1
  curl -sI localhost:18080/assets/$(docker exec system-gate ls /usr/share/nginx/html/assets | grep '\.js$' | head -1) | grep -i cache-control  # immutable
  curl -s -o /dev/null -w '%{http_code}\n' localhost:18080/assets/missing.js   # 404
  docker exec system-gate id -u                              # not 0
  docker stop system-gate
  ```
  Then in a browser (or the live Playwright config) open the app once against the container and check the console for CSP violations.
- Follow-ups (candidates): digest-pinned base images; a CSP report endpoint; a CI job that builds the image.
- **Host Docker checks PASSED (run 10 orchestrator, `logs/host-gate-system-docker-620a67c.log`, 2026-12-04):** image builds; `/healthz` 200 `ok` `text/plain`; CSP `default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self' https://idp.example.test; manifest-src 'self'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; object-src 'none'`; `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `X-Frame-Options: DENY`, `Permissions-Policy` present; `/events` deep link served `index.html`; hashed asset `public, max-age=31536000, immutable`; missing asset 404; container uid 101 (non-root). Headless Chromium against the container (`/`, `/login`, `/events`, signed out): 0 CSP violations. Scoped host gate at `620a67c` (`logs/host-gate-system-scoped-620a67c.log`): lint clean, vitest 52 files 391 passed / 1 skipped, build OK.
- **Run 11, signed-in screens under the CSP (code analysis, not a browser run):** the only `style={` in `src/` is `src/common/components/ui/MenuButton.jsx:155` (`--menu-top`/`--menu-right` custom properties). React DOM applies a style object through the CSSOM (`style.setProperty`), not through a `style="..."` markup attribute or `setAttribute('style')`, and CSP `style-src` does not govern CSSOM writes, so the floating menu keeps its position under `style-src 'self'`. No change made. STILL HOST-ONLY: a signed-in browser pass against the container (open a floating menu, check the console for CSP violations).
