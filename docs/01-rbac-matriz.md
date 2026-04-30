# Matriz RBAC - SaaS de Orcamentos Inteligentes

## Perfis

- `Master`: acesso total, inclusive sobrescrever bloqueios de status.
- `Gestor`: controle operacional e gerencial, com aprovacoes e visao ampla.
- `Representante`: foco em criacao e acompanhamento dos proprios orcamentos.

## Regras globais

- Cada usuario herda permissoes apenas do seu perfil principal.
- Todas as acoes devem registrar auditoria (quem, quando, recurso, antes/depois).
- Orcamento em status `Aprovado` fica bloqueado para edicao, exceto `Master`.
- Exclusao fisica de registro deve ser restrita a `Master`; demais perfis usam inativacao logica quando permitido.

## Permissoes por menu

| Recurso | Acao | Master | Gestor | Representante |
|---|---|---|---|---|
| Dashboard | Visualizar KPIs globais | Sim | Sim | Nao (somente KPIs proprios) |
| Dashboard | Visualizar KPIs proprios | Sim | Sim | Sim |
| Clientes | Criar | Sim | Sim | Sim |
| Clientes | Editar | Sim | Sim | Sim (somente clientes vinculados aos seus orcamentos) |
| Clientes | Excluir/Inativar | Sim | Sim (inativar) | Nao |
| Orcamentos | Criar | Sim | Sim | Sim |
| Orcamentos | Editar rascunho | Sim | Sim | Sim (somente proprios) |
| Orcamentos | Enviar para analise | Sim | Sim | Sim (somente proprios) |
| Orcamentos | Alterar status analitico | Sim | Sim | Nao |
| Orcamentos | Aprovar/Recusar | Sim | Sim | Nao |
| Orcamentos | Excluir | Sim | Sim (somente rascunho/parado) | Nao |
| Relatorios | Visualizar completos | Sim | Sim | Nao |
| Relatorios | Visualizar proprios | Sim | Sim | Sim |
| Central de Arquivos | Upload | Sim | Sim | Sim (somente proprios) |
| Central de Arquivos | Download | Sim | Sim | Sim (somente proprios) |
| Central de Arquivos | Remover arquivo | Sim | Sim | Nao |
| Gerais > Usuarios | Cadastrar/Editar | Sim | Sim | Nao |
| Gerais > Permissoes | Gerenciar | Sim | Nao | Nao |
| Gerais > Logs | Visualizar | Sim | Sim (somente leitura) | Nao |

## Permissoes por campo no modulo Orcamentos

| Campo | Master | Gestor | Representante |
|---|---|---|---|
| Data criacao (auto) | Leitura | Leitura | Leitura |
| Numero orcamento | Criar/Editar | Criar/Editar | Criar (sem editar apos envio) |
| Cliente | Criar/Editar | Criar/Editar | Criar/Editar (proprio) |
| Local entrega | Criar/Editar | Criar/Editar | Criar/Editar |
| Forma pagamento | Criar/Editar | Criar/Editar | Criar/Editar |
| Observacao pedido | Criar/Editar | Criar/Editar | Criar/Editar |
| Prazo entrega | Criar/Editar | Criar/Editar | Criar/Editar |
| Anexo orcamento aprovado | Criar/Editar | Criar/Editar | Upload quando solicitado |
| Anexo comprovante | Criar/Editar | Criar/Editar | Upload quando disponivel |
| Anexo arte | Criar/Editar | Criar/Editar | Upload obrigatorio no envio |
| Anexos gerais | Criar/Editar | Criar/Editar | Criar/Editar |
| Status | Criar/Editar | Criar/Editar | Leitura |

## Regras por estado

| Status | Master | Gestor | Representante |
|---|---|---|---|
| Iniciado | Edita tudo | Edita tudo | Edita proprio |
| Parado | Edita tudo | Edita tudo | Edita proprio |
| Enviado para analise | Edita campos analiticos e status | Edita campos analiticos e status | Sem edicao, apenas leitura |
| Recusado | Reabre/edita/recusa novamente | Reabre/edita | Pode editar proprio somente se reaberto por Gestor/Master |
| Aprovado | Pode editar (com log obrigatorio) | Sem edicao | Sem edicao |

## Politica de ownership (dados proprios)

- Representante enxerga somente clientes e orcamentos de sua carteira.
- Gestor enxerga dados da equipe/unidade.
- Master enxerga toda a base.

## Acoes auditadas obrigatorias

- Login, logout, falha de autenticacao.
- Criacao/edicao/exclusao de cliente.
- Criacao/edicao/exclusao/envio para analise/mudanca de status do orcamento.
- Upload/download/remocao de arquivo.
- Alteracao de usuario, perfil e permissoes.
