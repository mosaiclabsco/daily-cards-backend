# daily-cards-backend

Backend (Supabase) e admin web (Next.js na Vercel) do app de cards diários.
O app Expo fica em `../mobile` e fala direto com o Supabase via RLS + RPCs. Tudo vive no schema `dailycards` (banco compartilhado com outros apps); clientes usam `db: { schema: "dailycards" }`.

## Estrutura

- `supabase/migrations/` — schema, RLS e RPCs (`0001_init.sql`) agendamento pg_cron (`0002_cron.sql`) catálogo de lançamento (`0003_launch_catalog.sql`) adesão/exclusão por app (`0004_shared_auth.sql`), proteção do ledger (`0005_private_migration_ledger.sql`) e referências das correções (`0006_correction_references.sql`).
- `supabase/seed.sql` — fontes de trend iniciais e 7 cards de exemplo (Desenvolvimento de software), apenas para desenvolvimento. O catálogo vem das migrações: 19 profissões, 13 completas e 6 Carreira & Negócio no BR.
- `supabase/tests/` — testes do banco em PGlite (sem Docker).
- `src/app/admin/` — painel: cards, revisão, trends, importar, lista de espera.
- `src/app/api/` — webhook RevenueCat, exclusão de conta, crons (trends e e-mails).
- `scripts/generate-cards.mts` — gera rascunhos com a API do Claude.

## Regras que o banco garante

| Recurso | Grátis | Premium | Onde é checado |
| --- | --- | --- | --- |
| Card do dia (trilha) | Sim | Sim | `get_track` |
| Dias anteriores | Últimos 3 dias | Desde que começou | `get_track` |
| Explicação da pergunta | Bloqueada (`locked: true`) | Sim | `card_json` |
| Profissões seguidas | 1 | Todas | `follow_area`; depois do downgrade só a primeira fica acessível |
| Favoritos | Últimos 3 dias | Todos | `list_favorites` |
| Nota e sugestão de correção | Sim | Sim | `rate_card`, `report_card` (limite de 20 por dia) |
| Admin | — | — | tabela `admins` + `dailycards_private.require_admin()` em toda RPC `admin_*` |

Premium só vem da tabela `subscriptions`, escrita pelo webhook do RevenueCat com o estado confirmado na API REST dele. O app nunca informa o próprio plano.
O widget roda com o cache local do app, então o bloqueio do widget para quem é grátis é feito no app.

### Trilha por usuário

O card de cada dia sai da posição do usuário na sequência da profissão (`user_areas.started_on`), seguindo a agenda fixa (seg termo, ter dica, qua pergunta, qui termo, sex trend, sáb dica, dom pergunta). Quem entra depois começa do primeiro card. Ao acabar os cards de um tipo, a sequência recomeça. Card pausado ou removido sai da rotação e o próximo do mesmo tipo assume.
A trend é global: um card por profissão e semana (`weekly_picks`), mostrado na sexta.

## Contrato para o app (Expo)

Cliente Supabase com a publishable key e a sessão do usuário (Supabase Auth: e-mail e senha, Google, Apple).

| Chamada | Quem | Uso |
| --- | --- | --- |
| `from('areas').select()` / `from('area_countries').select()` | anon | Lista de profissões no onboarding |
| `rpc('get_sample', { p_area_slug, p_locale, p_country })` | anon | Card de amostra antes da conta |
| `rpc('join_waitlist', { p_email, p_profession, p_locale })` | anon | "Minha profissão não está aqui" |
| `rpc('save_profile', { p_relationship, p_locale, p_country, p_timezone })` | usuário | Adesão explícita ao app ou atualização do próprio perfil (`works`, `studies`, `curious`; fuso IANA) |
| `rpc('follow_area', { p_area })` / `rpc('unfollow_area', { p_area })` | usuário | Erro `premium_required` na 2ª profissão sem premium |
| `rpc('get_track', { p_area, p_from, p_to })` | usuário | Cache do widget: `hoje-2` até `hoje+14` (no máximo 31 dias por chamada) |
| `rpc('rate_card', { p_card, p_score })` | usuário | 1 a 5; muda a nota se repetir |
| `rpc('report_card', { p_card, p_category, p_text, p_source })` | usuário | `incorrect`, `outdated`, `incomplete`, `confusing`, `context`; referência opcional em texto ou HTTPS, até 1000 caracteres, sem controles, protocolos inseguros ou credenciais |
| `rpc('toggle_favorite', { p_card })` / `rpc('list_favorites')` | usuário | Favoritos |
| `from('subscriptions').select()` | usuário | Só o próprio status |
| `POST /api/account/delete` com `Authorization: Bearer <access_token>` | usuário | Excluir conta Daily Cards; preserva identidade Auth e outros apps |
| `rpc('delete_account')` | usuário | Mesma exclusão atômica da própria adesão ao app; sem user_id de entrada |

