# Handoff de desenvolvimento e histórico técnico

Documento para **continuidade entre duas máquinas** (ou dois colegas): o que existe no repositório, **onde está cada coisa**, **o que já foi feito**, **como foi feito** e **o que verificar** ao retomar o trabalho.

> **Credenciais e segredos** (base de dados, JWT, etc.) não devem ser copiados para chats públicos. Use `backend/.env` local (não versionado) e `backend/.env.example` como modelo. O ficheiro `04-handoff-operacional.md` contém dados operacionais antigos — **valide com a equipa** antes de confiar cegamente em passwords em documentos.

---

## 1. Objetivo deste ficheiro

- Saber **a estrutura de pastas** do projeto Orçamento.
- Entender **frontend + backend + deploy** num único sítio.
- Registar **decisões técnicas e correções** já aplicadas (para não “desfazer” sem querer).
- Ter um **template** no fim para a próxima pessoa deixar o estado do trabalho.

Leitura complementar obrigatória na primeira vez:

| Ficheiro | Conteúdo |
|----------|-----------|
| `docs/README.md` | Índice geral da documentação de produto |
| `docs/documentacao/01-deploy-producao-vps-hostinger.md` | Deploy VPS, PM2, Nginx, TLS |
| `docs/documentacao/02-scp-e-estrutura-backend.md` | SCP e pastas em `/srv/orcamento` |
| `docs/documentacao/05-nginx-cloudflare-cors-uploads.md` | CORS, uploads, Cloudflare, `client_max_body_size` |
| `docs/documentacao/03-changelog.md` | Changelog datado (atualizar ao mudar algo relevante) |
| `docs/documentacao/04-handoff-operacional.md` | Handoff operacional mais antigo (checkpoint) |

---

## 2. Estrutura de pastas do repositório

```
Or-amento/
├── backend/                 # API Node (Fastify) + Prisma
│   ├── src/
│   │   ├── app.ts           # Registo CORS, JWT, multipart, rotas, alias /quote-upload
│   │   ├── server.ts        # Entrada
│   │   ├── config/env.ts    # Variáveis validadas (Zod)
│   │   ├── lib/             # prisma, save-upload (ficheiros em disco)
│   │   ├── modules/         # routes por dominio: auth, clients, quotes, users, system
│   │   └── plugins/auth.ts  # JWT authenticate
│   ├── prisma/
│   │   ├── schema.prisma
│   │   └── migrations/
│   ├── .env                 # Local/prod (NÃO commitar)
│   └── .env.example
├── frontend/                # SPA Vite + React + TypeScript
│   ├── src/
│   │   ├── App.tsx          # Estado global, rotas, handlers de API
│   │   ├── main.tsx         # Router basename (VITE_BASE_PATH)
│   │   ├── lib/api.ts       # API_URL, authHeaders*, fetch upload multipart
│   │   ├── types.ts         # Tipos partilhados + ATTACHMENT_SLOTS + statusLabelPt
│   │   ├── layout/AppLayout.tsx
│   │   ├── pages/           # DashboardPage, QuotesPage, ProfilePage, LoginPage, UsersPage
│   │   └── components/      # ErrorDialog, QuoteViewerModal, …
│   ├── index.html           # Comentário opcional __ORCAMENTO_API_URL__
│   ├── .env / .env.example  # VITE_API_URL
│   └── public/
├── deploy/                  # Exemplos Nginx (api5, app) para copiar à VPS
├── docs/                    # Documentação de produto + documentacao/
└── (sem git no snapshot inicial do utilizador — usar Git entre máquinas se possível)
```

---

## 3. Fluxo recomendado entre duas máquinas

1. **Preferível:** repositório Git (commit + push num remoto; pull na outra máquina).
2. **Sem Git:** copiar a pasta inteira `Or-amento` (excluir `node_modules` e `backend/dist` para ir mais leve) e nas duas máquinas correr `npm install` em `backend/` e `frontend/`.
3. **Sempre:** manter `backend/.env` e `frontend/.env` **fora** do controlo de versão; alinhar variáveis com `.env.example`.
4. Após alterações relevantes: atualizar **`docs/documentacao/03-changelog.md`** e a secção **Template** no fim deste ficheiro.

