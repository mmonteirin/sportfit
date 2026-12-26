import { useMemo, useState, type FormEvent } from "react";
import {
  addAudit,
  exportCsv,
  formatDate,
  getEntityName,
  getSportName,
  statusTone,
  todayIso,
  uid,
} from "../domain";
import type { Clube, Database, Dirigente, PageId } from "../types";
import { Icon } from "./Icons";
import { Badge, EmptyState, Modal } from "./Modal";

interface SharedProps {
  db: Database;
  selectedEntity: string;
  actorName: string;
  setDb: (updater: (prev: Database) => Database) => void;
  notify: (msg: string) => void;
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function mandateProgress(start?: string, end?: string): { pct: number; daysLeft: number | null; state: "ok" | "soon" | "expired" | "indeterminate" } {
  if (!start || !end) return { pct: 0, daysLeft: null, state: "indeterminate" };
  const s = new Date(start + "T00:00:00").getTime();
  const e = new Date(end + "T00:00:00").getTime();
  const now = Date.now();
  if (!Number.isFinite(s) || !Number.isFinite(e) || e <= s) {
    return { pct: 0, daysLeft: null, state: "indeterminate" };
  }
  const pct = Math.max(0, Math.min(100, Math.round(((now - s) / (e - s)) * 100)));
  const daysLeft = Math.ceil((e - now) / 86400000);
  if (daysLeft < 0) return { pct: 100, daysLeft, state: "expired" };
  if (daysLeft <= 90) return { pct, daysLeft, state: "soon" };
  return { pct, daysLeft, state: "ok" };
}

// ============================================================
// Dirigentes e responsáveis (Diretório executivo + mandatos)
// ============================================================
export function DirigentesView({ db, selectedEntity, actorName, setDb, notify }: SharedProps) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [viewMode, setViewMode] = useState<"cards" | "table">("cards");
  const [draft, setDraft] = useState<Dirigente | null>(null);
  const [editing, setEditing] = useState(false);

