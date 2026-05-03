<div align="center">

# Orçamento Inteligente

### Plataforma SaaS para gestão comercial de orçamentos, anexos e fluxo de aprovação

[![TypeScript](https://img.shields.io/badge/TypeScript-6-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-8-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vitejs.dev/)
[![Node.js](https://img.shields.io/badge/Node-LTS-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![Fastify](https://img.shields.io/badge/Fastify-5-000000?style=for-the-badge&logo=fastify&logoColor=white)](https://fastify.dev/)
[![Prisma](https://img.shields.io/badge/Prisma-ORM-2D3748?style=for-the-badge&logo=prisma&logoColor=white)](https://www.prisma.io/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Database-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Nginx](https://img.shields.io/badge/Nginx-Proxy-009639?style=for-the-badge&logo=nginx&logoColor=white)](https://nginx.org/)

*Frontend em React · API REST em Fastify · Dados relacionais com Prisma · Deploy em VPS + CDN*

</div>

---

## Visão de negócio

O **Orçamento Inteligente** é uma aplicação web pensada para **consultorias e equipas comerciais** que precisam de:

- **Padronizar** a criação de orçamentos (dados comerciais, prazos, cliente e vendedor).
- **Centralizar documentos** (PDF e imagens: arte do orçamento, comprovantes, aprovações).
- **Controlar o ciclo de vida** do pedido: rascunho → envio para análise → aprovação ou reprovação com **motivo explícito** para o representante.
- **Governança por perfis** (Master, Gestor, Representante), com trilho de auditoria e regras claras de quem edita, quem analisa e quem exclui.

**Proposta de valor:** reduzir retrabalho, evitar perda de ficheiros em e-mails soltos e dar **visibilidade** à gestão sobre o que está à espera de decisão — com uma interface moderna e um painel orientado a KPIs.

---

## Perfis e experiência do utilizador

| Perfil | Foco na aplicação |
|--------|-------------------|
| **Representante** | Criar orçamentos e clientes próprios, anexar provas, acompanhar status e **ler o motivo** quando o pedido é reprovado. |
| **Gestor** | Visão global, alteração de status, análise de fila, **visualização rica** do orçamento (impressão), exclusões sensíveis. |
| **Master** | Mesmas capacidades de gestão com peso máximo em políticas críticas (ex.: exclusões). |

---

## Funcionalidades em destaque

- Autenticação **JWT** e sessão por token.
- CRUD de **clientes** e **orçamentos** com filtros (datas, cliente, vendedor, status).
- **Anexos** com upload multipart, pré-visualização e remoção (com regras por estado).
- **Fluxo “Enviar para análise”** com validação de campos e anexos obrigatórios.
- **Dashboard** distinto por perfil: indicadores para representante (último orçamento por cliente) e para gestão (fila em análise, distribuição por status).
- **Visualizador de orçamento** (Gestor/Master): modal com dados, imagens/PDF e **impressão**.
- API preparada para **CORS**, limites de upload alinhados a **Nginx** e boas práticas de deploy.

---

## Stack técnica (logos)

As imagens abaixo são *badges* estáveis (Shields.io + logos oficiais) — ideais para README e LinkedIn.

<p align="center">
  <img src="https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black" alt="React" />
  <img src="https://img.shields.io/badge/React_Router-7-CA4245?style=flat-square&logo=reactrouter&logoColor=white" alt="React Router" />
  <img src="https://img.shields.io/badge/Vite-8-646CFF?style=flat-square&logo=vite&logoColor=white" alt="Vite" />
  <img src="https://img.shields.io/badge/TypeScript-6-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/ESLint-9-4B32C3?style=flat-square&logo=eslint&logoColor=white" alt="ESLint" />
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Node.js-LTS-339933?style=flat-square&logo=nodedotjs&logoColor=white" alt="Node.js" />
  <img src="https://img.shields.io/badge/Fastify-5-000000?style=flat-square&logo=fastify&logoColor=white" alt="Fastify" />
  <img src="https://img.shields.io/badge/Prisma-6-2D3748?style=flat-square&logo=prisma&logoColor=white" alt="Prisma" />
  <img src="https://img.shields.io/badge/Zod-4-3E67B3?style=flat-square&logo=zod&logoColor=white" alt="Zod" />
  <img src="https://img.shields.io/badge/PostgreSQL-16+-4169E1?style=flat-square&logo=postgresql&logoColor=white" alt="PostgreSQL" />
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Nginx-Reverse_Proxy-009639?style=flat-square&logo=nginx&logoColor=white" alt="Nginx" />
  <img src="https://img.shields.io/badge/Let's_Encrypt-TLS-F9A825?style=flat-square&logo=letsencrypt&logoColor=black" alt="Let's Encrypt" />
  <img src="https://img.shields.io/badge/PM2-Process_Manager-2B037A?style=flat-square&logo=pm2&logoColor=white" alt="PM2" />
</p>

---

## Arquitetura (visão lógica)

```mermaid
flowchart TB
  subgraph client["Browser"]
    SPA["SPA React (Vite)"]
  end
  subgraph edge["Edge"]
    CDN["CDN / TLS"]
    NX["Nginx"]
  end
  subgraph vps["VPS"]
    API["Fastify API"]
    FS["Storage de anexos"]
  end
  subgraph data["Dados"]
    PG[("PostgreSQL")]
  end
  SPA --> CDN --> NX
  NX --> API
  API --> PG
  API --> FS
```

- **Frontend:** build estático servido por Nginx (ou equivalente).
- **Backend:** Node em processo gerido (ex.: PM2), atrás de Nginx com HTTPS.
- **Ficheiros:** disco dedicado (`UPLOAD_ROOT`), fora do repositório.

---

## Estrutura do repositório

```
Or-amento/
├── frontend/          # SPA — React, React Router, Vite, TypeScript
├── backend/           # API — Fastify, Prisma, JWT, multipart
├── deploy/            # Exemplos de configuração Nginx
├── docs/              # Documentação de produto, deploy e handoff
└── Readme.md          # Este ficheiro (vitrine / onboarding)
```

Documentação detalhada: **`docs/README.md`** e **`docs/documentacao/07-handoff-desenvolvimento-e-historico.md`**.

---

## Como executar localmente

**Requisitos:** Node.js LTS, PostgreSQL acessível, variáveis em `.env` (ver `*.env.example`).

```bash
# Backend
cd backend
npm install
npx prisma generate
npx prisma migrate dev   # ou migrate deploy em CI
npm run dev              # tsx watch

# Frontend (outro terminal)
cd frontend
npm install
npm run dev              # Vite — URL no terminal
```

Build de produção do frontend: `npm run build` → pasta `frontend/dist`.

---

## Metodologia e práticas de engenharia

- **TypeScript** end-to-end no frontend e no backend para contratos explícitos.
- **Validação** de entrada com **Zod** na API e formulários consistentes na UI.
- **Separação por módulos** na API (`auth`, `clients`, `quotes`, `users`, `system`).
- **Documentação viva** em `docs/` + changelog para **handoff** entre máquinas ou equipas.
- **Deploy reprodutível:** Nginx + TLS, limites de corpo alinhados a uploads, CORS explícito.
- **Segurança em camadas:** JWT, RBAC por rota, paths de ficheiro sanitizados, sem segredos no Git.

---

## Ideias e evolução (roadmap sugestivo)

- Notificações por e-mail quando o status muda ou quando há reprovação.
- Histórico de versões do orçamento e diff de campos.
- Exportação PDF gerada no servidor a partir do modelo de negócio.
- API pública documentada (OpenAPI) e testes E2E (Playwright).
- Métricas (tempo médio em análise, taxa de aprovação por vendedor).
- Internacionalização (i18n) se o negócio abrir mercados adicionais.

---

## Licença e autor

Projeto desenvolvido no âmbito da **Auctus Consultoria** — uso interno / cliente conforme contrato.

---

<div align="center">

**[Documentação](./docs/README.md)** · **[Handoff técnico](./docs/documentacao/07-handoff-desenvolvimento-e-historico.md)**

*README pensado como vitrine para recrutadores e novos membros da equipa.*

</div>
