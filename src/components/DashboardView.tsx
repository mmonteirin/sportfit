import {
  computeCircuitStandings,
  computeFinancialSummary,
  formatDate,
  formatDateTime,
  getEntityName,
  getSportName,
  money,
  statusTone,
  todayIso,
} from "../domain";
import type { Database, PageId } from "../types";
import { Icon } from "./Icons";
import { Badge } from "./Modal";

interface DashboardViewProps {
  db: Database;
  selectedEntity: string;
  onNavigate: (page: PageId) => void;
  onLoadDemo: () => void;
  onResetEmpty: () => void;
}

export function DashboardView({
  db,
  selectedEntity,
  onNavigate,
  onLoadDemo,
  onResetEmpty,
}: DashboardViewProps) {
  const byEnt = <T extends { entidadeId?: string }>(list: T[]) =>
    selectedEntity ? list.filter((i) => i.entidadeId === selectedEntity) : list;

  const eventos = byEnt(db.eventos);
  const inscricoes = byEnt(db.inscricoes);
  const lancamentos = byEnt(db.lancamentos);
  const reembolsos = byEnt(db.reembolsos).filter((r) => r.situacao === "Concluído");
  const filiacoesPendentes = byEnt(db.filiacoes).filter(
    (f) => f.situacao === "Solicitado" || f.situacao === "Em revisão"
  );
  const modalidadesPendentes = byEnt(db.vinculosModalidade).filter(
    (v) => v.situacao === "Solicitada" || v.situacao === "Em revisão"
  );
  const chamadosAbertos = byEnt(db.atendimentos).filter((a) => a.situacao !== "Resolvido");
  const circuitos = byEnt(db.circuitos).filter((c) => c.situacao === "Ativo");
  const recentLogs = byEnt(db.historico).slice(0, 6);

  const fin = computeFinancialSummary(
    lancamentos,
    reembolsos.reduce((s, r) => s + r.valorReembolso, 0)
  );

  const entityObj = selectedEntity ? db.entidades.find((e) => e.id === selectedEntity) : null;
  const activeClubCount = selectedEntity
    ? db.filiacoes.filter((f) => f.entidadeId === selectedEntity && f.situacao === "Ativo").length
    : db.clubes.length;
  const activeAthletesCount = selectedEntity
    ? new Set(
        db.vinculosAtleta
          .filter((v) => v.entidadeId === selectedEntity && v.situacao === "Ativo")
          .map((v) => v.atletaId)
      ).size
    : db.atletas.length;

  const pendingPayments = lancamentos.filter(
    (l) => l.natureza === "Receita" && (l.situacao === "Pendente" || l.situacao === "Atrasado")
  );

  const upcomingEvents = [...eventos]
    .filter((e) => e.data >= todayIso() && e.situacao !== "Cancelado" && e.situacao !== "Encerrado")
    .sort((a, b) => a.data.localeCompare(b.data))
    .slice(0, 5);

  const topCircuit = circuitos[0];
  const topStandings = topCircuit ? computeCircuitStandings(db, topCircuit, "Individual").slice(0, 5) : [];

  return (
    <div className="page-stack dashboard-workspace">
      <section className="hero dashboard-hero">
        <div className="hero-copy">
          <div className="eyebrow">
            {entityObj
              ? `${entityObj.sigla} · GESTÃO INDEPENDENTE`
              : "SPORTFIT · VISÃO CONSOLIDADA DA PLATAFORMA"}
          </div>
          <h1>{entityObj ? entityObj.nome : "Painel Sportfit"}</h1>
          <p>
            {entityObj
              ? `Operação isolada de modalidades, filiações, eventos, circuitos e financeiro para ${entityObj.sigla}.`
              : "Acompanhe entidades, federações, atletas, inscrições, circuitos e financeiro integrados."}
          </p>
          <div className="hero-actions">
            <button type="button" className="hero-btn primary-light" onClick={() => onNavigate("inscricoes")}>
              <Icon name="ticket" size={16} /> Gerir inscrições
            </button>
            <button type="button" className="hero-btn ghost" onClick={() => onNavigate("fluxo-caixa")}>
              <Icon name="trending" size={16} /> Ver fluxo de caixa
            </button>
          </div>
        </div>
        <img src="/sportfit-symbol.png" alt="" />
      </section>

      <div className="dashboard-section-title">
        <div><div className="eyebrow blue">RESUMO OPERACIONAL</div><h2>Indicadores do espaço</h2></div>
        <span>{entityObj ? entityObj.sigla : "Todas as entidades"}</span>
      </div>
      <div className="stats-grid">
        <button type="button" className="stat" onClick={() => onNavigate(selectedEntity ? "filiacoes" : "entidades")}>
          <span className="stat-icon">
            <Icon name="building" />
          </span>
          <span className="stat-label">{selectedEntity ? "Clubes filiados" : "Entidades"}</span>
          <strong>{selectedEntity ? activeClubCount : db.entidades.length}</strong>
          <small>{selectedEntity ? "Com vínculo ativo" : `${db.clubes.length} clubes cadastrados`}</small>
        </button>

        <button type="button" className="stat" onClick={() => onNavigate("atletas")}>
          <span className="stat-icon">
            <Icon name="person" />
          </span>
          <span className="stat-label">Atletas ativos</span>
          <strong>{activeAthletesCount}</strong>
          <small>{db.equipes.filter((e) => !selectedEntity || e.entidadeId === selectedEntity).length} equipes registradas</small>
        </button>

        <button type="button" className="stat" onClick={() => onNavigate("inscricoes")}>
          <span className="stat-icon">
            <Icon name="ticket" />
          </span>
          <span className="stat-label">Inscrições</span>
          <strong>{inscricoes.length}</strong>
          <small>
            {inscricoes.filter((i) => i.tipo === "Individual").length} indiv. ·{" "}
            {inscricoes.filter((i) => i.tipo === "Equipe").length} equipes
          </small>
        </button>

        <button type="button" className="stat" onClick={() => onNavigate("relatorios-financeiros")}>
          <span className="stat-icon green">
            <Icon name="wallet" />
          </span>
          <span className="stat-label">Saldo realizado</span>
          <strong>{money(fin.saldoRealizado)}</strong>
          <small>A receber: {money(fin.aReceber)}</small>
        </button>
      </div>

      {/* Operational Alerts */}
      <div className="alert-strip">
        <button type="button" className="alert-chip" onClick={() => onNavigate("filiacoes")}>
          <Badge label={`${filiacoesPendentes.length}`} tone={filiacoesPendentes.length ? "amber" : "green"} />
          <span>Filiações aguardando análise</span>
        </button>
        <button type="button" className="alert-chip" onClick={() => onNavigate("modalidades")}>
          <Badge label={`${modalidadesPendentes.length}`} tone={modalidadesPendentes.length ? "amber" : "green"} />
          <span>Modalidades pendentes</span>
        </button>
        <button type="button" className="alert-chip" onClick={() => onNavigate("pagamentos")}>
          <Badge label={`${pendingPayments.length}`} tone={pendingPayments.length ? "red" : "green"} />
          <span>Cobranças em aberto</span>
        </button>
        <button type="button" className="alert-chip" onClick={() => onNavigate("atendimento")}>
          <Badge label={`${chamadosAbertos.length}`} tone={chamadosAbertos.length ? "blue" : "green"} />
          <span>Chamados abertos</span>
        </button>
      </div>

      <section className="dashboard-quick">
        <div className="dashboard-section-title"><div><div className="eyebrow blue">ACESSO RÁPIDO</div><h2>Operações esportivas</h2></div></div>
        <div className="dashboard-quick-grid">
          {([
            ["eventos", "calendar", "Eventos", "Calendário e competições"],
            ["circuitos", "route", "Circuitos", "Temporadas e etapas"],
            ["atletas", "person", "Atletas", "Cadastros e vínculos"],
            ["modalidades", "activity", "Modalidades", "Catálogo e habilitações"],
          ] as const).map(([id, icon, label, description]) => (
            <button type="button" className="dashboard-quick-card" key={id} onClick={() => onNavigate(id)}>
              <span className="quick-icon"><Icon name={icon} size={20} /></span>
              <span><strong>{label}</strong><small>{description}</small></span>
              <Icon name="chevronRight" size={16} />
            </button>
          ))}
        </div>
      </section>

      <div className="dashboard-grid">
        <section className="panel">
          <div className="panel-head">
            <div>
              <div className="eyebrow blue">CALENDÁRIO</div>
              <h2>Próximos eventos</h2>
            </div>
            <button type="button" className="link-btn" onClick={() => onNavigate("eventos")}>
              Ver todos →
            </button>
          </div>
          {upcomingEvents.length ? (
            <div className="compact-list">
              {upcomingEvents.map((ev) => {
                const count = db.inscricoes.filter((i) => i.eventoId === ev.id && i.situacao !== "Cancelada" && i.situacao !== "Reembolsada").length;
                return (
                  <div className="compact-row" key={ev.id}>
                    <div className="compact-main">
                      <strong>{ev.nome}</strong>
                      <span>
                        {formatDate(ev.data)} · {ev.cidade} · {getSportName(db, ev.modalidadeId)} · {count}/{ev.capacidade} inscritos
                      </span>
                    </div>
                    <Badge label={ev.situacao} tone={statusTone(ev.situacao)} />
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="muted">Nenhum evento futuro cadastrado neste escopo.</p>
          )}
        </section>

        <section className="panel">
          <div className="panel-head">
            <div>
              <div className="eyebrow blue">FINANCEIRO INTEGRADO</div>
              <h2>Resumo financeiro</h2>
            </div>
            <button type="button" className="link-btn" onClick={() => onNavigate("fluxo-caixa")}>
              Abrir módulo →
            </button>
          </div>
          <div className="fin-mini-grid">
            <div className="fin-mini">
              <span>Receitas pagas</span>
              <strong className="text-green">{money(fin.receitasPagas)}</strong>
            </div>
            <div className="fin-mini">
              <span>Despesas pagas</span>
              <strong className="text-red">{money(fin.despesasPagas)}</strong>
            </div>
            <div className="fin-mini">
              <span>Contas a receber</span>
              <strong>{money(fin.aReceber)}</strong>
            </div>
            <div className="fin-mini">
              <span>Contas a pagar</span>
              <strong>{money(fin.aPagar)}</strong>
            </div>
            <div className="fin-mini">
              <span>Reembolsado</span>
              <strong>{money(fin.totalReembolsado)}</strong>
            </div>
            <div className="fin-mini">
              <span>Saldo projetado</span>
              <strong className={fin.saldoProjetado >= 0 ? "text-blue" : "text-red"}>
                {money(fin.saldoProjetado)}
              </strong>
            </div>
          </div>
        </section>

        <section className="panel">
          <div className="panel-head">
            <div>
              <div className="eyebrow blue">CIRCUITOS E TEMPORADAS</div>
              <h2>{topCircuit ? topCircuit.nome : "Classificação acumulada"}</h2>
            </div>
            <button type="button" className="link-btn" onClick={() => onNavigate("circuitos")}>
              Ver circuitos →
            </button>
          </div>
          {topStandings.length ? (
            <div className="compact-list">
              {topStandings.map((row, idx) => (
                <div className="compact-row" key={row.key}>
                  <div className="rank-pos">{idx + 1}º</div>
                  <div className="compact-main">
                    <strong>{row.nome}</strong>
                    <span>
                      {row.subtitulo} · {row.etapasDisputadas} etapa(s) · {row.vitorias} vitória(s)
                    </span>
                  </div>
                  <strong className="pts-pill">{row.total} pts</strong>
                </div>
              ))}
            </div>
          ) : (
            <p className="muted">Publique resultados vinculados às etapas de um circuito para ver a pontuação.</p>
          )}
        </section>

        <section className="panel">
          <div className="panel-head">
            <div>
              <div className="eyebrow blue">AUDITORIA</div>
              <h2>Últimas movimentações</h2>
            </div>
            <button type="button" className="link-btn" onClick={() => onNavigate("historico")}>
              Ver histórico →
            </button>
          </div>
          {recentLogs.length ? (
            <div className="compact-list">
              {recentLogs.map((log) => (
                <div className="compact-row" key={log.id}>
                  <div className="compact-main">
                    <strong>{log.resumo}</strong>
                    <span>
                      {formatDateTime(log.dataHora)} · {log.usuario}
                      {log.entidadeId ? ` · ${getEntityName(db, log.entidadeId)}` : ""}
                    </span>
                  </div>
                  <Badge label={log.acao} tone="blue" />
                </div>
              ))}
            </div>
          ) : (
            <p className="muted">Nenhuma atividade registrada ainda.</p>
          )}
        </section>
      </div>

      <section className="empty-demo">
        <div>
          <strong>Dados locais do navegador</strong>
          <p>Você pode restaurar o conjunto completo de demonstração ou iniciar uma base vazia para testes.</p>
        </div>
        <div className="row-actions">
          <button type="button" className="secondary" onClick={onLoadDemo}>
            Restaurar exemplo completo
          </button>
          <button type="button" className="secondary danger-outline" onClick={onResetEmpty}>
            Limpar dados
          </button>
        </div>
      </section>
    </div>
  );
}
