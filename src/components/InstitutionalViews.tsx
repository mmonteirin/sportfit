import { useMemo, useState, type FormEvent } from "react";
import {
  addAudit,
  exportCsv,
  formatDate,
  getClubName,
  getEnabledSportIds,
  getEntityName,
  getSportName,
  money,
  statusTone,
  todayIso,
  uid,
} from "../domain";
import type { Database, Entidade, FiliacaoClube, PageId, Parceiro } from "../types";
import { readLogoFile } from "../image";
import { Icon } from "./Icons";
import { Badge, EmptyState, Modal } from "./Modal";

interface SharedProps {
  db: Database;
  selectedEntity: string;
  actorName: string;
  setDb: (updater: (prev: Database) => Database) => void;
  notify: (msg: string) => void;
}

function getGovernanceScore(db: Database, ent: Entidade) {
  const checks = [
    { label: "Documento / CNPJ preenchido", ok: Boolean(ent.documento.trim()) },
    { label: "E-mail institucional informado", ok: Boolean(ent.email.trim()) },
    { label: "Dirigente ativo cadastrado", ok: db.dirigentes.some((d) => d.entidadeId === ent.id && d.situacao === "Ativo") },
    { label: "Ao menos 1 modalidade aprovada", ok: getEnabledSportIds(db, ent.id).length > 0 },
    { label: "Ao menos 1 clube filiado ativo", ok: db.filiacoes.some((f) => f.entidadeId === ent.id && f.situacao === "Ativo") },
  ];
  const done = checks.filter((c) => c.ok).length;
  return { checks, pct: Math.round((done / checks.length) * 100), done, total: checks.length };
}

