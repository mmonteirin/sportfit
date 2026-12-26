export type ModuleId = "entidades" | "modalidades" | "clubes" | "atletas" | "eventos" | "circuitos" | "financeiro";
export type RecordItem = { id: string; [key: string]: string | string[] };
export type Database = Record<ModuleId, RecordItem[]>;
export type Field = {
  key: string;
  label: string;
  type?: "text" | "date" | "number" | "select" | "multi";
  required?: boolean;
  options?: string[];
  reference?: ModuleId;
};
export type Module = {
  id: ModuleId;
  title: string;
  singular: string;
  description: string;
  icon: string;
  fields: Field[];
};

const entity: Field = { key: "entidade", label: "Entidade", type: "select", reference: "entidades", required: true };
const sport: Field = { key: "modalidade", label: "Modalidade", type: "select", reference: "modalidades", required: true };
const name: Field = { key: "nome", label: "Nome", required: true };
const status = (options: string[]): Field => ({ key: "situacao", label: "Situação", type: "select", options, required: true });

export const modules: Module[] = [
  { id: "entidades", title: "Entidades e federações", singular: "entidade", icon: "building",
    description: "Organizações e modalidades habilitadas.",
    fields: [name, { key: "tipo", label: "Tipo", type: "select", options: ["Entidade", "Federação", "Organizador"], required: true },
      { key: "email", label: "E-mail de contato" }, { key: "modalidades", label: "Modalidades habilitadas", type: "multi", reference: "modalidades" },
      status(["Ativa", "Pendente", "Inativa"])] },
  { id: "modalidades", title: "Modalidades", singular: "modalidade", icon: "activity",
    description: "Catálogo de esportes e categorias.",
    fields: [name, { key: "categorias", label: "Categorias" }, { key: "descricao", label: "Descrição" }, status(["Ativa", "Inativa"])] },
  { id: "clubes", title: "Clubes e associações", singular: "clube", icon: "users",
    description: "Clubes, associações e seus vínculos.",
    fields: [name, entity, { key: "responsavel", label: "Responsável" },
      { key: "modalidades", label: "Modalidades praticadas", type: "multi", reference: "modalidades" }, status(["Ativo", "Pendente", "Inativo"])] },
  { id: "atletas", title: "Atletas", singular: "atleta", icon: "person",
    description: "Perfis esportivos e vínculos com clubes.",
    fields: [name, { key: "nascimento", label: "Nascimento", type: "date" }, sport,
      { key: "clube", label: "Clube", type: "select", reference: "clubes" },
      { key: "categoria", label: "Categoria" }, status(["Ativo", "Inativo"])] },
  { id: "eventos", title: "Eventos e campeonatos", singular: "evento", icon: "calendar",
    description: "Calendário, competições e inscrições.",
    fields: [name, entity, sport, { key: "tipo", label: "Tipo", type: "select", options: ["Evento", "Campeonato", "Festival"], required: true },
      { key: "data", label: "Data", type: "date", required: true }, { key: "local", label: "Local", required: true },
      { key: "valor", label: "Valor de inscrição (R$)", type: "number" }, status(["Rascunho", "Publicado", "Inscrições abertas", "Encerrado", "Cancelado"])] },
  { id: "circuitos", title: "Circuitos", singular: "circuito", icon: "route",
    description: "Temporadas, etapas e pontuação.",
    fields: [name, entity, { key: "temporada", label: "Temporada", required: true }, sport,
      { key: "etapas", label: "Eventos da temporada", type: "multi", reference: "eventos" },
      { key: "regra", label: "Regra de pontuação" }, status(["Planejado", "Ativo", "Encerrado"])] },
  { id: "financeiro", title: "Gestão financeira", singular: "lançamento", icon: "wallet",
    description: "Receitas, despesas e valores pendentes.",
    fields: [name, entity, { key: "tipo", label: "Tipo", type: "select", options: ["Receita", "Despesa"], required: true },
      { key: "evento", label: "Evento relacionado", type: "select", reference: "eventos" },
      { key: "data", label: "Data", type: "date", required: true }, { key: "valor", label: "Valor (R$)", type: "number", required: true },
      status(["Pendente", "Pago", "Cancelado"])] },
];

export const emptyDatabase = (): Database => ({
  entidades: [], modalidades: [], clubes: [], atletas: [], eventos: [], circuitos: [], financeiro: [],
});

export function demoDatabase(): Database {
  return {
    entidades: [{ id: "demo-e", nome: "Associação Esportiva Exemplo", tipo: "Entidade", email: "", modalidades: ["demo-m"], situacao: "Ativa" }],
    modalidades: [{ id: "demo-m", nome: "Corrida de rua", categorias: "5 km e 10 km", descricao: "Corridas em percurso urbano.", situacao: "Ativa" }],
    clubes: [{ id: "demo-c", nome: "Clube de Corrida Exemplo", entidade: "demo-e", responsavel: "", modalidades: ["demo-m"], situacao: "Ativo" }],
    atletas: [],
    eventos: [{ id: "demo-v", nome: "Circuito de Corrida Exemplo", entidade: "demo-e", modalidade: "demo-m", tipo: "Evento",
      data: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10), local: "Local a definir", valor: "50", situacao: "Publicado" }],
    circuitos: [], financeiro: [],
  };
}
