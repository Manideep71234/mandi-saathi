FROM node:22-alpine

WORKDIR /app

COPY package*.json ./
RUN npm install --omit=dev

COPY src ./src
COPY data ./data

RUN mkdir -p /app/storage

ENV PORT=4000
ENV DATA_DIR=/app/storage

EXPOSE 4000

CMD ["npm", "start"]

