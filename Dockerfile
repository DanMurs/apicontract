# Образ промышленного/демо-запуска веб-платформы «АпиКонтракт»
FROM node:22-alpine

LABEL org.opencontainers.image.source="https://github.com/DanMurs/apicontract"

ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=8000

WORKDIR /app

COPY --chown=node:node package.json index.html ./
COPY --chown=node:node css ./css
COPY --chown=node:node js ./js
COPY --chown=node:node modules ./modules
COPY --chown=node:node projects/src ./projects/src

USER node

EXPOSE 8000

HEALTHCHECK --interval=15s --timeout=3s --start-period=5s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 8000) + '/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "projects/src/server.mjs"]
