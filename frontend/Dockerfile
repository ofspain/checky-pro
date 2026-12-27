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
# pnpm at the exact version in package.json; npm checks the package's integrity hash. Node 26 has no corepack.
RUN npm install -g pnpm@12.14.0
WORKDIR /repo
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY frontend/package.json frontend/
COPY libs/ts/api-client/package.json libs/ts/api-client/
RUN pnpm install --frozen-lockfile --filter frontend...
COPY libs/ts/api-client libs/ts/api-client
COPY frontend frontend
RUN pnpm -C frontend build

# nginx 1.30.6, unprivileged (UID 101, listens on 8080; multi-arch index)
FROM nginxinc/nginx-unprivileged:stable-alpine@sha256:f5116ed4606f3eb015dd4a8e28cb9b351476dc0ad4bc6e9f93b19cec130cdf03
COPY frontend/nginx/frontend.conf frontend/nginx/landing.conf /etc/nginx/
COPY --from=build /repo/frontend/dist /usr/share/nginx/app/app
COPY infra/local/landing/index.html infra/local/landing/logo.png /usr/share/nginx/landing/
USER 101
EXPOSE 8080
CMD ["nginx", "-c", "/etc/nginx/frontend.conf", "-g", "daemon off;"]
