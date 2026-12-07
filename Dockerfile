# ---- build: compila o TypeScript com todas as dependências
FROM node:26-alpine AS build
WORKDIR /app

RUN npm install -g yarn@1.22.22
COPY package.json yarn.lock ./
RUN yarn install --frozen-lockfile --ignore-scripts

COPY tsconfig.json tsconfig.build.json ./
COPY src ./src
RUN yarn build

# ---- deps: só as dependências de produção
FROM node:26-alpine AS deps
WORKDIR /app

RUN npm install -g yarn@1.22.22
COPY package.json yarn.lock ./
RUN yarn install --frozen-lockfile --production --ignore-scripts && yarn cache clean

# ---- runtime: imagem final, sem código-fonte nem devDependencies
FROM node:26-alpine
WORKDIR /app
ENV NODE_ENV=production APP_ENV=production PORT=3000

COPY --chown=node:node package.json ./
COPY --chown=node:node --from=deps /app/node_modules ./node_modules
COPY --chown=node:node --from=build /app/dist ./dist

USER node
EXPOSE 3000

# Roda as migrations pendentes e sobe a app.
CMD ["sh", "-c", "node node_modules/typeorm/cli.js migration:run -d dist/infra/database/typeorm/gatekepper/connection.js && exec node dist/main.js"]