// ============================================================
// 1. Entidades e Federações (Painel moderno de governança)
// ============================================================
export function EntidadesView({
  db,
  setDb,
  notify,
  actorName,
  onSelectEntity,
  onNavigate,
}: SharedProps & {
  onSelectEntity: (id: string) => void;
  onNavigate: (page: PageId) => void;
}) {
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [viewMode, setViewMode] = useState<"cards" | "table">("cards");
  const [draft, setDraft] = useState<Entidade | null>(null);
  const [editing, setEditing] = useState(false);
  const [inspectId, setInspectId] = useState<string | null>(null);
  const [inspectTab, setInspectTab] = useState<"governanca" | "modalidades" | "rede">("governanca");

  const inspect = inspectId ? db.entidades.find((e) => e.id === inspectId) || null : null;

  const list = useMemo(() => {
    const q = search.trim().toLocaleLowerCase("pt-BR");
    return db.entidades.filter((e) => {
      if (typeFilter && e.tipo !== typeFilter) return false;
      if (!q) return true;
      return (
        e.nome.toLocaleLowerCase("pt-BR").includes(q) ||
        e.sigla.toLocaleLowerCase("pt-BR").includes(q) ||
        e.cidade.toLocaleLowerCase("pt-BR").includes(q) ||
        e.documento.includes(q)
      );
    });
  }, [db.entidades, typeFilter, search]);

  const activeTotal = db.entidades.filter((e) => e.situacao === "Ativa").length;
  const pendingTotal = db.entidades.filter((e) => e.situacao === "Pendente").length;
  const activeAffTotal = db.filiacoes.filter((f) => f.situacao === "Ativo").length;
  const avgGov = db.entidades.length
    ? Math.round(db.entidades.reduce((s, e) => s + getGovernanceScore(db, e).pct, 0) / db.entidades.length)
    : 0;

  function openNew() {
    setEditing(false);
    setDraft({
      id: uid("ent"),
      nome: "",
      sigla: "",
      tipo: "Federação",
      documento: "",
      cidade: "",
      estado: "",
      email: "",
      telefone: "",
      site: "",
      corTema: "#005be8",
      situacao: "Pendente",
      observacoes: "",
      criadoEm: todayIso(),
      logoUrl: "",
    });
  }

  function save(e: FormEvent) {
    e.preventDefault();
    if (!draft || !draft.nome.trim()) return;
    setDb((prev) => ({
      ...prev,
      entidades: editing
        ? prev.entidades.map((item) => (item.id === draft.id ? draft : item))
        : [draft, ...prev.entidades],
      historico: addAudit(prev, {
        usuario: actorName,
        entidadeId: draft.id,
        modulo: "Entidades e Federações",
        acao: editing ? "Edição" : "Criação",
        resumo: `${editing ? "Atualizada" : "Criada"} entidade ${draft.nome} (${draft.sigla}).`,
      }),
    }));
    setDraft(null);
    notify("Entidade salva com sucesso.");
  }

  function changeStatus(ent: Entidade, situacao: Entidade["situacao"]) {
    setDb((prev) => ({
      ...prev,
      entidades: prev.entidades.map((e) => (e.id === ent.id ? { ...e, situacao } : e)),
      historico: addAudit(prev, {
        usuario: actorName,
        entidadeId: ent.id,
        modulo: "Entidades e Federações",
        acao: "Aprovação",
        resumo: `Situação da entidade ${ent.sigla} alterada para ${situacao}.`,
      }),
    }));
    notify(`Situação de ${ent.sigla} atualizada para ${situacao}.`);
  }

  function approveSportInline(linkId: string) {
    setDb((prev) => ({
      ...prev,
      vinculosModalidade: prev.vinculosModalidade.map((v) =>
        v.id === linkId
          ? { ...v, situacao: "Aprovada", dataAprovacao: todayIso(), aprovadoPor: actorName }
          : v
      ),
      historico: addAudit(prev, {
        usuario: actorName,
        entidadeId: inspectId || undefined,
        modulo: "Entidades e Federações",
        acao: "Aprovação",
        resumo: "Modalidade aprovada pelo painel de governança da entidade.",
      }),
    }));
    notify("Modalidade habilitada para esta entidade.");
  }

  return (
    <div className="page-stack">
      <div className="inst-banner">
        <div className="inst-banner-copy">
          <div className="eyebrow blue">GESTÃO INSTITUCIONAL · ESPAÇOS INDEPENDENTES</div>
          <h1>Entidades e Federações</h1>
          <p>Organizações autônomas com governança, modalidades, clubes filiados, eventos e financeiro isolados.</p>
        </div>
        <div className="row-actions">
          <button
            type="button"
            className="secondary"
            onClick={() =>
              exportCsv(
                "sportfit-entidades.csv",
                ["Sigla", "Nome", "Tipo", "CNPJ", "Cidade", "UF", "E-mail", "Situação"],
                list.map((e) => [e.sigla, e.nome, e.tipo, e.documento, e.cidade, e.estado, e.email, e.situacao])
              )
            }
          >
            <Icon name="download" size={16} /> Exportar
          </button>
          <button type="button" className="primary" onClick={openNew}>
            <Icon name="plus" size={16} /> Nova entidade
          </button>
        </div>
      </div>

      <div className="stats-grid">
        <div className="stat static">
          <span className="stat-icon"><Icon name="building" size={18} /></span>
          <span className="stat-label">Organizações ativas</span>
          <strong>{activeTotal}<span className="stat-sub"> / {db.entidades.length}</span></strong>
          <small>{pendingTotal} aguardando ativação</small>
        </div>
        <div className="stat static">
          <span className="stat-icon green"><Icon name="shield" size={18} /></span>
          <span className="stat-label">Índice de governança</span>
          <strong>{avgGov}%</strong>
          <small>Média de conformidade</small>
        </div>
        <div className="stat static">
          <span className="stat-icon"><Icon name="link" size={18} /></span>
          <span className="stat-label">Clubes filiados ativos</span>
          <strong>{activeAffTotal}</strong>
          <small>Vínculos vigentes</small>
        </div>
        <div className="stat static">
          <span className="stat-icon"><Icon name="activity" size={18} /></span>
          <span className="stat-label">Modalidades habilitadas</span>
          <strong>{db.vinculosModalidade.filter((v) => v.situacao === "Aprovada").length}</strong>
          <small>{db.vinculosModalidade.filter((v) => v.situacao === "Solicitada").length} pendentes</small>
        </div>
      </div>

      <section className="list-panel">
        <div className="list-toolbar">
          <div className="pill-filters">
            {["", "Federação", "Liga", "Entidade", "Confederação", "Organizador"].map((t) => (
              <button
                key={t || "todas"}
                type="button"
                className={typeFilter === t ? "pill-filter active" : "pill-filter"}
                onClick={() => setTypeFilter(t)}
              >
                {t || "Todas"}
              </button>
            ))}
          </div>
          <div className="toolbar-left">
            <label className="search">
              <Icon name="search" size={15} />
              <input placeholder="Nome, sigla ou cidade..." value={search} onChange={(e) => setSearch(e.target.value)} />
            </label>
            <div className="segmented">
              <button type="button" className={viewMode === "cards" ? "seg active" : "seg"} onClick={() => setViewMode("cards")}>
                Cards
              </button>
              <button type="button" className={viewMode === "table" ? "seg active" : "seg"} onClick={() => setViewMode("table")}>
                Tabela
              </button>
            </div>
          </div>
        </div>

        {list.length ? (
          viewMode === "cards" ? (
            <div className="modern-grid">
              {list.map((ent) => {
                const sports = getEnabledSportIds(db, ent.id).length;
                const clubs = db.filiacoes.filter((f) => f.entidadeId === ent.id && f.situacao === "Ativo").length;
                const events = db.eventos.filter((ev) => ev.entidadeId === ent.id).length;
                const directors = db.dirigentes.filter((d) => d.entidadeId === ent.id && d.situacao === "Ativo").length;
                const gov = getGovernanceScore(db, ent);
                const balance =
                  db.lancamentos
                    .filter((l) => l.entidadeId === ent.id && l.situacao === "Pago")
                    .reduce((s, l) => s + (l.natureza === "Receita" ? l.valor : -l.valor), 0) -
                  db.reembolsos
                    .filter((r) => r.entidadeId === ent.id && r.situacao === "Concluído")
                    .reduce((s, r) => s + r.valorReembolso, 0);

                return (
                  <article className="modern-card" key={ent.id}>
                    <div className="card-accent" style={{ background: ent.corTema || "#005be8" }} />
                    <div className="modern-card-body">
                      <div className="mc-head">
                        <div className="entity-avatar logo-avatar" style={{ background: ent.logoUrl ? "#fff" : `linear-gradient(135deg, ${ent.corTema || "#005be8"}, #10264b)` }}>
                          {ent.logoUrl ? <img src={ent.logoUrl} alt={`Logo ${ent.nome}`} /> : (ent.sigla.slice(0, 4) || "ENT")}
                        </div>
                        <div className="mc-title">
                          <strong>{ent.nome}</strong>
                          <span className="muted-sm">{ent.tipo} · {ent.cidade}/{ent.estado}</span>
                        </div>
                        <span className={`status-dot-pill tone-${statusTone(ent.situacao)}`}>
                          <i /> {ent.situacao}
                        </span>
                      </div>

                      <div className="entity-metrics">
                        <div><strong>{sports}</strong><span>Modalidades</span></div>
                        <div><strong>{clubs}</strong><span>Clubes</span></div>
                        <div><strong>{events}</strong><span>Eventos</span></div>
                        <div><strong>{directors}</strong><span>Dirigentes</span></div>
                      </div>

                      <div className="mandate-box">
                        <div className="mandate-meta">
                          <span>Governança ({gov.done}/{gov.total} requisitos)</span>
                          <strong className={gov.pct >= 80 ? "text-green" : "text-blue"}>{gov.pct}%</strong>
                        </div>
                        <div className="progress-track full">
                          <div className="progress-fill" style={{ width: `${gov.pct}%`, background: ent.corTema || undefined }} />
                        </div>
                      </div>

                      <div className="mc-foot">
                        <div className="balance-mini">
                          <span>Saldo realizado</span>
                          <strong className={balance >= 0 ? "text-green" : "text-red"}>{money(balance)}</strong>
                        </div>
                        <div className="row-actions">
                          <button
                            type="button"
                            className="primary sm"
                            onClick={() => {
                              onSelectEntity(ent.id);
                              onNavigate("dashboard");
                            }}
                          >
                            Entrar →
                          </button>
                          <button type="button" className="icon-btn" onClick={() => { setInspectId(ent.id); setInspectTab("governanca"); }} aria-label="Governança">
                            <Icon name="shield" size={15} />
                          </button>
                          <button
                            type="button"
                            className="icon-btn"
                            onClick={() => {
                              setEditing(true);
                              setDraft({ ...ent });
                            }}
                            aria-label="Editar"
                          >
                            <Icon name="edit" size={15} />
                          </button>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Entidade</th>
                    <th>Tipo</th>
                    <th>Localidade</th>
                    <th className="num">Modalid.</th>
                    <th className="num">Clubes</th>
                    <th className="num">Governança</th>
                    <th>Situação</th>
                    <th className="center">Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((ent) => {
                    const gov = getGovernanceScore(db, ent);
                    return (
                      <tr key={ent.id}>
                        <td>
                          <div className="table-person">
                            <span className="avatar-xs logo-avatar" style={ent.logoUrl ? { background: "#fff" } : { background: ent.corTema || "#005be8", color: "#fff" }}>
                              {ent.logoUrl ? <img src={ent.logoUrl} alt={`Logo ${ent.nome}`} /> : ent.sigla.slice(0, 3)}
                            </span>
                            <div>
                              <strong>{ent.nome}</strong>
                              <div className="muted-sm">{ent.documento || "Sem CNPJ"}</div>
                            </div>
                          </div>
                        </td>
                        <td>{ent.tipo}</td>
                        <td>{ent.cidade}/{ent.estado}</td>
                        <td className="num">{getEnabledSportIds(db, ent.id).length}</td>
                        <td className="num">{db.filiacoes.filter((f) => f.entidadeId === ent.id && f.situacao === "Ativo").length}</td>
                        <td className="num"><strong>{gov.pct}%</strong></td>
                        <td><Badge label={ent.situacao} tone={statusTone(ent.situacao)} /></td>
                        <td className="center">
                          <div className="row-actions" style={{ justifyContent: "center" }}>
                            <button type="button" className="secondary sm" onClick={() => { onSelectEntity(ent.id); onNavigate("dashboard"); }}>
                              Entrar
                            </button>
                            <button type="button" className="icon-btn" onClick={() => { setInspectId(ent.id); setInspectTab("governanca"); }} aria-label="Governança">
                              <Icon name="shield" size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )
        ) : (
          <EmptyState icon="building" title="Nenhuma entidade encontrada" description="Ajuste os filtros ou cadastre uma nova entidade." />
        )}
      </section>

      {inspect && (() => {
        const gov = getGovernanceScore(db, inspect);
        const modLinks = db.vinculosModalidade.filter((v) => v.entidadeId === inspect.id);
        const clubLinks = db.filiacoes.filter((f) => f.entidadeId === inspect.id);
        const dirs = db.dirigentes.filter((d) => d.entidadeId === inspect.id);
        return (
          <Modal wide eyebrow={`PAINEL DE GOVERNANÇA · ${inspect.sigla}`} title={inspect.nome} onClose={() => setInspectId(null)}>
            <div className="tabs" style={{ marginBottom: 14 }}>
              <button type="button" className={inspectTab === "governanca" ? "tab active" : "tab"} onClick={() => setInspectTab("governanca")}>
                Governança ({gov.pct}%)
              </button>
              <button type="button" className={inspectTab === "modalidades" ? "tab active" : "tab"} onClick={() => setInspectTab("modalidades")}>
                Modalidades ({modLinks.length})
              </button>
              <button type="button" className={inspectTab === "rede" ? "tab active" : "tab"} onClick={() => setInspectTab("rede")}>
                Clubes & Diretoria ({clubLinks.length + dirs.length})
              </button>
            </div>

            {inspectTab === "governanca" && (
              <div className="page-stack">
                <div className="detail-grid">
                  <div><span className="muted">Sigla</span><strong>{inspect.sigla}</strong></div>
                  <div><span className="muted">Tipo</span><strong>{inspect.tipo}</strong></div>
                  <div><span className="muted">CNPJ</span><strong>{inspect.documento || "—"}</strong></div>
                  <div><span className="muted">Local</span><strong>{inspect.cidade}/{inspect.estado}</strong></div>
                  <div><span className="muted">E-mail</span><strong>{inspect.email || "—"}</strong></div>
                  <div><span className="muted">Telefone</span><strong>{inspect.telefone || "—"}</strong></div>
                </div>

                <div className="checklist-card">
                  <strong>Checklist de conformidade institucional ({gov.done}/{gov.total})</strong>
                  <div className="checklist-items">
                    {gov.checks.map((c) => (
                      <div className={c.ok ? "check-row ok" : "check-row"} key={c.label}>
                        <span className="check-mark">{c.ok ? "✓" : "○"}</span>
                        <span>{c.label}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="row-actions">
                  {inspect.situacao !== "Ativa" && (
                    <button type="button" className="primary sm" onClick={() => changeStatus(inspect, "Ativa")}>
                      Ativar entidade
                    </button>
                  )}
                  {inspect.situacao !== "Inativa" && (
                    <button type="button" className="secondary sm danger-outline" onClick={() => changeStatus(inspect, "Inativa")}>
                      Inativar (preserva histórico)
                    </button>
                  )}
                  <button
                    type="button"
                    className="secondary sm"
                    onClick={() => {
                      onSelectEntity(inspect.id);
                      setInspectId(null);
                      onNavigate("dashboard");
                    }}
                  >
                    Abrir espaço independente →
                  </button>
                </div>
              </div>
            )}

            {inspectTab === "modalidades" && (
              <div className="compact-list">
                {modLinks.length ? modLinks.map((v) => (
                  <div className="compact-row" key={v.id}>
                    <div className="compact-main">
                      <strong>{getSportName(db, v.modalidadeId)}</strong>
                      <span>Solicitada em {formatDate(v.dataSolicitacao)} {v.regrasLocais ? `· ${v.regrasLocais}` : ""}</span>
                    </div>
                    <Badge label={v.situacao} tone={statusTone(v.situacao)} />
                    {v.situacao !== "Aprovada" && (
                      <button type="button" className="primary sm" onClick={() => approveSportInline(v.id)}>Aprovar</button>
                    )}
                  </div>
                )) : <p className="muted">Nenhuma modalidade vinculada ainda.</p>}
              </div>
            )}

            {inspectTab === "rede" && (
              <div className="page-stack">
                <div className="compact-list">
                  <h3>Clubes filiados</h3>
                  {clubLinks.map((f) => (
                    <div className="compact-row" key={f.id}>
                      <div className="compact-main">
                        <strong>{getClubName(db, f.clubeId)}</strong>
                        <span>{f.numeroRegistro} · {formatDate(f.inicioVigencia)} até {formatDate(f.fimVigencia)}</span>
                      </div>
                      <Badge label={f.situacao} tone={statusTone(f.situacao)} />
                    </div>
                  ))}
                  {clubLinks.length === 0 && <p className="muted">Sem clubes filiados.</p>}
                </div>
                <div className="compact-list">
                  <h3>Diretoria</h3>
                  {dirs.map((d) => (
                    <div className="compact-row" key={d.id}>
                      <div className="compact-main">
                        <strong>{d.nome}</strong>
                        <span>{d.cargo} · {d.email || "Sem e-mail"}</span>
                      </div>
                      <Badge label={d.situacao} tone={statusTone(d.situacao)} />
                    </div>
                  ))}
                  {dirs.length === 0 && <p className="muted">Sem dirigentes cadastrados.</p>}
                </div>
              </div>
            )}
          </Modal>
        );
      })()}

      {draft && (
        <Modal eyebrow="Entidades e Federações" title={editing ? "Editar entidade" : "Nova entidade"} onClose={() => setDraft(null)}>
          <form onSubmit={save}>
            <div className="fields-grid">
              <div className="field field-full">
                <label>Nome oficial *</label>
                <input required value={draft.nome} onChange={(e) => setDraft({ ...draft, nome: e.target.value })} />
              </div>
              <div className="field">
                <label>Sigla *</label>
                <input required value={draft.sigla} onChange={(e) => setDraft({ ...draft, sigla: e.target.value.toUpperCase() })} />
              </div>
              <div className="field field-full logo-field"><label>Logo da entidade/federação</label><div className="logo-upload-row">{draft.logoUrl && <img className="logo-preview" src={draft.logoUrl} alt="Prévia da logo" />}<input type="file" accept="image/png,image/jpeg,image/svg+xml" onChange={(e) => readLogoFile(e.currentTarget.files?.[0], (logoUrl) => setDraft({ ...draft, logoUrl }), (message) => notify(message))} />{draft.logoUrl && <button type="button" className="secondary" onClick={() => setDraft({ ...draft, logoUrl: "" })}>Remover logo</button>}</div><small>PNG, JPG ou SVG · máximo 500 KB</small></div>
              <div className="field">
                <label>Tipo</label>
                <select value={draft.tipo} onChange={(e) => setDraft({ ...draft, tipo: e.target.value as Entidade["tipo"] })}>
                  {["Entidade", "Federação", "Confederação", "Liga", "Organizador"].map((t) => <option key={t}>{t}</option>)}
                </select>
              </div>
              <div className="field">
                <label>CNPJ / Documento</label>
                <input value={draft.documento} onChange={(e) => setDraft({ ...draft, documento: e.target.value })} />
              </div>
              <div className="field">
                <label>Situação</label>
                <select value={draft.situacao} onChange={(e) => setDraft({ ...draft, situacao: e.target.value as Entidade["situacao"] })}>
                  {["Ativa", "Pendente", "Inativa"].map((s) => <option key={s}>{s}</option>)}
                </select>
              </div>
              <div className="field">
                <label>Cidade</label>
                <input value={draft.cidade} onChange={(e) => setDraft({ ...draft, cidade: e.target.value })} />
              </div>
              <div className="field">
                <label>UF</label>
                <input maxLength={2} value={draft.estado} onChange={(e) => setDraft({ ...draft, estado: e.target.value.toUpperCase() })} />
              </div>
              <div className="field">
                <label>E-mail</label>
                <input type="email" value={draft.email} onChange={(e) => setDraft({ ...draft, email: e.target.value })} />
              </div>
              <div className="field">
                <label>Telefone</label>
                <input value={draft.telefone} onChange={(e) => setDraft({ ...draft, telefone: e.target.value })} />
              </div>
              <div className="field">
                <label>Cor identificadora</label>
                <input type="color" value={draft.corTema} onChange={(e) => setDraft({ ...draft, corTema: e.target.value })} />
              </div>
              <div className="field">
                <label>Site</label>
                <input value={draft.site || ""} onChange={(e) => setDraft({ ...draft, site: e.target.value })} />
              </div>
              <div className="field field-full">
                <label>Observações</label>
                <textarea rows={2} value={draft.observacoes || ""} onChange={(e) => setDraft({ ...draft, observacoes: e.target.value })} />
              </div>
            </div>
            <div className="dialog-actions">
              <button type="button" className="secondary" onClick={() => setDraft(null)}>Cancelar</button>
              <button type="submit" className="primary">Salvar entidade</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

// ============================================================
// 2. Filiações e Vínculos (Central moderna de aprovações)
// ============================================================
export function FiliacoesView({ db, selectedEntity, actorName, setDb, notify }: SharedProps) {
  const [tab, setTab] = useState<"clubes" | "modalidades">("clubes");
  const [statusFilter, setStatusFilter] = useState("");
  const [clubDraft, setClubDraft] = useState<FiliacaoClube | null>(null);
  const [gerarAnuidade, setGerarAnuidade] = useState(true);
  const [sportModal, setSportModal] = useState(false);
  const [sportEntId, setSportEntId] = useState(selectedEntity);
  const [sportId, setSportId] = useState("");
  const [sportRules, setSportRules] = useState("");

  const filiacoes = db.filiacoes.filter((f) => (!selectedEntity || f.entidadeId === selectedEntity) && (!statusFilter || f.situacao === statusFilter));
  const allFil = db.filiacoes.filter((f) => !selectedEntity || f.entidadeId === selectedEntity);
  const vinculosMod = db.vinculosModalidade.filter((v) => !selectedEntity || v.entidadeId === selectedEntity);

  const pendingClubs = allFil.filter((f) => f.situacao === "Solicitado" || f.situacao === "Em revisão").length;
  const pendingSports = vinculosMod.filter((v) => v.situacao === "Solicitada" || v.situacao === "Em revisão").length;
  const totalAnuidades = allFil.filter((f) => f.situacao === "Ativo").reduce((s, f) => s + f.anuidadeValor, 0);

  function saveFiliacao(e: FormEvent) {
    e.preventDefault();
    if (!clubDraft || !clubDraft.entidadeId || !clubDraft.clubeId) return;
    setDb((prev) => {
      const exists = prev.filiacoes.some((f) => f.id === clubDraft.id);
      const nextList = exists
        ? prev.filiacoes.map((f) => (f.id === clubDraft.id ? clubDraft : f))
        : [clubDraft, ...prev.filiacoes];

      const shouldBill = !exists && gerarAnuidade && clubDraft.anuidadeValor > 0;
      const lancamentos = shouldBill
        ? [
            {
              id: uid("fin"),
              descricao: `Anuidade de filiação · ${getClubName(prev, clubDraft.clubeId)}`,
              entidadeId: clubDraft.entidadeId,
              natureza: "Receita" as const,
              categoria: "Filiações",
              centroCusto: "Institucional",
              origem: "Filiação" as const,
              formaPagamento: "Boleto" as const,
              dataVencimento: clubDraft.inicioVigencia || todayIso(),
              valor: clubDraft.anuidadeValor,
              situacao: "Pendente" as const,
            },
            ...prev.lancamentos,
          ]
        : prev.lancamentos;

      return {
        ...prev,
        filiacoes: nextList,
        lancamentos,
        historico: addAudit(prev, {
          usuario: actorName,
          entidadeId: clubDraft.entidadeId,
          modulo: "Filiações e vínculos",
          acao: exists ? "Edição" : "Criação",
          resumo: `Filiação ${getClubName(prev, clubDraft.clubeId)} ↔ ${getEntityName(prev, clubDraft.entidadeId)} (${clubDraft.situacao})${shouldBill ? " + anuidade gerada no financeiro" : ""}.`,
        }),
      };
    });
    setClubDraft(null);
    notify(gerarAnuidade ? "Filiação salva e anuidade lançada em Contas a receber." : "Filiação salva com sucesso.");
  }

  function updateFiliacaoStatus(item: FiliacaoClube, situacao: FiliacaoClube["situacao"]) {
    setDb((prev) => ({
      ...prev,
      filiacoes: prev.filiacoes.map((f) => (f.id === item.id ? { ...f, situacao } : f)),
      historico: addAudit(prev, {
        usuario: actorName,
        entidadeId: item.entidadeId,
        modulo: "Filiações e vínculos",
        acao: "Aprovação",
        resumo: `Filiação ${item.numeroRegistro} alterada para ${situacao}.`,
      }),
    }));
    notify(`Filiação atualizada para ${situacao}.`);
  }

  function renewAffiliation(item: FiliacaoClube) {
    const baseYear = item.fimVigencia ? Number(item.fimVigencia.slice(0, 4)) + 1 : new Date().getFullYear() + 1;
    const nextEnd = `${baseYear}-${(item.fimVigencia || "12-31").slice(5, 10)}`;
    setDb((prev) => ({
      ...prev,
      filiacoes: prev.filiacoes.map((f) => (f.id === item.id ? { ...f, fimVigencia: nextEnd, situacao: "Ativo" } : f)),
      historico: addAudit(prev, {
        usuario: actorName,
        entidadeId: item.entidadeId,
        modulo: "Filiações e vínculos",
        acao: "Edição",
        resumo: `Vigência renovada para ${formatDate(nextEnd)} (${item.numeroRegistro}).`,
      }),
    }));
    notify(`Filiação renovada até ${formatDate(nextEnd)}.`);
  }

  function requestSportLink(e: FormEvent) {
    e.preventDefault();
    if (!sportEntId || !sportId) return;
    if (db.vinculosModalidade.some((v) => v.entidadeId === sportEntId && v.modalidadeId === sportId)) {
      notify("Essa modalidade já possui vínculo registrado para esta entidade.");
      return;
    }
    setDb((prev) => ({
      ...prev,
      vinculosModalidade: [
        {
          id: uid("vm"),
          entidadeId: sportEntId,
          modalidadeId: sportId,
          dataSolicitacao: todayIso(),
          regrasLocais: sportRules,
          situacao: "Solicitada",
        },
        ...prev.vinculosModalidade,
      ],
      historico: addAudit(prev, {
        usuario: actorName,
        entidadeId: sportEntId,
        modulo: "Filiações e vínculos",
        acao: "Criação",
        resumo: `Solicitada habilitação de ${getSportName(prev, sportId)} para ${getEntityName(prev, sportEntId)}.`,
      }),
    }));
    setSportModal(false);
    setSportId("");
    setSportRules("");
    notify("Solicitação de modalidade registrada.");
  }

  function updateSportLink(id: string, situacao: "Aprovada" | "Em revisão" | "Suspensa") {
    setDb((prev) => {
      const target = prev.vinculosModalidade.find((v) => v.id === id);
      return {
        ...prev,
        vinculosModalidade: prev.vinculosModalidade.map((v) =>
          v.id === id
            ? {
                ...v,
                situacao,
                dataAprovacao: situacao === "Aprovada" ? todayIso() : v.dataAprovacao,
                aprovadoPor: situacao === "Aprovada" ? actorName : v.aprovadoPor,
              }
            : v
        ),
        historico: addAudit(prev, {
          usuario: actorName,
          entidadeId: target?.entidadeId,
          modulo: "Filiações e vínculos",
          acao: "Aprovação",
          resumo: `Vínculo de modalidade ${target ? getSportName(prev, target.modalidadeId) : ""} alterado para ${situacao}.`,
        }),
      };
    });
    notify(`Vínculo atualizado para ${situacao}.`);
  }

  return (
    <div className="page-stack">
      <div className="inst-banner">
        <div className="inst-banner-copy">
          <div className="eyebrow blue">GESTÃO INSTITUCIONAL · VÍNCULOS</div>
          <h1>Filiações e vínculos</h1>
          <p>Central de aprovação para Clubes ↔ Entidades (com geração opcional de anuidade) e Modalidades ↔ Entidades.</p>
        </div>
        {tab === "clubes" ? (
          <button
            type="button"
            className="primary"
            onClick={() => {
              setGerarAnuidade(true);
              setClubDraft({
                id: uid("fil"),
                entidadeId: selectedEntity || db.entidades[0]?.id || "",
                clubeId: db.clubes[0]?.id || "",
                numeroRegistro: `REG-${new Date().getFullYear()}-${String(db.filiacoes.length + 1).padStart(3, "0")}`,
                inicioVigencia: todayIso(),
                fimVigencia: `${new Date().getFullYear()}-12-31`,
                anuidadeValor: 1000,
                situacao: "Solicitado",
              });
            }}
          >
            <Icon name="plus" size={16} /> Nova filiação
          </button>
        ) : (
          <button
            type="button"
            className="primary"
            onClick={() => {
              setSportEntId(selectedEntity || db.entidades[0]?.id || "");
              setSportModal(true);
            }}
          >
            <Icon name="plus" size={16} /> Solicitar modalidade
          </button>
        )}
      </div>

      <div className="stats-grid">
        <div className="stat static">
          <span className="stat-icon green"><Icon name="link" size={18} /></span>
          <span className="stat-label">Filiações ativas</span>
          <strong>{allFil.filter((f) => f.situacao === "Ativo").length}</strong>
          <small>De {allFil.length} vínculos</small>
        </div>
        <div className="stat static">
          <span className="stat-icon amber"><Icon name="clock" size={18} /></span>
          <span className="stat-label">Clubes pendentes</span>
          <strong>{pendingClubs}</strong>
          <small>Aguardando aprovação</small>
        </div>
        <div className="stat static">
          <span className="stat-icon amber"><Icon name="activity" size={18} /></span>
          <span className="stat-label">Modalidades pendentes</span>
          <strong>{pendingSports}</strong>
          <small>Solicitadas / em revisão</small>
        </div>
        <div className="stat static">
          <span className="stat-icon"><Icon name="wallet" size={18} /></span>
          <span className="stat-label">Anuidades ativas</span>
          <strong>{money(totalAnuidades)}</strong>
          <small>Valor recorrente anual</small>
        </div>
      </div>

      <div className="toolbar-between">
        <div className="tabs">
          <button type="button" className={tab === "clubes" ? "tab active" : "tab"} onClick={() => setTab("clubes")}>
            Clubes ↔ Entidades <span className="count">{allFil.length}</span>
          </button>
          <button type="button" className={tab === "modalidades" ? "tab active" : "tab"} onClick={() => setTab("modalidades")}>
            Modalidades ↔ Entidades <span className="count">{vinculosMod.length}</span>
          </button>
        </div>
        {tab === "clubes" && (
          <div className="pill-filters">
            {["", "Ativo", "Solicitado", "Em revisão", "Encerrado"].map((s) => (
              <button key={s || "todos"} type="button" className={statusFilter === s ? "pill-filter active" : "pill-filter"} onClick={() => setStatusFilter(s)}>
                {s || "Todos"}
              </button>
            ))}
          </div>
        )}
      </div>

      {tab === "clubes" ? (
        filiacoes.length ? (
          <div className="modern-grid">
            {filiacoes.map((f) => {
              const ent = db.entidades.find((e) => e.id === f.entidadeId);
              const club = db.clubes.find((c) => c.id === f.clubeId);
              const color = ent?.corTema || "#005be8";
              return (
                <article className="modern-card" key={f.id}>
                  <div className="card-accent" style={{ background: color }} />
                  <div className="modern-card-body">
                    <div className="link-visual">
                      <div className="lv-node">
                        <span className="crest-sm">{(club?.sigla || "CLB").slice(0, 4)}</span>
                        <strong>{club?.nome || "—"}</strong>
                      </div>
                      <span className="lv-arrow">↔</span>
                      <div className="lv-node right">
                        <span className="crest-sm" style={{ background: color, color: "#fff" }}>{(ent?.sigla || "ENT").slice(0, 4)}</span>
                        <strong>{ent?.sigla || "—"}</strong>
                      </div>
                    </div>

                    <div className="mc-metrics-2">
                      <div><strong>{f.numeroRegistro}</strong><span>Registro</span></div>
                      <div><strong>{money(f.anuidadeValor)}</strong><span>Anuidade</span></div>
                      <div><strong>{f.fimVigencia ? formatDate(f.fimVigencia) : "—"}</strong><span>Validade</span></div>
                    </div>

                    <div className="mc-foot">
                      <span className={`status-dot-pill tone-${statusTone(f.situacao)}`}>
                        <i /> {f.situacao}
                      </span>
                      <div className="row-actions">
                        {(f.situacao === "Solicitado" || f.situacao === "Em revisão") && (
                          <>
                            <button type="button" className="primary sm" onClick={() => updateFiliacaoStatus(f, "Ativo")}>Aprovar</button>
                            <button type="button" className="secondary sm danger-outline" onClick={() => updateFiliacaoStatus(f, "Recusado")}>Recusar</button>
                          </>
                        )}
                        {f.situacao === "Ativo" && (
                          <button type="button" className="secondary sm" onClick={() => renewAffiliation(f)}>Renovar +1 ano</button>
                        )}
                        <button type="button" className="icon-btn" onClick={() => { setGerarAnuidade(false); setClubDraft({ ...f }); }} aria-label="Editar">
                          <Icon name="edit" size={15} />
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <section className="list-panel">
            <EmptyState icon="link" title="Nenhuma filiação encontrada" description="Registre uma filiação entre clube e entidade." />
          </section>
        )
      ) : vinculosMod.length ? (
        <div className="modern-grid">
          {vinculosMod.map((v) => {
            const ent = db.entidades.find((e) => e.id === v.entidadeId);
            const color = ent?.corTema || "#005be8";
            return (
              <article className="modern-card" key={v.id}>
                <div className="card-accent" style={{ background: color }} />
                <div className="modern-card-body">
                  <div className="mc-head">
                    <div className="avatar-circle" style={{ background: `${color}18`, color }}>
                      <Icon name="activity" size={18} />
                    </div>
                    <div className="mc-title">
                      <strong>{getSportName(db, v.modalidadeId)}</strong>
                      <span className="muted-sm">{ent ? `${ent.sigla} · ${ent.nome}` : "—"}</span>
                    </div>
                    <span className={`status-dot-pill tone-${statusTone(v.situacao)}`}>
                      <i /> {v.situacao}
                    </span>
                  </div>

                  <div className="mandate-box">
                    <div className="record-meta">
                      <span><em>Solicitada:</em> {formatDate(v.dataSolicitacao)}</span>
                      {v.dataAprovacao && <span><em>Aprovada:</em> {formatDate(v.dataAprovacao)}</span>}
                      {v.aprovadoPor && <span><em>Por:</em> {v.aprovadoPor}</span>}
                    </div>
                    {v.regrasLocais && <span className="muted-sm" style={{ marginTop: 4 }}>{v.regrasLocais}</span>}
                  </div>

                  <div className="mc-foot">
                    <span className="muted-sm">{v.situacao === "Aprovada" ? "Liberada para eventos" : "Bloqueada para novos eventos"}</span>
                    <div className="row-actions">
                      {v.situacao !== "Aprovada" && (
                        <button type="button" className="primary sm" onClick={() => updateSportLink(v.id, "Aprovada")}>Aprovar</button>
                      )}
                      {v.situacao === "Solicitada" && (
                        <button type="button" className="secondary sm" onClick={() => updateSportLink(v.id, "Em revisão")}>Revisar</button>
                      )}
                      {v.situacao === "Aprovada" && (
                        <button type="button" className="secondary sm danger-outline" onClick={() => updateSportLink(v.id, "Suspensa")}>Suspender</button>
                      )}
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <section className="list-panel">
          <EmptyState icon="activity" title="Nenhum vínculo de modalidade" description="Solicite modalidades do catálogo para habilitar eventos." />
        </section>
      )}

      {clubDraft && (
        <Modal eyebrow="Filiações e vínculos" title="Filiação de clube" onClose={() => setClubDraft(null)}>
          <form onSubmit={saveFiliacao}>
            <div className="fields-grid">
              <div className="field">
                <label>Entidade *</label>
                <select required value={clubDraft.entidadeId} onChange={(e) => setClubDraft({ ...clubDraft, entidadeId: e.target.value })}>
                  <option value="">Selecione...</option>
                  {db.entidades.map((ent) => <option key={ent.id} value={ent.id}>{ent.sigla} · {ent.nome}</option>)}
                </select>
              </div>
              <div className="field">
                <label>Clube *</label>
                <select required value={clubDraft.clubeId} onChange={(e) => setClubDraft({ ...clubDraft, clubeId: e.target.value })}>
                  <option value="">Selecione...</option>
                  {db.clubes.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
                </select>
              </div>
              <div className="field">
                <label>Nº registro</label>
                <input value={clubDraft.numeroRegistro} onChange={(e) => setClubDraft({ ...clubDraft, numeroRegistro: e.target.value })} />
              </div>
              <div className="field">
                <label>Anuidade (R$)</label>
                <input type="number" min={0} step="0.01" value={clubDraft.anuidadeValor} onChange={(e) => setClubDraft({ ...clubDraft, anuidadeValor: Number(e.target.value) })} />
              </div>
              <div className="field">
                <label>Início vigência *</label>
                <input type="date" required value={clubDraft.inicioVigencia} onChange={(e) => setClubDraft({ ...clubDraft, inicioVigencia: e.target.value })} />
              </div>
              <div className="field">
                <label>Fim vigência</label>
                <input type="date" value={clubDraft.fimVigencia || ""} onChange={(e) => setClubDraft({ ...clubDraft, fimVigencia: e.target.value })} />
              </div>
              <div className="field field-full">
                <label>Situação</label>
                <select value={clubDraft.situacao} onChange={(e) => setClubDraft({ ...clubDraft, situacao: e.target.value as FiliacaoClube["situacao"] })}>
                  {["Solicitado", "Em revisão", "Ativo", "Encerrado", "Recusado"].map((s) => <option key={s}>{s}</option>)}
                </select>
              </div>
              <div className="field field-full">
                <label className="checkbox-line">
                  <input type="checkbox" checked={gerarAnuidade} onChange={(e) => setGerarAnuidade(e.target.checked)} />
                  <span>Gerar cobrança de anuidade automaticamente em Contas a receber</span>
                </label>
              </div>
              <div className="field field-full">
                <label>Observações</label>
                <textarea rows={2} value={clubDraft.observacoes || ""} onChange={(e) => setClubDraft({ ...clubDraft, observacoes: e.target.value })} />
              </div>
            </div>
            <div className="dialog-actions">
              <button type="button" className="secondary" onClick={() => setClubDraft(null)}>Cancelar</button>
              <button type="submit" className="primary">Salvar filiação</button>
            </div>
          </form>
        </Modal>
      )}

      {sportModal && (
        <Modal eyebrow="Modalidades por entidade" title="Solicitar habilitação de modalidade" onClose={() => setSportModal(false)}>
          <form onSubmit={requestSportLink}>
            <div className="fields-grid">
              <div className="field field-full">
                <label>Entidade *</label>
                <select required value={sportEntId} onChange={(e) => setSportEntId(e.target.value)}>
                  <option value="">Selecione...</option>
                  {db.entidades.map((ent) => <option key={ent.id} value={ent.id}>{ent.sigla} · {ent.nome}</option>)}
                </select>
              </div>
              <div className="field field-full">
                <label>Modalidade do catálogo *</label>
                <select required value={sportId} onChange={(e) => setSportId(e.target.value)}>
                  <option value="">Selecione...</option>
                  {db.modalidades.map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}
                </select>
              </div>
              <div className="field field-full">
                <label>Regras específicas / observações</label>
                <textarea rows={2} value={sportRules} onChange={(e) => setSportRules(e.target.value)} />
              </div>
            </div>
            <div className="dialog-actions">
              <button type="button" className="secondary" onClick={() => setSportModal(false)}>Cancelar</button>
              <button type="submit" className="primary">Registrar solicitação</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

// ============================================================
// 3. Parceiros e Patrocinadores (Cotas + Toggle Portal + Preview)
// ============================================================
const TIER_CLASS: Record<Parceiro["cota"], string> = {
  Master: "tier-master",
  Ouro: "tier-ouro",
  Prata: "tier-prata",
  Bronze: "tier-bronze",
  Apoio: "tier-apoio",
};

export function ParceirosView({
  db,
  selectedEntity,
  actorName,
  setDb,
  notify,
  portalMode = false,
  onNavigate,
}: SharedProps & { portalMode?: boolean; onNavigate?: (p: PageId) => void }) {
  const [tierFilter, setTierFilter] = useState("");
  const [draft, setDraft] = useState<Parceiro | null>(null);
  const [editing, setEditing] = useState(false);
  const [gerarReceita, setGerarReceita] = useState(false);

  const scoped = useMemo(
    () =>
      db.parceiros
        .filter((p) => !selectedEntity || !p.entidadeId || p.entidadeId === selectedEntity)
        .sort((a, b) => a.ordemPortal - b.ordemPortal),
    [db.parceiros, selectedEntity]
  );

  const list = scoped.filter((p) => !tierFilter || p.cota === tierFilter);
  const published = scoped.filter((p) => p.exibirNoPortal);
  const spotlights = scoped.filter((p) => p.destaquePortal && p.exibirNoPortal);
  const totalRevenue = scoped.filter((p) => p.situacao === "Ativo").reduce((s, p) => s + (p.valorCota || 0), 0);

  function toggleFlag(id: string, key: "exibirNoPortal" | "destaquePortal") {
    setDb((prev) => ({
      ...prev,
      parceiros: prev.parceiros.map((p) => (p.id === id ? { ...p, [key]: !p[key] } : p)),
      historico: addAudit(prev, {
        usuario: actorName,
        modulo: portalMode ? "Portal · Parceiros" : "Parceiros e patrocinadores",
        acao: "Edição",
        resumo: `Atualizada exibição no portal para ${prev.parceiros.find((x) => x.id === id)?.nome || ""}.`,
      }),
    }));
    notify("Configuração de exibição atualizada.");
  }

  function moveOrder(id: string, dir: -1 | 1) {
    setDb((prev) => {
      const sorted = [...prev.parceiros].sort((a, b) => a.ordemPortal - b.ordemPortal);
      const idx = sorted.findIndex((p) => p.id === id);
      const swapIdx = idx + dir;
      if (idx < 0 || swapIdx < 0 || swapIdx >= sorted.length) return prev;
      const tmp = sorted[idx].ordemPortal;
      sorted[idx] = { ...sorted[idx], ordemPortal: sorted[swapIdx].ordemPortal };
      sorted[swapIdx] = { ...sorted[swapIdx], ordemPortal: tmp };
      return { ...prev, parceiros: sorted };
    });
  }

  function save(e: FormEvent) {
    e.preventDefault();
    if (!draft || !draft.nome.trim()) return;
    setDb((prev) => {
      const shouldBill = !editing && gerarReceita && (draft.valorCota || 0) > 0 && draft.entidadeId;
      return {
        ...prev,
        parceiros: editing
          ? prev.parceiros.map((p) => (p.id === draft.id ? draft : p))
          : [draft, ...prev.parceiros],
        lancamentos: shouldBill
          ? [
              {
                id: uid("fin"),
                descricao: `Patrocínio Cota ${draft.cota} · ${draft.nome}`,
                entidadeId: draft.entidadeId,
                natureza: "Receita",
                categoria: "Patrocínio",
                centroCusto: "Comercial",
                origem: "Patrocínio",
                formaPagamento: "Transferência",
                dataVencimento: draft.inicioContrato || todayIso(),
                valor: draft.valorCota || 0,
                situacao: "Pendente",
              },
              ...prev.lancamentos,
            ]
          : prev.lancamentos,
        historico: addAudit(prev, {
          usuario: actorName,
          entidadeId: draft.entidadeId || undefined,
          modulo: "Parceiros e patrocinadores",
          acao: editing ? "Edição" : "Criação",
          resumo: `${editing ? "Atualizado" : "Cadastrado"} parceiro ${draft.nome} (${draft.cota}).`,
        }),
      };
    });
    setDraft(null);
    notify("Parceiro salvo no cadastro unificado.");
  }

  return (
    <div className="page-stack">
      <div className="inst-banner">
        <div className="inst-banner-copy">
          <div className="eyebrow blue">{portalMode ? "GESTÃO DO PORTAL · CURADORIA" : "GESTÃO INSTITUCIONAL · COMERCIAL"}</div>
          <h1>{portalMode ? "Parceiros no portal" : "Parceiros e patrocinadores"}</h1>
          <p>
            {portalMode
              ? "Gerencie ordem, visibilidade e destaques públicos — sincronizado diretamente com o cadastro único institucional."
              : "Cadastro único de patrocinadores, cotas contratuais e publicação instantânea no portal."}
          </p>
        </div>
        {portalMode ? (
          <button type="button" className="secondary" onClick={() => onNavigate?.("parceiros")}>
            Gerir contratos em Institucional →
          </button>
        ) : (
          <button
            type="button"
            className="primary"
            onClick={() => {
              setEditing(false);
              setGerarReceita(false);
              setDraft({
                id: uid("prc"),
                nome: "",
                entidadeId: selectedEntity || "",
                tipo: "Patrocinador",
                cota: "Prata",
                contato: "",
                email: "",
                site: "",
                valorCota: 0,
                inicioContrato: todayIso(),
                exibirNoPortal: true,
                destaquePortal: false,
                ordemPortal: db.parceiros.length + 1,
                situacao: "Ativo",
              });
            }}
          >
            <Icon name="plus" size={16} /> Novo parceiro
          </button>
        )}
      </div>

      <div className="stats-grid">
        <div className="stat static">
          <span className="stat-icon"><Icon name="handshake" size={18} /></span>
          <span className="stat-label">Parceiros cadastrados</span>
          <strong>{scoped.length}</strong>
          <small>{scoped.filter((p) => p.situacao === "Ativo").length} contratos ativos</small>
        </div>
        <div className="stat static">
          <span className="stat-icon green"><Icon name="wallet" size={18} /></span>
          <span className="stat-label">Receita de cotas</span>
          <strong>{money(totalRevenue)}</strong>
          <small>Contratos vigentes</small>
        </div>
        <div className="stat static">
          <span className="stat-icon"><Icon name="eye" size={18} /></span>
          <span className="stat-label">Visíveis no portal</span>
          <strong>{published.length}</strong>
          <small>Sincronizados automaticamente</small>
        </div>
        <div className="stat static">
          <span className="stat-icon amber"><Icon name="star" size={18} /></span>
          <span className="stat-label">Em destaque na capa</span>
          <strong>{spotlights.length}</strong>
          <small>Posição prioritária</small>
        </div>
      </div>

      {portalMode && published.length > 0 && (
        <section className="portal-preview">
          <div className="eyebrow blue">PRÉVIA AO VIVO NO PORTAL PÚBLICO</div>
          <div className="portal-logos-strip">
            {published.map((p) => (
              <div key={p.id} className={p.destaquePortal ? "portal-logo-card spotlight" : "portal-logo-card"}>
                <span className={`tier-badge ${TIER_CLASS[p.cota]}`}>{p.cota}</span>
                <strong>{p.nome}</strong>
                <small>{p.destaquePortal ? "★ Destaque" : `Ordem #${p.ordemPortal}`}</small>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="pill-filters">
        {["", "Master", "Ouro", "Prata", "Bronze", "Apoio"].map((t) => (
          <button key={t || "todos"} type="button" className={tierFilter === t ? "pill-filter active" : "pill-filter"} onClick={() => setTierFilter(t)}>
            {t || "Todas as cotas"}
          </button>
        ))}
      </div>

      {list.length ? (
        <div className="modern-grid">
          {list.map((p) => (
            <article className="modern-card" key={p.id}>
              <div className="modern-card-body">
                <div className="mc-head">
                  <div className={`crest-square ${TIER_CLASS[p.cota]}`}>
                    {p.nome.slice(0, 2).toUpperCase()}
                  </div>
                  <div className="mc-title">
                    <strong>{p.nome}</strong>
                    <span className="muted-sm">{p.tipo} · {getEntityName(db, p.entidadeId)}</span>
                  </div>
                  <span className={`tier-badge ${TIER_CLASS[p.cota]}`}>{p.cota}</span>
                </div>

                <div className="mc-metrics-2">
                  <div><strong>{p.valorCota ? money(p.valorCota) : "Permuta"}</strong><span>Valor cota</span></div>
                  <div><strong>#{p.ordemPortal}</strong><span>Ordem portal</span></div>
                  <div><strong>{p.fimContrato ? formatDate(p.fimContrato) : "Vigência aberta"}</strong><span>Término</span></div>
                </div>

                <div className="portal-toggles">
                  <label className="switch-row">
                    <span>Exibir no portal</span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={p.exibirNoPortal}
                      className={p.exibirNoPortal ? "toggle-switch on" : "toggle-switch"}
                      onClick={() => toggleFlag(p.id, "exibirNoPortal")}
                    >
                      <span />
                    </button>
                  </label>
                  <button
                    type="button"
                    className={p.destaquePortal ? "star-btn active" : "star-btn"}
                    onClick={() => toggleFlag(p.id, "destaquePortal")}
                  >
                    ★ {p.destaquePortal ? "Destaque" : "Destacar"}
                  </button>
                </div>

                <div className="mc-foot">
                  <span className={`status-dot-pill tone-${statusTone(p.situacao)}`}>
                    <i /> {p.situacao}
                  </span>
                  <div className="row-actions">
                    <button type="button" className="icon-btn" onClick={() => moveOrder(p.id, -1)} aria-label="Subir ordem">↑</button>
                    <button type="button" className="icon-btn" onClick={() => moveOrder(p.id, 1)} aria-label="Descer ordem">↓</button>
                    {!portalMode && (
                      <button type="button" className="icon-btn" onClick={() => { setEditing(true); setDraft({ ...p }); }} aria-label="Editar">
                        <Icon name="edit" size={15} />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <section className="list-panel">
          <EmptyState icon="handshake" title="Nenhum parceiro encontrado" description="Cadastre patrocinadores e parceiros no módulo institucional." />
        </section>
      )}

      {draft && (
        <Modal eyebrow="Cadastro unificado" title={editing ? "Editar parceiro" : "Novo parceiro"} onClose={() => setDraft(null)}>
          <form onSubmit={save}>
            <div className="fields-grid">
              <div className="field field-full">
                <label>Nome / Razão social *</label>
                <input required value={draft.nome} onChange={(e) => setDraft({ ...draft, nome: e.target.value })} />
              </div>
              <div className="field">
                <label>Entidade (vazio = Global)</label>
                <select value={draft.entidadeId} onChange={(e) => setDraft({ ...draft, entidadeId: e.target.value })}>
                  <option value="">Plataforma (Global)</option>
                  {db.entidades.map((ent) => <option key={ent.id} value={ent.id}>{ent.sigla} · {ent.nome}</option>)}
                </select>
              </div>
              <div className="field">
                <label>Tipo</label>
                <select value={draft.tipo} onChange={(e) => setDraft({ ...draft, tipo: e.target.value as Parceiro["tipo"] })}>
                  {["Patrocinador", "Parceiro institucional", "Apoiador", "Fornecedor"].map((t) => <option key={t}>{t}</option>)}
                </select>
              </div>
              <div className="field">
                <label>Cota</label>
                <select value={draft.cota} onChange={(e) => setDraft({ ...draft, cota: e.target.value as Parceiro["cota"] })}>
                  {["Master", "Ouro", "Prata", "Bronze", "Apoio"].map((c) => <option key={c}>{c}</option>)}
                </select>
              </div>
              <div className="field">
                <label>Valor da cota (R$)</label>
                <input type="number" min={0} step="0.01" value={draft.valorCota || 0} onChange={(e) => setDraft({ ...draft, valorCota: Number(e.target.value) })} />
              </div>
              <div className="field">
                <label>Contato</label>
                <input value={draft.contato} onChange={(e) => setDraft({ ...draft, contato: e.target.value })} />
              </div>
              <div className="field">
                <label>E-mail</label>
                <input type="email" value={draft.email} onChange={(e) => setDraft({ ...draft, email: e.target.value })} />
              </div>
              <div className="field">
                <label>Início contrato</label>
                <input type="date" value={draft.inicioContrato} onChange={(e) => setDraft({ ...draft, inicioContrato: e.target.value })} />
              </div>
              <div className="field">
                <label>Fim contrato</label>
                <input type="date" value={draft.fimContrato || ""} onChange={(e) => setDraft({ ...draft, fimContrato: e.target.value })} />
              </div>
              <div className="field">
                <label>Ordem no portal</label>
                <input type="number" min={1} value={draft.ordemPortal} onChange={(e) => setDraft({ ...draft, ordemPortal: Number(e.target.value) || 1 })} />
              </div>
              <div className="field">
                <label>Situação</label>
                <select value={draft.situacao} onChange={(e) => setDraft({ ...draft, situacao: e.target.value as Parceiro["situacao"] })}>
                  {["Ativo", "Negociação", "Encerrado"].map((s) => <option key={s}>{s}</option>)}
                </select>
              </div>
              <div className="field">
                <label className="checkbox-line">
                  <input type="checkbox" checked={draft.exibirNoPortal} onChange={(e) => setDraft({ ...draft, exibirNoPortal: e.target.checked })} />
                  <span>Exibir no portal</span>
                </label>
              </div>
              <div className="field">
                <label className="checkbox-line">
                  <input type="checkbox" checked={draft.destaquePortal} onChange={(e) => setDraft({ ...draft, destaquePortal: e.target.checked })} />
                  <span>Destaque na capa</span>
                </label>
              </div>
              {!editing && draft.entidadeId && (
                <div className="field field-full">
                  <label className="checkbox-line">
                    <input type="checkbox" checked={gerarReceita} onChange={(e) => setGerarReceita(e.target.checked)} />
                    <span>Gerar lançamento de receita em Contas a receber automaticamente</span>
                  </label>
                </div>
              )}
            </div>
            <div className="dialog-actions">
              <button type="button" className="secondary" onClick={() => setDraft(null)}>Cancelar</button>
              <button type="submit" className="primary">Salvar parceiro</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
