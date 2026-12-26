import type { NavGroup, NavItem, PageId } from "./types";

export const navGroups: NavGroup[] = [
  {
    id: "administracao",
    label: "Administração geral",
    items: [
      { id: "dashboard", label: "Dashboard", description: "Visão consolidada ou independente por entidade.", icon: "grid" },
      { id: "usuarios", label: "Usuários", description: "Contas de acesso e vínculo com entidades.", icon: "userCog" },
      { id: "perfis", label: "Perfis de gestão", description: "Permissões e escopos operacionais por papel.", icon: "shield" },
      { id: "historico", label: "Histórico", description: "Auditoria de alterações, aprovações e movimentações.", icon: "history" },
      { id: "relatorios-gerenciais", label: "Relatórios gerenciais", description: "Indicadores consolidados esportivos e institucionais.", icon: "barChart" },
    ],
  },
  {
    id: "institucional",
    label: "Gestão institucional",
    items: [
      { id: "entidades", label: "Entidades e Federações", description: "Organizações com espaço de gestão independente.", icon: "building" },
      { id: "dirigentes", label: "Dirigentes e responsáveis", description: "Diretoria, representantes e mandatos por entidade.", icon: "briefcase" },
      { id: "clubes", label: "Clubes e Associações", description: "Cadastro institucional dos clubes participantes.", icon: "users" },
      { id: "filiacoes", label: "Filiações e vínculos", description: "Vínculos de clubes e modalidades por entidade com vigência.", icon: "link" },
      { id: "parceiros", label: "Parceiros e patrocinadores", description: "Cadastro único de patrocinadores, cotas e contratos.", icon: "handshake" },
    ],
  },
  {
    id: "esportiva",
    label: "Gestão esportiva",
    items: [
      { id: "modalidades", label: "Modalidades", description: "Catálogo central e habilitações por entidade.", icon: "activity" },
      { id: "categorias", label: "Categorias", description: "Faixas etárias, gêneros, provas e divisões técnicas.", icon: "tag" },
      { id: "atletas", label: "Atletas", description: "Cadastro central com histórico esportivo e transferências.", icon: "person" },
      { id: "equipes", label: "Equipes", description: "Times e elencos organizados por clube e modalidade.", icon: "team" },
      { id: "eventos", label: "Eventos e Campeonatos", description: "Calendário, lotes, capacidade e ciclo de vida.", icon: "calendar" },
      { id: "inscricoes", label: "Inscrições", description: "Inscrições individuais e por equipe integradas ao financeiro.", icon: "ticket" },
      { id: "resultados", label: "Resultados", description: "Lançamento, revisão e publicação oficial de marcas.", icon: "flag" },
      { id: "rankings", label: "Rankings e Recordes", description: "Classificações automáticas e quadro de recordes.", icon: "trophy" },
      { id: "circuitos", label: "Circuitos e Temporadas", description: "Etapas, pesos e pontuação acumulada automática.", icon: "route" },
    ],
  },
  {
    id: "financeira",
    label: "Gestão financeira",
    items: [
      { id: "receitas", label: "Receitas", description: "Entradas vinculadas a eventos, inscrições e patrocínios.", icon: "arrowUp" },
      { id: "despesas", label: "Despesas", description: "Custos operacionais e centros de custo.", icon: "arrowDown" },
      { id: "contas-receber", label: "Contas a receber", description: "Títulos em aberto, vencidos e baixas rápidas.", icon: "clock" },
      { id: "contas-pagar", label: "Contas a pagar", description: "Compromissos pendentes e liquidação.", icon: "creditCard" },
      { id: "pagamentos", label: "Pagamentos de inscrições", description: "Conciliação entre cobranças e inscrições.", icon: "wallet" },
      { id: "reembolsos", label: "Reembolsos", description: "Solicitações, devoluções parciais ou integrais.", icon: "refund" },
      { id: "fluxo-caixa", label: "Fluxo de caixa", description: "Movimentação realizada e projetada por período.", icon: "trending" },
      { id: "relatorios-financeiros", label: "Relatórios financeiros", description: "Demonstrativo por entidade, evento e exportação CSV.", icon: "fileText" },
    ],
  },
  {
    id: "portal",
    label: "Gestão do portal",
    items: [
      { id: "noticias", label: "Notícias", description: "Publicações e comunicados editoriais.", icon: "news" },
      { id: "banners", label: "Banners", description: "Destaques visuais e agendamento no portal.", icon: "image" },
      { id: "documentos", label: "Documentos", description: "Regulamentos, atas, editais e boletins.", icon: "folder" },
      { id: "portal-parceiros", label: "Parceiros", description: "Exibição e destaque no portal (cadastro unificado).", icon: "star" },
      { id: "notificacoes", label: "Notificações", description: "Avisos segmentados por público e canal.", icon: "bell" },
      { id: "atendimento", label: "Atendimento", description: "Chamados, protocolos e suporte a usuários.", icon: "message" },
    ],
  },
];

export const allNavItems: NavItem[] = navGroups.flatMap((g) => g.items);

export function findNavInfo(pageId: PageId): { group: NavGroup; item: NavItem } {
  for (const group of navGroups) {
    const item = group.items.find((i) => i.id === pageId);
    if (item) return { group, item };
  }
  return { group: navGroups[0], item: navGroups[0].items[0] };
}
