# Nginx e Cloudflare — API, CORS e uploads (detalhado)

Contexto alinhado ao projeto: API em `api.example.com`, Node (Fastify) em `127.0.0.1:3001`, frontend na Hostinger e/ou `localhost` em desenvolvimento.

---

## 1. Nginx (VPS)

### 1.1 Problemas que isto resolve

| Sintoma | Causa comum no Nginx |
|--------|----------------------|
| Upload falha / 413 | `client_max_body_size` pequeno (default costuma ser 1m) |
| Timeout no envio de ficheiro | Timeouts de proxy curtos |
| CORS “estranho” no browser após upload longo | Resposta **413/504** do Nginx/Cloudflare **sem** cabeçalhos CORS (o browser acusa CORS mesmo com a API correta) |
| Ficheiro grande trava | `proxy_request_buffering on` a bufferizar demais (opcional desligar para streaming) |

**Importante:** O CORS é aplicado pela **aplicação Node** (`@fastify/cors`). O Nginx não substitui isso; mas se o Nginx devolver erro **antes** de chegar ao Node, o browser vê resposta **sem** `Access-Control-Allow-Origin` e reporta erro de CORS.

### 1.2 Exemplo de `server` completo (HTTPS após Certbot)

Ficheiro típico: `/etc/nginx/sites-available/api.example.com`

Substitua `api.example.com` se usar outro hostname.

```nginx
# Limite global opcional (alinhar com MAX_UPLOAD_MB na API, ex. 100 MB)
client_max_body_size 100m;

server {
    listen 80;
    listen [::]:80;
    server_name api.example.com;

    # Se usar Certbot, ele costuma redirecionar HTTP -> HTTPS
    location / {
        return 301 https://$host$request_uri;
    }
}

server {
    listen 443 ssl http2;
    listen [::]:443 ssl http2;
    server_name api.example.com;

    # Certbot preenche estes paths:
    ssl_certificate     /etc/letsencrypt/live/api.example.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/api.example.com/privkey.pem;
    include /etc/letsencrypt/options-ssl-nginx.conf;
    ssl_dhparam /etc/letsencrypt/ssl-dhparams.pem;

    # Uploads: limite de corpo (app e multipart ate 100 MB com MAX_UPLOAD_MB=100)
    client_max_body_size 100m;

    location / {
        proxy_pass http://127.0.0.1:3001;
        proxy_http_version 1.1;

        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;

        # WebSockets (se no futuro usar)
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection $connection_upgrade;

        # Timeouts para uploads grandes / rede lenta
        proxy_connect_timeout 600s;
        proxy_send_timeout    600s;
        proxy_read_timeout    600s;
        send_timeout          600s;

        # Opcional: enviar o corpo em streaming ao Node (ajuda em ficheiros grandes)
        proxy_request_buffering off;

        proxy_cache_bypass $http_upgrade;
    }
}
```

Se o Certbot não tiver criado o bloco `map` para `Connection` upgrade, pode usar só:

```nginx
proxy_set_header Connection 'upgrade';
```

como no teu doc antigo.

### 1.3 Aplicar e testar

```bash
sudo nginx -t
sudo systemctl reload nginx
```

Teste de tamanho (substitua o token e o caminho do ficheiro):

```bash
curl -v -o /dev/null -w "%{http_code}\n" \
  -H "Authorization: Bearer SEU_TOKEN" \
  -F "attachmentType=ARTE_ORCAMENTO" \
  -F "file=@./um-ficheiro.pdf" \
  "https://api.example.com/quotes/UUID_DO_ORCAMENTO/upload"
```

- **413** → aumentar `client_max_body_size` no `server` ou em `http {}`.
- **502/504** → Node caído, porta errada, ou timeout (aumentar valores acima).

### 1.4 OPTIONS (preflight CORS)

Não é obrigatório tratar OPTIONS só no Nginx: o Fastify + `@fastify/cors` responde ao preflight **se** o pedido chegar ao Node. Garanta que **não** tens um `location` que devolve 404 em `OPTIONS` antes do `proxy_pass`.

### 1.5 Logs

```bash
sudo tail -f /var/log/nginx/error.log
```

Procurar por `client intended to send too large body` (413 por limite).

---

## 2. Cloudflare (DNS / proxy)

### 2.1 Registo DNS da API

