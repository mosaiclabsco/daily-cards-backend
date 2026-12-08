# Tasks

## Abertas

Ordem de trabalho em blocos (estimativa, podendo exigir mais de uma rodada por bloco):
1. Conta e login (código e-mail/senha pronto; validar e-mails/links, configurar Google/Apple e backend de exclusão).
2. Backend real e sincronização (configurar ambientes, conteúdo, perfil, salvos, respostas e feedback).
3. Cache offline de 14 dias e atualização diária (implementado; conferir modo avião e worker em aparelho).
4. Widget Android integrado ao cache e ao acesso premium (APK local validado; conferir em aparelho).
5. Assinaturas e limites reais (RevenueCat e lojas; sem cobrança nesta fase de prévia).
6. Conteúdo, revisão e trends (fontes e validação humana, incluindo as 19 profissões).
7. Preparação para lançamento (analytics, páginas públicas, testes em aparelhos, build e teste fechado da loja).

O catálogo de 19 profissões era o oitavo bloco e está implementado localmente; a aplicação remota faz parte do bloco 2.

### Colocar Supabase e Vercel no ar
- Estado confirmado: backend vinculado localmente ao projeto Vercel `daily-cards-backend`; o mobile foi configurado localmente para Professional Daily Cards com a chave pública fornecida pelo usuário. Auth responde e mantém confirmação de e-mail; Google/Apple estão desligados. Em 2026-12-04 o MCP permitiu auditar e instalar os schemas/migrações Daily Cards; catálogo com 19 profissões e RPCs já expostos na API, com oito testes anônimos reais aprovados. Não foi possível auditar as variáveis remotas porque o conector Vercel exige autorização da equipe. Recursos de produção e RevenueCat continuam sem validação nesta sessão.
- O que fazer: seguir "Colocar no ar" do backend/README (região us-west-2, migrações pendentes (sem seed de demonstração), Auth Google/Apple, admin, envs, webhook).
- Aceite: admin logado em produção; `get_track` respondendo para um usuário de teste; webhook do RevenueCat sandbox gravando `subscriptions`.

### Conferir fontes de trend
- Problema: as URLs de feed do seed foram escritas sem validação online.
- O que fazer: rodar "Buscar fontes agora" no admin, corrigir/desativar as com erro e completar fontes das outras profissões (CFO/Anvisa para Odontologia etc.).
- Aceite: toda profissão com pelo menos 2 fontes ativas sem erro.

### Ligar o app Expo ao backend
- Estado local em 2026-12-04: telas autenticadas usam catálogo BR, perfil/adesão explícita, profissão principal, Hoje, Explorar com paginação, Salvos, notas e correções reais. Prévia independente; erros não viram exemplos nem liberam premium. Referências texto/HTTPS validadas na migração 0006 aplicada no remoto. 59 testes mobile com HTTP sintético, 56 backend, lint e tipos aprovados.
- O que fazer: validar o fluxo autenticado em aparelho com conteúdo revisado; ligar a amostra/lista de espera pública e gerir/trocar profissões seguidas. Implementar sincronização de respostas e leitura com contrato/RLS por usuário (atualmente respostas são locais por conta e versão). Validar limpeza local na exclusão após o deploy da rota nova.
- Aceite: perfil, salvos e feedback conferidos em dois aparelhos/contas reais; limites grátis/premium preservados; nenhuma mistura com dados da prévia. RevenueCat permanece no bloco próprio.

### Conectar o novo onboarding
- Estado local: fluxo por etapas com retomada após reload, oferta demonstrativa com saída grátis e botão temporário de reinício em Perfil. Conteúdo e preferências permanecem locais; o formulário pode criar uma conta real quando acionado pelo usuário, mas nenhum cadastro foi executado pelos testes. Nenhum trial ou assinatura é criado.
- O que fazer: ligar amostra e lista de espera às RPCs, validar conta e recuperação implementadas, validar o perfil confirmado após autenticar, sincronizar a preferência do lembrete e integrar instalação de widget e RevenueCat. Remover o botão de teste antes da publicação.
- Catálogo: migração `0003_launch_catalog.sql` aplicada no remoto, com as 19 profissões conferidas pela API em 2026-12-04.
- Aceite: respostas sincronizadas após login; amostra antes da conta; horário opcional; paywall real com valores/eligibilidade da loja; plano confirmado pelo servidor e acessos grátis/premium testados.

