FROM node:26-bookworm-slim AS build
WORKDIR /app/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
ENV VITE_GALLERY_DATA_SOURCE=api VITE_GALLERY_API_BASE_URL=/api/v1/ VITE_GALLERY_ID=noora-gallery
RUN npm run build

FROM caddy:2-alpine
COPY deploy/Caddyfile /etc/caddy/Caddyfile
COPY --from=build /app/frontend/dist/ /srv/frontend/
