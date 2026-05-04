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

## Build do backend na VPS (TypeScript)

O script `npm run build` no backend executa `prisma generate` e `tsc`. Isso **depende de dependências de desenvolvimento**: TypeScript, Prisma CLI e `@types/node` estão em `devDependencies`.

- **Errado:** `npm install --omit=dev` e depois `npm run build` (faltam `typescript`, `prisma`, tipos do Node; o build falha ou o Prisma Client fica desatualizado).
- **Certo:** na pasta do backend na VPS, correr **`npm install`** (sem omitir dev) **antes** de `npm run build`. Depois do build, se quiser reduzir disco, pode usar `npm prune --omit=dev` — só faça isso se souber que o processo em PM2 não precisa de ferramentas em `node_modules/.bin` em tempo de execução (o normal é manter o que o `npm install` completo instalou).

Se **não** compilar na VPS e apenas enviar a pasta `dist/` já gerada na sua máquina, a VPS pode usar só dependências de produção para **executar** `node dist/server.js`, mas ainda precisará de `npx prisma migrate deploy` / `prisma generate` conforme o seu fluxo (o pacote `prisma` está em devDependencies — nesse caso costuma-se instalar dependências completas uma vez ou usar `npm install` sem omit na primeira subida).

## Pos-envio para VPS: lista de comandos para colocar 100% no ar

Use esta sequencia sempre que enviar **código-fonte** do backend atualizado via SCP e compilar na VPS.

### 1) Entrar na VPS, dependencias e build

```bash
ssh usuario@203.0.113.10
cd /srv/orcamento/backend
npm install
npm run build
```

### 2) Migracoes e Prisma (se houve alteracao no schema)

```bash
cd /srv/orcamento/backend
npx prisma migrate deploy
npx prisma generate
```

Se a versao da API nao usa `migrate deploy`, rode o comando equivalente ja adotado no seu fluxo.

### 3) Reiniciar API e persistir no boot

Se ja existe processo no PM2:

```bash
pm2 restart orcamento-backend
pm2 save
```

Se for primeira subida:

```bash
pm2 start dist/server.js --name orcamento-backend --time
pm2 save
pm2 startup
```

### 4) Validar Nginx e recarregar

```bash
sudo nginx -t
sudo systemctl reload nginx
```

### 5) Conferir saude da API em producao

```bash
pm2 status
pm2 logs orcamento-backend --lines 100
curl -I https://api.example.com
curl https://api.example.com/system/health
```

### 6) Publicar frontend atualizado

No seu computador local:

```bash
cd frontend
npm install
npm run build
```

Depois, enviar o conteudo de `frontend/dist/` para a hospedagem do frontend (Hostinger), sobrescrevendo os arquivos antigos.

### 7) Validacao final (fim do deploy)

- Abrir o frontend publicado e testar login.
- Confirmar listagem de orcamentos.
- Testar criacao/edicao de orcamento.
- Testar upload de anexo.
- Validar se nao ha erro de CORS no navegador.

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
