# Arquitetura funcional do Sportfit

## 1. Objetivo

O Sportfit reúne a operação de organizações esportivas em uma plataforma com gestão por entidade. A administração central mantém o catálogo e acompanha a operação da plataforma. Cada entidade administra suas modalidades, vínculos, competições e finanças.

Este documento define a proposta funcional. As regras específicas de cada esporte e os detalhes das integrações serão definidos na implantação.

## 2. Organização dos cadastros

Uma entidade é uma organização com espaço de gestão no Sportfit. Uma federação pode ser uma entidade. Clubes e associações possuem cadastro próprio e podem se vincular a uma ou mais entidades conforme suas regras.

O atleta possui um cadastro único na plataforma. Seus vínculos com clubes, entidades e modalidades têm período e situação próprios. A mudança de clube preserva o histórico.

```mermaid
flowchart TD
    E[Entidade ou federação] --> EM[Modalidades habilitadas]
    M[Catálogo de modalidades] --> EM
    E --> V[Vínculos com clubes]
    C[Clube ou associação] --> V
    C --> A[Vínculos de atletas]
    P[Atleta] --> A
    E --> EV[Eventos e campeonatos]
    E --> CI[Circuitos e temporadas]
    CI --> ET[Etapas]
    EV --> ET
    EV --> I[Inscrições]
    P --> I
    C --> I
    I --> R[Resultados]
    R --> CL[Classificação do circuito]
    ET --> CL
    E --> F[Gestão financeira]
    I --> F
    EV --> F
```

## 3. Perfis e responsabilidades

| Perfil | Responsabilidade |
|---|---|
| Administrador Sportfit | Manter o catálogo, acompanhar entidades e administrar a plataforma. |
| Gestor de entidade ou federação | Gerir dados institucionais, modalidades e vínculos da entidade. |
| Gestor de clube | Manter dados do clube, equipes e inscrições dos atletas vinculados. |
| Gestor de eventos | Organizar eventos, provas, inscrições e resultados atribuídos à sua operação. |
| Gestor de circuitos | Definir etapas, pontuação e classificação da temporada. |
| Gestor financeiro | Acompanhar lançamentos, recebimentos, despesas e relatórios da entidade. |
| Atleta | Consultar e atualizar seu perfil, acompanhar inscrições e resultados. |

Uma pessoa pode exercer mais de um papel em entidades diferentes. Ao entrar no painel, escolhe a entidade de trabalho e vê as funções correspondentes ao seu papel. O gestor de um clube atua sobre o clube e seus vínculos.

## 4. Módulos e fluxos

### 4.1 Entidades e federações

**Menu** Cadastro, dirigentes, modalidades, clubes vinculados, eventos e indicadores.

O gestor cadastra nome, tipo de organização, identificação institucional, logótipo e contatos. A entidade passa por cadastro, análise e ativação. Pode ficar pendente ou inativa. A inativação preserva o histórico e exige tratamento dos eventos em andamento.

A entidade solicita modalidades do catálogo. A administração central aprova ou devolve a solicitação para revisão. Apenas modalidades habilitadas ficam disponíveis para novos eventos da entidade.

### 4.2 Modalidades

**Menu** Catálogo, categorias, regras e modalidades da entidade.

O catálogo central reúne nome, descrição, imagem e estrutura de categorias. Cada modalidade pode ter provas, distâncias, classes ou outras divisões próprias. As categorias podem considerar idade e classificações esportivas conforme o regulamento.

A entidade seleciona as modalidades desejadas e acompanha a situação de cada solicitação. Alterações de regras devem indicar a temporada ou evento em que passam a valer.

### 4.3 Atletas

**Menu** Cadastro, vínculos, categorias, inscrições, resultados e histórico.

O cadastro identifica o atleta e reúne seus dados esportivos. Antes de criar um perfil, o fluxo deve permitir identificar um cadastro existente e solicitar vinculação. A entidade ou clube acompanha a situação do vínculo.

O histórico registra clube, modalidade, período e categoria. Uma transferência encerra o vínculo anterior na data aplicável e cria o novo, preservando resultados já obtidos. A elegibilidade para uma prova depende das regras do evento.

### 4.4 Clubes e associações

**Menu** Cadastro, responsáveis, equipes, atletas, filiações e inscrições.

O clube mantém seus dados institucionais e solicita vínculo à entidade. A entidade analisa a solicitação e registra a situação e a vigência. O clube pode organizar equipes por modalidade e categoria e inscrever atletas individualmente ou em grupo.

A classificação por clube considera os resultados elegíveis e as regras da competição.

### 4.5 Eventos e campeonatos

**Menu** Calendário, eventos, provas, inscrições, resultados e documentos.

O organizador define nome, modalidade, local, datas, categorias, provas, regulamento, capacidade e período de inscrição. Pode configurar lotes, valores e critérios de participação. Um campeonato pode reunir várias provas e fases.

Fluxo proposto

```mermaid
stateDiagram-v2
    [*] --> Rascunho
    Rascunho --> Publicado
    Publicado --> InscricoesAbertas
    InscricoesAbertas --> InscricoesEncerradas
    InscricoesEncerradas --> EmAndamento
    EmAndamento --> ResultadosPublicados
    ResultadosPublicados --> Encerrado
    Publicado --> Cancelado
    InscricoesAbertas --> Cancelado
```

