# syntax=docker/dockerfile:1
# mnd-system-webapp production image: the Vite build served by unprivileged nginx on :8080.
# The image serves static files only. /api is same-origin and routed to the backends by the gateway in front of
# it (one base URL, user decision 2026-12-03 (decision 25)), not by this container. TLS is the gateway's job.
# Pattern copied from /mnd-admin-webapp/Dockerfile (shared-code ledger, SYS-033).
#
# Build:
#   docker build -t mnd-system-webapp \
#     --build-arg VITE_OIDC_ISSUER=https://idp.example.vn/realms/mnd \
#     --build-arg VITE_OIDC_CLIENT_ID=system-web .
#
# VITE_* values are compiled into the public bundle, so they are build arguments and every one is public.
# Never pass a secret as a build argument: build arguments stay readable in the image history.
# The same arguments decide the Content-Security-Policy `connect-src` (scripts/render-nginx-conf.mjs): 'self',
# the origin of VITE_API_BASE_URL when it is absolute, and the origin of VITE_OIDC_ISSUER. Nothing else.
# Without VITE_OIDC_ISSUER and VITE_OIDC_CLIENT_ID the sign-in page reports that sign-in is not configured.

ARG NODE_IMAGE=node:22-bookworm-slim
ARG NGINX_IMAGE=nginxinc/nginx-unprivileged:1.28-alpine

FROM ${NODE_IMAGE} AS build
WORKDIR /app
ENV CI=1 \
    PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1

# Dependencies first, so this layer is reused until the manifest or the lockfile changes.
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY . .

ARG VITE_API_BASE_URL=/api
ARG VITE_OIDC_ISSUER=
ARG VITE_OIDC_CLIENT_ID=
ARG VITE_OIDC_SCOPE=
ARG VITE_OIDC_POST_LOGOUT_REDIRECT_URI=
ARG VITE_IAM_ROUTES_LIVE=
ARG VITE_ENVIRONMENT_LABEL=
RUN npm run build && node scripts/render-nginx-conf.mjs /app/dist-nginx/default.conf

FROM ${NGINX_IMAGE}
COPY --from=build /app/dist-nginx/default.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist/ /usr/share/nginx/html/
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s CMD wget -q -O /dev/null http://127.0.0.1:8080/healthz || exit 1