---

## 4. Backend (resumo técnico)

- **Framework:** Fastify.
- **Auth:** JWT em `Authorization: Bearer`.
- **CORS:** `FRONTEND_URL`, `CORS_ORIGINS` no `.env`; `credentials: true` — o browser exige `Access-Control-Allow-Origin` igual ao `Origin` do frontend (ex.: `https://app.example.com`).
- **Uploads:** `@fastify/multipart`; ficheiros gravados sob `UPLOAD_ROOT` (ex. `/srv/orcamento/storage`), ano/mês/quoteId.
- **Correção importante (multipart “pendente”):** o handler de upload **não pode** guardar a parte `file` e sair do `for await (request.parts())` sem **consumir o stream** antes de o iterador terminar (última parte = ficheiro). A gravação passou a ser **dentro do loop** ao receber o campo `file` (`backend/src/modules/quotes/routes.ts` — `postQuoteMultipartUpload`).
- **Rotas úteis de anexo:** `POST /quote-upload/:id`, `POST /quotes/:id/upload`, `POST /quotes/:id/attachments/upload` (multipart: `attachmentType` + `file`).
- **Orcamento (cliente livre):** `POST/PUT /quotes` aceitam `clientName` (texto livre); backend resolve/gera cliente internamente para manter compatibilidade.
- **Validação de orcamento:** salvar exige numero, cliente/contratante, local de entrega, forma de pagamento e observacoes.
- **Numero duplicado:** quando `quoteNumber` ja existe, API devolve conflito com mensagem amigavel (nao erro 500 generico).
- **Usuarios/perfil:** Master pode redefinir senha (`PUT /users/:id/password`); qualquer usuario pode atualizar nome/e-mail/senha no proprio perfil (`PUT /users/me`).
- **Exclusao:** apenas **GESTOR** e **MASTER** podem `DELETE` clientes e orcamentos (`clients/routes.ts`, `quotes/routes.ts`).
- **Listagem de orçamentos:** `GET /quotes` devolve cada orçamento com **`rejectionReason`** quando `status === RECUSADO` (última entrada em `quote_status_history` com `toStatus = RECUSADO` e campo `reason`).
- **TypeScript (IDE / build):** `backend/tsconfig.json` **não** usa `compilerOptions.types: ["node"]`; os tipos do Node vêm de `@types/node` após `npm install`. O script `npm run build` executa `tsc` e exige **devDependencies** instaladas. Na VPS, não correr `npm install --omit=dev` **antes** de `npm run build` (ver guia de deploy).

---

## 5. Frontend (resumo técnico)

- **Build:** `npm run build` em `frontend/` gera `dist/`.
- **Tipos Vite:** `src/vite-env.d.ts` contém `/// <reference types="vite/client" />` (tipos de `import.meta.env` e imports de recursos). Evitar `types: ["vite/client"]` isolado no `tsconfig.app.json` para não gerar erro de “Cannot find type definition file” quando `node_modules` ainda não existe.
- **`VITE_API_URL`:** URL **pública HTTPS** da API (não `http://127.0.0.1:3001` no build que o browser do utilizador vai executar). Fallback em código: `https://api.example.com` em `src/lib/api.ts`.
- **Override sem rebuild:** `window.__ORCAMENTO_API_URL__` em `index.html` (ver comentário no ficheiro).
- **DELETE / POST sem body:** usar `authHeadersBearer` (sem `Content-Type: application/json` vazio) para evitar 400 no Fastify (`App.tsx`).
- **Cliente no orcamento:** campo de texto livre obrigatorio (nao depende de cadastro manual em aba Clientes).
- **Inputs de ficheiro:** o CSS global não deve forçar `height`/`padding` em `input[type="file"]`; há botão **“Escolher ficheiros…”** + input escondido (`QuoteFilePickButton` em `QuotesPage.tsx`).
- **Orçamentos — rascunho vs servidor:** em “Novo orçamento” os anexos são rascunho até **Salvar**; em “Editar” o upload é imediato. O dashboard faz **fetch próprio** a `/clients` e `/quotes` **sem query** para não herdar filtros da página Orçamentos (`DashboardPage.tsx`).
- **Visualizar orçamento (GESTOR/MASTER):** `QuoteViewerModal.tsx` — modal com dados, imagens/PDF em blob, impressão (`window.print()` + CSS print).
- **Motivo de reprovação:** tabela e painel mostram textarea só leitura quando `status === RECUSADO` e `rejectionReason` vem da API.
- **Perfil do usuario:** nova aba **Perfil** para atualizar nome, e-mail e senha no proprio login.
- **Dashboard:** KPIs para representante e para gestor/master com foco em orcamentos e fila de analise.

