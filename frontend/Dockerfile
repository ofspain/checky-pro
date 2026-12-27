# syntax=docker/dockerfile:1
# The production static image (spec/infra L19, task T3): the SPA under /app and the landing page (/, /logo.png,
# /r/*), served by unprivileged NGINX on 8080. One image, two workloads (OQ-T03-1): the default command serves
# the SPA; the landing Deployment runs  nginx -c /etc/nginx/landing.conf -g 'daemon off;'
#
# Build from the repo root, for arm64:
#   docker buildx build --platform linux/arm64 -f frontend/Dockerfile -t frontend .
#
# No build argument or build-time environment variable may carry an environment-specific value: the same image
# runs in rehearsal and production, and the SPA reaches its API on its own origin.

# node 26.15.1 (multi-arch index)
FROM node:26.15.1-alpine@sha256:5f34ae846dc28d3666d2929d94301a3cf79ca946c36f467525ee869dfb171e33 AS build
# pnpm at the exact version in package.json (Node 26 has no corepack). The tarball is checked against the sha512 that
# pnpm-lock.yaml records for pnpm@12.14.0 (test_t03_frontend_image.py derives it from the lockfile).
RUN wget -q -O /tmp/pnpm.tgz https://registry.npmjs.org/pnpm/-/pnpm-12.14.0.tgz \
 && echo "c18ba6d87993d3d164cb5e8948f32b2c06ee854487e06cd8d86781342fb3e5bb4634367034711e86802baa9c37bea906ce1929ad08d70884c97d801df13389a6  /tmp/pnpm.tgz" | sha512sum -c - \
 && npm install -g /tmp/pnpm.tgz && rm /tmp/pnpm.tgz
WORKDIR /repo
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY frontend/package.json frontend/
COPY libs/ts/api-client/package.json libs/ts/api-client/
RUN pnpm install --frozen-lockfile --filter frontend...
COPY libs/ts/api-client libs/ts/api-client
COPY frontend frontend
# The same gate as CI: oxlint, tsc, then vite. A lint or type error fails the image, and ci.yml reports it first.
RUN pnpm -C frontend build

# nginx 1.30.6, unprivileged (UID 101, listens on 8080; multi-arch index)
FROM nginxinc/nginx-unprivileged:stable-alpine@sha256:f5116ed4606f3eb015dd4a8e28cb9b351476dc0ad4bc6e9f93b19cec130cdf03
COPY frontend/nginx/frontend.conf frontend/nginx/landing.conf /etc/nginx/
COPY --from=build /repo/frontend/dist /usr/share/nginx/app/app
COPY infra/local/landing/index.html infra/local/landing/logo.png /usr/share/nginx/landing/
LABEL org.opencontainers.image.title="themistra-frontend" \
      org.opencontainers.image.description="SPA under /app (default command) or the landing page (nginx -c /etc/nginx/landing.conf)"
USER 101
EXPOSE 8080
CMD ["nginx", "-c", "/etc/nginx/frontend.conf", "-g", "daemon off;"]
