#!/bin/bash
# Script para configurar SSL após DNS estar propagado

echo "🔐 Configurando SSL para p.vgomes.com.br..."

# Parar nginx temporariamente
systemctl stop nginx

# Obter certificado
certbot certonly --standalone -d p.vgomes.com.br --non-interactive --agree-tos --email contato@vgomes.com.br --preferred-challenges http

# Reiniciar nginx
systemctl start nginx

# Atualizar configuração do nginx com SSL
cat > /etc/nginx/sites-available/p.vgomes.com.br << 'NGINX_EOF'
server {
    listen 80;
    listen [::]:80;
    server_name p.vgomes.com.br;

    # Permitir validação ACME do Let's Encrypt
    location /.well-known/acme-challenge/ {
        root /var/www/html;
        try_files $uri =404;
    }

    # Redirecionar HTTP para HTTPS
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl http2;
    listen [::]:443 ssl http2;
    server_name p.vgomes.com.br;

    # Certificados SSL
    ssl_certificate /etc/letsencrypt/live/p.vgomes.com.br/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/p.vgomes.com.br/privkey.pem;
    include /etc/letsencrypt/options-ssl-nginx.conf;
    ssl_dhparam /etc/letsencrypt/ssl-dhparams.pem;

    # Proxy para o container Docker
    location / {
        proxy_pass http://127.0.0.1:3003;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
        
        # Timeouts
        proxy_connect_timeout 60s;
        proxy_send_timeout 60s;
        proxy_read_timeout 60s;
    }

    # Logging
    access_log /var/log/nginx/p.vgomes.com.br.access.log;
    error_log /var/log/nginx/p.vgomes.com.br.error.log;
}
NGINX_EOF

# Testar e recarregar nginx
nginx -t && systemctl reload nginx

echo "✅ SSL configurado com sucesso!"
echo "🌐 Site disponível em: https://p.vgomes.com.br"