### Conectar notas e sugestões à revisão
- Implementado localmente: telas autenticadas chamam rate_card/report_card e só confirmam após resposta do servidor; a prévia mantém rascunhos independentes. Sem retry automático. Falha de correção preserva o texto no formulário. Admin apresenta referência como texto, sem abrir domínio de usuário automaticamente (depende de deploy).
- Aplicado no remoto: 0006 aceita referências em texto ou HTTPS até 1000 caracteres, sem protocolos inseguros, controles ou credenciais. Testes diretos cobrem validação e negação a anônimos/profissão não seguida.
- O que fazer: publicar conteúdo revisado e conferir nota/relatório na fila com uma sessão real; validar atualização de versão, envio de e-mail e triagem. Criar idempotência de relatório antes de oferecer reenvio automático (a RPC atual não tem chave de idempotência).
- Acesso: grátis/premium autenticados, identidade e profissão conferidas no banco.

### Pendências herdadas do setup do app
- Confirmar o ID do pacote Android (`co.mosaiclabs.dailycards` em `mobile/app.json`) antes do primeiro upload.
- Validar em aparelho as telas autenticadas já implementadas, incluindo carregamento, erro e limites reais de plano.
- Widget Android (Glance) lendo o cache local; validar entrega da notificação local diária; RevenueCat (Google Play Billing, trial de 7 dias); analytics com os eventos do MVP.
- Teste fechado no Google Play (15 a 20 testadores, 14 dias) e ficha da loja.

### Produzir conteúdo de lançamento
- Problema: só há 7 cards de exemplo.
- O que fazer: `pnpm cards:generate` por profissão e tipo, importar, revisar fontes e publicar; 3 trends de folga por profissão.
- Aceite: ~90 dias de cards ativos por profissão lançada.

### Páginas públicas
- Problema: faltam termos de uso, política de privacidade (LGPD) e "Como revisamos o conteúdo".
- O que fazer: páginas públicas em `src/app/(public)/` linkadas no app.
- Aceite: URLs públicas prontas para a ficha da Play Store.

### Validar notificações locais em aparelho
- Estado: agendamento, troca de horário, desligamento, consulta ao sistema e teste em 5 segundos implementados localmente; nenhuma entrega foi observada em aparelho nesta sessão.
- Acesso: lembrete opcional gratuito, sem autenticação, assinatura, push remoto ou token.
- O que fazer: testar permissão concedida/negada e revogada nos ajustes, troca de horário sem duplicação, cancelamento, app aberto/fechado, toque abrindo Hoje, reinício do celular e mudança de fuso em Android/iOS. Conferir comportamento no Expo Go e no build próprio, inclusive canal Android desativado e economia de bateria.
- Aceite: teste e repetição diária entregues nos aparelhos; Perfil reflete o agendamento e a permissão; nenhum lembrete ativado só por abrir ou migrar preferências; nenhum agendamento alheio cancelado. Entrega é best effort, sem alarme exato.

