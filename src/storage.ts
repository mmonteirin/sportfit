import type { Database } from "./types";

const STORAGE_KEY = "sportfit-workspace-v2";
const LEGACY_KEY = "sportfit-workspace-v1";
const AQUATIC_MODALITIES_KEY = "sportfit-aquatic-modalities-v1";
const DEFAULT_PROVAS: Database["provas"] = [
  { id: "prv-nat-50l", codigo: "50L", nome: "50m Livre", modalidadeId: "mod-natacao", unidadeDistancia: "Metros", distancia: 50, tipo: "Individual", integrantes: 1, estilo: "Livre", escopo: "Global", situacao: "Ativa" },
  { id: "prv-nat-100l", codigo: "100L", nome: "100m Livre", modalidadeId: "mod-natacao", unidadeDistancia: "Metros", distancia: 100, tipo: "Individual", integrantes: 1, estilo: "Livre", escopo: "Global", situacao: "Ativa" },
  { id: "prv-nat-r50l", codigo: "R50L", nome: "4x50m Livre", modalidadeId: "mod-natacao", unidadeDistancia: "Metros", distancia: 200, tipo: "Equipe", integrantes: 4, estilo: "Livre", escopo: "Global", situacao: "Ativa" },
  { id: "prv-cor-5", codigo: "5KM", nome: "5 km", modalidadeId: "mod-corrida", unidadeDistancia: "Metros", distancia: 5000, tipo: "Individual", integrantes: 1, estilo: "Livre", escopo: "Global", situacao: "Ativa" },
  { id: "prv-cor-10", codigo: "10KM", nome: "10 km", modalidadeId: "mod-corrida", unidadeDistancia: "Metros", distancia: 10000, tipo: "Individual", integrantes: 1, estilo: "Livre", escopo: "Global", situacao: "Ativa" },
];

function normalizeCategory(category: Database["categorias"][number]): Database["categorias"][number] {
  const legacy = category as Database["categorias"][number] & { provaId?: string; prova?: string };
  return {
    ...category,
    codigo: legacy.codigo || category.nome.slice(0, 8).toUpperCase(),
    idadeMin: typeof category.idadeMin === "number" ? category.idadeMin : -1,
    idadeMax: typeof category.idadeMax === "number" ? category.idadeMax : -1,
    tipoFaixa: legacy.tipoFaixa || "Global",
    escopo: legacy.escopo || "Global",
    genero: legacy.genero || "Mixed",
    nacao: legacy.nacao || (legacy.escopo === "BRA" ? "BRA" : legacy.escopo === "CAN" ? "CAN" : legacy.escopo === "FRA" ? "FRA" : legacy.escopo === "USA" ? "USA" : ""),
    listaClasses: legacy.listaClasses || [],
    somaIdades: typeof legacy.somaIdades === "boolean" ? legacy.somaIdades : false,
  };
}

function normalizeProva(prova: Database["provas"][number]): Database["provas"][number] {
  const legacy = prova as Database["provas"][number] & {
    genero?: string;
    unidade?: string;
    distancia?: number | string;
  };
  const rawDistance = typeof legacy.distancia === "number" ? legacy.distancia : Number(String(legacy.distancia || "50").replace(/[^0-9]/g, ""));
  const equipeMatch = legacy.nome.match(/(\d+)x(\d+)/i);
  const integrantes = equipeMatch ? Number(equipeMatch[1]) : 1;
  const lowerName = legacy.nome.toLocaleLowerCase("pt-BR");
  const estilo = lowerName.includes("borboleta") || lowerName.includes("fly") ? "Borboleta"
    : lowerName.includes("costas") || lowerName.includes("back") ? "Costas"
    : lowerName.includes("peito") || lowerName.includes("breast") ? "Peito"
    : lowerName.includes("medley") ? "Medley" : "Livre";
  return {
    ...prova,
    codigo: legacy.codigo || legacy.nome.slice(0, 8).toUpperCase(),
    unidadeDistancia: legacy.unidadeDistancia || "Metros",
    distancia: typeof legacy.distancia === "number" ? legacy.distancia : Math.max(rawDistance || 50, 1),
    tipo: legacy.tipo || (integrantes > 1 ? "Equipe" : "Individual"),
    integrantes: legacy.integrantes || integrantes,
    estilo: legacy.estilo || estilo,
    escopo: legacy.escopo || "Global",
  };
}

const AQUATIC_MODALITIES: Database["modalidades"] = [
  { id: "mod-aguas-abertas", nome: "Águas Abertas", codigo: "OW", formato: "Misto", unidadeResultado: "Tempo", descricao: "Provas de natação em águas abertas.", aquatica: { unidadePadrao: "Metros", estilos: ["Livre"], permiteRevezamentos: false, permiteSomaIdades: false, permiteInscricaoParcial: true, temposAQUA: true, temposIPC: false, temposMASTER: true, regraDesqualificacao: "Aplicar regras de percurso, largada, check-in e zona de chegada." }, situacao: "Ativa" },
  { id: "mod-nado-artistico", nome: "Nado Artístico", codigo: "AS", formato: "Equipe", unidadeResultado: "Pontos", descricao: "Rotinas técnicas e artísticas individuais e por equipe.", aquatica: { unidadePadrao: "Metros", estilos: ["Livre"], permiteRevezamentos: true, permiteSomaIdades: false, permiteInscricaoParcial: true, temposAQUA: true, temposIPC: false, temposMASTER: false, regraDesqualificacao: "Aplicar regras de figuras, rotina, execução e penalidades do painel de árbitros." }, situacao: "Ativa" },
  { id: "mod-polo-aquatico", nome: "Polo Aquático", codigo: "WP", formato: "Equipe", unidadeResultado: "Pontos", descricao: "Competições de polo aquático entre equipes.", aquatica: { unidadePadrao: "Metros", estilos: ["Livre"], permiteRevezamentos: false, permiteSomaIdades: false, permiteInscricaoParcial: true, temposAQUA: true, temposIPC: false, temposMASTER: false, regraDesqualificacao: "Aplicar regras de exclusões, expulsões, posse e súmula digital." }, situacao: "Ativa" },
  { id: "mod-saltos-ornamentais", nome: "Saltos Ornamentais", codigo: "D", formato: "Individual", unidadeResultado: "Pontos", descricao: "Provas de saltos ornamentais em trampolim e plataforma.", aquatica: { unidadePadrao: "Metros", estilos: ["Livre"], permiteRevezamentos: false, permiteSomaIdades: false, permiteInscricaoParcial: true, temposAQUA: true, temposIPC: false, temposMASTER: false, regraDesqualificacao: "Aplicar grau de dificuldade, execução, competição e notas dos árbitros." }, situacao: "Ativa" },
];