A inscrição registra atleta ou equipe, prova, categoria, valor e situação. A confirmação segue as regras do evento e, quando aplicável, a confirmação do pagamento. Resultados podem ser lançados, revisados e publicados. Correções posteriores devem manter o histórico da alteração.

### 4.6 Circuitos

**Menu** Circuitos, temporadas, etapas, regras de pontuação e classificação.

O gestor cria o circuito e sua temporada, vincula eventos às etapas e define os critérios de pontuação. Uma etapa pode ter peso próprio. A regra deve indicar critérios de desempate, resultados descartáveis e se a classificação é individual ou por clube.

Após a publicação dos resultados de uma etapa, a plataforma calcula a pontuação acumulada. Uma correção de resultado exige recalcular a classificação afetada. Ao encerrar a temporada, o gestor publica a classificação final.

### 4.7 Financeiro

**Menu** Receitas, despesas, contas a receber, contas a pagar, pagamentos, reembolsos, fluxo de caixa e relatórios.

Cada lançamento identifica entidade, data, valor, categoria e situação. Quando aplicável, associa-se ao evento, circuito, inscrição ou filiação de origem. O financeiro registra pagamentos e concilia os valores recebidos com a origem correspondente.

Uma cobrança pode ficar pendente, paga, cancelada ou reembolsada. O reembolso deve referenciar o pagamento original e registrar o valor devolvido. O painel apresenta receitas, despesas, saldo e valores em aberto por período, entidade e evento.

A integração com provedores de pagamento dependerá da definição do serviço utilizado pelo Sportfit.

## 5. Relações principais

| Relação | Regra funcional |
|---|---|
| Entidade e modalidade | Muitas para muitas, com situação da habilitação. |
| Entidade e clube | Muitas para muitas, com vigência e situação do vínculo. |
| Clube e atleta | Vínculos com período e modalidade, preservando histórico. |
| Entidade e evento | Uma entidade organizadora pode gerir vários eventos. |
| Evento e prova | Um evento pode conter várias provas ou partidas. |
| Atleta e inscrição | Um atleta pode ter várias inscrições, conforme as regras de cada evento. |
| Circuito e temporada | Um circuito pode ter várias temporadas. |
| Temporada e etapa | Uma temporada reúne etapas vinculadas a eventos. |
| Resultado e classificação | Resultados elegíveis alimentam a pontuação conforme a regra da temporada. |
| Entidade e lançamento financeiro | Cada lançamento pertence a uma entidade e pode referenciar sua origem. |

## 6. Navegação do painel

```text
Sportfit
  Visão geral
  Entidades e federações
    Cadastro, responsáveis, vínculos
  Modalidades
    Catálogo, categorias, habilitações
  Atletas
    Cadastro, vínculos, histórico
  Clubes e associações
    Cadastro, equipes, atletas, filiações
  Eventos e campeonatos
    Calendário, provas, inscrições, resultados
  Circuitos
    Temporadas, etapas, pontuação, classificação
  Financeiro
    Receitas, despesas, pagamentos, caixa, relatórios
  Relatórios gerenciais
```

A visão geral mostra próximos eventos, inscrições, vínculos pendentes e indicadores financeiros da entidade selecionada. A administração central possui uma visão consolidada da plataforma.

## 7. Fluxos entre módulos

1. A entidade é cadastrada e ativa modalidades.
2. Clubes solicitam vinculação e associam atletas.
3. O organizador cria e publica um evento em modalidade habilitada.
4. Atletas ou clubes realizam inscrições conforme o regulamento.
5. O financeiro acompanha as cobranças vinculadas às inscrições.
6. O organizador publica resultados e o circuito consolida a pontuação.
7. A entidade consulta relatórios esportivos e financeiros.

## 8. Implantação sugerida

| Etapa | Entrega | Critério de conclusão |
|---|---|---|
| 1 | Entidades, perfis e modalidades | Uma entidade ativa seleciona modalidades do catálogo. |
| 2 | Clubes e atletas | Um clube vinculado mantém equipes e atletas com histórico. |
| 3 | Eventos e inscrições | Um evento publicado recebe inscrições e apresenta sua situação. |
| 4 | Resultados e circuitos | Uma etapa concluída atualiza a classificação da temporada. |
| 5 | Financeiro | Receitas e despesas podem ser associadas à entidade e conciliadas com sua origem. |
| 6 | Relatórios e integrações | Indicadores consolidam os dados e os serviços externos escolhidos alimentam os fluxos previstos. |

## 9. Decisões para detalhar antes da implementação

- Definir quem aprova entidades, modalidades e filiações e quais aprovações são automáticas.
- Definir as regras de vínculo simultâneo e transferência por modalidade.
- Definir como identificar atletas menores de idade e seus responsáveis.
- Escolher quais modalidades e formatos de competição entram na primeira entrega.
- Definir os provedores de pagamento e o responsável por receber valores e tratar reembolsos.
- Definir regras de pontuação e publicação de resultados por circuito.
- Mapear quais dados e integrações existentes serão aproveitados.

As decisões devem ser registradas antes de implementar os fluxos correspondentes.
