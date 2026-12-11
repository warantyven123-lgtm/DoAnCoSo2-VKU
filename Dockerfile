FROM node:22-slim AS builder
WORKDIR /app

# Build React frontend
COPY client/package*.json ./client/
RUN npm --prefix client ci
COPY client ./client
RUN npm --prefix client run build

# Prepare Express + Prisma backend
FROM node:22-slim
WORKDIR /app
RUN apt-get update -y && apt-get install -y openssl && rm -rf /var/lib/apt/lists/*

COPY server/package*.json ./server/
RUN npm --prefix server ci --omit=dev
COPY server ./server
COPY --from=builder /app/client/dist ./client/dist

WORKDIR /app/server
RUN npx prisma generate

ENV NODE_ENV=production
ENV PORT=5000
EXPOSE 5000

CMD ["sh", "-c", "npx prisma db push && node src/seed.js && node src/app.js"]
