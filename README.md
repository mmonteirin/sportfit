# Sportfit — Gestão Esportiva

Plataforma de gestão esportiva para entidades, federações, clubes e atletas, reorganizada em **5 grandes áreas e 33 módulos integrados** com operação independente por entidade.

## Executar localmente

Use Node.js 20.19 ou superior, ou 22.12 ou superior.

```bash
npm install
npm run dev
```

Abra o endereço exibido pelo Vite. Para gerar a versão de distribuição, execute `npm run build`.

## Estrutura reorganizada do painel

### Administração geral
- **Dashboard**: visão consolidada da plataforma ou espaço independente da entidade selecionada, com alertas de pendências, próximos eventos, resumo financeiro, classificação do circuito e auditoria recente.
- **Usuários**: contas de acesso vinculadas a perfis e entidades.
- **Perfis de gestão**: matriz editável de permissões por área, aprovações e financeiro (com seletor de perfil ativo no topo do painel).
- **Histórico**: log de auditoria automático com filtros e exportação CSV.
- **Relatórios gerenciais**: consolidado esportivo, institucional e financeiro por entidade com exportação CSV.

### Gestão institucional
- **Entidades e Federações**: cadastro e gestão independente por organização, com painel de governança e acesso direto ao espaço da entidade.
- **Dirigentes e responsáveis**: diretoria, cargos e mandatos.
- **Clubes e Associações**: cadastro institucional independente de clubes.
- **Filiações e vínculos**: abas de vínculos **Clubes ↔ Entidades** (com geração opcional de anuidade) e **Modalidades ↔ Entidades** (solicitação, aprovação e suspensão).
- **Parceiros e patrocinadores**: cadastro único de patrocinadores, cotas contratuais e controle de publicação no portal.

### Gestão esportiva
- **Modalidades**: catálogo central e habilitações independentes por entidade (somente modalidades aprovadas ficam disponíveis para novos eventos).
- **Categorias**: faixas etárias, gêneros, provas e divisões técnicas.
- **Atletas**: cadastro central único com verificação de duplicidade por documento, perfil esportivo completo, histórico de vínculos e fluxo de **transferência de clube** preservando o histórico.
- **Equipes**: elencos por clube, modalidade e categoria.
- **Eventos e Campeonatos**: ciclo de vida completo, modalidades habilitadas, preços individuais e por equipe e barra de capacidade.
- **Inscrições**: suporte a inscrições **individuais e por equipe**, bloqueio de duplicidade e geração automática de cobrança em Gestão financeira.
- **Resultados**: lançamento, revisão e publicação oficial alimentando automaticamente rankings e circuitos.
- **Rankings e Recordes**: ranking geral recalculado dos resultados publicados e quadro de recordes homologados/em análise.
- **Circuitos e Temporadas**: etapas vinculadas a eventos com pesos, tabela de pontos personalizável, regra de descarte e matriz de pontuação acumulada (individual e por clube).

### Gestão financeira
- **Receitas** e **Despesas**: lançamentos por categoria, centro de custo, origem e evento.
- **Contas a receber** e **Contas a pagar**: títulos pendentes/atrasados com baixa rápida sincronizada às inscrições.
- **Pagamentos de inscrições**: conciliação direta entre cobranças e inscrições, confirmação e estorno integrado.
- **Reembolsos**: registro de devoluções parciais ou integrais vinculadas ao pagamento original.
- **Fluxo de caixa**: comparativo mensal realizado vs previsto com gráfico de barras e saldo acumulado.
- **Relatórios financeiros**: resultado líquido por evento, agrupamento por categoria e exportação CSV.

### Gestão do portal
- **Notícias**, **Banners**, **Documentos**, **Notificações** e **Atendimento**.
- **Parceiros**: visão de curadoria/destaque no portal alimentada diretamente pelo cadastro único de *Gestão institucional*.

## Dados e persistência

- Os dados são persistidos no navegador (`sportfit-workspace-v2`) com migração automática da versão anterior (`sportfit-workspace-v1`), quando existir.
- A aplicação inicia com dados de demonstração completos (2 entidades independentes, modalidades habilitadas e pendentes, atletas com histórico de transferência, inscrições individuais e por equipe, circuito ativo com pontuação acumulada e financeiro integrado).
- No Dashboard é possível restaurar o exemplo completo ou limpar os dados locais.

## Próximos passos (evolução para produção)

- Conectar backend/API REST ou GraphQL com banco de dados relacional e autenticação real.
- Integrar gateway de pagamento (Pix, cartão e boleto) com webhooks de confirmação e estorno.
- Publicar portal público consumindo notícias, banners, documentos, parceiros em destaque, calendário e inscrições.
- Definir regras definitivas de aprovação e regulamentos específicos de cada modalidade junto às entidades.

## Documentação

Veja também [Arquitetura funcional](docs/ARQUITETURA_FUNCIONAL.md).