`get_track` devolve uma lista de `{ day, card_id, area_id, version, type, layer, widget_text, body, locked, question, source_url, source_label, fact_date, community_updated, my_rating, favorited }`.
No RevenueCat, o app chama `Purchases.logIn(<id do usuário no Supabase>)` e o entitlement se chama `premium`.

## Rodar local

```bash
pnpm install
cp .env.example .env.local   # preencher
pnpm test                    # banco em PGlite + unitários
pnpm dev                     # admin em http://localhost:3000/admin
```

Gerar rascunhos: `pnpm cards:generate --area software --type term --count 10`, depois colar o JSON em Admin › Importar, revisar e publicar.

## Colocar no ar

1. **Supabase**: antes de aplicar, executar `supabase/diagnose.sql` e conferir se há schemas, tabelas e migrações Daily Cards. Para instalação realmente nova, gerar um arquivo revisável com `node scripts/setup-sql.mjs /tmp/dailycards-initial.sql` e executar no SQL Editor. Ele aplica todas as migrações em uma transação, sem seed e sem tocar em schemas dos outros apps; recusa schemas Daily Cards existentes. Guarda um ledger próprio em `dailycards_private.schema_migrations`. Em base existente, auditar e aplicar somente pendências; não inferir ausência do banco por erro de exposição REST. O ledger manual não substitui nem altera `supabase_migrations` dos demais apps. Usar a região `us-west-2` (Oregon; app global, funções da Vercel em `pdx1`), compartilhado com outros apps. As migrações numeradas podem ser aplicadas em ordem depois da auditoria. `supabase/seed.sql` é somente de desenvolvimento; não publicar seus exemplos ou fontes sem revisão. O catálogo não depende de rodar o seed. Em banco existente, aplicar também `0003_launch_catalog.sql`: preserva UUIDs, vínculos, conteúdo, desativações e outros países; atualiza nomes/chaves, ordem e camadas BR das 19 profissões. Incluir apenas `dailycards` do app em Settings › Data API › Exposed schemas, preservando a lista dos demais apps; nunca expor `dailycards_private`.
2. **Auth**: ativar confirmação de e-mail, Google e Apple. Configurar o e-mail de recuperação de senha.
3. **Admin**: criar o usuário em Authentication e rodar `insert into dailycards.admins (user_id) values ('<uuid>');`.
4. **Vercel**: projeto com Root Directory `backend`; cadastrar as variáveis do `.env.example`. Os crons estão em `vercel.json` (diários, compatíveis com o plano Hobby).
5. **pg_cron**: as regras de feedback rodam de hora em hora pela migração `0002_cron.sql`. Conferir em Database › Cron Jobs.
6. **RevenueCat**: entitlement `premium`; webhook para `https://<domínio>/api/webhooks/revenuecat` com o header `Authorization: Bearer <REVENUECAT_WEBHOOK_SECRET>`; chave secreta v1 em `REVENUECAT_SECRET_API_KEY`.

## Auth compartilhado e exclusão

A identidade é global ao projeto. A migração `0004_shared_auth.sql` remove o trigger global que inscrevia todo usuário neste app. `save_profile` cria/atualiza apenas o perfil de `auth.uid()`; `follow_area` exige essa adesão. Perfis já existentes são preservados. Assinaturas anteriores comprovam adesão e recebem perfil na atualização, sem importar todos os usuários do Auth.

`POST /api/account/delete` mantém os status 204/401/500 e ignora qualquer user_id no corpo. Usa a chave pública e o bearer validado, sem service role, para chamar `delete_account()`. A RPC apaga perfil, favoritos, notas, sugestões, fila de e-mail, lista de espera do e-mail da identidade, papel admin e assinatura do Daily Cards; remove autoria vinculada e redige os payloads do cache de eventos preservando deduplicação. Não apaga `auth.users`, outros schemas ou assinatura na loja. O cliente encerra somente sua sessão local. Adesão posterior começa com os dados do app vazios; direitos de compra devem ser reconciliados com a loja no bloco RevenueCat.

O webhook consulta a adesão em `dailycards.profiles`; um usuário só existir em Auth não autoriza criar assinatura Daily Cards. A FK protege contra inserção após exclusão concorrente. Isso não pretende validar eventos, cobrança ou remoção de dados no provedor externo nesta etapa.

Contrato versionado em `../postman/specs/account-delete.openapi.yaml`. Testes de rota cobrem bearer rejeitado e corpo forjado; testes PGlite comprovam isolamento por usuário, preservação de um segundo app, ausência de adesão automática, exclusão repetida e atualização de assinantes antigos. Nenhuma exclusão real foi executada.

## Instalação remota verificada em 2026-12-04

