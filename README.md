# Daily Cards (nome provisório)

App de conhecimento diário por profissão: um card por dia no widget, trends com fonte, nota e sugestão de correção, paywall por assinatura. Lançamento no Android, em pt-BR, com código e dados prontos para outros países.

Documento do MVP: https://claude.ai/artifact/4jMVU5CVyc3acZixbxdp2q

## Estrutura

| Pasta | O quê | Deploy |
| --- | --- | --- |
| `backend/` | Supabase (migrações, RLS, RPCs, seed, testes) + Next.js: admin, webhook do RevenueCat, crons, exclusão de conta | Vercel, Root Directory `backend`, região `pdx1` |
| `mobile/` | App Expo (React Native, Expo Router). Fala direto com o Supabase | EAS Build/Submit (lojas) e EAS Update |

O catálogo de lançamento é instalado pela migração `0003_launch_catalog.sql`, com as mesmas 19 profissões do mobile (13 completas e 6 Carreira & Negócio no Brasil). A estrutura foi aplicada e validada no Supabase remoto em 2026-12-04, incluindo as migrações de Auth compartilhado e histórico privado. O catálogo já responde pela API.

O banco é compartilhado com outros apps por enquanto: tudo do Daily Cards fica nos schemas `dailycards` e `dailycards_private`, e todo cliente Supabase usa `db: { schema: "dailycards" }`. O contrato de RPCs está em [`backend/README.md`](backend/README.md#contrato-para-o-app-expo).

## Primeiros passos

```bash
pnpm install                 # workspace pnpm (node-linker=hoisted por causa do Expo)

cp backend/.env.example backend/.env.local
cp mobile/.env.example mobile/.env.local

pnpm test                    # testes do banco (PGlite) e unitários do backend
pnpm backend                 # admin em http://localhost:3000/admin
pnpm android                 # app no emulador/aparelho Android
```

No app, dependência nativa entra sempre com `pnpm --filter @daily-cards/mobile exec expo install <pacote>`.

## Prévia mobile local

O app já tem uma prévia navegável com onboarding por etapas e abas Hoje, Explorar, Salvos e Perfil. O fluxo começa com uma apresentação da marca e depois separa área, profissão, relação, amostra antes da conta, acesso ao cadastro, ativação opcional de lembrete diário, tutorial ilustrativo do widget e oferta demonstrativa. O catálogo local tem 19 profissões, com avisos nas profissões limitadas a Carreira & Negócio. O tutorial segue automaticamente o sistema do aparelho; o navegador recebe uma orientação genérica. Explorar separa os cards por tipo, com glossário em ordem alfabética e busca, perguntas com resultado/placar e abertura individual. Salvos tem lista e filtro por tipo. A fonte fica dentro do card. Respostas e primeira tentativa das perguntas são persistidas localmente. O compartilhamento abre a interface do aparelho; no navegador, copia título, resumo e fonte, sem a explicação da pergunta. Os cards também têm nota de 1 a 5 editável e formulário de correção com categoria obrigatória, texto e referência opcionais. A sugestão é salva como rascunho local: nada é enviado à revisão nesta prévia. São três cards de demonstração em Desenvolvimento de software, incluindo uma pergunta interativa e links de fonte. As outras profissões mostram um estado sem amostras.

A prévia continua disponível sem cadastro e sem variáveis de ambiente do Supabase. A tela de conta usa Supabase Auth quando há configuração local. Preferências, favoritos, respostas, notas, rascunhos de correção e cards marcados como lidos ficam no aparelho, no namespace `dailycards:preview:v1`. O progresso do onboarding é salvo a cada resposta/etapa e retomado ao reabrir. Em Perfil, o botão temporário **Reiniciar onboarding (teste)** apaga só o rascunho do fluxo, preservando salvos e leituras. A primeira abertura desta nova versão apresenta o novo fluxo a quem usou a prévia antiga.

Cadastro e entrada por e-mail, reenvio de confirmação, recuperação e troca de senha estão implementados com Supabase Auth; entrega de e-mail e retorno ao app ainda precisam de validação real. Widget e compra ainda não estão ativos. O paywall tem **Continuar grátis** e não inicia trial nem assinatura. A gravação local é serializada, e a confirmação do rascunho só aparece após o armazenamento concluir. Entrar na conta ainda não sincroniza os dados da prévia nem concede plano; a integração autenticada continua em `TASKS.md`. As datas ilustrativas não representam a agenda publicada pelo backend.

A conta fica em **Perfil → Criar conta ou entrar** e na etapa de conta do onboarding. Senhas ficam apenas no formulário; a sessão é persistida em namespace isolado do projeto, e a renovação acompanha o app em primeiro plano. Confirmação e recuperação usam PKCE no mesmo aparelho em que o fluxo começou. Google e Apple têm fluxo OAuth preparado, mas só aparecem com `EXPO_PUBLIC_SOCIAL_AUTH_ENABLED=true`, após configurar e validar os dois provedores (incluindo Apple no iOS). A exclusão com confirmação aparece depois de definir `EXPO_PUBLIC_BACKEND_URL` como origem HTTPS do backend; a identidade vem do bearer e é conferida pela rota existente no servidor.

O mobile está conectado localmente ao projeto **Professional Daily Cards**, restaurado pelo usuário. Uma consulta real confirmou cadastro por e-mail e confirmação ativos, Google/Apple inativos. Em 2026-12-04 a auditoria confirmou instalação nova; schemas, catálogo e RPCs foram aplicados e a Data API passou a expor dailycards. Os oito testes HTTP anônimos passaram, incluindo negação sem login e inacessibilidade do schema privado. As URLs de retorno foram adicionadas pelo usuário, sem inspeção do painel nesta sessão. Nenhum cadastro, envio de e-mail ou exclusão real foi executado pelos testes.

Para outros ambientes, copiar `mobile/.env.example` para `.env.local`; nunca colocar `service_role`/secret no mobile. Em Supabase → Authentication → URL Configuration, cadastrar o retorno do build (`dailycards://account/callback`), o endereço exato do Expo Go em uso (`exp://<IP-do-Metro>:8081/--/account/callback`) e o endereço web usado (`http://localhost:8081/account/callback` no desenvolvimento). Expo Go usa URL variável; confirmar links e login social também em build próprio antes de publicar. Manter a confirmação de e-mail ligada. O arquivo `.env.local` é ignorado pelo Git.

Testes HTTP reproduzíveis, somente com fixtures sintéticas, estão em [`postman/README.md`](postman/README.md). Sem a variável da simulação, o teste HTTP é pulado. Cadastro, SMTP, retorno dos links, Google/Apple e exclusão continuam sujeitos à conferência no ambiente real.

O lembrete diário local é opcional e gratuito no Android/iOS. A permissão só é solicitada ao tocar em **Ativar lembrete e continuar** ou salvar a configuração em Perfil. O Perfil consulta o agendamento do sistema, permite alterar/desligar e agendar um teste para dali a 5 segundos; tocar na notificação abre Hoje. Preferências antigas não ativam lembretes automaticamente. Pular ou reiniciar o onboarding preserva qualquer agendamento existente; para desligá-lo, use a configuração do Perfil. No navegador, a escolha do onboarding é apenas uma preferência, sem notificações.

O agendamento usa `expo-notifications`, sem push remoto, token, servidor ou permissão de alarme exato. O sistema mantém a repetição diária e pode atrasar a entrega por economia de bateria ou ajustes do aparelho. A entrega real, mudanças de fuso e reinício precisam ser conferidos em Android/iOS; bundles compilados não comprovam entrega. No Expo Go, feche e reabra o projeto após esta instalação e use **Perfil → Lembrete diário → Testar em 5 segundos** após ativar.

```bash
pnpm mobile
pnpm --filter @daily-cards/mobile test
pnpm --filter @daily-cards/mobile typecheck
pnpm --filter @daily-cards/mobile lint
```

Validação local em 2026-12-03: TypeScript, lint e 50 testes passaram com a simulação HTTP local ativa; bundles web, iOS e Android compilados pelo Metro. A revisão visual em aparelho continua pendente. Em 2026-12-04 o banco foi instalado e exposto na API; nenhum card de exemplo foi publicado e o app não foi publicado nas lojas.

## Telas conectadas à conta

Após entrar, o app carrega o catálogo BR do servidor e pede confirmação explícita da profissão/relação antes de criar o perfil Daily Cards. Hoje, Explorar (busca por tipo e paginação), Salvos, notas e sugestões passam pelas RPCs autenticadas. Falha de conexão não substitui dados da conta pelos exemplos. Cada operação captura o bearer; respostas atrasadas de outra sessão são ignoradas. Favoritos e notas só mudam após confirmação/reconsulta, sem repetir mutações automaticamente.

Os limites de arquivo, favoritos e explicação de perguntas continuam no banco. Não há compra ou trial ativado. Respostas das perguntas são locais por conta, card e versão; ainda não sincronizam entre aparelhos. Perfil pode atualizar a relação com a profissão, configurar o lembrete e reiniciar o onboarding de teste sem apagar dados da conta; “Voltar à minha conta” encerra esse teste.

Em 2026-12-04 o banco permanece sem cards publicados. As telas autenticadas exibem estados vazios até a publicação de conteúdo revisado; o seed de desenvolvimento não foi importado. A prévia sem conta continua independente. Catálogo/amostra pública e lista de espera do onboarding, gestão/troca das profissões e validação autenticada em aparelho permanecem no backlog.

Validação deste bloco: 59 testes mobile com simulação HTTP local do SDK, 56 testes backend, lint e TypeScript de ambos passaram. Bundles Android/iOS/web compilaram e a página inicial carregou no Chrome; nove checks HTTP anônimos reais passaram após a migração. Isso não substitui validação de conta/e-mails, conteúdo real ou UI nativa. Migração 0006 aplicada e conferida no remoto: referências de correção aceitam texto/HTTPS até 1000 caracteres; o admin agora apresenta essas referências como texto, sem hyperlink automático (código local, depende do deploy Next.js).

## Cache de leitura

A conta mantém um pacote com hoje e os próximos 13 dias, além do histórico já autorizado e dos favoritos baixados. O arquivo de cache é isolado por projeto/usuário; a prévia não participa dele. Hoje muda pelo calendário local mesmo sem rede. Explorar e links internos não expõem os dias futuros. Respostas de perguntas continuam locais por card/versão.

O pacote usa validade emitida por `get_offline_bundle`: premium vence no menor prazo entre assinatura e pacote; depois disso o leitor restringe arquivo/favoritos e remove explicações bloqueadas. A leitura inteira vence em 14 dias. Erros temporários permitem leitura da cópia válida; erro de autorização apaga/invalida a cópia. Logout, troca de usuário e exclusão invalidam gravações pendentes e removem os dados cacheados da conta anterior. Falha de disco é avisada; não se confirma uma cópia que não foi salva. Gravações remotas ficam desabilitadas offline, sem fila automática de notas, favoritos ou correções.

O app tenta atualizar ao abrir, retornar ao primeiro plano e trocar o dia. `expo-background-task` registra uma tentativa diária nativa, com intervalo mínimo de 1440 minutos; execução e atrasos dependem do sistema, energia e rede. Não há garantia de executar exatamente à meia-noite ou diariamente com o app encerrado. Na web, a atualização ocorre enquanto o app está aberto. A configuração usa o plugin oficial via CNG; não foram criadas pastas nativas. Conferência de background exige aparelhos/build próprios.

Uma sessão expirada pode continuar lendo a cópia válida quando o refresh do SDK falha temporariamente, sem reutilizar token vencido em RPCs. O SDK pode aguardar/repetir a tentativa de refresh antes de retornar o erro. Sessão revogada não é tratada como falta de rede. Remoção de um card e revogação ainda desconhecidas pelo aparelho só chegam na próxima sincronização; o cache nunca estende sua validade original.

Migração `0007_offline_bundle.sql` aplicada no Supabase em 2026-12-04. Nenhum card foi publicado; conferência do modo avião com conteúdo real e execução do worker em aparelhos permanecem no backlog. Armazenamento do app não é mecanismo de autorização para chamadas ao backend.

## Banco compartilhado entre apps

Um projeto Supabase pode atender vários apps com dados em schemas próprios. Daily Cards usa `dailycards` para a API e `dailycards_private` para helpers/histórico interno. RLS e RPCs verificam identidade, acesso à profissão e plano; schema sozinho não substitui autorização. A base de identidades Auth, os provedores/templates de e-mail, a capacidade e as operações do projeto continuam compartilhados. Uma identidade pode aderir a mais de um app, com perfis e assinaturas separados. Isolamento físico e configurações de Auth totalmente independentes exigem projetos separados.

A migração `0004_shared_auth.sql` remove a criação automática de perfil para todo `auth.users`. O usuário adere ao Daily Cards por `save_profile`; a exclusão do app apaga os dados Daily Cards e preserva a identidade global e os outros apps. O webhook só sincroniza assinatura de quem tem perfil neste app; a assinatura tem FK para esse perfil. Essas mudanças passaram em testes locais com um segundo schema e foram aplicadas no Supabase remoto em 2026-12-04. Exclusão e sessão autenticada reais ainda precisam de validação no aparelho. Alterações na capacidade/plano do Supabase não fazem parte deste bloco.

Antes de instalar, executar [`backend/supabase/diagnose.sql`](backend/supabase/diagnose.sql) no SQL Editor. O gerador [`backend/scripts/setup-sql.mjs`](backend/scripts/setup-sql.mjs) produz instalação nova transacional sem seed de conteúdo; ele recusa schemas Daily Cards já existentes e registra checksums em um histórico privado do app. Para bases existentes, auditar primeiro e aplicar apenas migrações pendentes. Não misturar esse histórico manual com o `supabase db push` de outros repositórios.

## Decisões já tomadas

- **Pacote Android:** `co.mosaiclabs.dailycards`. Não muda depois de publicado no Google Play; confirmar antes do primeiro upload.
- **Dados do app:** catálogo de profissões é público por RLS; cards e feedback só por RPC. Limites do plano grátis são aplicados no banco, nunca só na interface.
- **Premium:** só via webhook do RevenueCat gravando `subscriptions`; o app nunca informa o próprio plano.
- **Conta Google Play pessoal:** primeiro lançamento exige teste fechado com 12+ testadores por 14 dias seguidos.

Backlog em [`TASKS.md`](TASKS.md).

Validação do cache em 2026-12-04: 87 testes da suíte mobile com HTTP local, mais 3 regressões de atualização diária, 63 testes backend, lint/tipos e bundles Android/iOS/web aprovados. Dez requests/asserts anônimos reais passaram após 0007. Nenhum fluxo autenticado real, modo avião ou worker nativo foi declarado validado em aparelho. Ao testar mudanças de dependências no Expo Go, fechar e reabrir o projeto se a sessão anterior não reconhecer os módulos.