  const scoped = useMemo(
    () => db.dirigentes.filter((d) => !selectedEntity || d.entidadeId === selectedEntity),
    [db.dirigentes, selectedEntity]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLocaleLowerCase("pt-BR");
    return scoped.filter((d) => {
      if (statusFilter && d.situacao !== statusFilter) return false;
      if (!q) return true;
      return (
        d.nome.toLocaleLowerCase("pt-BR").includes(q) ||
        d.cargo.toLocaleLowerCase("pt-BR").includes(q) ||
        d.email.toLocaleLowerCase("pt-BR").includes(q) ||
        getEntityName(db, d.entidadeId).toLocaleLowerCase("pt-BR").includes(q)
      );
    });
  }, [scoped, statusFilter, search, db]);

  const activeCount = scoped.filter((d) => d.situacao === "Ativo").length;
  const expiringCount = scoped.filter((d) => {
    const m = mandateProgress(d.inicioMandato, d.fimMandato);
    return d.situacao === "Ativo" && (m.state === "soon" || m.state === "expired");
  }).length;
  const coveredEntities = new Set(scoped.filter((d) => d.situacao === "Ativo").map((d) => d.entidadeId)).size;

  function openNew() {
    setEditing(false);
    setDraft({
      id: uid("dir"),
      nome: "",
      entidadeId: selectedEntity || db.entidades[0]?.id || "",
      cargo: "",
      email: "",
      telefone: "",
      inicioMandato: todayIso(),
      fimMandato: "",
      situacao: "Ativo",
    });
  }

  function save(e: FormEvent) {
    e.preventDefault();
    if (!draft || !draft.nome.trim() || !draft.entidadeId) return;
    setDb((prev) => ({
      ...prev,
      dirigentes: editing
        ? prev.dirigentes.map((d) => (d.id === draft.id ? draft : d))
        : [draft, ...prev.dirigentes],
      historico: addAudit(prev, {
        usuario: actorName,
        entidadeId: draft.entidadeId,
        modulo: "Dirigentes e responsáveis",
        acao: editing ? "Edição" : "Criação",
        resumo: `${editing ? "Atualizado" : "Cadastrado"} dirigente ${draft.nome} (${draft.cargo}).`,
      }),
    }));
    setDraft(null);
    notify("Dirigente salvo com sucesso.");
  }

  function toggleStatus(dir: Dirigente) {
    const next: Dirigente["situacao"] = dir.situacao === "Ativo" ? "Inativo" : "Ativo";
    setDb((prev) => ({
      ...prev,
      dirigentes: prev.dirigentes.map((d) => (d.id === dir.id ? { ...d, situacao: next } : d)),
      historico: addAudit(prev, {
        usuario: actorName,
        entidadeId: dir.entidadeId,
        modulo: "Dirigentes e responsáveis",
        acao: "Edição",
        resumo: `Situação de ${dir.nome} alterada para ${next}.`,
      }),
    }));
    notify(`Status de ${dir.nome} atualizado para ${next}.`);
  }

  function remove(dir: Dirigente) {
    if (!window.confirm(`Remover "${dir.nome}" da diretoria?`)) return;
    setDb((prev) => ({
      ...prev,
      dirigentes: prev.dirigentes.filter((d) => d.id !== dir.id),
      historico: addAudit(prev, {
        usuario: actorName,
        entidadeId: dir.entidadeId,
        modulo: "Dirigentes e responsáveis",
        acao: "Exclusão",
        resumo: `Removido dirigente ${dir.nome}.`,
      }),
    }));
    notify("Dirigente removido.");
  }

  return (
    <div className="page-stack">
      <div className="inst-banner">
        <div className="inst-banner-copy">
          <div className="eyebrow blue">GESTÃO INSTITUCIONAL · GOVERNANÇA</div>
          <h1>Dirigentes e responsáveis</h1>
          <p>Diretoria executiva, representantes legais e acompanhamento visual da vigência dos mandatos por entidade.</p>
        </div>
        <div className="row-actions">
          <button
            type="button"
            className="secondary"
            onClick={() =>
              exportCsv(
                "sportfit-dirigentes.csv",
                ["Nome", "Cargo", "Entidade", "E-mail", "Telefone", "Início Mandato", "Fim Mandato", "Situação"],
                filtered.map((d) => [
                  d.nome,
                  d.cargo,
                  getEntityName(db, d.entidadeId),
                  d.email,
                  d.telefone,
                  formatDate(d.inicioMandato),
                  formatDate(d.fimMandato),
                  d.situacao,
                ])
              )
            }
          >
            <Icon name="download" size={16} /> Exportar
          </button>
          <button type="button" className="primary" onClick={openNew}>
            <Icon name="plus" size={16} /> Novo dirigente
          </button>
        </div>
      </div>

      <div className="stats-grid">
        <div className="stat static">
          <span className="stat-icon"><Icon name="briefcase" size={18} /></span>
          <span className="stat-label">Total cadastrado</span>
          <strong>{scoped.length}</strong>
          <small>Na visão atual</small>
        </div>
        <div className="stat static">
          <span className="stat-icon green"><Icon name="check" size={18} /></span>
          <span className="stat-label">Mandatos ativos</span>
          <strong>{activeCount}</strong>
          <small>{scoped.length ? Math.round((activeCount / scoped.length) * 100) : 0}% da diretoria</small>
        </div>
        <div className="stat static">
          <span className="stat-icon amber"><Icon name="clock" size={18} /></span>
          <span className="stat-label">Vencendo / expirados</span>
          <strong>{expiringCount}</strong>
          <small>Próximos 90 dias</small>
        </div>
        <div className="stat static">
          <span className="stat-icon"><Icon name="building" size={18} /></span>
          <span className="stat-label">Entidades cobertas</span>
          <strong>{coveredEntities}</strong>
          <small>Com responsável ativo</small>
        </div>
      </div>

      <section className="list-panel">
        <div className="list-toolbar">
          <div className="toolbar-left">
            <div className="pill-filters">
              {["", "Ativo", "Afastado", "Inativo"].map((s) => (
                <button
                  key={s || "todos"}
                  type="button"
                  className={statusFilter === s ? "pill-filter active" : "pill-filter"}
                  onClick={() => setStatusFilter(s)}
                >
                  {s || "Todos"}
                </button>
              ))}
            </div>
          </div>
          <div className="toolbar-left">
            <label className="search">
              <Icon name="search" size={15} />
              <input placeholder="Buscar dirigente, cargo..." value={search} onChange={(e) => setSearch(e.target.value)} />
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

        {filtered.length ? (
          viewMode === "cards" ? (
            <div className="modern-grid">
              {filtered.map((d) => {
                const ent = db.entidades.find((e) => e.id === d.entidadeId);
                const mand = mandateProgress(d.inicioMandato, d.fimMandato);
                const color = ent?.corTema || "#005be8";
                return (
                  <article className="modern-card" key={d.id}>
                    <div className="card-accent" style={{ background: color }} />
                    <div className="modern-card-body">
                      <div className="mc-head">
                        <div className="avatar-circle" style={{ background: `${color}18`, color }}>
                          {initials(d.nome)}
                        </div>
                        <div className="mc-title">
                          <strong>{d.nome}</strong>
                          <span className="role-tag">{d.cargo || "Cargo não definido"}</span>
                        </div>
                        <span className={`status-dot-pill tone-${statusTone(d.situacao)}`}>
                          <i /> {d.situacao}
                        </span>
                      </div>

                      <div className="mc-entity-chip">
                        <span className="mini-dot" style={{ background: color }} />
                        <span>{ent ? `${ent.sigla} · ${ent.nome}` : "Sem entidade"}</span>
                      </div>

                      <div className="mc-contacts">
                        {d.email ? (
                          <a href={`mailto:${d.email}`} className="contact-link">{d.email}</a>
                        ) : (
                          <span className="muted-sm">Sem e-mail</span>
                        )}
                        {d.telefone && <span className="muted-sm">{d.telefone}</span>}
                      </div>

                      <div className="mandate-box">
                        <div className="mandate-meta">
                          <span>Mandato: {formatDate(d.inicioMandato)} → {d.fimMandato ? formatDate(d.fimMandato) : "Indeterminado"}</span>
                          {mand.state === "expired" && <Badge label="Expirado" tone="red" />}
                          {mand.state === "soon" && <Badge label={`${mand.daysLeft}d restantes`} tone="amber" />}
                          {mand.state === "ok" && <span className="muted-sm">{mand.pct}% decorrido</span>}
                        </div>
                        {mand.state !== "indeterminate" && (
                          <div className="progress-track full">
                            <div
                              className={`progress-fill ${mand.state === "expired" ? "fill-red" : mand.state === "soon" ? "fill-amber" : ""}`}
                              style={{ width: `${mand.pct}%` }}
                            />
                          </div>
                        )}
                      </div>

                      <div className="mc-foot">
                        <button type="button" className="secondary sm" onClick={() => toggleStatus(d)}>
                          {d.situacao === "Ativo" ? "Inativar" : "Ativar"}
                        </button>
                        <div className="row-actions">
                          <button
                            type="button"
                            className="icon-btn"
                            onClick={() => {
                              setEditing(true);
                              setDraft({ ...d });
                            }}
                            aria-label="Editar"
                          >
                            <Icon name="edit" size={15} />
                          </button>
                          <button type="button" className="icon-btn danger" onClick={() => remove(d)} aria-label="Remover">
                            <Icon name="trash" size={15} />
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
                    <th>Dirigente</th>
                    <th>Cargo</th>
                    <th>Entidade</th>
                    <th>Contato</th>
                    <th>Vigência do mandato</th>
                    <th>Situação</th>
                    <th className="center">Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((d) => {
                    const ent = db.entidades.find((e) => e.id === d.entidadeId);
                    const mand = mandateProgress(d.inicioMandato, d.fimMandato);
                    return (
                      <tr key={d.id}>
                        <td>
                          <div className="table-person">
                            <span className="avatar-xs" style={{ background: `${ent?.corTema || "#005be8"}1a`, color: ent?.corTema || "#005be8" }}>
                              {initials(d.nome)}
                            </span>
                            <strong>{d.nome}</strong>
                          </div>
                        </td>
                        <td>{d.cargo}</td>
                        <td>{ent ? `${ent.sigla} · ${ent.nome}` : "—"}</td>
                        <td>
                          <div>{d.email || "—"}</div>
                          <div className="muted-sm">{d.telefone}</div>
                        </td>
                        <td>
                          <div>{formatDate(d.inicioMandato)} → {d.fimMandato ? formatDate(d.fimMandato) : "—"}</div>
                          {mand.state === "soon" && <Badge label={`Vence em ${mand.daysLeft}d`} tone="amber" />}
                          {mand.state === "expired" && <Badge label="Expirado" tone="red" />}
                        </td>
                        <td><Badge label={d.situacao} tone={statusTone(d.situacao)} /></td>
                        <td className="center">
                          <div className="row-actions" style={{ justifyContent: "center" }}>
                            <button type="button" className="icon-btn" onClick={() => { setEditing(true); setDraft({ ...d }); }} aria-label="Editar">
                              <Icon name="edit" size={14} />
                            </button>
                            <button type="button" className="icon-btn danger" onClick={() => remove(d)} aria-label="Remover">
                              <Icon name="trash" size={14} />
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
          <EmptyState
            icon="briefcase"
            title="Nenhum dirigente encontrado"
            description="Cadastre presidentes, diretores técnicos e responsáveis legais para acompanhar os mandatos."
            action={<button type="button" className="secondary" onClick={openNew}><Icon name="plus" size={15} /> Cadastrar dirigente</button>}
          />
        )}
      </section>

      {draft && (
        <Modal eyebrow="Dirigentes e responsáveis" title={editing ? "Editar dirigente" : "Novo dirigente"} onClose={() => setDraft(null)}>
          <form onSubmit={save}>
            <div className="fields-grid">
              <div className="field field-full">
                <label>Nome completo *</label>
                <input required value={draft.nome} onChange={(e) => setDraft({ ...draft, nome: e.target.value })} />
              </div>
              <div className="field">
                <label>Entidade *</label>
                <select required value={draft.entidadeId} onChange={(e) => setDraft({ ...draft, entidadeId: e.target.value })}>
                  <option value="">Selecione...</option>
                  {db.entidades.map((ent) => <option key={ent.id} value={ent.id}>{ent.sigla} · {ent.nome}</option>)}
                </select>
              </div>
              <div className="field">
                <label>Cargo *</label>
                <input required placeholder="Ex: Presidente, Diretor Técnico" value={draft.cargo} onChange={(e) => setDraft({ ...draft, cargo: e.target.value })} />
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
                <label>Início do mandato</label>
                <input type="date" value={draft.inicioMandato} onChange={(e) => setDraft({ ...draft, inicioMandato: e.target.value })} />
              </div>
              <div className="field">
                <label>Fim do mandato</label>
                <input type="date" value={draft.fimMandato || ""} onChange={(e) => setDraft({ ...draft, fimMandato: e.target.value })} />
              </div>
              <div className="field field-full">
                <label>Situação</label>
                <select value={draft.situacao} onChange={(e) => setDraft({ ...draft, situacao: e.target.value as Dirigente["situacao"] })}>
                  {["Ativo", "Afastado", "Inativo"].map((s) => <option key={s}>{s}</option>)}
                </select>
              </div>
            </div>
            <div className="dialog-actions">
              <button type="button" className="secondary" onClick={() => setDraft(null)}>Cancelar</button>
              <button type="submit" className="primary">Salvar dirigente</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

// ============================================================
// Clubes e Associações (Cadastro institucional independente)
// ============================================================
export function ClubesView({
  db,
  selectedEntity,
  actorName,
  setDb,
  notify,
  onNavigate,
}: SharedProps & { onNavigate: (page: PageId) => void }) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [viewMode, setViewMode] = useState<"cards" | "table">("cards");
  const [draft, setDraft] = useState<Clube | null>(null);
  const [editing, setEditing] = useState(false);
  const [inspect, setInspect] = useState<Clube | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLocaleLowerCase("pt-BR");
    return db.clubes.filter((c) => {
      if (selectedEntity) {
        const linked = db.filiacoes.some((f) => f.clubeId === c.id && f.entidadeId === selectedEntity);
        if (!linked) return false;
      }
      if (statusFilter && c.situacao !== statusFilter) return false;
      if (!q) return true;
      return (
        c.nome.toLocaleLowerCase("pt-BR").includes(q) ||
        c.sigla.toLocaleLowerCase("pt-BR").includes(q) ||
        c.cidade.toLocaleLowerCase("pt-BR").includes(q) ||
        c.responsavel.toLocaleLowerCase("pt-BR").includes(q)
      );
    });
  }, [db.clubes, db.filiacoes, selectedEntity, statusFilter, search]);

  const totalActive = filtered.filter((c) => c.situacao === "Ativo").length;
  const totalPending = filtered.filter((c) => c.situacao === "Pendente").length;
  const totalAthletesLinked = new Set(
    db.vinculosAtleta
      .filter((v) => v.situacao === "Ativo" && filtered.some((c) => c.id === v.clubeId))
      .map((v) => v.atletaId)
  ).size;

  function openNew() {
    setEditing(false);
    setDraft({
      id: uid("clb"),
      nome: "",
      sigla: "",
      documento: "",
      cidade: "",
      estado: "",
      responsavel: "",
      email: "",
      telefone: "",
      situacao: "Ativo",
    });
  }

  function save(e: FormEvent) {
    e.preventDefault();
    if (!draft || !draft.nome.trim()) return;
    setDb((prev) => ({
      ...prev,
      clubes: editing
        ? prev.clubes.map((c) => (c.id === draft.id ? draft : c))
        : [draft, ...prev.clubes],
      historico: addAudit(prev, {
        usuario: actorName,
        modulo: "Clubes e Associações",
        acao: editing ? "Edição" : "Criação",
        resumo: `${editing ? "Atualizado" : "Cadastrado"} clube ${draft.nome}.`,
      }),
    }));
    setDraft(null);
    notify("Clube salvo com sucesso.");
  }

  function remove(club: Clube) {
    if (!window.confirm(`Remover "${club.nome}"?`)) return;
    setDb((prev) => ({
      ...prev,
      clubes: prev.clubes.filter((c) => c.id !== club.id),
      historico: addAudit(prev, {
        usuario: actorName,
        modulo: "Clubes e Associações",
        acao: "Exclusão",
        resumo: `Removido clube ${club.nome}.`,
      }),
    }));
    notify("Clube removido.");
  }

  return (
    <div className="page-stack">
      <div className="inst-banner">
        <div className="inst-banner-copy">
          <div className="eyebrow blue">GESTÃO INSTITUCIONAL · REDE</div>
          <h1>Clubes e Associações</h1>
          <p>Cadastro independente de clubes — cada clube pode se filiar a uma ou várias entidades em Filiações e vínculos.</p>
        </div>
        <div className="row-actions">
          <button
            type="button"
            className="secondary"
            onClick={() =>
              exportCsv(
                "sportfit-clubes.csv",
                ["Nome", "Sigla", "CNPJ", "Cidade", "UF", "Responsável", "E-mail", "Telefone", "Situação"],
                filtered.map((c) => [c.nome, c.sigla, c.documento, c.cidade, c.estado, c.responsavel, c.email, c.telefone, c.situacao])
              )
            }
          >
            <Icon name="download" size={16} /> Exportar
          </button>
          <button type="button" className="primary" onClick={openNew}>
            <Icon name="plus" size={16} /> Novo clube
          </button>
        </div>
      </div>

      <div className="stats-grid">
        <div className="stat static">
          <span className="stat-icon"><Icon name="users" size={18} /></span>
          <span className="stat-label">Clubes listados</span>
          <strong>{filtered.length}</strong>
          <small>{selectedEntity ? "Filiações na entidade" : "Total na plataforma"}</small>
        </div>
        <div className="stat static">
          <span className="stat-icon green"><Icon name="check" size={18} /></span>
          <span className="stat-label">Ativos</span>
          <strong>{totalActive}</strong>
          <small>Prontos para competir</small>
        </div>
        <div className="stat static">
          <span className="stat-icon amber"><Icon name="clock" size={18} /></span>
          <span className="stat-label">Aguardando validação</span>
          <strong>{totalPending}</strong>
          <small>Cadastro pendente</small>
        </div>
        <div className="stat static">
          <span className="stat-icon"><Icon name="person" size={18} /></span>
          <span className="stat-label">Atletas vinculados</span>
          <strong>{totalAthletesLinked}</strong>
          <small>Com vínculo ativo</small>
        </div>
      </div>

      <section className="list-panel">
        <div className="list-toolbar">
          <div className="pill-filters">
            {["", "Ativo", "Pendente", "Inativo"].map((s) => (
              <button
                key={s || "todos"}
                type="button"
                className={statusFilter === s ? "pill-filter active" : "pill-filter"}
                onClick={() => setStatusFilter(s)}
              >
                {s || "Todos"}
              </button>
            ))}
          </div>
          <div className="toolbar-left">
            <label className="search">
              <Icon name="search" size={15} />
              <input placeholder="Buscar clube, cidade, sigla..." value={search} onChange={(e) => setSearch(e.target.value)} />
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

        {filtered.length ? (
          viewMode === "cards" ? (
            <div className="modern-grid">
              {filtered.map((c) => {
                const affs = db.filiacoes.filter((f) => f.clubeId === c.id);
                const athletes = db.vinculosAtleta.filter((v) => v.clubeId === c.id && v.situacao === "Ativo").length;
                const teams = db.equipes.filter((eq) => eq.clubeId === c.id).length;
                return (
                  <article className="modern-card" key={c.id}>
                    <div className="modern-card-body">
                      <div className="mc-head">
                        <div className="crest-square">{(c.sigla || initials(c.nome)).slice(0, 4)}</div>
                        <div className="mc-title">
                          <strong>{c.nome}</strong>
                          <span className="muted-sm">{c.cidade}/{c.estado} · {c.documento || "Sem CNPJ"}</span>
                        </div>
                        <span className={`status-dot-pill tone-${statusTone(c.situacao)}`}>
                          <i /> {c.situacao}
                        </span>
                      </div>

                      <div className="mc-metrics-2">
                        <div><strong>{athletes}</strong><span>Atletas ativos</span></div>
                        <div><strong>{teams}</strong><span>Equipes</span></div>
                        <div><strong>{affs.filter((f) => f.situacao === "Ativo").length}</strong><span>Filiações</span></div>
                      </div>

                      <div className="chip-row">
                        {affs.length ? (
                          affs.map((f) => {
                            const ent = db.entidades.find((e) => e.id === f.entidadeId);
                            return (
                              <Badge
                                key={f.id}
                                label={`${ent?.sigla || "ENT"} · ${f.situacao}`}
                                tone={statusTone(f.situacao)}
                              />
                            );
                          })
                        ) : (
                          <span className="muted-sm">Sem filiação registrada ainda</span>
                        )}
                      </div>

                      <div className="mc-contacts">
                        <span className="muted-sm"><strong>Resp.:</strong> {c.responsavel || "—"}</span>
                        {c.email && <a href={`mailto:${c.email}`} className="contact-link">{c.email}</a>}
                      </div>

                      <div className="mc-foot">
                        <button type="button" className="secondary sm" onClick={() => setInspect(c)}>
                          Ver detalhes
                        </button>
                        <div className="row-actions">
                          <button type="button" className="icon-btn" onClick={() => { setEditing(true); setDraft({ ...c }); }} aria-label="Editar">
                            <Icon name="edit" size={15} />
                          </button>
                          <button type="button" className="icon-btn danger" onClick={() => remove(c)} aria-label="Remover">
                            <Icon name="trash" size={15} />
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
                    <th>Clube</th>
                    <th>Localidade</th>
                    <th>Responsável</th>
                    <th>Filiações</th>
                    <th className="num">Atletas</th>
                    <th className="num">Equipes</th>
                    <th>Situação</th>
                    <th className="center">Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((c) => {
                    const affs = db.filiacoes.filter((f) => f.clubeId === c.id);
                    const athletes = db.vinculosAtleta.filter((v) => v.clubeId === c.id && v.situacao === "Ativo").length;
                    const teams = db.equipes.filter((eq) => eq.clubeId === c.id).length;
                    return (
                      <tr key={c.id}>
                        <td>
                          <strong>{c.nome}</strong>
                          <div className="muted-sm">{c.sigla} · {c.documento || "—"}</div>
                        </td>
                        <td>{c.cidade}/{c.estado}</td>
                        <td>
                          <div>{c.responsavel || "—"}</div>
                          <div className="muted-sm">{c.email}</div>
                        </td>
                        <td>
                          <div className="chip-row">
                            {affs.map((f) => (
                              <Badge key={f.id} label={db.entidades.find((e) => e.id === f.entidadeId)?.sigla || "ENT"} tone={statusTone(f.situacao)} />
                            ))}
                          </div>
                        </td>
                        <td className="num">{athletes}</td>
                        <td className="num">{teams}</td>
                        <td><Badge label={c.situacao} tone={statusTone(c.situacao)} /></td>
                        <td className="center">
                          <div className="row-actions" style={{ justifyContent: "center" }}>
                            <button type="button" className="icon-btn" onClick={() => setInspect(c)} aria-label="Detalhes"><Icon name="eye" size={14} /></button>
                            <button type="button" className="icon-btn" onClick={() => { setEditing(true); setDraft({ ...c }); }} aria-label="Editar"><Icon name="edit" size={14} /></button>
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
          <EmptyState
            icon="users"
            title="Nenhum clube encontrado"
            description="Cadastre clubes e associações para gerenciar filiações, equipes e atletas."
            action={<button type="button" className="secondary" onClick={openNew}><Icon name="plus" size={15} /> Cadastrar clube</button>}
          />
        )}
      </section>

      {inspect && (
        <Modal wide eyebrow={`CLUBE INDEPENDENTE · ${inspect.sigla}`} title={inspect.nome} onClose={() => setInspect(null)}>
          <div className="detail-grid">
            <div><span className="muted">CNPJ</span><strong>{inspect.documento || "—"}</strong></div>
            <div><span className="muted">Local</span><strong>{inspect.cidade}/{inspect.estado}</strong></div>
            <div><span className="muted">Responsável</span><strong>{inspect.responsavel || "—"}</strong></div>
            <div><span className="muted">E-mail</span><strong>{inspect.email || "—"}</strong></div>
            <div><span className="muted">Telefone</span><strong>{inspect.telefone || "—"}</strong></div>
            <div><span className="muted">Situação</span><Badge label={inspect.situacao} tone={statusTone(inspect.situacao)} /></div>
          </div>

          <div className="detail-section">
            <div className="panel-head">
              <h3>Filiações institucionais</h3>
              <button type="button" className="secondary sm" onClick={() => { setInspect(null); onNavigate("filiacoes"); }}>
                Gerir filiações →
              </button>
            </div>
            <div className="compact-list">
              {db.filiacoes.filter((f) => f.clubeId === inspect.id).map((f) => (
                <div className="compact-row" key={f.id}>
                  <div className="compact-main">
                    <strong>{getEntityName(db, f.entidadeId)}</strong>
                    <span>Registro {f.numeroRegistro} · {formatDate(f.inicioVigencia)} até {formatDate(f.fimVigencia)}</span>
                  </div>
                  <Badge label={f.situacao} tone={statusTone(f.situacao)} />
                </div>
              ))}
              {db.filiacoes.filter((f) => f.clubeId === inspect.id).length === 0 && (
                <p className="muted">Nenhuma filiação registrada para este clube.</p>
              )}
            </div>
          </div>

          <div className="detail-section">
            <h3>Equipes e atletas ativos</h3>
            <div className="compact-list">
              {db.equipes.filter((eq) => eq.clubeId === inspect.id).map((eq) => (
                <div className="compact-row" key={eq.id}>
                  <div className="compact-main">
                    <strong>{eq.nome}</strong>
                    <span>{getSportName(db, eq.modalidadeId)} · Técnico: {eq.tecnico || "—"} · {eq.atletaIds.length} atletas</span>
                  </div>
                  <Badge label={eq.situacao} tone={statusTone(eq.situacao)} />
                </div>
              ))}
              {db.equipes.filter((eq) => eq.clubeId === inspect.id).length === 0 && (
                <p className="muted">Nenhuma equipe cadastrada neste clube.</p>
              )}
            </div>
          </div>
        </Modal>
      )}

      {draft && (
        <Modal eyebrow="Clubes e Associações" title={editing ? "Editar clube" : "Novo clube"} onClose={() => setDraft(null)}>
          <form onSubmit={save}>
            <div className="fields-grid">
              <div className="field field-full">
                <label>Nome do clube / associação *</label>
                <input required value={draft.nome} onChange={(e) => setDraft({ ...draft, nome: e.target.value })} />
              </div>
              <div className="field">
                <label>Sigla</label>
                <input value={draft.sigla} onChange={(e) => setDraft({ ...draft, sigla: e.target.value.toUpperCase() })} />
              </div>
              <div className="field">
                <label>CNPJ / Documento</label>
                <input value={draft.documento} onChange={(e) => setDraft({ ...draft, documento: e.target.value })} />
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
                <label>Responsável</label>
                <input value={draft.responsavel} onChange={(e) => setDraft({ ...draft, responsavel: e.target.value })} />
              </div>
              <div className="field">
                <label>Telefone</label>
                <input value={draft.telefone} onChange={(e) => setDraft({ ...draft, telefone: e.target.value })} />
              </div>
              <div className="field">
                <label>E-mail</label>
                <input type="email" value={draft.email} onChange={(e) => setDraft({ ...draft, email: e.target.value })} />
              </div>
              <div className="field">
                <label>Situação</label>
                <select value={draft.situacao} onChange={(e) => setDraft({ ...draft, situacao: e.target.value as Clube["situacao"] })}>
                  {["Ativo", "Pendente", "Inativo"].map((s) => <option key={s}>{s}</option>)}
                </select>
              </div>
            </div>
            <div className="dialog-actions">
              <button type="button" className="secondary" onClick={() => setDraft(null)}>Cancelar</button>
              <button type="submit" className="primary">Salvar clube</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