### Validar e concluir conta no ambiente real
- Estado local: e-mail/senha, entrada, reenvio de confirmação, recuperação, nova senha, sessão persistida e sair. Acesso pelo onboarding e Perfil. OAuth Google/Apple preparado mas desativado; exclusão preparada para a rota existente, oculta enquanto a origem do backend não for configurada.
- Estado remoto observado: Professional Daily Cards restaurado pelo usuário; Auth/settings HTTP 200, e-mail e confirmação ativos, Google/Apple desligados. Chave pública e URL só em `mobile/.env.local`, ignorado no Git. Usuário informou ter cadastrado os retornos Expo Go, build e localhost; painel não foi inspecionado porque o acesso ao Chrome estava indisponível.
- O que fazer: testar cadastro e e-mail real (incluindo limites/SMTP), abrir confirmação e recuperação no mesmo aparelho, recarregar sessão e sair; conferir conta já existente, link expirado/reutilizado e aparelho diferente. Validar OAuth/retorno/cancelamento Google e Apple antes de ativar a flag; configurar a origem HTTPS do backend e conferir exclusão real com uma conta de teste explicitamente descartável. Remover a saída de prévia sem conta quando o app estiver integrado e pronto para lançamento.
- Acesso: signup/login públicos; senha e exclusão só da sessão do usuário, com autorização no serviço real. A sessão não concede premium e os mapas da prévia não são sincronizados neste bloco. Nunca publicar a versão de loja sem a exclusão funcionando.
- Validação local: 50 testes passaram com a simulação HTTP do SDK ativa; lint, TypeScript e bundles Android/iOS/web passaram. Simulação não comprova identidade/isolamento do provedor ou exclusão no servidor real. Conferência visual/nativa ainda pendente.
- Aceite: fluxo real concluído no aparelho e nos provedores, com e-mail confirmado, retomada de sessão, recuperação, logout e exclusão conferidos; nenhum dado de outra conta acessível, e nenhuma liberação de premium por estado local.

### Conferir a prévia mobile em aparelho
- Origem: primeira prévia local de 2026-12-03.
- Problema: a automação do navegador estava indisponível; TypeScript, lint, testes e bundles web/iOS passaram, mas a aparência e as interações em aparelho ainda precisam de conferência. O log do Expo Go registrou falha de recarga nativa (`ExpoAsset`); Metro foi reiniciado com cache limpo. Confirmar o carregamento ao fechar/reabrir o app antes de considerar essa validação concluída.
- O que fazer: abrir no Expo Go, avançar/voltar nas etapas, fechar/reabrir no meio do onboarding, concluir sem pagar, reiniciar em Perfil e conferir a apresentação da marca, abrir/voltar dos cards na lista de Salvos, conferir tutorial específico do aparelho, escolher e trocar profissão, buscar termos em Explorar, responder à pergunta e confirmar o placar após reabrir, filtrar Salvos, compartilhar/copiar um card, mudar a nota, salvar/reabrir um rascunho de correção, conferir teclado e fechamento do formulário, favoritar/desfavoritar, marcar leitura e recarregar; conferir fontes, fontes grandes, teclado e áreas seguras no iOS/Android.
- Aceite: fluxos conferidos em aparelho; preferências e favoritos sobrevivem ao recarregamento; profissões sem amostra não exibem cards de software.

### Conectar as telas ao banco já instalado
- Implementado localmente em 2026-12-04: telas conectadas às RPCs, isolamento da conta e estados vazio/erro/retry. Primeira adesão exige confirmação explícita; nenhuma importação dos favoritos/notas da prévia. O backend aplica o plano, sem trial ou premium local.
- Aplicado: migrações 0001–0006, catálogo de 19 profissões, cron/RLS e Data API. Nenhum card publicado.
- Pendente de validação real: cadastro/e-mail e perfil autenticado, card publicado pelo revisor, nota/correção/favorito em dois aparelhos e limites após alteração de plano. Asserções locais/HTTP sintéticas não comprovam esse fluxo em produção.
- Próximo desenvolvimento: amostra/lista de espera antes da conta, troca das profissões, respostas sincronizadas; cache offline é o bloco 3. Exclusão depende de deploy/configuração da origem HTTPS nova.

### Revisar avisos do Advisor do projeto compartilhado
- Origem: auditoria remota de 2026-12-04, antes/depois da instalação.
- Preexistente: public.rls_auto_enable executável por anon/authenticated, sem alteração neste bloco. Conferir se os grants são necessários e restringir somente após auditar o uso global.
- Daily Cards: RPCs SECURITY DEFINER expostas são intencionais e têm autorização interna; não remover acesso necessário do app por tratar todo aviso como vulnerabilidade. Revisar a sobreposição de políticas SELECT em trend_sources (admin read/admin write), preservando acesso de admin e negação a usuários comuns.
- Referências e estado dos checks security/performance/health em backend/README.md. Aceite: permissões e uso documentados, políticas verificadas com requests diretos e Advisor conferido; sem alegar resolução antes de aplicar e validar.