export function emptyDatabase(): Database {
  return {
    entidades: [],
    dirigentes: [],
    clubes: [],
    filiacoes: [],
    vinculosModalidade: [],
    parceiros: [],
    modalidades: [],
    categorias: [],
    provas: [],
    atletas: [],
    vinculosAtleta: [],
    equipes: [],
    eventos: [],
    inscricoes: [],
    resultados: [],
    recordes: [],
    circuitos: [],
    etapasCircuito: [],
    lancamentos: [],
    reembolsos: [],
    noticias: [],
    banners: [],
    documentos: [],
    notificacoes: [],
    atendimentos: [],
    perfis: [
      {
        id: "perfil-admin",
        nome: "Administrador Sportfit",
        descricao: "Acesso total à plataforma, aprovações globais e catálogo de modalidades.",
        escopo: "Plataforma",
        permissoes: ["administracao", "institucional", "esportiva", "financeira", "portal"],
        podeAprovar: true,
        podeFinanceiro: true,
        situacao: "Ativo",
      },
      {
        id: "perfil-entidade",
        nome: "Gestor de entidade",
        descricao: "Gestão independente da entidade, modalidades habilitadas, filiações e eventos.",
        escopo: "Entidade",
        permissoes: ["administracao", "institucional", "esportiva", "financeira", "portal"],
        podeAprovar: true,
        podeFinanceiro: true,
        situacao: "Ativo",
      },
      {
        id: "perfil-clube",
        nome: "Gestor de clube",
        descricao: "Gestão de equipes, vínculo de atletas e inscrições do clube.",
        escopo: "Clube",
        permissoes: ["institucional", "esportiva"],
        podeAprovar: false,
        podeFinanceiro: false,
        situacao: "Ativo",
      },
      {
        id: "perfil-eventos",
        nome: "Gestor de eventos e circuitos",
        descricao: "Operação de eventos, inscrições, resultados e classificação de circuitos.",
        escopo: "Operação",
        permissoes: ["esportiva", "portal"],
        podeAprovar: false,
        podeFinanceiro: false,
        situacao: "Ativo",
      },
      {
        id: "perfil-financeiro",
        nome: "Gestor financeiro",
        descricao: "Controle de receitas, despesas, cobranças, reembolsos e relatórios.",
        escopo: "Entidade",
        permissoes: ["financeira", "administracao"],
        podeAprovar: false,
        podeFinanceiro: true,
        situacao: "Ativo",
      },
    ],
    usuarios: [],
    historico: [],
  };
}

export function loadDatabase(): Database {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<Database>;
      const base = emptyDatabase();
      const loaded = Object.fromEntries(
        (Object.keys(base) as (keyof Database)[]).map((key) => [
          key,
          Array.isArray(parsed[key]) ? parsed[key] : base[key],
        ])
      ) as unknown as Database;
      loaded.categorias = loaded.categorias.map(normalizeCategory);
      loaded.provas = loaded.provas.map(normalizeProva);
      if (!localStorage.getItem(AQUATIC_MODALITIES_KEY)) {
        const additions = AQUATIC_MODALITIES.filter((sport) => !loaded.modalidades.some((item) => item.id === sport.id));
        const proofAdditions = DEFAULT_PROVAS.filter((prova) => !loaded.provas.some((item) => item.id === prova.id));
        const migratedProvas = [...loaded.provas, ...proofAdditions];
        const migrated = { ...loaded, modalidades: [...loaded.modalidades, ...additions], provas: migratedProvas };
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(migrated));
          localStorage.setItem(AQUATIC_MODALITIES_KEY, "complete");
        } catch {
          return migrated;
        }
        return migrated;
      }
      if (loaded.provas.length === 0) {
        return { ...loaded, provas: DEFAULT_PROVAS };
      }
      return loaded;
    }
    // Try migrating legacy v1 data if present
    const legacyRaw = localStorage.getItem(LEGACY_KEY);
    if (legacyRaw) {
      const legacy = JSON.parse(legacyRaw) as Record<string, Record<string, string | string[]>[]>;
      const db = emptyDatabase();
      if (Array.isArray(legacy.modalidades)) {
        db.modalidades = legacy.modalidades.map((m, i) => ({
          id: String(m.id),
          nome: String(m.nome || "Modalidade"),
          codigo: `MOD-${i + 1}`,
          formato: "Misto",
          unidadeResultado: "Tempo",
          descricao: String(m.descricao || ""),
          situacao: m.situacao === "Inativa" ? "Inativa" : "Ativa",
        }));
      }
      if (Array.isArray(legacy.entidades)) {
        db.entidades = legacy.entidades.map((e) => ({
          id: String(e.id),
          nome: String(e.nome || "Entidade"),
          sigla: String(e.nome || "ENT").slice(0, 4).toUpperCase(),
          tipo: "Entidade",
          documento: "",
          cidade: "",
          estado: "",
          email: String(e.email || ""),
          telefone: "",
          corTema: "#005be8",
          situacao: e.situacao === "Pendente" || e.situacao === "Inativa" ? e.situacao : "Ativa",
          criadoEm: new Date().toISOString().slice(0, 10),
        }));
        legacy.entidades.forEach((e) => {
          const mods = Array.isArray(e.modalidades) ? e.modalidades : [];
          mods.forEach((mid) => {
            db.vinculosModalidade.push({
              id: `vm-${e.id}-${mid}`,
              entidadeId: String(e.id),
              modalidadeId: String(mid),
              dataSolicitacao: new Date().toISOString().slice(0, 10),
              dataAprovacao: new Date().toISOString().slice(0, 10),
              situacao: "Aprovada",
            });
          });
        });
      }
      return db;
    }
    return demoDatabase();
  } catch {
    return demoDatabase();
  }
}

export function saveDatabase(db: Database): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    return true;
  } catch {
    return false;
  }
}

