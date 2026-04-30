# Backlog MVP (60-90 dias)

## Objetivo do MVP

Entregar uma versao funcional para operacao real do fluxo de orcamentos, com controle de perfil, anexos, rastreabilidade e visao gerencial basica.

## Priorizacao (MoSCoW)

## Must Have

- Autenticacao e sessao segura.
- Gestao de usuarios com perfis Master, Gestor e Representante.
- CRUD de clientes.
- CRUD de orcamentos com salvar rascunho.
- Envio para analise com validacoes obrigatorias.
- Alteracao de status (iniciado/parado/enviado/recusado/aprovado).
- Bloqueio de edicao em aprovado (exceto Master).
- Upload e vinculacao de anexos por orcamento.
- Dashboard basico com filtros por vendedor/status/periodo.
- Relatorios operacionais basicos.
- Logs de sistema para acoes criticas.

## Should Have

- Alertas visuais para orcamentos iniciados ha mais de 15 dias.
- Tabela de produtividade por vendedor (qtd criada, enviada, aprovada, recusada).
- Exportacao simples de relatorios (CSV).

## Could Have

- Notificacoes por email em mudanca de status.
- Painel de metas por vendedor.

## Wont Have (MVP)

- Multi-tenant completo.
- BI avancado.
- Aplicativo mobile nativo.

## Epicos e historias

## Epico 1 - Fundacao e seguranca

Historias:

- Como usuario, quero autenticar com email e senha para acessar o sistema.
- Como Master, quero cadastrar usuarios e definir perfil para controlar acesso.

Criterios de aceite:

- Login emite token de acesso e refresh token.
- Rotas protegidas por autenticacao.
- Permissoes de menu e acao respeitam perfil.

## Epico 2 - Cadastro de clientes

Historias:

- Como representante, quero cadastrar cliente para gerar orcamento.
- Como gestor, quero editar dados de cliente para manter base atualizada.

Criterios de aceite:

- Cliente pode ser criado e editado com validacoes basicas.
- Busca por nome/documento.
- Representante enxerga apenas clientes vinculados ao seu escopo.

## Epico 3 - Fluxo de orcamentos

Historias:

- Como representante, quero criar orcamento incompleto para continuar depois.
- Como representante, quero enviar para analise somente quando completo.
- Como gestor, quero aprovar ou recusar com rastreabilidade.

Criterios de aceite:

- Salvar rascunho sem todos os campos.
- Enviar para analise valida obrigatorios e anexos obrigatorios.
- Mudancas de status geram historico com usuario e data.
- Orcamento aprovado nao pode ser editado por perfis comuns.

## Epico 4 - Central de arquivos

Historias:

- Como usuario autorizado, quero anexar documentos por orcamento.
- Como gestor, quero localizar anexos por tipo e data.

Criterios de aceite:

- Upload com validacao de tamanho e tipo.
- Arquivos ficam associados ao orcamento.
- Download respeita permissao de ownership.

## Epico 5 - Dashboard e relatorios

Historias:

- Como gestor, quero ver visao consolidada por vendedor e status.
- Como representante, quero ver minha rotina diaria e pendencias.

Criterios de aceite:

- Dashboard com cards de status e filtros.
- Relatorio por periodo, vendedor e status.
- Indicador de itens >15 dias em iniciado.

## Epico 6 - Auditoria e operacao

Historias:

- Como Master, quero trilha de logs para acoes criticas.
- Como Gestor, quero consultar logs sem poder altera-los.

Criterios de aceite:

- Logs armazenam actor, evento, entidade e data/hora.
- Consulta com filtros por periodo e tipo de evento.

## Cronograma sugerido (90 dias)

## Sprint 1 (dias 1-15)

- Setup de repositorio, ambientes e pipeline basica.
- Modelagem inicial de banco.
- Auth (login, refresh, logout) e seed de perfis.

Entregavel:

- Base do sistema autenticada.

## Sprint 2 (dias 16-30)

- Modulo de usuarios/perfis/permissoes.
- Modulo clientes (CRUD + busca).

Entregavel:

- Painel administrativo basico e base de clientes funcional.

## Sprint 3 (dias 31-45)

- Modulo orcamentos (CRUD rascunho).
- Regras de ownership e restricoes por perfil.

Entregavel:

- Fluxo de criacao e edicao de orcamentos em rascunho.

## Sprint 4 (dias 46-60)

- Envio para analise com validacoes.
- Maquina de status + historico de mudancas.
- Bloqueio de edicao pos-aprovacao.

Entregavel:

- Fluxo operacional completo de status.

## Sprint 5 (dias 61-75)

- Central de arquivos com upload/download e metadados.
- Regras de anexos obrigatorios por etapa.
- Logs de sistema.

Entregavel:

- Gestao documental e auditoria minima prontas.

## Sprint 6 (dias 76-90)

- Dashboard, relatorios e refinamentos de UX.
- Testes de regressao e hardening de seguranca.
- Go-live assistido.

Entregavel:

- MVP pronto para uso operacional.

## Definicao de pronto (DoD)

- Funcionalidade implementada com validacoes de negocio.
- Permissoes aplicadas por perfil e escopo.
- Logs de acao critica cobrindo o fluxo.
- Testes minimos de API e fluxo principal aprovados.
- Documentacao tecnica/operacional atualizada.