### Conferir cache e atualização diária em aparelho
- Implementado localmente em 2026-12-04: pacote de hoje +13 dias, janela gratuita ao avançar o dia, vencimento premium, recuperação com sessão expirada, isolamento por projeto/conta, logout/exclusão e invalidação de escrita atrasada. Sem gravações remotas offline e sem retry automático de mutações. Mudança de fuso atualiza somente perfil já existente.
- Aplicado: 0007 e RPC get_offline_bundle no Supabase, com grant authenticated, negação anon e search_path vazio. Nenhum card publicado, nem usuário de teste criado no remoto.
- O que fazer: após publicação de cards revisados, sincronizar, abrir em modo avião, fechar/reabrir (inclusive após o JWT vencer), avançar o dia, conferir Fonte/Salvos/pergunta e limites após vencimento. Conferir troca/logout/exclusão sem reaparecer conteúdo da conta anterior. Testar sem cache, disco indisponível e pacote vencido.
- Background: plugin expo-background-task e task-manager configurados via CNG. Testar worker em build Android e iPhone reais, inclusive app em segundo plano, encerrado, reinício, energia/rede e restrições do sistema. Só uma tarefa Daily Cards é gerida; nenhum job alheio é removido. Web não agenda worker nativo.
- Aceite: cards previamente autorizados continuam legíveis durante a validade; futuro não aparece no arquivo; negação de acesso não vira cache; expiração não libera explicação/arquivo premium. Sincronização manual/foreground funciona e tentativa nativa é registrada. Não exigir execução em horário exato: o sistema decide quando roda.
- Widget nativo, armazenamento compartilhado com widget e compras não fazem parte deste bloco; seguem na próxima implementação.

### Validar o widget Android em aparelho
- A implementação usa Glance e um módulo Expo local. O widget lê o texto e tipo do card do dia no cache, abre a leitura no app e usa a validade premium emitida pelo Supabase. Perfil permite adicionar pelo launcher quando suportado. Android pode atrasar a atualização na virada do dia.
- APK Android arm64 compilado localmente em `mobile/dist/daily-cards-widget-arm64.apk`. O Gradle 9 gerou os recursos por variante, rodou os 8 testes Kotlin e empacotou o bundle. Assinatura de teste e receiver do widget conferidos. Os dois EAS anteriores falharam e a compilação local substituiu a fila.
- Após gerar o APK, conferir adição pelo launcher e pelo app, leitura offline, toque, troca de dia/fuso, logout e vencimento premium. Usar conteúdo revisado e conta de teste autorizada. A execução em aparelho ainda está pendente.

## Concluídas

### Prévia mobile navegável — implementada localmente em 2026-12-03
- Onboarding de profissão e relação com a área; Hoje, Histórico e Favoritos; pergunta interativa, leitura e fontes.
- Acesso: prévia sem cadastro, com dados locais isolados; nenhum plano ou permissão de produção é alterado.
- Validação: cinco testes, lint e TypeScript passaram; bundles web e iOS compilados. Revisão visual em aparelho registrada acima.
- Publicação: não aplicada em produção; sem commit ou PR.

### Onboarding por etapas e reinício para teste — implementados localmente em 2026-12-03
- Perguntas separadas, progresso e voltar, amostra antes da conta, etapas ilustrativas de cadastro/notificação/widget e paywall sem compra.
- Progresso persistido no aparelho; Perfil reinicia só o onboarding e preserva salvos/leituras.
- Catálogo local atualizado; backend não alterado. Lint, TypeScript e 14 testes passaram. Sem publicação ou PR.

