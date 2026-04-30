# Backend - SaaS Orcamentos

## Rodar local

1. Copie `.env.example` para `.env` e ajuste segredos.
2. Gere cliente Prisma:

```bash
npm run prisma:generate
```

3. Rode migrations:

```bash
npm run prisma:migrate
```

4. Suba em desenvolvimento:

```bash
npm run dev
```

## Build e producao

```bash
npm run build
npm start
```

## Endpoints iniciais

- `GET /system/health`
- `POST /auth/bootstrap-master`
- `POST /auth/login`
- `GET /clients`
- `POST /clients`
- `PUT /clients/:id`
- `GET /quotes`
- `POST /quotes`
- `PUT /quotes/:id`
- `POST /quotes/:id/send-analysis`
- `POST /quotes/:id/status`
- `POST /quotes/:id/attachments`
