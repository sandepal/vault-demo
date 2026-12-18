FROM node:22-alpine
WORKDIR /app
COPY package.json .
RUN npm install --omit=dev
COPY server.js .
COPY index.html .
EXPOSE 8443
CMD ["node","server.js"]