- **Nome:** `api5` (ou o subdomínio que usares)
- **Tipo:** A (ou CNAME para o alvo que a Hostinger/VPS indicar)
- **Conteúdo:** IP da VPS (ex.: `203.0.113.10`) se for A
- **Proxy:** laranja (proxied) ou cinza (DNS only)

**Quando usar “DNS only” (cinza):**  
Para isolar problemas (SSL entre Cloudflare e origem, WAF a bloquear POST, cache). Em produção estável, costuma-se manter **proxied** para ocultar IP e usar regras Cloudflare.

### 2.2 SSL/TLS — modo recomendado

Menu: **SSL/TLS** → **Overview**

- Com Certbot **válido** no Nginx (Let's Encrypt): modo **Full (strict)**.
- Se o certificado do servidor for autoassinado ou inválido, o Cloudflare pode falhar; corrigir o certificado na VPS em vez de baixar para “Flexible” na API (Flexible não é ideal para API própria).

### 2.3 Cache — a API não deve ser cacheada

Menu: **Caching** → **Configuration** → **Cache Rules** (ou **Page Rules** em contas antigas)

Criar regra para o hostname da API, por exemplo:

- **If:** Hostname equals `api.example.com`
- **Then:** Cache status **Bypass** (ou “Eligible for cache” = off)

Objetivo: POST/PUT e respostas JSON não ficarem guardadas na CDN.

### 2.4 Upload — limite através da Cloudflare

Na Cloudflare há limite de tamanho de upload no plano gratuito (ordem de **100 MB** por pedido; valores exatos dependem do plano e documentação atual). Para ficheiros até **25 MB** da app, normalmente não é o gargalo; se um dia subires muito acima, pode ser necessário **upload direto à origem** (DNS only) ou plano superior.

### 2.5 WAF / Bot Fight / Security Level

Menu: **Security** → **WAF**, **Bots**, **Settings**

- **WAF Managed Rules:** em casos raros bloqueiam POST multipart. Se nos eventos (Security → Events) vires bloqueio para `multipart/form-data` no path `/quotes/.../upload`, criar **WAF exception** ou **Skip** para esse path e método POST.
- **Bot Fight Mode / Super Bot Fight Mode:** podem interferir; testar com regra mais permissiva no subdomínio da API.
- **Security Level:** “Essentially off” ou “Low” no subdomínio da API (via rule) se houver falsos positivos.

### 2.6 Rocket Loader, Email Obfuscation, Auto Minify

Estas opções afetam **HTML no browser**. O subdomínio da **API** não serve HTML da app; em geral **não** são o problema. O frontend na Hostinger pode ter “Auto Minify” a afetar JS — para a **API** não é relevante.

### 2.7 CORS e Cloudflare

A Cloudflare **não** substitui a lista de origens permitidas: isso continua no **`.env` / código** do backend (`FRONTEND_URL`, `CORS_ORIGINS`, localhost para dev).

A Cloudflare só “participa” quando:

- bloqueia o pedido (WAF) → o browser pode ver resposta sem CORS;
- devolve erro de origem (522, 524) → idem.

Por isso: **logs** em Cloudflare (Analytics / Security Events) + **nginx error.log** + **pm2 logs**.

### 2.8 Development: frontend em `http://localhost:5173`

Isto **não** passa pela Cloudflare. O browser envia `Origin: http://localhost:5173`. O **backend** tem de permitir essa origem (já previsto no código e em `CORS_ORIGINS` no `.env`). O Nginx na VPS só precisa de **não** cortar o corpo (`client_max_body_size`) e de fazer **proxy** correto.

---

## 3. Checklist rápido

1. Nginx: `client_max_body_size 30m;` no `server` da API.  
2. Nginx: timeouts de proxy generosos para upload.  
3. `nginx -t` + `reload`.  
4. Cloudflare: **Bypass cache** para o hostname da API.  
5. Cloudflare: SSL **Full (strict)** com certificado válido na VPS.  
6. Cloudflare: rever **WAF/Events** se POST falhar sem chegar ao Node.  
7. Backend `.env`: `CORS_ORIGINS` com `http://localhost:5173` e URL(s) do frontend em produção.  
8. `pm2 restart` após alterar `.env` ou código.

---

## 4. Referência cruzada

- Deploy geral: `01-deploy-producao-vps-hostinger.md`  
- Variáveis: `backend/.env.example`