---

## 6. Deploy (muito resumido)

- **API:** Nginx → `proxy_pass` Node (ex. `127.0.0.1:3001`); `client_max_body_size` alinhado ao limite de upload; `proxy_request_buffering off` para multipart. Ver `deploy/nginx-api.example.com.conf`.
- **Frontend estático:** Nginx `root` ao `dist`; domínio app separado da API. Ver `deploy/nginx-app.example.com.conf`.
- **Após alterar backend na VPS:** rebuild local ou na máquina de build + copiar + `pm2 restart`.
- **Após alterar só frontend:** `npm run build` + copiar `dist/`.

---

## 7. Histórico de alterações funcionais (consolidado)

Esta lista resume evoluções descritas neste handoff e no código atual (não substitui o Git log se existir).

| Área | O quê |
|------|--------|
| API / CORS | Origens permitidas e credenciais alinhadas ao frontend em produção |
| Upload | Consumo do stream multipart dentro do iterador; rotas curtas `/quote-upload` |
| Frontend fetch | `authHeadersBearer` em DELETE e POST sem corpo |
| Anexos UI | Botão + input oculto; hint rascunho vs Rede |
| RBAC delete | Só GESTOR/MASTER excluem cliente e orçamento |
| Listagem quotes | `rejectionReason` para RECUSADO |
| Dashboard | Novo layout; dados próprios sem filtros |
| Visualizador | Modal + PDF/imagem + impressão (GESTOR/MASTER) |
| Orcamento/cliente | Cliente livre por texto (`clientName`) sem cadastro manual |
| Validacao salvar | Numero, cliente/contratante, local, pagamento e observacoes obrigatorios |
| Erro amigavel | Duplicidade de numero de orcamento retorna conflito explicito |
| Perfil e senhas | Aba Perfil (`/perfil`), `PUT /users/me` e reset de senha por Master |
| TypeScript / tooling | `vite-env.d.ts`; sem `types` forçados no tsconfig que dependam só do JSON; build backend na VPS com `npm install` completo antes de `tsc` |

---

## 8. Checklist — abrir o projeto noutro PC

- [ ] Node.js LTS instalado.
- [ ] `cd backend && npm install && npx prisma generate` (e migrar se necessário).
- [ ] `cd frontend && npm install`.
- [ ] Se o editor mostrar erros em `tsconfig` (“Cannot find type definition file for …”), confirmar que `npm install` correu nas duas pastas e recarregar a janela do editor se necessário.
- [ ] Copiar `.env` / `.env.example` e preencher segredos.
- [ ] `npm run dev` no backend e no frontend (portas conforme `package.json`).
- [ ] Ler `03-changelog.md` e preencher o template no fim **deste** ficheiro com o que mudou hoje.

---

## 9. Template de passagem (copiar para a próxima sessão)

```text
Data (AAAA-MM-DD):
Máquina / pessoa:
Branch ou pasta sincronizada:

Alterações feitas (ficheiros / áreas):
-
-

Como testar localmente:
-
-

Deploy (se aplicável):
- [ ] frontend dist
- [ ] backend / PM2
- [ ] Nginx

Problemas encontrados / workarounds:
-
-

Próximo passo imediato:
-
-
```

---

## 10. Manutenção deste documento

Quando implementar uma funcionalidade grande ou corrigir um bug de produção:

1. Atualizar **`03-changelog.md`** (data + impacto).
2. Acrescentar uma linha curta na **tabela da secção 7** deste ficheiro, se fizer sentido.
3. Usar o **template da secção 9** no chat ou num commit para a outra máquina.
