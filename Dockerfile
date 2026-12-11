FROM node:24-alpine
WORKDIR /app
COPY package.json server.js db.js seed.js ./
COPY public ./public
ENV NODE_ENV=production PORT=3000 NOIR_DATA=/data
VOLUME /data
EXPOSE 3000
CMD ["node", "--no-warnings", "server.js"]
