FROM node:20-alpine

WORKDIR /app

# openssh-client is used by the UniFi provider to query/restart the remote container via SSH
RUN apk add --no-cache openssh-client

COPY package*.json ./
RUN npm install --omit=dev

COPY server.js version.json ./
COPY server/ ./server/
COPY views/ ./views/
COPY public/ ./public/

# Pre-set environment variables so Docker / Unraid UIs expose all fields automatically
ENV PORT=3000 \
    EDGEROUTER_URL="https://192.168.5.1" \
    EDGEROUTER_USER="" \
    EDGEROUTER_PASS="" \
    EDGEROUTER_WAN_IF="eth0" \
    PROCURVE_HOST="192.168.5.2" \
    PROCURVE_COMMUNITY="public" \
    PROCURVE_PORT=161 \
    PROCURVE_CACHE_TTL_MS=5000 \
    UNIFI_URL="https://192.168.5.98:8443" \
    UNIFI_USER="" \
    UNIFI_PASS="" \
    UNIFI_SITE="default" \
    UNIFI_ALLOW_INSECURE_TLS="true" \
    UNIFI_CONTAINER="unifi-network-application" \
    UNIFI_DOCKER_HOST="root@192.168.5.10" \
    PIHOLE_API_URL="http://192.168.5.21/api" \
    PIHOLE_PASSWORD="" \
    PIHOLE_SID=""

EXPOSE 3000

CMD ["node", "server.js"]
