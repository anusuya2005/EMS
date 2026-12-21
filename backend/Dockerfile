# ---- Backend image: Node.js + Express ----
FROM node:22-alpine

WORKDIR /app

# 1. Copy only package files first, so Docker can cache the install step
COPY package*.json ./
RUN npm ci --omit=dev

# 2. Copy the rest of the code
COPY . .

# 3. Folder for private uploads, owned by the non-root "node" user
RUN mkdir -p private-uploads && chown -R node:node /app
USER node

EXPOSE 5000
CMD ["node", "server.js"]
