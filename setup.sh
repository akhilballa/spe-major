#!/bin/bash
# Creates .env with a freshly generated login signing key.
set -e
cd "$(dirname "$0")"

if [ -f .env ]; then
    echo ".env already exists, leaving it unchanged."
    exit 0
fi

sed "s|^JWT_SECRET_KEY=.*|JWT_SECRET_KEY=$(openssl rand -hex 32)|" .env.example > .env
chmod 600 .env
echo "Created .env. Start the app with: docker compose up --build"
