# Deploy de Producao - Backend VPS + Frontend Hostinger

## Contexto atual

- API backend: `api.example.com`
- IP VPS: `203.0.113.10`
- Dominio temporario frontend: `https://meu-site.example.com/`
- DNS ja apontado no Cloudflare (aguardando propagacao).

## Padrao de diretorios na VPS

- Backend app: `/srv/orcamento/backend`
- Logs app: `/srv/orcamento/logs`
- Storage de anexos: `/srv/orcamento/storage`
- Backups: `/srv/orcamento/backups`

Comandos iniciais:

```bash
sudo mkdir -p /srv/orcamento/backend /srv/orcamento/logs /srv/orcamento/storage /srv/orcamento/backups
sudo chown -R $USER:$USER /srv/orcamento
```

## Variaveis de ambiente sugeridas (backend)

Arquivo: `/srv/orcamento/backend/.env`

```env
NODE_ENV=production
PORT=3001
API_BASE_URL=https://api.example.com
FRONTEND_URL=https://meu-site.example.com
DATABASE_URL=postgresql://appuser:SENHA_EXEMPLO@203.0.113.10:5432/orcamento
JWT_SECRET=trocar_por_segredo_forte
JWT_REFRESH_SECRET=trocar_por_refresh_forte
UPLOAD_ROOT=/srv/orcamento/storage
```

## Credenciais PostgreSQL (fornecidas)

- Banco: `orcamento`
- Usuario proprietario: `appuser`
- Host: `203.0.113.10`
- Porta: `5432`
- Senha: `SENHA_EXEMPLO`

## PM2

Instalar:

```bash
npm i -g pm2
```

Subir app (entrypoint atual do projeto):

```bash
cd /srv/orcamento/backend
pm2 start dist/server.js --name orcamento-backend --time
pm2 save
pm2 startup
```

Comandos uteis:

```bash
pm2 status
pm2 logs orcamento-backend
pm2 restart orcamento-backend
```

## Nginx - API

Arquivo: `/etc/nginx/sites-available/api.example.com`

```nginx
server {
    listen 80;
    server_name api.example.com;

    location / {
        proxy_pass http://127.0.0.1:3001;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }
}
```

Ativar:

```bash
sudo ln -s /etc/nginx/sites-available/api.example.com /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx
```

TLS:

```bash
sudo certbot --nginx -d api.example.com
```

## CORS temporario (fase de propagacao)

Permitir:

- `https://meu-site.example.com`

Depois da propagacao do frontend final, incluir tambem o dominio oficial.

Exemplo Node/Nest/Fastify (conceitual):

```ts
const allowedOrigins = [
  'https://meu-site.example.com',
  'https://seu-dominio-frontend-final.com',
];
```

## Checklist rapido de validacao em producao

- DNS resolve `api.example.com` para `203.0.113.10`.
- `curl -I https://api.example.com` retorna 200/301/302.
- `pm2 status` com processo online.
- Upload de arquivo criando pasta no storage.
- Frontend temporario consumindo API sem erro de CORS.

## Frontend de validacao (Vite)

Projeto local: `frontend/`

Ambiente:

```env
VITE_API_URL=https://api.example.com
```

Build local:

```bash
cd frontend
npm install
npm run build
```

Deploy dos arquivos estaticos para hospedagem:

- Enviar conteudo da pasta `frontend/dist/` para o host do frontend.
- Validar login e listagem de clientes/orcamentos na interface.
