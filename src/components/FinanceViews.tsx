import { useMemo, useState, type FormEvent } from "react";
import {
  addAudit,
  computeCashFlow,
  computeFinancialSummary,
  exportCsv,
  formatDate,
  getAthleteName,
  getEntityName,
  getEventName,
  getTeamName,
  money,
  statusTone,
  todayIso,
  uid,
} from "../domain";
import type { Database, FinanceNature, LancamentoFinanceiro, Reembolso } from "../types";
import { Icon } from "./Icons";
import { Badge, EmptyState, Modal } from "./Modal";

interface FinanceProps {
  db: Database;
  selectedEntity: string;
  actorName: string;
  setDb: (updater: (prev: Database) => Database) => void;
  notify: (msg: string) => void;
}

// ============================================================
// Receitas, Despesas, Contas a receber, Contas a pagar
// ============================================================
export function LancamentosView({
  db,
  selectedEntity,
  actorName,
  setDb,
  notify,
  mode,
}: FinanceProps & { mode: "receitas" | "despesas" | "contas-receber" | "contas-pagar" }) {
  const isReceita = mode === "receitas" || mode === "contas-receber";
  const pendingOnly = mode === "contas-receber" || mode === "contas-pagar";
  const nature: FinanceNature = isReceita ? "Receita" : "Despesa";

  const titles = {
    receitas: { title: "Receitas", desc: "Todas as entradas vinculadas a inscrições, eventos, filiações e patrocínios." },
    despesas: { title: "Despesas", desc: "Custos operacionais, arbitragem, estrutura e centros de custo." },
    "contas-receber": { title: "Contas a receber", desc: "Títulos pendentes e atrasados com baixa rápida integrada." },
    "contas-pagar": { title: "Contas a pagar", desc: "Compromissos pendentes e vencidos para liquidação." },
  }[mode];

  const [draft, setDraft] = useState<LancamentoFinanceiro | null>(null);
  const [search, setSearch] = useState("");

  const list = useMemo(() => {
    const q = search.trim().toLocaleLowerCase("pt-BR");
    return db.lancamentos
      .filter((l) => l.natureza === nature)
      .filter((l) => !selectedEntity || l.entidadeId === selectedEntity)
      .filter((l) => !pendingOnly || l.situacao === "Pendente" || l.situacao === "Atrasado")
      .filter((l) => !q || l.descricao.toLocaleLowerCase("pt-BR").includes(q) || l.categoria.toLocaleLowerCase("pt-BR").includes(q))
      .sort((a, b) => a.dataVencimento.localeCompare(b.dataVencimento));
  }, [db.lancamentos, nature, selectedEntity, pendingOnly, search]);

  const totalValor = list.filter((l) => l.situacao !== "Cancelado").reduce((s, l) => s + l.valor, 0);
  const selectedClub = db.clubes.find((club) => club.id === draft?.clubeId);

  function openNew() {
    setDraft({
      id: uid("fin"),
      descricao: "",
      entidadeId: selectedEntity || db.entidades[0]?.id || "",
      natureza: nature,
      categoria: isReceita ? "Inscrições" : "Operação",
      centroCusto: isReceita ? "Eventos" : "Operação",
      origem: "Manual",
      formaPagamento: "Pix",
      dataVencimento: todayIso(),
      valor: 0,
      situacao: "Pendente",
    });
  }

  function save(e: FormEvent) {
    e.preventDefault();
    if (!draft || !draft.descricao.trim() || !draft.entidadeId) return;
    setDb((prev) => ({
      ...prev,
      lancamentos: prev.lancamentos.some((l) => l.id === draft.id)
        ? prev.lancamentos.map((l) => (l.id === draft.id ? draft : l))
        : [draft, ...prev.lancamentos],
      historico: addAudit(prev, {
        usuario: actorName,
        entidadeId: draft.entidadeId,
        modulo: titles.title,
        acao: "Criação",
        resumo: `${draft.natureza}: ${draft.descricao} (${money(draft.valor)}).`,
      }),
    }));
    setDraft(null);
    notify("Lançamento financeiro salvo.");
  }

  function markPaid(item: LancamentoFinanceiro) {
    setDb((prev) => ({
      ...prev,
      lancamentos: prev.lancamentos.map((l) =>
        l.id === item.id ? { ...l, situacao: "Pago", dataPagamento: todayIso() } : l
      ),
      // Sync registration if linked
      inscricoes: item.inscricaoId
        ? prev.inscricoes.map((i) => (i.id === item.inscricaoId ? { ...i, situacao: "Confirmada" } : i))
        : prev.inscricoes,
      historico: addAudit(prev, {
        usuario: actorName,
        entidadeId: item.entidadeId,
        modulo: titles.title,
        acao: "Pagamento",
        resumo: `Baixa realizada: ${item.descricao} (${money(item.valor)}).`,
      }),
    }));
    notify(`Lançamento "${item.descricao}" marcado como pago.`);
  }

  return (
    <div className="page-stack">
      <div className="page-heading">
        <div>
          <div className="eyebrow blue">GESTÃO FINANCEIRA</div>
          <h1>{titles.title}</h1>
          <p>{titles.desc}</p>
        </div>
        <button type="button" className="primary" onClick={openNew}>
          <Icon name="plus" size={16} /> Novo lançamento
        </button>
      </div>

      <div className="stats-grid cols-3">
        <div className="stat static">
          <span className="stat-label">Total exibido</span>
          <strong className={isReceita ? "text-green" : "text-red"}>{money(totalValor)}</strong>
          <small>{list.length} lançamento(s)</small>
        </div>
        <div className="stat static">
          <span className="stat-label">Pagos</span>
          <strong>{money(list.filter((l) => l.situacao === "Pago").reduce((s, l) => s + l.valor, 0))}</strong>
        </div>
        <div className="stat static">
          <span className="stat-label">Em aberto / Atrasados</span>
          <strong>{money(list.filter((l) => l.situacao === "Pendente" || l.situacao === "Atrasado").reduce((s, l) => s + l.valor, 0))}</strong>
        </div>
      </div>

      <section className="list-panel">
        <div className="list-toolbar">
          <strong>Lançamentos <span className="count">{list.length}</span></strong>
          <label className="search">
            <Icon name="search" size={16} />
            <input placeholder="Buscar descrição ou categoria..." value={search} onChange={(e) => setSearch(e.target.value)} />
          </label>
        </div>

        {list.length ? (
          <div className="records">
            {list.map((l) => (
              <article className="record" key={l.id}>
                <div className="record-main">
                  <strong>{l.descricao}</strong>
                  <div className="record-meta">
                    <span><em>Entidade:</em> {getEntityName(db, l.entidadeId)}</span>
                    <span><em>Categoria:</em> {l.categoria}</span>
                    <span><em>Origem:</em> {l.origem}</span>
                    <span><em>Venc.:</em> {formatDate(l.dataVencimento)}</span>
                    {l.eventoId && <span><em>Evento:</em> {getEventName(db, l.eventoId)}</span>}
                    {l.clubeId && <span><em>Clube:</em> {db.clubes.find((club) => club.id === l.clubeId)?.nome || "—"}</span>}
                    {l.destinatarioEmail && <span><em>E-mail:</em> {l.destinatarioEmail}</span>}
                    <span><em>Forma:</em> {l.formaPagamento}</span>
                  </div>
                </div>
                <strong className={l.natureza === "Receita" ? "text-green money-col" : "text-red money-col"}>
                  {l.natureza === "Receita" ? "+" : "-"}{money(l.valor)}
                </strong>
                <Badge label={l.situacao} tone={statusTone(l.situacao)} />
                <div className="row-actions">
                  {(l.situacao === "Pendente" || l.situacao === "Atrasado") && (
                    <button type="button" className="primary sm" onClick={() => markPaid(l)}>
                      {isReceita ? "Receber" : "Pagar"}
                    </button>
                  )}
                  <button type="button" className="icon-btn" onClick={() => setDraft({ ...l })} aria-label="Editar">
                    <Icon name="edit" size={16} />
                  </button>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <EmptyState icon="wallet" title="Nenhum lançamento encontrado" description="Os lançamentos deste filtro aparecerão aqui." />
        )}
      </section>

      {draft && (
        <Modal eyebrow={titles.title} title="Lançamento financeiro" onClose={() => setDraft(null)}>
          <form onSubmit={save}>
            <div className="fields-grid">
              <div className="field field-full">
                <label>Descrição *</label>
                <input required value={draft.descricao} onChange={(e) => setDraft({ ...draft, descricao: e.target.value })} />
              </div>
              <div className="field">
                <label>Entidade *</label>
                <select required value={draft.entidadeId} onChange={(e) => setDraft({
                  ...draft,
                  entidadeId: e.target.value,
                  ...(mode === "contas-receber" ? { clubeId: undefined, destinatarioEmail: undefined } : {}),
                })}>
                  {db.entidades.map((ent) => <option key={ent.id} value={ent.id}>{ent.nome}</option>)}
                </select>
              </div>
              {mode === "contas-receber" && <>
                <div className="field">
                  <label>Clube a cobrar</label>
                  <select value={draft.clubeId || ""} onChange={(e) => {
                    const clubId = e.target.value;
                    const club = db.clubes.find((item) => item.id === clubId);
                    const financeEmail = club?.emailsSetoriais?.find((item) => item.setor.toLocaleLowerCase("pt-BR").includes("financ"))?.email;
                    setDraft({ ...draft, clubeId: clubId || undefined, destinatarioEmail: financeEmail || club?.email || undefined });
                  }}>
                    <option value="">Nenhum</option>
                    {db.clubes.filter((club) => db.filiacoes.some((affiliation) =>
                      affiliation.clubeId === club.id && affiliation.entidadeId === draft.entidadeId &&
                      affiliation.situacao !== "Encerrado" && affiliation.situacao !== "Recusado"
                    )).map((club) => <option key={club.id} value={club.id}>{club.nome}</option>)}
                  </select>
                </div>
                {draft.clubeId && <div className="field">
                  <label>E-mail destinatário</label>
                  <select value={draft.destinatarioEmail || ""} onChange={(e) => setDraft({ ...draft, destinatarioEmail: e.target.value || undefined })}>
                    <option value="">Nenhum e-mail selecionado</option>
                    {selectedClub?.email && <option value={selectedClub.email}>Geral · {selectedClub.email}</option>}
                    {selectedClub?.emailsSetoriais?.map((item) => <option key={item.id} value={item.email}>{item.setor} · {item.email}</option>)}
                  </select>
                </div>}
              </>}
              <div className="field">
                <label>Evento relacionado</label>
                <select value={draft.eventoId || ""} onChange={(e) => setDraft({ ...draft, eventoId: e.target.value || undefined })}>
                  <option value="">Nenhum</option>
                  {db.eventos.filter((ev) => ev.entidadeId === draft.entidadeId).map((ev) => (
                    <option key={ev.id} value={ev.id}>{ev.nome}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>Categoria</label>
                <input value={draft.categoria} onChange={(e) => setDraft({ ...draft, categoria: e.target.value })} />
              </div>
              <div className="field">
                <label>Centro de custo</label>
                <input value={draft.centroCusto || ""} onChange={(e) => setDraft({ ...draft, centroCusto: e.target.value })} />
              </div>
              <div className="field">
                <label>Valor (R$) *</label>
                <input type="number" min={0} step="0.01" required value={draft.valor} onChange={(e) => setDraft({ ...draft, valor: Number(e.target.value) })} />
              </div>
              <div className="field">
                <label>Vencimento *</label>
                <input type="date" required value={draft.dataVencimento} onChange={(e) => setDraft({ ...draft, dataVencimento: e.target.value })} />
              </div>
              <div className="field">
                <label>Forma de pagamento</label>
                <select value={draft.formaPagamento} onChange={(e) => setDraft({ ...draft, formaPagamento: e.target.value as LancamentoFinanceiro["formaPagamento"] })}>
                  {["Pix", "Cartão", "Boleto", "Transferência", "Dinheiro", "Outro"].map((fp) => <option key={fp}>{fp}</option>)}
                </select>
              </div>
              <div className="field">
                <label>Situação</label>
                <select value={draft.situacao} onChange={(e) => setDraft({ ...draft, situacao: e.target.value as LancamentoFinanceiro["situacao"] })}>
                  {["Pendente", "Pago", "Atrasado", "Cancelado", "Reembolsado"].map((s) => <option key={s}>{s}</option>)}
                </select>
              </div>
            </div>
            <div className="dialog-actions">
              <button type="button" className="secondary" onClick={() => setDraft(null)}>Cancelar</button>
              <button type="submit" className="primary">Salvar lançamento</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

// ============================================================
// Pagamentos de inscrições (Conciliação direta)
// ============================================================
export function PagamentosInscricoesView({ db, selectedEntity, actorName, setDb, notify }: FinanceProps) {
  const [refundTarget, setRefundTarget] = useState<LancamentoFinanceiro | null>(null);
  const [refundAmount, setRefundAmount] = useState(0);
  const [refundReason, setRefundReason] = useState("");

  const payments = db.lancamentos.filter(
    (l) => l.origem === "Inscrição" && (!selectedEntity || l.entidadeId === selectedEntity)
  );

  function confirm(l: LancamentoFinanceiro) {
    setDb((prev) => ({
      ...prev,
      lancamentos: prev.lancamentos.map((x) =>
        x.id === l.id ? { ...x, situacao: "Pago", dataPagamento: todayIso() } : x
      ),
      inscricoes: prev.inscricoes.map((i) =>
        i.id === l.inscricaoId || i.lancamentoId === l.id ? { ...i, situacao: "Confirmada" } : i
      ),
      historico: addAudit(prev, {
        usuario: actorName,
        entidadeId: l.entidadeId,
        modulo: "Pagamentos de inscrições",
        acao: "Pagamento",
        resumo: `Conciliado pagamento ${l.descricao} (${money(l.valor)}).`,
      }),
    }));
    notify("Pagamento confirmado e inscrição ativada automaticamente.");
  }

  function submitRefund(e: FormEvent) {
    e.preventDefault();
    if (!refundTarget) return;
    const ins = db.inscricoes.find((i) => i.id === refundTarget.inscricaoId || i.lancamentoId === refundTarget.id);
    const benef = ins
      ? ins.tipo === "Equipe"
        ? getTeamName(db, ins.equipeId)
        : getAthleteName(db, ins.atletaId)
      : refundTarget.descricao;
    const reb: Reembolso = {
      id: uid("reb"),
      entidadeId: refundTarget.entidadeId,
      lancamentoId: refundTarget.id,
      inscricaoId: ins?.id,
      eventoId: refundTarget.eventoId,
      beneficiario: benef,
      valorOriginal: refundTarget.valor,
      valorReembolso: refundAmount,
      motivo: refundReason,
      dataSolicitacao: todayIso(),
      dataConclusao: todayIso(),
      situacao: "Concluído",
    };
    setDb((prev) => ({
      ...prev,
      reembolsos: [reb, ...prev.reembolsos],
      lancamentos: prev.lancamentos.map((x) =>
        x.id === refundTarget.id ? { ...x, situacao: "Reembolsado" } : x
      ),
      inscricoes: ins
        ? prev.inscricoes.map((i) => (i.id === ins.id ? { ...i, situacao: "Reembolsada" } : i))
        : prev.inscricoes,
      historico: addAudit(prev, {
        usuario: actorName,
        entidadeId: refundTarget.entidadeId,
        modulo: "Reembolsos",
        acao: "Reembolso",
        resumo: `Reembolso de ${money(refundAmount)} concluído para ${benef}.`,
      }),
    }));
    setRefundTarget(null);
    notify("Reembolso registrado e inscrição atualizada.");
  }

  return (
    <div className="page-stack">
      <div className="page-heading">
        <div>
          <div className="eyebrow blue">GESTÃO FINANCEIRA</div>
          <h1>Pagamentos de inscrições</h1>
          <p>Conciliação integrada entre cobranças geradas pelas inscrições e confirmação dos participantes.</p>
        </div>
      </div>

      <section className="list-panel">
        {payments.length ? (
          <div className="records">
            {payments.map((l) => {
              const ins = db.inscricoes.find((i) => i.id === l.inscricaoId || i.lancamentoId === l.id);
              return (
                <article className="record" key={l.id}>
                  <div className="record-main">
                    <strong>{l.descricao}</strong>
                    <div className="record-meta">
                      <span><em>Evento:</em> {getEventName(db, l.eventoId)}</span>
                      <span><em>Forma:</em> {l.formaPagamento}</span>
                      <span><em>Venc.:</em> {formatDate(l.dataVencimento)}</span>
                      {l.dataPagamento && <span><em>Pago em:</em> {formatDate(l.dataPagamento)}</span>}
                      {ins && <span><em>Inscrição:</em> {ins.codigo} ({ins.situacao})</span>}
                    </div>
                  </div>
                  <strong className="money-col">{money(l.valor)}</strong>
                  <Badge label={l.situacao} tone={statusTone(l.situacao)} />
                  <div className="row-actions">
                    {(l.situacao === "Pendente" || l.situacao === "Atrasado") && (
                      <button type="button" className="primary sm" onClick={() => confirm(l)}>Confirmar pago</button>
                    )}
                    {l.situacao === "Pago" && (
                      <button
                        type="button"
                        className="secondary sm danger-outline"
                        onClick={() => {
                          setRefundTarget(l);
                          setRefundAmount(l.valor);
                          setRefundReason("");
                        }}
                      >
                        Reembolsar
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <EmptyState icon="wallet" title="Nenhum pagamento de inscrição" description="Crie uma inscrição com valor para gerar cobrança automática aqui." />
        )}
      </section>

      {refundTarget && (
        <Modal eyebrow="Reembolso integrado" title="Estornar / reembolsar inscrição" onClose={() => setRefundTarget(null)}>
          <form onSubmit={submitRefund}>
            <div className="fields-grid">
              <div className="field field-full">
                <span className="muted">Cobrança original</span>
                <strong>{refundTarget.descricao} — {money(refundTarget.valor)}</strong>
              </div>
              <div className="field field-full">
                <label>Valor a reembolsar (R$) *</label>
                <input
                  type="number"
                  min={0.01}
                  max={refundTarget.valor}
                  step="0.01"
                  required
                  value={refundAmount}
                  onChange={(e) => setRefundAmount(Number(e.target.value))}
                />
              </div>
              <div className="field field-full">
                <label>Motivo *</label>
                <textarea required rows={3} value={refundReason} onChange={(e) => setRefundReason(e.target.value)} />
              </div>
            </div>
            <div className="dialog-actions">
              <button type="button" className="secondary" onClick={() => setRefundTarget(null)}>Cancelar</button>
              <button type="submit" className="primary">Concluir reembolso</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

// ============================================================
// Reembolsos
// ============================================================
export function ReembolsosView({ db, selectedEntity, actorName, setDb, notify }: FinanceProps) {
  const list = db.reembolsos.filter((r) => !selectedEntity || r.entidadeId === selectedEntity);

  function setStatus(reb: Reembolso, situacao: Reembolso["situacao"]) {
    setDb((prev) => ({
      ...prev,
      reembolsos: prev.reembolsos.map((r) =>
        r.id === reb.id
          ? { ...r, situacao, dataConclusao: situacao === "Concluído" ? todayIso() : r.dataConclusao }
          : r
      ),
      historico: addAudit(prev, {
        usuario: actorName,
        entidadeId: reb.entidadeId,
        modulo: "Reembolsos",
        acao: "Reembolso",
        resumo: `Reembolso de ${reb.beneficiario} alterado para ${situacao}.`,
      }),
    }));
    notify(`Reembolso atualizado para ${situacao}.`);
  }

  return (
    <div className="page-stack">
      <div className="page-heading">
        <div>
          <div className="eyebrow blue">GESTÃO FINANCEIRA</div>
          <h1>Reembolsos</h1>
          <p>Histórico de solicitações e devoluções vinculadas aos pagamentos originais. Para estornar, utilize Pagamentos de inscrições.</p>
        </div>
      </div>

      <section className="list-panel">
        {list.length ? (
          <div className="records">
            {list.map((r) => (
              <article className="record" key={r.id}>
                <div className="record-main">
                  <strong>{r.beneficiario}</strong>
                  <div className="record-meta">
                    <span><em>Evento:</em> {getEventName(db, r.eventoId)}</span>
                    <span><em>Original:</em> {money(r.valorOriginal)}</span>
                    <span><em>Devolvido:</em> {money(r.valorReembolso)}</span>
                    <span><em>Motivo:</em> {r.motivo}</span>
                    <span><em>Solicitado:</em> {formatDate(r.dataSolicitacao)}</span>
                  </div>
                </div>
                <Badge label={r.situacao} tone={statusTone(r.situacao)} />
                <div className="row-actions">
                  {r.situacao === "Solicitado" && (
                    <button type="button" className="primary sm" onClick={() => setStatus(r, "Concluído")}>Concluir</button>
                  )}
                </div>
              </article>
            ))}
          </div>
        ) : (
          <EmptyState icon="refund" title="Nenhum reembolso registrado" description="Os estornos realizados em Pagamentos de inscrições aparecerão aqui." />
        )}
      </section>
    </div>
  );
}

// ============================================================
// Fluxo de caixa (Realizado vs Projetado + gráfico SVG)
// ============================================================
export function FluxoCaixaView({ db, selectedEntity }: Pick<FinanceProps, "db" | "selectedEntity">) {
  const lancamentos = db.lancamentos.filter((l) => !selectedEntity || l.entidadeId === selectedEntity);
  const rebTotal = db.reembolsos
    .filter((r) => (!selectedEntity || r.entidadeId === selectedEntity) && r.situacao === "Concluído")
    .reduce((s, r) => s + r.valorReembolso, 0);

  const summary = computeFinancialSummary(lancamentos, rebTotal);
  const months = computeCashFlow(lancamentos);
  const maxBar = Math.max(
    1,
    ...months.map((m) => Math.max(m.entradasRealizadas + m.entradasPrevistas, m.saidasRealizadas + m.saidasPrevistas))
  );

  return (
    <div className="page-stack">
      <div className="page-heading">
        <div>
          <div className="eyebrow blue">GESTÃO FINANCEIRA</div>
          <h1>Fluxo de caixa</h1>
          <p>Movimentação realizada e prevista por competência com saldo acumulado.</p>
        </div>
      </div>

      <div className="stats-grid">
        <div className="stat static">
          <span className="stat-label">Saldo realizado</span>
          <strong className={summary.saldoRealizado >= 0 ? "text-green" : "text-red"}>{money(summary.saldoRealizado)}</strong>
          <small>Já descontando {money(summary.totalReembolsado)} reembolsados</small>
        </div>
        <div className="stat static">
          <span className="stat-label">A receber (previsto)</span>
          <strong className="text-blue">{money(summary.aReceber)}</strong>
          <small>Em atraso: {money(summary.atrasadoReceber)}</small>
        </div>
        <div className="stat static">
          <span className="stat-label">A pagar (previsto)</span>
          <strong className="text-red">{money(summary.aPagar)}</strong>
          <small>Em atraso: {money(summary.atrasadoPagar)}</small>
        </div>
        <div className="stat static">
          <span className="stat-label">Saldo projetado</span>
          <strong>{money(summary.saldoProjetado)}</strong>
          <small>Realizado + a receber − a pagar</small>
        </div>
      </div>

      <section className="panel">
        <div className="panel-head">
          <div>
            <div className="eyebrow blue">VISUALIZAÇÃO MENSAL</div>
            <h2>Entradas vs Saídas</h2>
          </div>
          <div className="legend">
            <span><i className="dot-green" /> Entradas</span>
            <span><i className="dot-red" /> Saídas</span>
          </div>
        </div>
        {months.length ? (
          <div className="chart-bars">
            {months.map((m) => {
              const inc = m.entradasRealizadas + m.entradasPrevistas;
              const exp = m.saidasRealizadas + m.saidasPrevistas;
              const incH = Math.max(4, Math.round((inc / maxBar) * 140));
              const expH = Math.max(4, Math.round((exp / maxBar) * 140));
              return (
                <div className="bar-group" key={m.month} title={`${m.label}: Entradas ${money(inc)} | Saídas ${money(exp)}`}>
                  <div className="bars-pair">
                    <div className="bar bar-in" style={{ height: incH }} />
                    <div className="bar bar-out" style={{ height: expH }} />
                  </div>
                  <span className="bar-label">{m.label}</span>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="muted">Sem lançamentos para compor o gráfico.</p>
        )}
      </section>

      <section className="list-panel table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Mês</th>
              <th className="num">Entradas realizadas</th>
              <th className="num">Entradas previstas</th>
              <th className="num">Saídas realizadas</th>
              <th className="num">Saídas previstas</th>
              <th className="num">Saldo período</th>
              <th className="num">Acumulado</th>
            </tr>
          </thead>
          <tbody>
            {months.map((m) => (
              <tr key={m.month}>
                <td><strong>{m.label}</strong></td>
                <td className="num text-green">{money(m.entradasRealizadas)}</td>
                <td className="num">{money(m.entradasPrevistas)}</td>
                <td className="num text-red">{money(m.saidasRealizadas)}</td>
                <td className="num">{money(m.saidasPrevistas)}</td>
                <td className={m.saldoPeriodo >= 0 ? "num text-green" : "num text-red"}><strong>{money(m.saldoPeriodo)}</strong></td>
                <td className="num"><strong>{money(m.saldoAcumulado)}</strong></td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}

// ============================================================
// Relatórios financeiros (Por evento, categoria e CSV)
// ============================================================
export function RelatoriosFinanceirosView({ db, selectedEntity }: Pick<FinanceProps, "db" | "selectedEntity">) {
  const lancamentos = db.lancamentos.filter((l) => !selectedEntity || l.entidadeId === selectedEntity);

  const byEvent = useMemo(() => {
    const events = db.eventos.filter((e) => !selectedEntity || e.entidadeId === selectedEntity);
    return events.map((ev) => {
      const items = lancamentos.filter((l) => l.eventoId === ev.id && l.situacao !== "Cancelado");
      const receitaPaga = items.filter((l) => l.natureza === "Receita" && l.situacao === "Pago").reduce((s, l) => s + l.valor, 0);
      const receitaPendente = items.filter((l) => l.natureza === "Receita" && (l.situacao === "Pendente" || l.situacao === "Atrasado")).reduce((s, l) => s + l.valor, 0);
      const despesas = items.filter((l) => l.natureza === "Despesa").reduce((s, l) => s + l.valor, 0);
      return { ev, receitaPaga, receitaPendente, despesas, resultado: receitaPaga - despesas };
    });
  }, [db.eventos, lancamentos, selectedEntity]);

  const byCategory = useMemo(() => {
    const map = new Map<string, { categoria: string; natureza: string; total: number; qtd: number }>();
    for (const l of lancamentos) {
      if (l.situacao === "Cancelado") continue;
      const key = `${l.natureza}:${l.categoria}`;
      const row = map.get(key) || { categoria: l.categoria, natureza: l.natureza, total: 0, qtd: 0 };
      row.total += l.valor;
      row.qtd += 1;
      map.set(key, row);
    }
    return Array.from(map.values()).sort((a, b) => b.total - a.total);
  }, [lancamentos]);

  return (
    <div className="page-stack">
      <div className="page-heading">
        <div>
          <div className="eyebrow blue">GESTÃO FINANCEIRA</div>
          <h1>Relatórios financeiros</h1>
          <p>Demonstrativo consolidado por evento e categoria contábil com exportação em planilha.</p>
        </div>
        <button
          type="button"
          className="primary"
          onClick={() =>
            exportCsv(
              "sportfit-relatorio-financeiro.csv",
              ["Descrição", "Entidade", "Natureza", "Categoria", "Origem", "Vencimento", "Pagamento", "Valor", "Situação"],
              lancamentos.map((l) => [
                l.descricao,
                getEntityName(db, l.entidadeId),
                l.natureza,
                l.categoria,
                l.origem,
                formatDate(l.dataVencimento),
                formatDate(l.dataPagamento),
                l.valor,
                l.situacao,
              ])
            )
          }
        >
          <Icon name="download" size={16} /> Exportar lançamentos (CSV)
        </button>
      </div>

      <section className="list-panel table-wrap">
        <div className="list-toolbar"><strong>Resultado financeiro por evento</strong></div>
        <table className="data-table">
          <thead>
            <tr>
              <th>Evento</th>
              <th>Entidade</th>
              <th className="num">Receita paga</th>
              <th className="num">Receita pendente</th>
              <th className="num">Despesas</th>
              <th className="num">Resultado líquido</th>
            </tr>
          </thead>
          <tbody>
            {byEvent.map((row) => (
              <tr key={row.ev.id}>
                <td><strong>{row.ev.nome}</strong></td>
                <td>{getEntityName(db, row.ev.entidadeId)}</td>
                <td className="num text-green">{money(row.receitaPaga)}</td>
                <td className="num">{money(row.receitaPendente)}</td>
                <td className="num text-red">{money(row.despesas)}</td>
                <td className={row.resultado >= 0 ? "num text-green" : "num text-red"}>
                  <strong>{money(row.resultado)}</strong>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="list-panel table-wrap">
        <div className="list-toolbar"><strong>Agrupamento por categoria</strong></div>
        <table className="data-table">
          <thead>
            <tr>
              <th>Categoria</th>
              <th>Natureza</th>
              <th className="num">Lançamentos</th>
              <th className="num">Total</th>
            </tr>
          </thead>
          <tbody>
            {byCategory.map((c) => (
              <tr key={`${c.natureza}-${c.categoria}`}>
                <td><strong>{c.categoria}</strong></td>
                <td><Badge label={c.natureza} tone={c.natureza === "Receita" ? "green" : "red"} /></td>
                <td className="num">{c.qtd}</td>
                <td className="num"><strong>{money(c.total)}</strong></td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
