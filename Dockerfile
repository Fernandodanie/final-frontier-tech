# syntax=docker/dockerfile:1
# Final Frontier Tech — Commercial Platform (Fase 7.1)
# Standalone Node.js LTS runtime (0 npm dependencies, non-root, read-only compatible)

FROM node:22.23.5-bookworm-slim

WORKDIR /app

# Copy only required public runtime files and third-party MIT licenses
COPY --chown=node:node package.json server.mjs ./
COPY --chown=node:node pages/index.html pages/experience.html pages/labs.html pages/caso.html ./pages/
COPY --chown=node:node css ./css
COPY --chown=node:node js ./js
COPY --chown=node:node assets ./assets
COPY --chown=node:node vendor ./vendor

ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=5500 \
    APP_MODE=public

USER node

EXPOSE 5500

CMD ["node", "server.mjs"]
