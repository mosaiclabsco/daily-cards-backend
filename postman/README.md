# Testes locais de conta e dados

A simulação usa apenas dados sintéticos. O contrato de cada caminho vem da documentação Supabase, do SDK instalado e da rota existente de exclusão. Não foi usado mock publicado pelo provedor: o CLI não tinha sessão utilizável (erro de Keychain); os handlers são fixtures locais próprias, sem pretensão de validar o provedor.

Na raiz do projeto, em um terminal:

```sh
postman simulation run postman/simulations/account.sim.yaml --port 4078 --no-history --output ndjson
```

Em outro terminal, na pasta `mobile`:

```sh
ACCOUNT_SIMULATION_URL=http://localhost:4078/supabase pnpm test
```

Sem `ACCOUNT_SIMULATION_URL`, os testes HTTP são pulados; os testes locais continuam. O processo de simulação termina com Ctrl+C. Não salvar logs com senhas/tokens no Git. Para rotear a exclusão na mesma porta da simulação, o teste adapta a origem ao prefixo `/supabase`; o app continua usando a origem HTTPS configurada do backend.

O teste usa o SDK real e verifica cadastro pendente, reenvio, erro de credenciais, 429, entrada/saída, recuperação PKCE, troca de senha e confirmação HTTP da exclusão. A fixture não valida credenciais ou assinaturas de JWT e não comprova isolamento/autorização do Supabase, entrega de e-mail, UI nativa, login social ou exclusão real. Evidência e pendências em `simulations/account.context.yaml` e `../TASKS.md`.

## Limites da API real após instalação

A coleção `collections/dailycards-public-api` testa o bootstrap anônimo do projeto real, sem cadastrar usuários ou publicar conteúdo. Copie `environments/dailycards.example.environment.yaml` para um arquivo `*.local.environment.yaml` (ignorado pelo Git), preencha a origem Supabase e somente a chave publishable. Nunca passar chave secret/service_role: estes casos precisam executar como anon.

```sh
postman collection lint postman/collections/dailycards-public-api
postman collection run postman/collections/dailycards-public-api -e postman/environments/dailycards.local.environment.yaml
```

Em 2026-12-04, 9 requisições/asserções passaram contra Professional Daily Cards: catálogo com 19 profissões, BR com 13 full/6 career, perfis anônimos sem linhas, amostra null sem conteúdo publicado, save_profile/delete_account/get_track/report_card sem login negados (401) e schema privado não exposto (406). O caso sample é do bootstrap e deve ser revisto quando houver conteúdo aprovado. A coleção não valida sessões/isolamento com usuários reais nem sincronização do app.

O CLI executou a coleção sem login. O relatório YAML via `--output` exigiu login do Postman e não foi produzido; não confundir isso com falha da API. Não enviar ambientes ou relatórios ao Postman sem autorização.

A fixture também cobre perfil, catálogo, trilha vazia e chamadas de adesão/nota/favorito/correção. `live-http.test.mjs` usa dois bearers sintéticos, confere schema e ausência de user_id/plano nas mutações, e verifica negação sem retry. `live-data.test.mjs` verifica respostas vazias/erro, explicação bloqueada e datas locais. Em 2026-12-04, os 59 testes mobile passaram com a simulação ativa. Isolamento/RLS real é testado separadamente com as migrações no PGlite; o handler HTTP não valida JWTs nem implementa RLS.

## Offline e sessão expirada

`offline-http.test.mjs` usa a mesma simulação com X-Fixture-Mode: cache/offline/denied. O SDK real baixa o envelope, uma resposta 503 permite fallback e 403 o invalida. O teste também restaura uma sessão sintética vencida: refresh 503 retorna AuthRetryableFetchError e conserva o armazenamento do SDK; o leitor usa somente a cópia própria válida. Sair com scope local remove a sessão e invalida a cópia mesmo sem revogação remota disponível. O teste pode demorar cerca de 40 segundos por causa dos retries internos do SDK. Não há token real nesses handlers.

Contrato `specs/offline-bundle.openapi.yaml`; coleção pública inclui deny-offline-bundle (sem autenticação não baixa pacote). Isso não valida JWTs do provedor nem comprova execução nativa do job; RLS/grants e regra premium são verificados nos testes PGlite com migrações reais. Não enviar fixtures ou relatórios ao workspace remoto.

Após a migração 0007 em 2026-12-04, a coleção pública passou com 10 requisições/asserções e lint sem erros, incluindo get_offline_bundle anônimo negado. A execução é local, sem envio de resultados ao Postman. Suíte mobile com a fixture ativa: 87 testes passaram; três regressões de troca diária adicionais passaram após a revisão final.
