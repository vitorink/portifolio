#!/bin/bash

# Script para gerar screenshots usando Docker (resolve problemas de dependências)
# Execute: bash scripts/generate-previews-docker.sh

echo "🚀 Gerando screenshots usando Docker..."

docker run --rm \
  -v "$(pwd)/public/previews:/app/previews" \
  -v "$(pwd)/scripts:/app/scripts" \
  -v "$(pwd)/package.json:/app/package.json" \
  -v "$(pwd)/node_modules:/app/node_modules" \
  --shm-size=2gb \
  ghcr.io/puppeteer/puppeteer:latest \
  node /app/scripts/generate-previews.js

echo "✅ Screenshots gerados com sucesso!"


