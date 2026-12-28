# Construction du site, puis nginx sans privilèges root (compatible OpenShift).
FROM node:26-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
# Même npm que dans la CI.
RUN npx --yes "$(node -p 'require("./package.json").packageManager')" ci
COPY . .
RUN npm run build

FROM nginx/nginx-unprivileged:1.30.7-alpine
USER root
RUN apk upgrade --no-cache
USER 101
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 8080
