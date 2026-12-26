# Sportfit — Gestão Esportiva

Base independente da plataforma Sportfit, com uma interface de gestão para entidades, modalidades, clubes, atletas, eventos, circuitos e financeiro.

## Executar

Use Node.js 20.19 ou superior, ou 22.12 ou superior.

```bash
npm install
npm run dev
```

Abra o endereço exibido pelo Vite. Para gerar a versão de distribuição, execute `npm run build`.

## O que está disponível

- Painel com indicadores e seleção de entidade.
- Cadastro e edição dos sete módulos.
- Vinculação de modalidades às entidades e seleção dessas modalidades nos eventos e circuitos.
- Associação de eventos a circuitos e de lançamentos financeiros a eventos.
- Dados de exemplo opcionais na visão geral.
- Persistência local no navegador.

## Escopo desta versão

Esta é uma base inicial de desenvolvimento. Os dados ficam no navegador e não são compartilhados entre usuários ou dispositivos. A operação de inscrições, resultados, pontuação automática, pagamentos e gestão de perfis ainda exige implementação e integração com um serviço de dados.

A arquitetura funcional completa está em [docs/ARQUITETURA_FUNCIONAL.md](docs/ARQUITETURA_FUNCIONAL.md).