Professional Daily Cards foi auditado antes da aplicação: sem schemas, tabelas ou migrações Daily Cards. A instalação nova foi aplicada pelo MCP oficial em uma transação, sem seed de conteúdo. Migrações registradas pelo Supabase: `20261204151911_dailycards_initial_shared_auth`, `20261204152044_dailycards_private_migration_ledger_rls` `20261204161232_dailycards_correction_references` e `20261204164217_dailycards_offline_bundle`. O histórico privado registra os arquivos `0001` a `0007` com SHA-256; migrações aplicadas não devem ser reescritas.

Estado conferido: 19 profissões, 13 completas e 6 Carreira & Negócio no BR; zero cards e zero perfis do app após a instalação. Todas as 19 tabelas, inclusive o ledger privado, têm RLS. Não existe trigger Daily Cards em `auth.users`. Cron `dailycards-feedback-rules` ativo no minuto 7 de cada hora. A Data API manteve public/graphql_public e acrescentou somente dailycards; dailycards_private continua fora da API. As variáveis públicas locais de mobile e backend estão configuradas, sem secret/service_role no mobile.

Verificação local após a instalação: 53 testes, TypeScript e lint aprovados. Coleção `../postman/collections/dailycards-public-api` validada e executada contra o projeto real: 9 requisições e 9 asserções passaram. Catálogo/camadas HTTP 200, perfis anônimos vazios, amostra vazia enquanto não há conteúdo, save_profile/delete_account/get_track/report_card anônimos HTTP 401, schema privado HTTP 406. Isso valida o acesso anônimo e a exposição; não comprova sincronização autenticada, entrega de e-mail, exclusão de usuário real, assinatura ou UI móvel. Testes de isolamento autenticado e multi app seguem cobertos localmente pelo PGlite.

O Advisor concluiu security/performance/health e manteve avisos. As RPCs SECURITY DEFINER do app são intencionais, com search_path vazio e autorização nos entry points; amostra e lista de espera são públicas, as demais exigem sessão e admin quando aplicável. Conferir [execução anônima](https://supabase.com/docs/guides/database/database-linter?lint=0028_anon_security_definer_function_executable) e [execução autenticada](https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable) ao alterar essas permissões. A função preexistente public.rls_auto_enable não foi modificada. Há também [políticas permissivas sobrepostas](https://supabase.com/docs/guides/database/database-linter?lint=0006_multiple_permissive_policies) no SELECT de trend_sources, para revisar sem mudar a autorização de admin. Os avisos não foram declarados resolvidos.

Mobile conectado localmente a perfil, profissão principal, conteúdo, salvos e feedback reais; 59 testes mobile (incluindo SDK/HTTP sintético) e 56 backend passaram. A migração 0006 também foi aplicada e conferida no ledger. O admin apresenta referências enviadas por usuários como texto inerte; essa alteração Next.js depende de deploy. Pendente: validar a sessão autenticada e os fluxos no aparelho, publicar conteúdo revisado; configurar o deploy Next.js e validar exclusão pelo novo endpoint. Não habilitar a URL de exclusão no mobile apontando para uma versão antiga que ainda apagava a identidade global do Auth. SMTP, Google/Apple e RevenueCat continuam em seus blocos de integração.

## Pacote offline

`rpc('get_offline_bundle', { p_area })` exige sessão e profissão seguida/acessível. Nenhum user_id, plano, data ou validade é aceito do cliente. Retorna `user_id`, `area_id`, `primary_area_id`, `timezone`, `locale`, `country`, `today`, `generated_at`, `valid_until`, `premium_until`, `cards` e `favorites`. O intervalo inclui hoje e os próximos 13 dias, mais os dois dias anteriores se acessíveis; dias sem conteúdo não são inventados. `valid_until` é a meia-noite local de hoje +14; `premium_until` é nulo no grátis ou o menor valor entre vencimento da assinatura e validade do pacote. Favoritos têm `saved_at` para reaplicar a janela gratuita ao avançar offline. Explicações de perguntas grátis continuam removidas no servidor.

O app não apresenta cards futuros no arquivo. Após o premium vencer, limita o arquivo aos últimos três dias, tranca explicações e mantém somente a profissão principal. Revogações e remoções novas são refletidas na próxima sincronização; o pacote inteiro vence em 14 dias. A persistência do aparelho não concede autorização a RPCs. Contrato em `../postman/specs/offline-bundle.openapi.yaml`.

Aplicação de 0007 conferida pelo ledger e pelos grants da função: anon sem execute, authenticated com execute, SECURITY DEFINER com search_path vazio. Os 63 testes backend passaram incluindo pacote/validade, assinatura expirada, profissão secundária após downgrade, acesso de outra conta, favoritas e conteúdo pausado/camada indisponível. A função não cria tabelas, perfis, conteúdo ou assinatura.