### Apresentação e leitura compacta — implementadas localmente em 2026-12-03
- Marca apenas na apresentação inicial; tutorial detecta o sistema do aparelho.
- Fonte dentro do card; rótulos de profissão/categoria removidos do conteúdo.
- Salvos em linhas com abertura individual e retorno à lista.
- TypeScript, lint e 15 testes passaram; conferência visual em aparelho continua pendente. Sem publicação ou PR.

### Consulta por tipo e respostas locais — implementadas localmente em 2026-12-03
- Origem: telas e comportamento do MVP fornecido na conversa.
- Escopo autorizado: Explorar por tipo, glossário com busca, resultado/placar das perguntas persistidos, filtro em Salvos e compartilhamento do card.
- Estado: implementado localmente; TypeScript, lint e 21 testes passaram; bundles web/iOS/Android compilados. Dados autenticados, limites reais de plano e conferência visual em aparelho permanecem pendentes.
- Aceite: pergunta respondida mantém a alternativa e o resultado após fechar/reabrir; filtros e busca não misturam tipos; compartilhamento não inclui a explicação/resposta da pergunta.
- Publicação: sem aplicação em produção e sem PR.

### Notas e rascunhos de correção — implementados localmente em 2026-12-03
- Nota de 1 a 5, uma por card e editável; formulário com categoria obrigatória, detalhes e referência opcionais.
- Referências ficam em texto simples; links aceitos somente em HTTPS, sem abertura automática.
- Persistência serializada com confirmação de gravação, recuperação após erro e compatibilidade com os dados locais anteriores. Onboarding reinicia sem apagar notas ou rascunhos.
- Validação: TypeScript, lint e 30 testes passaram; bundles web/Android/iOS compilados. O navegador de conferência segue indisponível; conferência visual em aparelho e envio real ao backend continuam pendentes.
- Publicação: nenhuma alteração no banco ou em produção; sem PR.

### Lembrete diário local — implementado localmente em 2026-12-03
- Ativação explícita no onboarding e configuração em Perfil, com horário, desligamento e teste em 5 segundos. Toque abre Hoje.
- Estado consultado no sistema; substituições serializadas, tratamento de falhas e cancelamento restrito aos lembretes do app. Preferências antigas não ativam notificações automaticamente.
- Acesso gratuito e opcional; nenhum backend, plano, widget ou pagamento alterado. No navegador não há agendamento nativo.
- Validação: 42 testes, lint e TypeScript passaram; bundles Android/iOS e rota web compilados. Entrega e aparência em aparelho seguem pendentes acima.
- Publicação: apenas local, sem produção ou PR.

### Catálogo de lançamento reconciliado — implementado localmente em 2026-12-03
- Nova migração `0003_launch_catalog.sql`: 19 profissões, ordem e chaves iguais ao app; 13 completas e 6 Carreira & Negócio no BR. Preserva IDs, cards, vínculos, feedback, desativações e países existentes fora do BR.
- Catálogo instalado sem seed; seed permanece apenas para fontes e conteúdo de desenvolvimento. Nenhum card ou fonte nova publicado.
- Acesso: catálogo público, escrita negada a usuários comuns; limite de uma profissão no grátis e isolamento entre usuários mantidos.
- Validação: 41 testes do backend passaram, incluindo instalação nova, atualização de 16 profissões, reexecução, paridade com o mobile e permissões. Lint e TypeScript (`tsc --noEmit --incremental false`) passaram. Fixture de downgrade usa ordem temporal explícita para evitar empate de milissegundos.
- Publicação: migração ainda não aplicada no Supabase remoto; sem produção ou PR. Aplicação e conferência incluídas no bloco de backend real.

### Formulários e sessão de conta — implementados localmente em 2026-12-03
- Cadastro/entrada com e-mail e senha, reenvio, recuperação, nova senha e sair; sessão isolada por projeto e callbacks PKCE. Interface em pt-BR, campos mascarados e sem persistência de senha em preferências.
- Cliente real ligado ao Professional Daily Cards; verificação remota somente de leitura. Prévia segue disponível sem conta; perfil, cards e feedback ainda não sincronizam.
- Fluxos OAuth e exclusão preparados, condicionados à configuração e validação reais acima. Nenhum plano alterado ou compra ativada.
- Validação: 50 testes com SDK contra Postman local, lint e TypeScript passaram; Android/iOS/web compilaram. Sem criação/exclusão de conta real, entrega de e-mail observada ou publicação.

