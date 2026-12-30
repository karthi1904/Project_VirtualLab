# Backend Dockerfile for SAASC Virtual Lab
# Includes Node.js 24 (built-in node:sqlite), Python 3, JDK, GCC, and G++
FROM node:24-bookworm-slim

RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 \
    default-jdk-headless \
    gcc \
    g++ \
    ca-certificates \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev --omit=optional

COPY . .
RUN mkdir -p /app/databases

VOLUME ["/app/databases"]

ENV PORT=5000
ENV LAB_DB_PATH=/app/databases/lab.db
ENV PYTHONUNBUFFERED=1

EXPOSE 5000

CMD ["node", "server.js"]
