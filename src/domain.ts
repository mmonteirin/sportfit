import type {
  Circuito,
  CircuitFrame,
  Database,
  HistoricoItem,
  LancamentoFinanceiro,
  Resultado,
} from "./types";

export function uid(prefix = "id"): string {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

export function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function nowIso(): string {
  return new Date().toISOString();
}

export function formatDate(value?: string): string {
  if (!value) return "—";
  const datePart = value.slice(0, 10);
  const [y, m, d] = datePart.split("-");
  return y && m && d ? `${d}/${m}/${y}` : value;
}

export function formatDateTime(value?: string): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function money(value: number): string {
  return (Number.isFinite(value) ? value : 0).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

export function normalizeDoc(value: string): string {
  return value.replace(/\D/g, "");
}

export function getEntityName(db: Database, id?: string): string {
  if (!id) return "Plataforma (Global)";
  return db.entidades.find((e) => e.id === id)?.nome || "—";
}

export function getSportName(db: Database, id?: string): string {
  if (!id) return "—";
  return db.modalidades.find((m) => m.id === id)?.nome || "—";
}

export function getCategoryName(db: Database, id?: string): string {
  if (!id) return "Geral";
  return db.categorias.find((c) => c.id === id)?.nome || "—";
}

export function getClubName(db: Database, id?: string): string {
  if (!id) return "Sem clube";
  return db.clubes.find((c) => c.id === id)?.nome || "—";
}

export function getAthleteName(db: Database, id?: string): string {
  if (!id) return "—";
  return db.atletas.find((a) => a.id === id)?.nome || "—";
}

export function getTeamName(db: Database, id?: string): string {
  if (!id) return "—";
  return db.equipes.find((e) => e.id === id)?.nome || "—";
}

export function getEventName(db: Database, id?: string): string {
  if (!id) return "—";
  return db.eventos.find((e) => e.id === id)?.nome || "—";
}

export function getProfileName(db: Database, id?: string): string {
  if (!id) return "—";
  return db.perfis.find((p) => p.id === id)?.nome || "—";
}

export function getEnabledSportIds(db: Database, entityId: string): string[] {
  return db.vinculosModalidade
    .filter((v) => v.entidadeId === entityId && v.situacao === "Aprovada")
    .map((v) => v.modalidadeId);
}

export function getActiveAthleteLink(db: Database, atletaId: string, modalidadeId?: string) {
  return db.vinculosAtleta.find(
    (v) =>
      v.atletaId === atletaId &&
      v.situacao === "Ativo" &&
      (!modalidadeId || v.modalidadeId === modalidadeId)
  );
}

export function addAudit(
  db: Database,
  entry: Omit<HistoricoItem, "id" | "dataHora">
): HistoricoItem[] {
  const item: HistoricoItem = {
    id: uid("hist"),
    dataHora: nowIso(),
    ...entry,
  };
  return [item, ...db.historico].slice(0, 300);
}

export function statusTone(status: string): "green" | "blue" | "amber" | "red" | "gray" {
  const s = status.toLocaleLowerCase("pt-BR");
  if (
    s.includes("ativ") ||
    s.includes("aprovad") ||
    s.includes("confirmad") ||
    s.includes("pag") ||
    s.includes("publicad") ||
    s.includes("homologad") ||
    s.includes("concluíd") ||
    s.includes("resolvid") ||
    s.includes("enviad")
  ) {
    return "green";
  }
  if (
    s.includes("pendent") ||
    s.includes("solicitad") ||
    s.includes("revisão") ||
    s.includes("análise") ||
    s.includes("agendad") ||
    s.includes("aguardand") ||
    s.includes("planejad") ||
    s.includes("negociaç") ||
    s.includes("em andamento") ||
    s.includes("convidad")
  ) {
    return "amber";
  }
  if (
    s.includes("atrasad") ||
    s.includes("cancelad") ||
    s.includes("recusad") ||
    s.includes("reembolsad") ||
    s.includes("bloquead") ||
    s.includes("suspens") ||
    s.includes("revogad") ||
    s.includes("alta")
  ) {
    return "red";
  }
  if (s.includes("abertas") || s.includes("transferid") || s.includes("média")) {
    return "blue";
  }
  return "gray";
}

function escapeHtml(value: string | number): string {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

export function printTableReport(title: string, subtitle: string, headers: string[], rows: (string | number)[][]): void {
  const reportWindow = window.open("", "_blank", "width=1100,height=800");
  if (!reportWindow) return;
  const tableHeader = headers.map((header) => `<th>${escapeHtml(header)}</th>`).join("");
  const tableRows = rows.map((row) => `<tr>${row.map((value) => `<td>${escapeHtml(value)}</td>`).join("")}</tr>`).join("");
  reportWindow.document.write(`<!doctype html><html><head><title>${escapeHtml(title)}</title><style>@page{margin:12mm}body{font-family:Arial,sans-serif;color:#17243a;margin:0}header{border-bottom:3px solid #145fd8;padding:14px 18px}h1{font-size:20px;margin:0}p{margin:5px 0 0;color:#60728a;font-size:12px}table{width:100%;border-collapse:collapse;margin:18px;font-size:11px}th{background:#eef4fb;text-align:left;border-bottom:1px solid #cbd7e6;padding:8px}td{border-bottom:1px solid #e5ebf2;padding:7px}footer{margin:18px;color:#60728a;font-size:10px}@media print{button{display:none}}</style></head><body><header><h1>${escapeHtml(title)}</h1><p>${escapeHtml(subtitle)}</p></header><table><thead><tr>${tableHeader}</tr></thead><tbody>${tableRows}</tbody></table><footer>Gerado pelo Sportfit em ${escapeHtml(new Date().toLocaleString("pt-BR"))}</footer></body></html>`);
  reportWindow.document.close();
  reportWindow.focus();
  reportWindow.print();
}

export function exportCsv(filename: string, headers: string[], rows: (string | number)[][]): void {
  const escape = (cell: string | number) => {
    const str = String(cell ?? "");
    return /[;"\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
  };
  const csv = [headers, ...rows].map((row) => row.map(escape).join(";")).join("\n");
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// --- Circuit scoring engine ---
export function parsePointsTable(tableStr: string): number[] {
  return tableStr
    .split(/[,;\s]+/)
    .map((v) => Number(v.trim()))
    .filter((n) => Number.isFinite(n) && n >= 0);
}

export interface StandingRow {
  key: string;
  nome: string;
  subtitulo: string;
  stagePoints: Record<string, number>;
  droppedStageIds: string[];
  bruto: number;
  descarteValor: number;
  total: number;
  vitorias: number;
  podios: number;
  etapasDisputadas: number;
}

export function computeCircuitStandings(
  db: Database,
  circuito: Circuito,
  mode: "Individual" | "Por clube" = "Individual",
  frame?: CircuitFrame
): StandingRow[] {
  const stages = db.etapasCircuito
    .filter((e) => e.circuitoId === circuito.id && e.situacao !== "Cancelada")
    .sort((a, b) => a.ordem - b.ordem);
  const pointsTable = parsePointsTable(circuito.tabelaPontos);
  const map = new Map<string, StandingRow>();

  for (const stage of stages) {
    const results = db.resultados.filter((r) => {
      if (r.eventoId !== stage.eventoId || r.situacao !== "Publicado" || r.desqualificado) return false;
      if (!frame) return true;
      if (frame.naipe !== "Todos") {
        const category = db.categorias.find((item) => item.id === r.categoriaId);
        const gender = category?.genero;
        const matchesFrame = gender === "All"
          || (frame.naipe === "Masculino" && gender === "Mens")
          || (frame.naipe === "Feminino" && gender === "Womens")
          || (frame.naipe === "Misto" && gender === "Mixed");
        if (!matchesFrame) return false;
      }
      if (frame.provasIndividuais && frame.revezamentos) return true;
      if (frame.provasIndividuais && r.tipoParticipacao === "Individual") return true;
      if (frame.revezamentos && r.tipoParticipacao === "Equipe") return true;
      return false;
    });
    for (const r of results) {
      const basePts = pointsTable[r.posicao - 1] ?? 0;
      const weighted = Math.round(basePts * (stage.peso || 1) * 100) / 100;

      if (mode === "Por clube") {
        const clubId = r.clubeId || "";
        if (!clubId) continue;
        const row =
          map.get(clubId) ||
          ({
            key: clubId,
            nome: getClubName(db, clubId),
            subtitulo: "Clube / Associação",
            stagePoints: {},
            droppedStageIds: [],
            bruto: 0,
            descarteValor: 0,
            total: 0,
            vitorias: 0,
            podios: 0,
            etapasDisputadas: 0,
          } satisfies StandingRow);
        row.stagePoints[stage.id] = (row.stagePoints[stage.id] || 0) + weighted;
        if (r.posicao === 1) row.vitorias += 1;
        if (r.posicao <= 3) row.podios += 1;
        map.set(clubId, row);
      } else {
        const key =
          r.tipoParticipacao === "Equipe" ? `team:${r.equipeId || r.id}` : `ath:${r.atletaId || r.id}`;
        const nome =
          r.tipoParticipacao === "Equipe"
            ? getTeamName(db, r.equipeId)
            : getAthleteName(db, r.atletaId);
        const subtitulo = getClubName(db, r.clubeId);
        const row =
          map.get(key) ||
          ({
            key,
            nome,
            subtitulo,
            stagePoints: {},
            droppedStageIds: [],
            bruto: 0,
            descarteValor: 0,
            total: 0,
            vitorias: 0,
            podios: 0,
            etapasDisputadas: 0,
          } satisfies StandingRow);
        // keep best score if athlete appeared twice in same stage
        row.stagePoints[stage.id] = Math.max(row.stagePoints[stage.id] || 0, weighted);
        if (r.posicao === 1) row.vitorias += 1;
        if (r.posicao <= 3) row.podios += 1;
        map.set(key, row);
      }
    }
  }

  const rows = Array.from(map.values()).map((row) => {
    let entries = Object.entries(row.stagePoints);
    row.etapasDisputadas = entries.length;

    const minimoEtapas = Math.max(0, frame?.minimoEtapas || circuito.minimoEtapas || 0);
    if (minimoEtapas > 0 && entries.length < minimoEtapas) {
      entries = [];
      row.etapasDisputadas = 0;
      row.bruto = 0;
    } else {
      const melhoresEtapas = frame?.melhoresEtapas || circuito.melhoresEtapas || 0;
      if (melhoresEtapas > 0 && entries.length > melhoresEtapas) {
        entries = [...entries].sort((a, b) => b[1] - a[1]).slice(0, melhoresEtapas);
      }
      row.bruto = Math.round(entries.reduce((s, [, v]) => s + v, 0) * 100) / 100;

      const completouTodas = stages.length > 0 && row.etapasDisputadas >= stages.length;
      if (completouTodas && (circuito.bonusTodasEtapas || 0) !== 0) {
        row.bruto = Math.round((row.bruto + (circuito.bonusTodasEtapas || 0)) * 100) / 100;
      }
    }

    // Apply drop rule inside the final selected stage set.
    const drops = Math.max(0, Math.min(circuito.descartes || 0, Math.max(0, entries.length - 1)));
    if (drops > 0 && entries.length > 1) {
      const sortedAsc = [...entries].sort((a, b) => a[1] - b[1]);
      const dropped = sortedAsc.slice(0, drops);
      row.droppedStageIds = dropped.map(([id]) => id);
      row.descarteValor = Math.round(dropped.reduce((s, [, v]) => s + v, 0) * 100) / 100;
    }
    row.total = Math.round((row.bruto - row.descarteValor) * 100) / 100;
    return row;
  });

  return rows.sort((a, b) => {
    if (b.total !== a.total) return b.total - a.total;
    if (b.vitorias !== a.vitorias) return b.vitorias - a.vitorias;
    if (b.podios !== a.podios) return b.podios - a.podios;
    return a.nome.localeCompare(b.nome, "pt-BR");
  });
}

// --- Rankings from published results ---
export interface RankingRow {
  key: string;
  nome: string;
  clube: string;
  modalidade: string;
  participacoes: number;
  vitorias: number;
  podios: number;
  melhorPosicao: number;
  pontos: number;
}

export function computeRankings(
  db: Database,
  entityId: string,
  modalidadeId: string
): RankingRow[] {
  const results: Resultado[] = db.resultados.filter(
    (r) =>
      r.situacao === "Publicado" &&
      (!entityId || r.entidadeId === entityId) &&
      (!modalidadeId || r.modalidadeId === modalidadeId)
  );
  const map = new Map<string, RankingRow>();
  for (const r of results) {
    const key =
      r.tipoParticipacao === "Equipe" ? `eq:${r.equipeId || r.id}` : `at:${r.atletaId || r.id}`;
    const nome =
      r.tipoParticipacao === "Equipe"
        ? getTeamName(db, r.equipeId)
        : getAthleteName(db, r.atletaId);
    const pts = Math.max(1, 26 - r.posicao * 2);
    const prev = map.get(key) || {
      key,
      nome,
      clube: getClubName(db, r.clubeId),
      modalidade: getSportName(db, r.modalidadeId),
      participacoes: 0,
      vitorias: 0,
      podios: 0,
      melhorPosicao: 999,
      pontos: 0,
    };
    prev.participacoes += 1;
    if (r.posicao === 1) prev.vitorias += 1;
    if (r.posicao <= 3) prev.podios += 1;
    prev.melhorPosicao = Math.min(prev.melhorPosicao, r.posicao);
    prev.pontos += pts;
    map.set(key, prev);
  }
  return Array.from(map.values()).sort(
    (a, b) => b.pontos - a.pontos || b.vitorias - a.vitorias || a.melhorPosicao - b.melhorPosicao
  );
}

// --- Financial aggregations ---
export interface FinancialSummary {
  receitasPagas: number;
  despesasPagas: number;
  saldoRealizado: number;
  aReceber: number;
  aPagar: number;
  atrasadoReceber: number;
  atrasadoPagar: number;
  totalReembolsado: number;
  saldoProjetado: number;
}

export function computeFinancialSummary(
  lancamentos: LancamentoFinanceiro[],
  reembolsosValor = 0
): FinancialSummary {
  const today = todayIso();
  let receitasPagas = 0;
  let despesasPagas = 0;
  let aReceber = 0;
  let aPagar = 0;
  let atrasadoReceber = 0;
  let atrasadoPagar = 0;

  for (const l of lancamentos) {
    if (l.situacao === "Cancelado") continue;
    if (l.natureza === "Receita") {
      if (l.situacao === "Pago") receitasPagas += l.valor;
      else if (l.situacao === "Pendente" || l.situacao === "Atrasado") {
        aReceber += l.valor;
        if (l.situacao === "Atrasado" || l.dataVencimento < today) atrasadoReceber += l.valor;
      }
    } else {
      if (l.situacao === "Pago") despesasPagas += l.valor;
      else if (l.situacao === "Pendente" || l.situacao === "Atrasado") {
        aPagar += l.valor;
        if (l.situacao === "Atrasado" || l.dataVencimento < today) atrasadoPagar += l.valor;
      }
    }
  }

  const saldoRealizado = receitasPagas - despesasPagas - reembolsosValor;
  const saldoProjetado = saldoRealizado + aReceber - aPagar;

  return {
    receitasPagas,
    despesasPagas,
    saldoRealizado,
    aReceber,
    aPagar,
    atrasadoReceber,
    atrasadoPagar,
    totalReembolsado: reembolsosValor,
    saldoProjetado,
  };
}

export interface CashFlowMonth {
  month: string;
  label: string;
  entradasRealizadas: number;
  saidasRealizadas: number;
  entradasPrevistas: number;
  saidasPrevistas: number;
  saldoPeriodo: number;
  saldoAcumulado: number;
}

export function computeCashFlow(lancamentos: LancamentoFinanceiro[]): CashFlowMonth[] {
  const map = new Map<string, CashFlowMonth>();
  for (const l of lancamentos) {
    if (l.situacao === "Cancelado") continue;
    const refDate = (l.situacao === "Pago" && l.dataPagamento ? l.dataPagamento : l.dataVencimento) || todayIso();
    const month = refDate.slice(0, 7);
    const [y, m] = month.split("-");
    const label = m && y ? `${m}/${y.slice(2)}` : month;
    const row = map.get(month) || {
      month,
      label,
      entradasRealizadas: 0,
      saidasRealizadas: 0,
      entradasPrevistas: 0,
      saidasPrevistas: 0,
      saldoPeriodo: 0,
      saldoAcumulado: 0,
    };
    if (l.natureza === "Receita") {
      if (l.situacao === "Pago") row.entradasRealizadas += l.valor;
      else if (l.situacao === "Pendente" || l.situacao === "Atrasado") row.entradasPrevistas += l.valor;
    } else {
      if (l.situacao === "Pago") row.saidasRealizadas += l.valor;
      else if (l.situacao === "Pendente" || l.situacao === "Atrasado") row.saidasPrevistas += l.valor;
    }
    map.set(month, row);
  }
  const sorted = Array.from(map.values()).sort((a, b) => a.month.localeCompare(b.month));
  let running = 0;
  for (const row of sorted) {
    row.saldoPeriodo =
      row.entradasRealizadas + row.entradasPrevistas - (row.saidasRealizadas + row.saidasPrevistas);
    running += row.saldoPeriodo;
    row.saldoAcumulado = running;
  }
  return sorted;
}
