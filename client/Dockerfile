FROM node:22-alpine AS builder
WORKDIR /app

# Install dependencies (only package.json layer cached)
COPY package*.json ./
RUN npm ci

# Copy sources and build
COPY . .

# React reads these while building, not when the container starts.
# An empty REACT_APP_BASE_URL means the API is on the same address as the page.
ARG REACT_APP_BASE_URL=""
ARG REACT_APP_CLOUDINARY_CLOUD_NAME
ENV REACT_APP_BASE_URL=$REACT_APP_BASE_URL \
    REACT_APP_CLOUDINARY_CLOUD_NAME=$REACT_APP_CLOUDINARY_CLOUD_NAME
RUN npm run build

# Stage 2 — serve with nginx
FROM nginx:alpine

# Remove default nginx content
RUN rm -rf /usr/share/nginx/html/*

# Copy custom nginx config
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Copy built static files
COPY --from=builder /app/build /usr/share/nginx/html

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