export function demoDatabase(): Database {
  const base = emptyDatabase();
  return {
    ...base,
    entidades: [
      {
        id: "ent-fpca",
        nome: "Federação Paulista de Corrida e Atletismo",
        sigla: "FPCA",
        tipo: "Federação",
        documento: "12.345.678/0001-90",
        cidade: "São Paulo",
        estado: "SP",
        email: "contato@fpca.org.br",
        telefone: "(11) 3344-8800",
        site: "https://fpca.org.br",
        corTema: "#005be8",
        situacao: "Ativa",
        observacoes: "Entidade reguladora de provas de rua e atletismo.",
        criadoEm: "2026-01-10",
      },
      {
        id: "ent-lsn",
        nome: "Liga Sul de Natação e Águas Abertas",
        sigla: "LSN",
        tipo: "Liga",
        documento: "98.765.432/0001-11",
        cidade: "Curitiba",
        estado: "PR",
        email: "gestao@ligasulnatacao.com.br",
        telefone: "(41) 3011-5520",
        corTema: "#009965",
        situacao: "Ativa",
        observacoes: "Operação independente para natação competitiva e águas abertas.",
        criadoEm: "2026-02-04",
      },
    ],
    dirigentes: [
      {
        id: "dir-1",
        nome: "Helena Vasconcelos",
        entidadeId: "ent-fpca",
        cargo: "Presidente",
        email: "helena@fpca.org.br",
        telefone: "(11) 99123-4401",
        inicioMandato: "2025-01-01",
        fimMandato: "2028-12-31",
        situacao: "Ativo",
      },
      {
        id: "dir-2",
        nome: "Ricardo Almeida",
        entidadeId: "ent-fpca",
        cargo: "Diretor Técnico",
        email: "ricardo@fpca.org.br",
        telefone: "(11) 99123-4402",
        inicioMandato: "2025-01-01",
        fimMandato: "2028-12-31",
        situacao: "Ativo",
      },
      {
        id: "dir-3",
        nome: "Camila Nogueira",
        entidadeId: "ent-lsn",
        cargo: "Presidente",
        email: "camila@ligasulnatacao.com.br",
        telefone: "(41) 99812-3310",
        inicioMandato: "2026-01-01",
        fimMandato: "2027-12-31",
        situacao: "Ativo",
      },
    ],
    modalidades: [
      {
        id: "mod-corrida",
        nome: "Corrida de rua",
        codigo: "COR",
        formato: "Misto",
        unidadeResultado: "Tempo",
        descricao: "Provas urbanas de 5 km, 10 km, meia maratona e revezamento.",
        situacao: "Ativa",
      },
      {
        id: "mod-atletismo",
        nome: "Atletismo de pista",
        codigo: "ATL",
        formato: "Individual",
        unidadeResultado: "Tempo",
        descricao: "Provas de velocidade, meio-fundo e saltos.",
        situacao: "Ativa",
      },
      {
        id: "mod-natacao",
        nome: "Natação",
        codigo: "NAT",
        formato: "Misto",
        unidadeResultado: "Tempo",
        descricao: "Piscina curta e longa, provas individuais e revezamentos.",
        aquatica: { unidadePadrao: "Metros", estilos: ["Livre", "Costas", "Peito", "Borboleta", "Medley"], permiteRevezamentos: true, permiteSomaIdades: true, permiteInscricaoParcial: true, temposAQUA: true, temposIPC: true, temposMASTER: true, regraDesqualificacao: "Aplicar regras oficiais de largada, voltas, viradas e chegada." },
        situacao: "Ativa",
      },
      ...AQUATIC_MODALITIES,
      {
        id: "mod-triathlon",
        nome: "Triathlon",
        codigo: "TRI",
        formato: "Individual",
        unidadeResultado: "Tempo",
        descricao: "Provas combinadas de natação, ciclismo e corrida.",
        situacao: "Ativa",
      },
    ],
    vinculosModalidade: [
      {
        id: "vm-1",
        entidadeId: "ent-fpca",
        modalidadeId: "mod-corrida",
        dataSolicitacao: "2026-01-12",
        dataAprovacao: "2026-01-14",
        aprovadoPor: "Administrador Sportfit",
        regrasLocais: "Cronometragem por chip obrigatória.",
        situacao: "Aprovada",
      },
      {
        id: "vm-2",
        entidadeId: "ent-fpca",
        modalidadeId: "mod-atletismo",
        dataSolicitacao: "2026-01-12",
        dataAprovacao: "2026-01-15",
        aprovadoPor: "Administrador Sportfit",
        situacao: "Aprovada",
      },
      {
        id: "vm-3",
        entidadeId: "ent-fpca",
        modalidadeId: "mod-triathlon",
        dataSolicitacao: "2026-11-18",
        regrasLocais: "Aguardando homologação de percurso.",
        situacao: "Solicitada",
      },
      {
        id: "vm-4",
        entidadeId: "ent-lsn",
        modalidadeId: "mod-natacao",
        dataSolicitacao: "2026-02-05",
        dataAprovacao: "2026-02-07",
        aprovadoPor: "Administrador Sportfit",
        situacao: "Aprovada",
      },
      {
        id: "vm-5",
        entidadeId: "ent-lsn",
        modalidadeId: "mod-triathlon",
        dataSolicitacao: "2026-03-01",
        dataAprovacao: "2026-03-05",
        aprovadoPor: "Administrador Sportfit",
        situacao: "Aprovada",
      },
    ],
    provas: DEFAULT_PROVAS,
    categorias: [
      { id: "cat-ab", codigo: "AB", nome: "Absoluto", modalidadeId: "mod-natacao", genero: "Mixed", idadeMin: -1, idadeMax: -1, tipoFaixa: "Global", escopo: "Global", nacao: "BRA", listaClasses: [], somaIdades: false, situacao: "Ativa" },
      { id: "cat-pm", codigo: "PM", nome: "Pré-Mirim", modalidadeId: "mod-natacao", genero: "Mens", idadeMin: 8, idadeMax: 8, tipoFaixa: "Global", escopo: "Global", nacao: "BRA", listaClasses: [], somaIdades: false, situacao: "Ativa" },
      { id: "cat-mr", codigo: "MR", nome: "Mirim", modalidadeId: "mod-natacao", genero: "Mixed", idadeMin: 9, idadeMax: 10, tipoFaixa: "Classes Oficiais", escopo: "Global", nacao: "BRA", listaClasses: [], somaIdades: false, situacao: "Ativa" },
      { id: "cat-jv", codigo: "JV", nome: "Juvenil", modalidadeId: "mod-natacao", genero: "Mixed", idadeMin: 15, idadeMax: 16, tipoFaixa: "Classes Oficiais", escopo: "Global", nacao: "BRA", listaClasses: [], somaIdades: false, situacao: "Ativa" },
      { id: "cat-sn", codigo: "SN", nome: "Sênior", modalidadeId: "mod-natacao", genero: "Mixed", idadeMin: 20, idadeMax: -1, tipoFaixa: "Classes Oficiais", escopo: "Global", nacao: "BRA", listaClasses: [], somaIdades: false, situacao: "Ativa" },
      { id: "cat-20-24", codigo: "20-24", nome: "Pré-Masters", modalidadeId: "mod-natacao", genero: "Mixed", idadeMin: 20, idadeMax: 24, tipoFaixa: "Masters Individual", escopo: "Global", nacao: "AQUA", listaClasses: [], somaIdades: false, situacao: "Ativa" },
      { id: "cat-masters-relay", codigo: "80-99", nome: "Masters 80+ Relay", modalidadeId: "mod-natacao", genero: "Mixed", idadeMin: 80, idadeMax: 99, tipoFaixa: "Masters Relay", escopo: "Global", nacao: "AQUA", listaClasses: [], somaIdades: true, situacao: "Ativa" },
    ],
    clubes: [
      { id: "clb-1", nome: "Associação Atletismo Paulista", sigla: "AAP", documento: "22.111.000/0001-20", cidade: "São Paulo", estado: "SP", responsavel: "Marcos Teixeira", email: "contato@aap.org.br", telefone: "(11) 98888-1001", situacao: "Ativo" },
      { id: "clb-2", nome: "Equipe Corrida Livre Campinas", sigla: "CLC", documento: "33.222.000/0001-30", cidade: "Campinas", estado: "SP", responsavel: "Fernanda Rocha", email: "equipe@clc.org.br", telefone: "(19) 97777-2002", situacao: "Ativo" },
      { id: "clb-3", nome: "Clube Náutico Araucária", sigla: "CNA", documento: "44.333.000/0001-40", cidade: "Curitiba", estado: "PR", responsavel: "Daniel Costa", email: "natacao@cna.org.br", telefone: "(41) 96666-3003", situacao: "Ativo" },
      { id: "clb-4", nome: "Vila Nova Runners", sigla: "VNR", documento: "55.444.000/0001-50", cidade: "Santos", estado: "SP", responsavel: "Beatriz Mendes", email: "contato@vnr.org.br", telefone: "(13) 95555-4004", situacao: "Pendente" },
    ],
    filiacoes: [
      { id: "fil-1", entidadeId: "ent-fpca", clubeId: "clb-1", numeroRegistro: "FPCA-2026-001", inicioVigencia: "2026-01-01", fimVigencia: "2026-12-31", anuidadeValor: 1200, situacao: "Ativo" },
      { id: "fil-2", entidadeId: "ent-fpca", clubeId: "clb-2", numeroRegistro: "FPCA-2026-002", inicioVigencia: "2026-01-15", fimVigencia: "2026-12-31", anuidadeValor: 1200, situacao: "Ativo" },
      { id: "fil-3", entidadeId: "ent-lsn", clubeId: "clb-3", numeroRegistro: "LSN-2026-014", inicioVigencia: "2026-02-01", fimVigencia: "2026-12-31", anuidadeValor: 950, situacao: "Ativo" },
      { id: "fil-4", entidadeId: "ent-fpca", clubeId: "clb-4", numeroRegistro: "FPCA-2026-019", inicioVigencia: "2026-12-01", fimVigencia: "2027-11-30", anuidadeValor: 1200, situacao: "Solicitado", observacoes: "Aguardando conferência do estatuto social." },
    ],
    parceiros: [
      {
        id: "prc-1",
        nome: "Banco Horizonte",
        entidadeId: "",
        tipo: "Patrocinador",
        cota: "Master",
        contato: "André Souza",
        email: "patrocinio@bancohorizonte.com.br",
        site: "https://bancohorizonte.com.br",
        valorCota: 25000,
        inicioContrato: "2026-01-01",
        fimContrato: "2026-12-31",
        exibirNoPortal: true,
        destaquePortal: true,
        ordemPortal: 1,
        situacao: "Ativo",
      },
      {
        id: "prc-2",
        nome: "NutriPulse Performance",
        entidadeId: "ent-fpca",
        tipo: "Patrocinador",
        cota: "Ouro",
        contato: "Juliana Ribeiro",
        email: "mkt@nutripulse.com.br",
        valorCota: 8500,
        inicioContrato: "2026-03-01",
        fimContrato: "2027-02-28",
        exibirNoPortal: true,
        destaquePortal: false,
        ordemPortal: 2,
        situacao: "Ativo",
      },
      {
        id: "prc-3",
        nome: "Clínica MoveFit",
        entidadeId: "ent-lsn",
        tipo: "Parceiro institucional",
        cota: "Prata",
        contato: "Dr. Tiago Lima",
        email: "parcerias@movefit.com.br",
        valorCota: 4000,
        inicioContrato: "2026-02-01",
        exibirNoPortal: false,
        destaquePortal: false,
        ordemPortal: 3,
        situacao: "Ativo",
      },
    ],
    atletas: [
      { id: "atl-1", nome: "Lucas Ferreira", documento: "321.456.789-01", nascimento: "1995-04-12", genero: "Masculino", email: "lucas@exemplo.com", telefone: "(11) 98111-0001", cidade: "São Paulo", modalidadePrincipalId: "mod-corrida", situacao: "Ativo", criadoEm: "2025-02-10" },
      { id: "atl-2", nome: "Mariana Oliveira", documento: "412.567.890-12", nascimento: "1998-09-23", genero: "Feminino", email: "mariana@exemplo.com", telefone: "(19) 98111-0002", cidade: "Campinas", modalidadePrincipalId: "mod-corrida", situacao: "Ativo", criadoEm: "2025-03-14" },
      { id: "atl-3", nome: "Rafael Santos", documento: "523.678.901-23", nascimento: "1992-11-05", genero: "Masculino", email: "rafael@exemplo.com", telefone: "(11) 98111-0003", cidade: "São Paulo", modalidadePrincipalId: "mod-corrida", situacao: "Ativo", criadoEm: "2025-01-20" },
      { id: "atl-4", nome: "Carolina Martins", documento: "634.789.012-34", nascimento: "2000-01-30", genero: "Feminino", email: "carolina@exemplo.com", telefone: "(13) 98111-0004", cidade: "Santos", modalidadePrincipalId: "mod-corrida", situacao: "Ativo", criadoEm: "2026-01-08" },
      { id: "atl-5", nome: "Gabriel Souza", documento: "745.890.123-45", nascimento: "1996-07-17", genero: "Masculino", email: "gabriel@exemplo.com", telefone: "(41) 98111-0005", cidade: "Curitiba", modalidadePrincipalId: "mod-natacao", situacao: "Ativo", criadoEm: "2026-02-12" },
      { id: "atl-6", nome: "Amanda Costa", documento: "856.901.234-56", nascimento: "2001-03-08", genero: "Feminino", email: "amanda@exemplo.com", telefone: "(41) 98111-0006", cidade: "Curitiba", modalidadePrincipalId: "mod-natacao", situacao: "Ativo", criadoEm: "2026-02-15" },
    ],
    vinculosAtleta: [
      { id: "va-1", atletaId: "atl-1", clubeId: "clb-2", entidadeId: "ent-fpca", modalidadeId: "mod-corrida", categoriaId: "cat-10km", registroFederativo: "FPCA-A-101", dataInicio: "2024-01-10", dataFim: "2025-12-31", motivoEncerramento: "Transferência para temporada 2026", situacao: "Transferido" },
      { id: "va-2", atletaId: "atl-1", clubeId: "clb-1", entidadeId: "ent-fpca", modalidadeId: "mod-corrida", categoriaId: "cat-10km", registroFederativo: "FPCA-A-101", dataInicio: "2026-01-05", situacao: "Ativo" },
      { id: "va-3", atletaId: "atl-2", clubeId: "clb-2", entidadeId: "ent-fpca", modalidadeId: "mod-corrida", categoriaId: "cat-5km-f", registroFederativo: "FPCA-A-204", dataInicio: "2025-03-14", situacao: "Ativo" },
      { id: "va-4", atletaId: "atl-3", clubeId: "clb-1", entidadeId: "ent-fpca", modalidadeId: "mod-corrida", categoriaId: "cat-5km-m", registroFederativo: "FPCA-A-312", dataInicio: "2025-01-20", situacao: "Ativo" },
      { id: "va-5", atletaId: "atl-4", clubeId: "clb-4", entidadeId: "ent-fpca", modalidadeId: "mod-corrida", categoriaId: "cat-10km", registroFederativo: "FPCA-A-419", dataInicio: "2026-01-08", situacao: "Ativo" },
      { id: "va-6", atletaId: "atl-5", clubeId: "clb-3", entidadeId: "ent-lsn", modalidadeId: "mod-natacao", categoriaId: "cat-nat-100l", registroFederativo: "LSN-N-088", dataInicio: "2026-02-12", situacao: "Ativo" },
      { id: "va-7", atletaId: "atl-6", clubeId: "clb-3", entidadeId: "ent-lsn", modalidadeId: "mod-natacao", categoriaId: "cat-nat-100l", registroFederativo: "LSN-N-092", dataInicio: "2026-02-15", situacao: "Ativo" },
    ],
    equipes: [
      { id: "eq-1", nome: "AAP Revezamento Elite", entidadeId: "ent-fpca", clubeId: "clb-1", modalidadeId: "mod-corrida", categoriaId: "cat-rev4x5", tecnico: "Marcos Teixeira", atletaIds: ["atl-1", "atl-3"], situacao: "Ativa" },
      { id: "eq-2", nome: "CNA Velocidade Mista", entidadeId: "ent-lsn", clubeId: "clb-3", modalidadeId: "mod-natacao", categoriaId: "cat-nat-rev", tecnico: "Daniel Costa", atletaIds: ["atl-5", "atl-6"], situacao: "Ativa" },
    ],
    eventos: [
      {
        id: "evt-1",
        nome: "1ª Etapa Circuito Paulista — Parque Ibirapuera",
        entidadeId: "ent-fpca",
        modalidadeId: "mod-corrida",
        tipo: "Etapa de circuito",
        data: "2026-05-17",
        local: "Parque Ibirapuera",
        cidade: "São Paulo",
        capacidade: 300,
        valorInscricao: 90,
        valorEquipe: 280,
        loteAtual: "Encerrado",
        permiteIndividual: true,
        permiteEquipe: true,
        situacao: "Resultados publicados",
      },
      {
        id: "evt-2",
        nome: "2ª Etapa Circuito Paulista — Lagoa do Taquaral",
        entidadeId: "ent-fpca",
        modalidadeId: "mod-corrida",
        tipo: "Etapa de circuito",
        data: "2026-08-23",
        local: "Parque Portugal",
        cidade: "Campinas",
        capacidade: 350,
        valorInscricao: 95,
        valorEquipe: 300,
        loteAtual: "Encerrado",
        permiteIndividual: true,
        permiteEquipe: true,
        situacao: "Resultados publicados",
      },
      {
        id: "evt-3",
        nome: "3ª Etapa Final — Orla de Santos",
        entidadeId: "ent-fpca",
        modalidadeId: "mod-corrida",
        tipo: "Etapa de circuito",
        data: "2027-01-24",
        local: "Praia do Gonzaga",
        cidade: "Santos",
        capacidade: 500,
        valorInscricao: 110,
        valorEquipe: 340,
        loteAtual: "1º Lote",
        permiteIndividual: true,
        permiteEquipe: true,
        situacao: "Inscrições abertas",
      },
      {
        id: "evt-4",
        nome: "Copa Sul de Natação 2027",
        entidadeId: "ent-lsn",
        modalidadeId: "mod-natacao",
        tipo: "Campeonato",
        data: "2027-02-14",
        local: "Complexo Aquático Araucária",
        cidade: "Curitiba",
        capacidade: 200,
        valorInscricao: 80,
        valorEquipe: 220,
        loteAtual: "Lote Promocional",
        permiteIndividual: true,
        permiteEquipe: true,
        situacao: "Inscrições abertas",
      },
    ],
    inscricoes: [
      { id: "ins-1", codigo: "INS-1001", entidadeId: "ent-fpca", eventoId: "evt-1", tipo: "Individual", atletaId: "atl-1", clubeId: "clb-1", categoriaId: "cat-10km", prova: "10 km", lote: "1º Lote", valor: 90, dataInscricao: "2026-04-02", situacao: "Confirmada", lancamentoId: "fin-1" },
      { id: "ins-2", codigo: "INS-1002", entidadeId: "ent-fpca", eventoId: "evt-1", tipo: "Individual", atletaId: "atl-2", clubeId: "clb-2", categoriaId: "cat-5km-f", prova: "5 km", lote: "1º Lote", valor: 90, dataInscricao: "2026-04-03", situacao: "Confirmada", lancamentoId: "fin-2" },
      { id: "ins-3", codigo: "INS-1003", entidadeId: "ent-fpca", eventoId: "evt-1", tipo: "Individual", atletaId: "atl-3", clubeId: "clb-1", categoriaId: "cat-10km", prova: "10 km", lote: "1º Lote", valor: 90, dataInscricao: "2026-04-05", situacao: "Confirmada", lancamentoId: "fin-3" },
      { id: "ins-4", codigo: "INS-1004", entidadeId: "ent-fpca", eventoId: "evt-2", tipo: "Individual", atletaId: "atl-1", clubeId: "clb-1", categoriaId: "cat-10km", prova: "10 km", lote: "1º Lote", valor: 95, dataInscricao: "2026-07-10", situacao: "Confirmada", lancamentoId: "fin-4" },
      { id: "ins-5", codigo: "INS-1005", entidadeId: "ent-fpca", eventoId: "evt-2", tipo: "Individual", atletaId: "atl-4", clubeId: "clb-4", categoriaId: "cat-10km", prova: "10 km", lote: "1º Lote", valor: 95, dataInscricao: "2026-07-12", situacao: "Confirmada", lancamentoId: "fin-5" },
      { id: "ins-6", codigo: "INS-1006", entidadeId: "ent-fpca", eventoId: "evt-3", tipo: "Equipe", equipeId: "eq-1", clubeId: "clb-1", categoriaId: "cat-rev4x5", prova: "4x5 km Equipes", lote: "1º Lote", valor: 340, dataInscricao: "2026-12-10", situacao: "Pendente", lancamentoId: "fin-6" },
      { id: "ins-7", codigo: "INS-1007", entidadeId: "ent-fpca", eventoId: "evt-3", tipo: "Individual", atletaId: "atl-2", clubeId: "clb-2", categoriaId: "cat-5km-f", prova: "5 km", lote: "1º Lote", valor: 110, dataInscricao: "2026-12-14", situacao: "Reembolsada", lancamentoId: "fin-7" },
      { id: "ins-8", codigo: "INS-1008", entidadeId: "ent-lsn", eventoId: "evt-4", tipo: "Equipe", equipeId: "eq-2", clubeId: "clb-3", categoriaId: "cat-nat-rev", prova: "4x50m Equipes", lote: "Lote Promocional", valor: 220, dataInscricao: "2026-12-18", situacao: "Confirmada", lancamentoId: "fin-8" },
      { id: "ins-9", codigo: "INS-1009", entidadeId: "ent-lsn", eventoId: "evt-4", tipo: "Individual", atletaId: "atl-5", clubeId: "clb-3", categoriaId: "cat-nat-100l", prova: "100m Livre", lote: "Lote Promocional", valor: 80, dataInscricao: "2026-12-20", situacao: "Pendente", lancamentoId: "fin-9" },
    ],
    resultados: [
      { id: "res-1", entidadeId: "ent-fpca", eventoId: "evt-1", inscricaoId: "ins-1", modalidadeId: "mod-corrida", categoriaId: "cat-10km", tipoParticipacao: "Individual", atletaId: "atl-1", clubeId: "clb-1", posicao: 1, marca: "00:32:18", recorde: true, situacao: "Publicado", atualizadoEm: "2026-05-18T11:00:00Z" },
      { id: "res-2", entidadeId: "ent-fpca", eventoId: "evt-1", inscricaoId: "ins-3", modalidadeId: "mod-corrida", categoriaId: "cat-10km", tipoParticipacao: "Individual", atletaId: "atl-3", clubeId: "clb-1", posicao: 2, marca: "00:33:05", situacao: "Publicado", atualizadoEm: "2026-05-18T11:05:00Z" },
      { id: "res-3", entidadeId: "ent-fpca", eventoId: "evt-1", inscricaoId: "ins-2", modalidadeId: "mod-corrida", categoriaId: "cat-5km-f", tipoParticipacao: "Individual", atletaId: "atl-2", clubeId: "clb-2", posicao: 1, marca: "00:18:49", situacao: "Publicado", atualizadoEm: "2026-05-18T11:10:00Z" },
      { id: "res-4", entidadeId: "ent-fpca", eventoId: "evt-2", inscricaoId: "ins-1", modalidadeId: "mod-corrida", categoriaId: "cat-10km", tipoParticipacao: "Individual", atletaId: "atl-1", clubeId: "clb-1", posicao: 2, marca: "00:32:41", situacao: "Publicado", atualizadoEm: "2026-08-24T10:20:00Z" },
      { id: "res-5", entidadeId: "ent-fpca", eventoId: "evt-2", inscricaoId: "ins-5", modalidadeId: "mod-corrida", categoriaId: "cat-10km", tipoParticipacao: "Individual", atletaId: "atl-4", clubeId: "clb-4", posicao: 1, marca: "00:34:12", situacao: "Publicado", atualizadoEm: "2026-08-24T10:22:00Z" },
      { id: "res-6", entidadeId: "ent-fpca", eventoId: "evt-2", modalidadeId: "mod-corrida", categoriaId: "cat-5km-f", tipoParticipacao: "Individual", atletaId: "atl-2", clubeId: "clb-2", posicao: 3, marca: "00:19:22", situacao: "Publicado", atualizadoEm: "2026-08-24T10:25:00Z" },
    ],
    recordes: [
      {
        id: "rec-1",
        entidadeId: "ent-fpca",
        modalidadeId: "mod-corrida",
        categoriaId: "cat-10km",
        titulo: "10 km Masculino — Circuito Paulista",
        marca: "00:32:18",
        detentor: "Lucas Ferreira",
        clubeNome: "Associação Atletismo Paulista",
        eventoNome: "1ª Etapa Circuito Paulista",
        dataRegistro: "2026-05-17",
        ambito: "Circuito",
        situacao: "Homologado",
      },
      {
        id: "rec-2",
        entidadeId: "ent-lsn",
        modalidadeId: "mod-natacao",
        categoriaId: "cat-nat-100l",
        titulo: "100m Livre Sênior — Piscina 25m",
        marca: "00:49.84",
        detentor: "Gabriel Souza",
        clubeNome: "Clube Náutico Araucária",
        eventoNome: "Copa Sul 2025",
        dataRegistro: "2025-11-08",
        ambito: "Estadual",
        situacao: "Homologado",
      },
    ],
    circuitos: [
      {
        id: "cir-1",
        nome: "Circuito Paulista de Corrida de Rua",
        entidadeId: "ent-fpca",
        modalidadeId: "mod-corrida",
        temporada: "2026/2027",
        classificacaoTipo: "Ambas",
        tabelaPontos: "25, 18, 15, 12, 10, 8, 6, 4, 2, 1",
        descartes: 1,
        criterioDesempate: "Maior número de vitórias, depois pódios",
        situacao: "Ativo",
      },
    ],
    etapasCircuito: [
      { id: "etp-1", circuitoId: "cir-1", eventoId: "evt-1", ordem: 1, nome: "Etapa 1 — Ibirapuera", peso: 1, situacao: "Concluída" },
      { id: "etp-2", circuitoId: "cir-1", eventoId: "evt-2", ordem: 2, nome: "Etapa 2 — Taquaral", peso: 1, situacao: "Concluída" },
      { id: "etp-3", circuitoId: "cir-1", eventoId: "evt-3", ordem: 3, nome: "Etapa 3 Final — Santos", peso: 1.5, situacao: "Agendada" },
    ],
    lancamentos: [
      { id: "fin-1", descricao: "Inscrição INS-1001 · Lucas Ferreira", entidadeId: "ent-fpca", natureza: "Receita", categoria: "Inscrições", centroCusto: "Eventos", origem: "Inscrição", eventoId: "evt-1", inscricaoId: "ins-1", formaPagamento: "Pix", dataVencimento: "2026-04-05", dataPagamento: "2026-04-02", valor: 90, situacao: "Pago" },
      { id: "fin-2", descricao: "Inscrição INS-1002 · Mariana Oliveira", entidadeId: "ent-fpca", natureza: "Receita", categoria: "Inscrições", centroCusto: "Eventos", origem: "Inscrição", eventoId: "evt-1", inscricaoId: "ins-2", formaPagamento: "Cartão", dataVencimento: "2026-04-06", dataPagamento: "2026-04-03", valor: 90, situacao: "Pago" },
      { id: "fin-3", descricao: "Inscrição INS-1003 · Rafael Santos", entidadeId: "ent-fpca", natureza: "Receita", categoria: "Inscrições", centroCusto: "Eventos", origem: "Inscrição", eventoId: "evt-1", inscricaoId: "ins-3", formaPagamento: "Pix", dataVencimento: "2026-04-07", dataPagamento: "2026-04-05", valor: 90, situacao: "Pago" },
      { id: "fin-4", descricao: "Inscrição INS-1004 · Lucas Ferreira", entidadeId: "ent-fpca", natureza: "Receita", categoria: "Inscrições", centroCusto: "Eventos", origem: "Inscrição", eventoId: "evt-2", inscricaoId: "ins-4", formaPagamento: "Pix", dataVencimento: "2026-07-12", dataPagamento: "2026-07-10", valor: 95, situacao: "Pago" },
      { id: "fin-5", descricao: "Inscrição INS-1005 · Carolina Martins", entidadeId: "ent-fpca", natureza: "Receita", categoria: "Inscrições", centroCusto: "Eventos", origem: "Inscrição", eventoId: "evt-2", inscricaoId: "ins-5", formaPagamento: "Boleto", dataVencimento: "2026-07-15", dataPagamento: "2026-07-14", valor: 95, situacao: "Pago" },
      { id: "fin-6", descricao: "Inscrição INS-1006 · AAP Revezamento Elite", entidadeId: "ent-fpca", natureza: "Receita", categoria: "Inscrições", centroCusto: "Eventos", origem: "Inscrição", eventoId: "evt-3", inscricaoId: "ins-6", formaPagamento: "Boleto", dataVencimento: "2027-01-05", valor: 340, situacao: "Pendente" },
      { id: "fin-7", descricao: "Inscrição INS-1007 · Mariana Oliveira", entidadeId: "ent-fpca", natureza: "Receita", categoria: "Inscrições", centroCusto: "Eventos", origem: "Inscrição", eventoId: "evt-3", inscricaoId: "ins-7", formaPagamento: "Pix", dataVencimento: "2026-12-16", dataPagamento: "2026-12-14", valor: 110, situacao: "Reembolsado" },
      { id: "fin-8", descricao: "Inscrição INS-1008 · CNA Velocidade Mista", entidadeId: "ent-lsn", natureza: "Receita", categoria: "Inscrições", centroCusto: "Campeonatos", origem: "Inscrição", eventoId: "evt-4", inscricaoId: "ins-8", formaPagamento: "Pix", dataVencimento: "2026-12-20", dataPagamento: "2026-12-18", valor: 220, situacao: "Pago" },
      { id: "fin-9", descricao: "Inscrição INS-1009 · Gabriel Souza", entidadeId: "ent-lsn", natureza: "Receita", categoria: "Inscrições", centroCusto: "Campeonatos", origem: "Inscrição", eventoId: "evt-4", inscricaoId: "ins-9", formaPagamento: "Pix", dataVencimento: "2026-12-22", valor: 80, situacao: "Atrasado" },
      { id: "fin-10", descricao: "Patrocínio Cota Ouro · NutriPulse", entidadeId: "ent-fpca", natureza: "Receita", categoria: "Patrocínio", centroCusto: "Comercial", origem: "Patrocínio", formaPagamento: "Transferência", dataVencimento: "2026-09-10", dataPagamento: "2026-09-09", valor: 8500, situacao: "Pago" },
      { id: "fin-11", descricao: "Cronometragem eletrônica · Etapa 1 e 2", entidadeId: "ent-fpca", natureza: "Despesa", categoria: "Cronometragem", centroCusto: "Operação", origem: "Evento", eventoId: "evt-2", formaPagamento: "Transferência", dataVencimento: "2026-08-30", dataPagamento: "2026-08-29", valor: 3200, situacao: "Pago" },
      { id: "fin-12", descricao: "Estrutura de largada e pórtico · Santos", entidadeId: "ent-fpca", natureza: "Despesa", categoria: "Estrutura", centroCusto: "Operação", origem: "Evento", eventoId: "evt-3", formaPagamento: "Boleto", dataVencimento: "2027-01-18", valor: 2450, situacao: "Pendente" },
      { id: "fin-13", descricao: "Arbitragem e mesários · Copa Sul", entidadeId: "ent-lsn", natureza: "Despesa", categoria: "Arbitragem", centroCusto: "Campeonatos", origem: "Evento", eventoId: "evt-4", formaPagamento: "Pix", dataVencimento: "2027-02-15", valor: 1400, situacao: "Pendente" },
      { id: "fin-14", descricao: "Anuidade Clube Náutico Araucária", entidadeId: "ent-lsn", natureza: "Receita", categoria: "Filiações", centroCusto: "Institucional", origem: "Filiação", formaPagamento: "Boleto", dataVencimento: "2026-03-10", dataPagamento: "2026-03-08", valor: 950, situacao: "Pago" },
    ],
    reembolsos: [
      {
        id: "reb-1",
        entidadeId: "ent-fpca",
        lancamentoId: "fin-7",
        inscricaoId: "ins-7",
        eventoId: "evt-3",
        beneficiario: "Mariana Oliveira",
        valorOriginal: 110,
        valorReembolso: 110,
        motivo: "Solicitação dentro do prazo regulamentar (lesão).",
        dataSolicitacao: "2026-12-19",
        dataConclusao: "2026-12-21",
        situacao: "Concluído",
      },
    ],
    noticias: [
      { id: "not-1", titulo: "Abertas as inscrições da Etapa Final em Santos", entidadeId: "ent-fpca", categoria: "Eventos", autor: "Equipe Comunicação", resumo: "As inscrições individuais e para revezamento 4x5 km já estão disponíveis no 1º lote.", dataPublicacao: "2026-12-05", destaque: true, situacao: "Publicado" },
      { id: "not-2", titulo: "Copa Sul de Natação confirma mais de 10 provas", entidadeId: "ent-lsn", categoria: "Eventos", autor: "Camila Nogueira", resumo: "Evento em Curitiba contará com disputas individuais e por equipe em piscina de 25m.", dataPublicacao: "2026-12-12", destaque: false, situacao: "Publicado" },
    ],
    banners: [
      { id: "ban-1", titulo: "Circuito Paulista 2026/2027 — Etapa Final", entidadeId: "ent-fpca", posicao: "Topo principal", linkDestino: "/eventos/etapa-santos", inicioExibicao: "2026-12-01", fimExibicao: "2027-01-24", ordem: 1, situacao: "Ativo" },
      { id: "ban-2", titulo: "Inscrições abertas · Copa Sul de Natação", entidadeId: "ent-lsn", posicao: "Meio da página", inicioExibicao: "2026-12-15", fimExibicao: "2027-02-10", ordem: 2, situacao: "Ativo" },
    ],
    documentos: [
      { id: "doc-1", titulo: "Regulamento Geral — Circuito Paulista 2026/2027", entidadeId: "ent-fpca", eventoId: "evt-3", categoria: "Regulamento", versao: "v1.2", dataPublicacao: "2026-04-01", visibilidade: "Público", situacao: "Publicado" },
      { id: "doc-2", titulo: "Boletim Técnico 01 — Copa Sul", entidadeId: "ent-lsn", eventoId: "evt-4", categoria: "Boletim", versao: "v1.0", dataPublicacao: "2026-12-10", visibilidade: "Filiados", situacao: "Publicado" },
    ],
    notificacoes: [
      { id: "ntf-1", titulo: "Virada de lote — Etapa Final Santos", entidadeId: "ent-fpca", publicoAlvo: "Atletas", canal: "Todos", mensagem: "O 1º lote se encerra em 10/01. Garanta sua inscrição individual ou de equipe.", dataEnvio: "2026-12-20", situacao: "Enviada" },
    ],
    atendimentos: [
      { id: "atd-1", protocolo: "SPF-2026-041", assunto: "Dúvida sobre troca de integrante no revezamento", entidadeId: "ent-fpca", solicitante: "Marcos Teixeira", email: "contato@aap.org.br", categoria: "Inscrição", prioridade: "Média", responsavel: "Ricardo Almeida", mensagem: "É possível substituir um atleta da equipe até 48h antes da largada?", dataAbertura: "2026-12-22", situacao: "Aberto" },
      { id: "atd-2", protocolo: "SPF-2026-042", assunto: "Confirmação de boleto de inscrição", entidadeId: "ent-lsn", solicitante: "Gabriel Souza", email: "gabriel@exemplo.com", categoria: "Pagamento", prioridade: "Alta", mensagem: "Realizei o pagamento e gostaria de confirmar a baixa no painel.", dataAbertura: "2026-12-23", situacao: "Em análise" },
    ],
    usuarios: [
      { id: "usr-1", nome: "Admin Plataforma", email: "admin@sportfit.com.br", perfilId: "perfil-admin", entidadeIds: [], ultimoAcesso: "2026-12-26T05:50:00Z", situacao: "Ativo" },
      { id: "usr-2", nome: "Helena Vasconcelos", email: "helena@fpca.org.br", perfilId: "perfil-entidade", entidadeIds: ["ent-fpca"], ultimoAcesso: "2026-12-25T18:10:00Z", situacao: "Ativo" },
      { id: "usr-3", nome: "Camila Nogueira", email: "camila@ligasulnatacao.com.br", perfilId: "perfil-entidade", entidadeIds: ["ent-lsn"], ultimoAcesso: "2026-12-24T14:40:00Z", situacao: "Ativo" },
      { id: "usr-4", nome: "Marcos Teixeira", email: "contato@aap.org.br", perfilId: "perfil-clube", entidadeIds: ["ent-fpca"], clubeId: "clb-1", cargo: "Técnico", situacao: "Convidado", conviteData: "2026-12-24", podeInscreverAtletas: true, podeAprovarInscricoes: false, podeLancarResultados: false },
    ],
    historico: [
      { id: "hist-1", dataHora: "2026-12-21T16:15:00Z", usuario: "Helena Vasconcelos", entidadeId: "ent-fpca", modulo: "Reembolsos", acao: "Reembolso", resumo: "Reembolso integral de R$ 110,00 concluído para Mariana Oliveira (INS-1007)." },
      { id: "hist-2", dataHora: "2026-12-18T11:30:00Z", usuario: "Camila Nogueira", entidadeId: "ent-lsn", modulo: "Pagamentos", acao: "Pagamento", resumo: "Pagamento confirmado de R$ 220,00 referente à inscrição de equipe INS-1008." },
      { id: "hist-3", dataHora: "2026-11-18T09:05:00Z", usuario: "Helena Vasconcelos", entidadeId: "ent-fpca", modulo: "Modalidades", acao: "Criação", resumo: "Solicitação de habilitação da modalidade Triathlon para FPCA." },
      { id: "hist-4", dataHora: "2026-08-24T10:25:00Z", usuario: "Ricardo Almeida", entidadeId: "ent-fpca", modulo: "Resultados", acao: "Publicação", resumo: "Resultados oficiais publicados para a 2ª Etapa Circuito Paulista." },
      { id: "hist-5", dataHora: "2026-01-05T14:00:00Z", usuario: "Admin Plataforma", entidadeId: "ent-fpca", modulo: "Atletas", acao: "Transferência", resumo: "Lucas Ferreira transferido de Equipe Corrida Livre Campinas para Associação Atletismo Paulista." },
    ],
  };
}