### Instalação remota do banco compartilhado — aplicada e validada em 2026-12-04
- Auditoria confirmou projeto correto sem instalação anterior do app; criada estrutura em dailycards/dailycards_private, catálogo e Auth por adesão. Nenhuma tabela em public, nenhuma conta global excluída e nenhum seed de conteúdo executado.
- Migrações 0001–0004 aplicadas atomicamente; 0005 protege o histórico interno com RLS. Histórico do app com checksums e histórico Supabase conferidos. Cron de feedback ativo.
- Painel Data API: acrescentado dailycards, preservados public/graphql_public; privado não exposto. 53 testes locais, TypeScript e lint passaram. Oito requisições/asserts reais Postman passaram (catálogo, camadas, perfis/amostra e negações sem login). Clientes locais recebem URL/chave pública, sem alteração de segredos existentes.
- Validação autenticada em aparelho, conteúdo revisado, sincronização das telas e deploy Next.js continuam pendentes acima. Nenhum commit/PR ou publicação em loja neste bloco.

### Integração de dados autenticados — implementada localmente em 2026-12-04
- Perfil/adesão, catálogo BR, trilha principal, glossário por tipo, paginação, favoritos, notas e correções usam o SDK real. Token fixo por operação, estado remontado por usuário e respostas de pergunta isoladas por conta/versão no aparelho. Reinício de teste mantém dados da conta.
- Migração 0006 aplicada no Supabase e checksum conferido; nenhuma publicação de conteúdo, criação de conta real ou compra. Referências no admin passam a texto inerte (implementação local).
- 59 testes mobile com simulação HTTP local e 56 backend aprovados; lint e tipos dos dois projetos passaram. Bundles Android/iOS/web compilados e página inicial conferida no Chrome. Nove checks HTTP anônimos reais passaram após 0006. Validação autenticada/nativa e publicação do Next.js continuam abertas acima. Sem commit ou PR.

### Cache offline e atualização diária — implementados e função aplicada em 2026-12-04
- Leitura cacheada por projeto/conta com pacote de hoje +13 dias, troca no calendário local, atualização em foreground e tentativa diária nativa. Sem mostrar dias futuros em Explorar, sem gravações remotas offline e sem repetir mutações automaticamente.
- Validade premium calculada pelo servidor; arquivo/salvos/explicações são restringidos no vencimento. Sessão expirada com falha temporária continua lendo o pacote válido; revogação descarta o cache. Logout/exclusão/troca de conta invalidam escritas pendentes. SDK pode aguardar retries de refresh antes da recuperação offline.
- Aplicado no Supabase: 0007, ledger/SHA-256 conferidos, grants autenticados e search_path vazio; novo endpoint anônimo negado. Nenhuma conta de teste ou card publicado no remoto.
- Validação: suíte completa mobile com 87 testes (SDK/HTTP local incluído), mais 3 testes de regressão da atualização diária após a revisão final; 63 testes backend. Lint e tipos de ambos aprovados. Compilações Android/iOS/web aprovadas; coleção pública com 10 requests/asserts passou no projeto real.
- Limites: testes não comprovam execução nativa do worker nem modo avião no aparelho. O ambiente real permanece sem conteúdo publicado. Conferência em build/aparelho listada em Abertas; widget e armazenamento compartilhado com ele continuam no próximo bloco. Sem commit/PR ou publicação de app.

### Gerar e verificar o APK do widget Android
- APK local arm64 concluído pelo Gradle 9 com SDK 37.0 e NDK 27.1.12297006, usando toolchain temporária. Assinatura de teste verificada, receiver do widget presente, bundle incluído e 8 testes nativos aprovados.
- Corrigida a integração de textos gerados com a API de variantes do AGP 9. O APK local substitui novos envios ao EAS para esta rodada de teste. A validação no launcher está em Abertas.
