# Sportfit — Plataforma de Gestão Esportiva

O Sportfit é uma plataforma administrativa e portal público para entidades esportivas, federações, clubes, atletas, competições e circuitos. A interface foi preparada para operação por modalidade, com recursos específicos para natação e esportes aquáticos.

## Requisitos

- Node.js 20.19 ou superior
- Node.js 22.12 ou superior, em alternativa
- npm

## Executar localmente

```bash
npm install
npm run dev
```

Abra o endereço informado pelo Vite. Para validar a compilação e gerar os arquivos de produção:

```bash
npm run build
```

Os arquivos distribuíveis são gerados na pasta `dist/`.

## Visão geral

A interface atual inclui:

- Área administrativa com visão geral dos indicadores e atalhos operacionais
- Portal público com calendário, entidades, modalidades, clubes, notícias e resultados
- Persistência local no navegador
- Dados de demonstração restauráveis pelo painel
- Navegação por perfil de gestão e seleção da entidade ativa
- Interface responsiva para desktop e dispositivos móveis

## Navegação do painel

O painel reúne as áreas institucional, esportiva, financeira, do portal e da administração em um menu lateral. A busca encontra páginas pelo nome ou descrição. A estrela permite guardar atalhos no navegador.

- Use Ctrl+K ou Cmd+K para acessar a busca.
- Recolha o menu no desktop ou abra a navegação pelo botão de menu no celular.
- Selecione a entidade no cabeçalho para consultar o espaço de trabalho correspondente.
- A visão geral reúne indicadores, eventos próximos e acessos rápidos às operações.

## Recursos implementados

### Administração

- Dashboard gerencial
- Usuários com perfil, entidade, clube, cargo e permissões operacionais
- Convites, reenvio de convite, bloqueio e reativação
- Perfis de gestão com matriz de permissões
- Histórico de auditoria
- Relatórios gerenciais com exportação CSV

### Gestão institucional

- Entidades, federações, ligas e organizadores
- Logo, cor identificadora, contatos e dados institucionais
- Dirigentes e responsáveis por mandato
- Clubes e associações com dados cadastrais, bancários, documentos e contatos setoriais
- Filiações entre clube e entidade
- Habilitação de modalidades por organização
- Parceiros e patrocinadores com destaque no portal

### Gestão esportiva

- Catálogo central de modalidades
- Regras aquáticas por modalidade
- Categorias e classes de faixa etária
- Gênero, nação, idade mínima, idade máxima e soma de idades
- Provas individuais e por revezamento
- Código, distância, unidade, estilo e escopo da prova
- Atletas com cadastro, documentos, classificação funcional e vínculos
- Elencos e componentes ordenados de revezamento
- Equipes por clube, entidade, modalidade e categoria
- Eventos e campeonatos com período, local, capacidade e situação
- Piscina de 25 m, 50 m ou 25 jardas
- Raias, touchpads, sistemas de cronometragem e placar eletrônico
- Índices AQUA 2026, IPC e MASTER
- Etapas, quotas, taxas e limites por competição
- Inscrições individuais e por equipe
- Validação de duplicidade e elegibilidade por categoria
- Tempo de entrada, série, raia e status de balizamento
- Prévia de balizamento por prova, categoria, etapa e tipo de inscrição
- Distribuição de inscrições confirmadas em séries equilibradas, com tempos mais rápidos nas séries finais e raias centrais
- Faixa de raias configurável, com valores iniciais da configuração do evento
- Confirmação ou substituição do balizamento do grupo e registro no histórico
- Resultados de rascunho, revisão e publicação
- Desqualificação, motivo de DQ, reação e pontuação indexada
- Rankings gerais, ranking por clube e classificação acumulada
- Quadros por naipe e tipo de prova
- Melhores etapas, mínimo de etapas, bônus e critérios de desempate
- Relatórios de inscritos, startlist, resultados, arbitragem e circuito
- Impressão/exportação direta para PDF pelo navegador

### Gestão financeira

- Receitas e despesas
- Contas a receber e contas a pagar
- Pagamentos de inscrições
- Reembolsos
- Fluxo de caixa
- Relatórios financeiros e exportação CSV
- Destinatário geral ou setorial em cobranças manuais

### Portal público

- Calendário oficial de competições
- Notícias, banners e documentos
- Clubes, entidades e modalidades
- Rankings e circuitos
- Recordes e resultados publicados
- Logos de entidades e clubes
- Contato e solicitação de filiação
- Inscrição na newsletter

## Dados e persistência

A versão atual usa armazenamento local no navegador:

- Banco principal: `sportfit-workspace-v2`
- Migração automática do banco anterior `sportfit-workspace-v1`
- Migrações aditivas para modalidades e provas aquáticas
- Dados de demonstração incluem entidades, clubes, atletas, competições, circuitos, inscrições, resultados e financeiro
- O Dashboard permite restaurar a demonstração ou limpar os dados locais

Como não há backend nesta versão, o conteúdo é específico do navegador e do dispositivo em uso.

## Próximos passos

### Fase 1 — Fundação técnica

- Criar API REST ou GraphQL
- Configurar PostgreSQL ou banco relacional equivalente
- Migrar persistência local para banco compartilhado
- Implementar autenticação real com sessões, recuperação de senha e MFA
- Criar permissões server-side por perfil e entidade
- Adicionar testes unitários, integração e ponta a ponta
- Adicionar observabilidade, logs estruturados e monitoramento

### Fase 2 — Operação competitiva

- Ampliar o balizamento existente com regras específicas de finais e critérios de cada competição
- Implementar séries, raias, cortes e reclassificação
- Gerar startlists e resultados oficiais em PDF
- Integrar importação e exportação de arquivos esportivos
- Integrar cronômetros e sistemas de cronometragem eletrônica
- Implementar aprovação e revisão formal de resultados
- Automatizar cálculo AQUA, IPC e MASTER
- Completar regras específicas de Águas Abertas, Nado Artístico, Polo Aquático e Saltos

### Fase 3 — Pagamentos e comunicação

- Integrar gateway de pagamentos Pix, cartão e boleto
- Receber confirmação e estorno por webhooks
- Automatizar cobrança individual e cobrança do clube
- Enviar e-mail e WhatsApp transacionais
- Emitir comprovantes, boletos e recibos
- Conectar reembolsos ao gateway

### Fase 4 — Portal público e aplicações

- Publicar resultados ao vivo no portal
- Criar perfis públicos de atleta e clube
- Publicar balizamentos e startlists
- Implementar busca pública por competição, modalidade e atleta
- Adicionar PWA ou aplicativo móvel
- Criar área dedicada para árbitros, técnicos e operadores
- Automatizar transmissões e placares eletrônicos

### Fase 5 — Segurança e produção

- Definir políticas de backup e recuperação
- Criptografar dados sensíveis
- Executar auditoria de segurança e controle de acesso
- Configurar HTTPS, CORS, CSP e rate limiting
- Estabelecer ambientes de homologação e produção
- Configurar CI/CD e versionamento de migrations
- Definir retenção de dados e conformidade com LGPD

## Estrutura principal

```text
src/
  App.tsx                 Rotas e composição do painel
  components/             Telas administrativas e portal público
  domain.ts               Regras, cálculos e exportações
  storage.ts              Dados de demonstração e persistência local
  types.ts                Modelos principais
  navigation.ts           Estrutura de navegação
  styles.css              Estilos da aplicação
  image.ts                Upload e validação de logos

docs/
  ARQUITETURA_FUNCIONAL.md
public/                   Ativos públicos
```

## Documentação

Consulte também [Arquitetura funcional](docs/ARQUITETURA_FUNCIONAL.md).
