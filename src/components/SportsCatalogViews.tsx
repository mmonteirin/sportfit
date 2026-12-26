import { useMemo, useState, type FormEvent } from "react";
import {
  addAudit,
  exportCsv,
  formatDate,
  getActiveAthleteLink,
  getAthleteName,
  getCategoryName,
  getClubName,
  getEntityName,
  getEventName,
  getSportName,
  money,
  normalizeDoc,
  statusTone,
  todayIso,
  uid,
} from "../domain";
import type { Atleta, Categoria, Database, Equipe, Modalidade, Prova } from "../types";
import { Icon } from "./Icons";
import { Badge, EmptyState, Modal } from "./Modal";

interface SharedProps {
  db: Database;
  selectedEntity: string;
  actorName: string;
  setDb: (updater: (prev: Database) => Database) => void;
  notify: (msg: string) => void;
}

const NATIONS = [
  { code: "BRA", name: "Federative Republic of Brazil" },
  { code: "CAN", name: "Canada" },
  { code: "FRA", name: "French Republic" },
  { code: "USA", name: "United States of America" },
  { code: "AUS", name: "Commonwealth of Australia" },
  { code: "GBR", name: "United Kingdom of Great Britain and Northern Ireland" },
  { code: "ARG", name: "Argentine Republic" },
  { code: "AQUA", name: "World Aquatics" },
  { code: "AIN", name: "Individual Neutral Athlete" },
];

const SPORT_GRADIENTS = [
  "linear-gradient(135deg, #0b224a 0%, #005be8 100%)",
  "linear-gradient(135deg, #072c2a 0%, #0d9488 100%)",
  "linear-gradient(135deg, #10264b 0%, #00a862 100%)",
  "linear-gradient(135deg, #1e1b4b 0%, #2563eb 100%)",
  "linear-gradient(135deg, #0c2c52 0%, #0284c7 100%)",
];

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  return parts.length === 1 ? parts[0].slice(0, 2).toUpperCase() : (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function calcAge(birth?: string): number | null {
  if (!birth) return null;
  const d = new Date(birth + "T00:00:00");
  if (Number.isNaN(d.getTime())) return null;
  const diff = Date.now() - d.getTime();
  return Math.floor(diff / (365.25 * 86400000));
}

// ============================================================
// 1. Modalidades (Catálogo visual + Habilitações por entidade)
// ============================================================
export function ModalidadesView({ db, selectedEntity, actorName, setDb, notify }: SharedProps) {
  const [tab, setTab] = useState<"catalogo" | "habilitacoes">("catalogo");
  const [search, setSearch] = useState("");
  const [draft, setDraft] = useState<Modalidade | null>(null);
  const [editing, setEditing] = useState(false);
  const [reqEnt, setReqEnt] = useState(selectedEntity);
  const [reqMod, setReqMod] = useState("");
  const [reqRules, setReqRules] = useState("");

  const links = db.vinculosModalidade.filter((v) => !selectedEntity || v.entidadeId === selectedEntity);
  const catalog = useMemo(() => {
    const q = search.trim().toLocaleLowerCase("pt-BR");
    return db.modalidades.filter(
      (m) => !q || m.nome.toLocaleLowerCase("pt-BR").includes(q) || m.codigo.toLocaleLowerCase("pt-BR").includes(q)
    );
  }, [db.modalidades, search]);

  const approvedLinks = links.filter((v) => v.situacao === "Aprovada").length;
  const pendingLinks = links.filter((v) => v.situacao === "Solicitada" || v.situacao === "Em revisão").length;

  function saveSport(e: FormEvent) {
    e.preventDefault();
    if (!draft || !draft.nome.trim()) return;
    setDb((prev) => ({
      ...prev,
      modalidades: editing ? prev.modalidades.map((m) => (m.id === draft.id ? draft : m)) : [draft, ...prev.modalidades],
      historico: addAudit(prev, {
        usuario: actorName,
        modulo: "Modalidades",
        acao: editing ? "Edição" : "Criação",
        resumo: `${editing ? "Atualizada" : "Criada"} modalidade ${draft.nome}.`,
      }),
    }));
    setDraft(null);
    notify("Modalidade salva no catálogo central.");
  }

  function requestEnable(e: FormEvent) {
    e.preventDefault();
    if (!reqEnt || !reqMod) return;
    if (db.vinculosModalidade.some((v) => v.entidadeId === reqEnt && v.modalidadeId === reqMod)) {
      notify("Essa modalidade já possui vínculo registrado para esta entidade.");
      return;
    }
    setDb((prev) => ({
      ...prev,
      vinculosModalidade: [
        { id: uid("vm"), entidadeId: reqEnt, modalidadeId: reqMod, dataSolicitacao: todayIso(), regrasLocais: reqRules, situacao: "Solicitada" },
        ...prev.vinculosModalidade,
      ],
      historico: addAudit(prev, {
        usuario: actorName,
        entidadeId: reqEnt,
        modulo: "Modalidades",
        acao: "Criação",
        resumo: `Solicitada habilitação de ${getSportName(prev, reqMod)} para ${getEntityName(prev, reqEnt)}.`,
      }),
    }));
    setReqMod("");
    setReqRules("");
    notify("Solicitação enviada para aprovação.");
  }

  function setLinkStatus(id: string, situacao: "Aprovada" | "Em revisão" | "Suspensa") {
    setDb((prev) => {
      const target = prev.vinculosModalidade.find((v) => v.id === id);
      return {
        ...prev,
        vinculosModalidade: prev.vinculosModalidade.map((v) =>
          v.id === id
            ? { ...v, situacao, dataAprovacao: situacao === "Aprovada" ? todayIso() : v.dataAprovacao, aprovadoPor: situacao === "Aprovada" ? actorName : v.aprovadoPor }
            : v
        ),
        historico: addAudit(prev, {
          usuario: actorName,
          entidadeId: target?.entidadeId,
          modulo: "Modalidades",
          acao: "Aprovação",
          resumo: `Modalidade ${target ? getSportName(prev, target.modalidadeId) : ""} alterada para ${situacao}.`,
        }),
      };
    });
    notify(`Vínculo atualizado para ${situacao}.`);
  }

  return (
    <div className="page-stack">
      <div className="inst-banner sports-banner">
        <div className="inst-banner-copy">
          <div className="eyebrow blue">GESTÃO ESPORTIVA · CATÁLOGO</div>
          <h1>Modalidades</h1>
          <p>Catálogo central unificado e habilitações independentes por entidade — apenas modalidades aprovadas liberam eventos.</p>
        </div>
        <button
          type="button"
          className="primary"
          onClick={() => {
            setEditing(false);
            setDraft({ id: uid("mod"), nome: "", codigo: "", formato: "Misto", unidadeResultado: "Tempo", descricao: "", situacao: "Ativa" });
          }}
        >
          <Icon name="plus" size={16} /> Nova modalidade
        </button>
      </div>

      <div className="stats-grid">
        <div className="stat static">
          <span className="stat-icon"><Icon name="activity" size={18} /></span>
          <span className="stat-label">Modalidades no catálogo</span>
          <strong>{db.modalidades.length}</strong>
          <small>{db.modalidades.filter((m) => m.situacao === "Ativa").length} ativas</small>
        </div>
        <div className="stat static">
          <span className="stat-icon green"><Icon name="check" size={18} /></span>
          <span className="stat-label">Habilitações aprovadas</span>
          <strong>{approvedLinks}</strong>
          <small>Prontas para novos eventos</small>
        </div>
        <div className="stat static">
          <span className="stat-icon amber"><Icon name="clock" size={18} /></span>
          <span className="stat-label">Aguardando aprovação</span>
          <strong>{pendingLinks}</strong>
          <small>Solicitadas / em revisão</small>
        </div>
        <div className="stat static">
          <span className="stat-icon"><Icon name="tag" size={18} /></span>
          <span className="stat-label">Categorias técnicas</span>
          <strong>{db.categorias.length}</strong>
          <small>Divisões configuradas</small>
        </div>
      </div>

      <div className="toolbar-between">
        <div className="tabs">
          <button type="button" className={tab === "catalogo" ? "tab active" : "tab"} onClick={() => setTab("catalogo")}>
            Catálogo central <span className="count">{db.modalidades.length}</span>
          </button>
          <button type="button" className={tab === "habilitacoes" ? "tab active" : "tab"} onClick={() => setTab("habilitacoes")}>
            Habilitações por entidade <span className="count">{links.length}</span>
          </button>
        </div>
        {tab === "catalogo" && (
          <label className="search">
            <Icon name="search" size={15} />
            <input placeholder="Buscar modalidade..." value={search} onChange={(e) => setSearch(e.target.value)} />
          </label>
        )}
      </div>

      {tab === "catalogo" ? (
        catalog.length ? (
          <div className="modern-grid">
            {catalog.map((m, i) => {
              const cats = db.categorias.filter((c) => c.modalidadeId === m.id).length;
              const enabled = db.vinculosModalidade.filter((v) => v.modalidadeId === m.id && v.situacao === "Aprovada").length;
              const evs = db.eventos.filter((e) => e.modalidadeId === m.id).length;
              return (
                <article className="modern-card" key={m.id}>
                  <div className="sport-card-header" style={{ background: SPORT_GRADIENTS[i % SPORT_GRADIENTS.length] }}>
                    <div className="sch-top">
                      <span className="p-sport-code">{m.codigo || "SPT"}</span>
                      <span className={`status-dot-pill tone-${statusTone(m.situacao)}`}><i /> {m.situacao}</span>
                    </div>
                    <h3>{m.nome}</h3>
                    <small>{m.formato} · Resultado por {m.unidadeResultado}</small>
                  </div>
                  <div className="modern-card-body">
                    <p className="muted">{m.descricao || "Sem descrição cadastrada."}</p>
                    <div className="mc-metrics-2">
                      <div><strong>{cats}</strong><span>Categorias</span></div>
                      <div><strong>{enabled}</strong><span>Entidades</span></div>
                      <div><strong>{evs}</strong><span>Eventos</span></div>
                    </div>
                    <div className="mc-foot">
                      <span className="muted-sm">Unidade: {m.unidadeResultado}</span>
                      <button type="button" className="secondary sm" onClick={() => { setEditing(true); setDraft({ ...m }); }}>
                        <Icon name="edit" size={14} /> Editar
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <section className="list-panel">
            <EmptyState icon="activity" title="Nenhuma modalidade encontrada" description="Adicione uma modalidade ao catálogo central." />
          </section>
        )
      ) : (
        <div className="page-stack">
          <section className="panel">
            <h3>Solicitar nova habilitação de modalidade</h3>
            <form className="inline-form" onSubmit={requestEnable}>
              <select required value={reqEnt} onChange={(e) => setReqEnt(e.target.value)}>
                <option value="">Entidade...</option>
                {db.entidades.map((ent) => <option key={ent.id} value={ent.id}>{ent.sigla} · {ent.nome}</option>)}
              </select>
              <select required value={reqMod} onChange={(e) => setReqMod(e.target.value)}>
                <option value="">Modalidade...</option>
                {db.modalidades.map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}
              </select>
              <input placeholder="Regras locais (opcional)" value={reqRules} onChange={(e) => setReqRules(e.target.value)} />
              <button type="submit" className="primary sm">Solicitar</button>
            </form>
          </section>

          <div className="modern-grid">
            {links.map((v) => {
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
                      <span className={`status-dot-pill tone-${statusTone(v.situacao)}`}><i /> {v.situacao}</span>
                    </div>
                    <div className="mandate-box">
                      <div className="record-meta">
                        <span><em>Solicitada:</em> {formatDate(v.dataSolicitacao)}</span>
                        {v.dataAprovacao && <span><em>Aprovada:</em> {formatDate(v.dataAprovacao)}</span>}
                        {v.aprovadoPor && <span><em>Por:</em> {v.aprovadoPor}</span>}
                      </div>
                      {v.regrasLocais && <span className="muted-sm">{v.regrasLocais}</span>}
                    </div>
                    <div className="mc-foot">
                      <span className="muted-sm">{v.situacao === "Aprovada" ? "Liberada para eventos" : "Bloqueada para eventos"}</span>
                      <div className="row-actions">
                        {v.situacao !== "Aprovada" && (
                          <button type="button" className="primary sm" onClick={() => setLinkStatus(v.id, "Aprovada")}>Aprovar</button>
                        )}
                        {v.situacao === "Solicitada" && (
                          <button type="button" className="secondary sm" onClick={() => setLinkStatus(v.id, "Em revisão")}>Revisar</button>
                        )}
                        {v.situacao === "Aprovada" && (
                          <button type="button" className="secondary sm danger-outline" onClick={() => setLinkStatus(v.id, "Suspensa")}>Suspender</button>
                        )}
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {draft && (
        <Modal eyebrow="Catálogo central" title={editing ? "Editar modalidade" : "Nova modalidade"} onClose={() => setDraft(null)}>
          <form onSubmit={saveSport}>
            <div className="fields-grid">
              <div className="field">
                <label>Nome *</label>
                <input required value={draft.nome} onChange={(e) => setDraft({ ...draft, nome: e.target.value })} />
              </div>
              <div className="field">
                <label>Código</label>
                <input value={draft.codigo} onChange={(e) => setDraft({ ...draft, codigo: e.target.value.toUpperCase() })} />
              </div>
              <div className="field">
                <label>Formato</label>
                <select value={draft.formato} onChange={(e) => setDraft({ ...draft, formato: e.target.value as Modalidade["formato"] })}>
                  {["Individual", "Equipe", "Misto"].map((o) => <option key={o}>{o}</option>)}
                </select>
              </div>
              <div className="field">
                <label>Unidade de resultado</label>
                <select value={draft.unidadeResultado} onChange={(e) => setDraft({ ...draft, unidadeResultado: e.target.value as Modalidade["unidadeResultado"] })}>
                  {["Tempo", "Pontos", "Distância", "Posição"].map((o) => <option key={o}>{o}</option>)}
                </select>
              </div>
              <div className="field field-full">
                <label>Descrição</label>
                <textarea rows={2} value={draft.descricao} onChange={(e) => setDraft({ ...draft, descricao: e.target.value })} />
              </div>
              {(draft.aquatica || ["NAT", "OW", "AS", "WP", "D"].includes(draft.codigo)) && <>
                <div className="field field-full"><h3>Regras aquáticas</h3></div>
                <div className="field"><label>Unidade padrão</label><select value={draft.aquatica?.unidadePadrao || "Metros"} onChange={(e) => setDraft({ ...draft, aquatica: { unidadePadrao: e.target.value as "Metros" | "Jardas", estilos: draft.aquatica?.estilos || ["Livre"], permiteRevezamentos: draft.aquatica?.permiteRevezamentos ?? true, permiteSomaIdades: draft.aquatica?.permiteSomaIdades ?? false, permiteInscricaoParcial: draft.aquatica?.permiteInscricaoParcial ?? true, temposAQUA: draft.aquatica?.temposAQUA ?? true, temposIPC: draft.aquatica?.temposIPC ?? false, temposMASTER: draft.aquatica?.temposMASTER ?? false, regraDesqualificacao: draft.aquatica?.regraDesqualificacao || "" } })}>{["Metros", "Jardas"].map((unit) => <option key={unit}>{unit}</option>)}</select></div>
                <div className="field field-full"><label>Estilos permitidos</label><div className="choice-row">{(["Livre", "Costas", "Peito", "Borboleta", "Medley"] as const).map((style) => <label className="checkbox-line" key={style}><input type="checkbox" checked={(draft.aquatica?.estilos || []).includes(style)} onChange={(e) => { const current = draft.aquatica || { unidadePadrao: "Metros" as const, estilos: ["Livre" as const], permiteRevezamentos: true, permiteSomaIdades: false, permiteInscricaoParcial: true, temposAQUA: true, temposIPC: false, temposMASTER: false, regraDesqualificacao: "" }; setDraft({ ...draft, aquatica: { ...current, estilos: e.target.checked ? [...current.estilos, style] : current.estilos.filter((item) => item !== style) } }); }} /><span>{style}</span></label>)}</div></div>
                <div className="field"><label className="checkbox-line"><input type="checkbox" checked={draft.aquatica?.permiteRevezamentos || false} onChange={(e) => setDraft({ ...draft, aquatica: { ...(draft.aquatica || { unidadePadrao: "Metros", estilos: ["Livre"], permiteRevezamentos: false, permiteSomaIdades: false, permiteInscricaoParcial: true, temposAQUA: true, temposIPC: false, temposMASTER: false, regraDesqualificacao: "" }), permiteRevezamentos: e.target.checked } })} /><span>Permitir revezamentos</span></label></div>
                <div className="field"><label className="checkbox-line"><input type="checkbox" checked={draft.aquatica?.permiteSomaIdades || false} onChange={(e) => setDraft({ ...draft, aquatica: { ...(draft.aquatica || { unidadePadrao: "Metros", estilos: ["Livre"], permiteRevezamentos: false, permiteSomaIdades: false, permiteInscricaoParcial: true, temposAQUA: true, temposIPC: false, temposMASTER: false, regraDesqualificacao: "" }), permiteSomaIdades: e.target.checked } })} /><span>Permitir soma de idades</span></label></div>
                <div className="field"><label className="checkbox-line"><input type="checkbox" checked={draft.aquatica?.temposAQUA || false} onChange={(e) => setDraft({ ...draft, aquatica: { ...(draft.aquatica || { unidadePadrao: "Metros", estilos: ["Livre"], permiteRevezamentos: false, permiteSomaIdades: false, permiteInscricaoParcial: true, temposAQUA: false, temposIPC: false, temposMASTER: false, regraDesqualificacao: "" }), temposAQUA: e.target.checked } })} /><span>Usar índices AQUA</span></label></div>
                <div className="field"><label className="checkbox-line"><input type="checkbox" checked={draft.aquatica?.temposIPC || false} onChange={(e) => setDraft({ ...draft, aquatica: { ...(draft.aquatica || { unidadePadrao: "Metros", estilos: ["Livre"], permiteRevezamentos: false, permiteSomaIdades: false, permiteInscricaoParcial: true, temposAQUA: false, temposIPC: false, temposMASTER: false, regraDesqualificacao: "" }), temposIPC: e.target.checked } })} /><span>Usar índices IPC</span></label></div>
                <div className="field"><label className="checkbox-line"><input type="checkbox" checked={draft.aquatica?.temposMASTER || false} onChange={(e) => setDraft({ ...draft, aquatica: { ...(draft.aquatica || { unidadePadrao: "Metros", estilos: ["Livre"], permiteRevezamentos: false, permiteSomaIdades: false, permiteInscricaoParcial: true, temposAQUA: false, temposIPC: false, temposMASTER: false, regraDesqualificacao: "" }), temposMASTER: e.target.checked } })} /><span>Usar índices MASTER</span></label></div>
                <div className="field field-full"><label>Regras de desqualificação</label><textarea rows={2} value={draft.aquatica?.regraDesqualificacao || ""} onChange={(e) => setDraft({ ...draft, aquatica: { ...(draft.aquatica || { unidadePadrao: "Metros", estilos: ["Livre"], permiteRevezamentos: false, permiteSomaIdades: false, permiteInscricaoParcial: true, temposAQUA: true, temposIPC: false, temposMASTER: false, regraDesqualificacao: "" }), regraDesqualificacao: e.target.value } })} /></div>
              </>}
              <div className="field">
                <label>Situação</label>
                <select value={draft.situacao} onChange={(e) => setDraft({ ...draft, situacao: e.target.value as Modalidade["situacao"] })}>
                  {["Ativa", "Inativa"].map((s) => <option key={s}>{s}</option>)}
                </select>
              </div>
            </div>
            <div className="dialog-actions">
              <button type="button" className="secondary" onClick={() => setDraft(null)}>Cancelar</button>
              <button type="submit" className="primary">Salvar modalidade</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

// ============================================================
// 2. Categorias (Agrupadas por modalidade com filtros)
// ============================================================
export function CategoriasView({ db, actorName, setDb, notify }: SharedProps) {
  const [tab, setTab] = useState<"categorias" | "provas">("categorias");
  const [sportFilter, setSportFilter] = useState("");
  const [genderFilter, setGenderFilter] = useState("");
  const [draft, setDraft] = useState<Categoria | null>(null);
  const [eventDraft, setEventDraft] = useState<Prova | null>(null);
  const [editing, setEditing] = useState(false);

  const list = db.categorias.filter(
    (c) => (!sportFilter || c.modalidadeId === sportFilter) && (!genderFilter || c.genero === genderFilter)
  );

  function save(e: FormEvent) {
    e.preventDefault();
    if (!draft || !draft.nome.trim() || !draft.modalidadeId) {
      notify("Informe o nome e a modalidade da categoria.");
      return;
    }
    setDb((prev) => ({
      ...prev,
      categorias: editing ? prev.categorias.map((c) => (c.id === draft.id ? draft : c)) : [draft, ...prev.categorias],
      historico: addAudit(prev, {
        usuario: actorName,
        modulo: "Categorias",
        acao: editing ? "Edição" : "Criação",
        resumo: `${editing ? "Atualizada" : "Criada"} categoria ${draft.nome} (${getSportName(prev, draft.modalidadeId)}).`,
      }),
    }));
    setDraft(null);
    notify("Categoria salva com sucesso.");
  }

  function saveProva(e: FormEvent) {
    e.preventDefault();
    if (!eventDraft || !eventDraft.nome.trim() || !eventDraft.modalidadeId) {
      notify("Informe o nome e a modalidade da prova.");
      return;
    }
    setDb((prev) => ({
      ...prev,
      provas: prev.provas.some((prova) => prova.id === eventDraft.id)
        ? prev.provas.map((prova) => (prova.id === eventDraft.id ? eventDraft : prova))
        : [eventDraft, ...prev.provas],
      historico: addAudit(prev, {
        usuario: actorName,
        modulo: "Categorias",
        acao: prev.provas.some((prova) => prova.id === eventDraft.id) ? "Edição" : "Criação",
        resumo: `${prev.provas.some((prova) => prova.id === eventDraft.id) ? "Atualizada" : "Criada"} prova ${eventDraft.nome} (${getSportName(prev, eventDraft.modalidadeId)}).`,
      }),
    }));
    setEventDraft(null);
    notify("Prova salva com sucesso.");
  }

  function removeProva(prova: Prova) {
    if (!window.confirm(`Remover prova "${prova.nome}"?`)) return;
    setDb((prev) => ({
      ...prev,
      provas: prev.provas.filter((item) => item.id !== prova.id),
      historico: addAudit(prev, { usuario: actorName, modulo: "Categorias", acao: "Exclusão", resumo: `Removida prova ${prova.nome}.` }),
    }));
    notify("Prova removida.");
  }

  function remove(c: Categoria) {
    if (!window.confirm(`Remover categoria "${c.nome}"?`)) return;
    setDb((prev) => ({
      ...prev,
      categorias: prev.categorias.filter((x) => x.id !== c.id),
      historico: addAudit(prev, { usuario: actorName, modulo: "Categorias", acao: "Exclusão", resumo: `Removida categoria ${c.nome}.` }),
    }));
    notify("Categoria removida.");
  }

  return (
    <div className="page-stack">
      <div className="inst-banner sports-banner">
        <div className="inst-banner-copy">
          <div className="eyebrow blue">GESTÃO ESPORTIVA · REGULAMENTO</div>
          <h1>{tab === "categorias" ? "Classes (faixas etárias)" : "Provas"}</h1>
          <p>Divisões técnicas estruturadas por modalidade, faixa etária, gênero e prova.</p>
        </div>
        {tab === "categorias" ? (
          <button
            type="button"
            className="primary"
            onClick={() => {
              setEditing(false);
              setDraft({ id: uid("cat"), codigo: "", nome: "", modalidadeId: sportFilter || db.modalidades[0]?.id || "", genero: "All", idadeMin: -1, idadeMax: -1, tipoFaixa: "Global", escopo: "Global", nacao: "", listaClasses: [], somaIdades: false, situacao: "Ativa" });
            }}
          >
            <Icon name="plus" size={16} /> Adicionar classe
          </button>
        ) : (
          <button
            type="button"
            className="primary"
            onClick={() => setEventDraft({ id: uid("prv"), codigo: "", nome: "", modalidadeId: sportFilter || db.modalidades[0]?.id || "", unidadeDistancia: "Metros", distancia: 50, tipo: "Individual", integrantes: 1, estilo: "Livre", escopo: "Global", situacao: "Ativa" })}
          >
            <Icon name="plus" size={16} /> Nova prova
          </button>
        )}
      </div>

      <div className="tabs">
        <button type="button" className={tab === "categorias" ? "tab active" : "tab"} onClick={() => setTab("categorias")}>Classes <span className="count">{db.categorias.length}</span></button>
        <button type="button" className={tab === "provas" ? "tab active" : "tab"} onClick={() => setTab("provas")}>Provas <span className="count">{db.provas.length}</span></button>
      </div>

      {tab === "categorias" && <>
      <div className="toolbar-between">
        <div className="pill-filters">
          <button type="button" className={!sportFilter ? "pill-filter active" : "pill-filter"} onClick={() => setSportFilter("")}>
            Todas modalidades
          </button>
          {db.modalidades.map((m) => (
            <button key={m.id} type="button" className={sportFilter === m.id ? "pill-filter active" : "pill-filter"} onClick={() => setSportFilter(m.id)}>
              {m.nome}
            </button>
          ))}
        </div>
        <select className="compact-select" value={genderFilter} onChange={(e) => setGenderFilter(e.target.value)}>
          <option value="">Todos os gêneros</option>
          {["Masculino", "Feminino", "Misto", "Aberto"].map((g) => <option key={g}>{g}</option>)}
        </select>
      </div>

      {list.length ? (
        <div className="modern-grid cols-3-cards">
          {list.map((c) => {
            const ageText =
              c.idadeMin <= 0 && c.idadeMax <= 0 ? "Livre"
              : c.idadeMin <= 0 ? `Até ${c.idadeMax} anos`
              : c.idadeMax <= 0 ? `${c.idadeMin}+ anos`
              : c.idadeMin === c.idadeMax ? `${c.idadeMin} anos`
              : `${c.idadeMin} a ${c.idadeMax} anos`;
            const insCount = db.inscricoes.filter((i) => i.categoriaId === c.id).length;
            return (
              <article className="modern-card" key={c.id}>
                <div className="modern-card-body">
                  <div className="mc-head">
                    <div className="avatar-circle" style={{ background: "#e8f0ff", color: "#005be8" }}>
                      <Icon name="tag" size={16} />
                    </div>
                    <div className="mc-title">
                      <strong>{c.nome}</strong>
                      <span className="muted-sm">{getSportName(db, c.modalidadeId)}</span>
                    </div>
                    <span className={`status-dot-pill tone-${statusTone(c.situacao)}`}><i /> {c.situacao}</span>
                  </div>
                  <div className="chip-row">
                    <Badge label={c.codigo} tone="blue" />
                    <Badge label={c.genero} tone="gray" />
                    {c.nacao && <Badge label={c.nacao} tone="green" />}
                    {c.somaIdades && <Badge label="Soma de idades" tone="blue" />}
                    <Badge label={ageText} tone="gray" />
                    <Badge label={c.tipoFaixa} tone="blue" />
                    <Badge label={c.escopo} tone="green" />
                  </div>
                  {c.regras && <p className="muted-sm">{c.regras}</p>}
                  <div className="mc-foot">
                    <span className="muted-sm">{insCount} inscrição(ões)</span>
                    <div className="row-actions">
                      <button type="button" className="icon-btn" onClick={() => { setEditing(true); setDraft({ ...c }); }} aria-label="Editar"><Icon name="edit" size={14} /></button>
                      <button type="button" className="icon-btn danger" onClick={() => remove(c)} aria-label="Remover"><Icon name="trash" size={14} /></button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <section className="list-panel">
          <EmptyState icon="tag" title="Nenhuma categoria encontrada" description="Crie divisões técnicas por faixa etária e prova." />
        </section>
      )}

      {draft && (
        <Modal eyebrow="Categorias" title={editing ? "Editar categoria" : "Nova categoria"} onClose={() => setDraft(null)}>
          <form onSubmit={save}>
            <div className="fields-grid">
              <div className="field"><label>Código da classe *</label><input required placeholder="Ex.: JV, PM, SN" value={draft.codigo} onChange={(e) => setDraft({ ...draft, codigo: e.target.value.toUpperCase() })} /></div>
              <div className="field"><label>Nome da faixa etária *</label><input required placeholder="Ex.: Juvenil, Sênior" value={draft.nome} onChange={(e) => setDraft({ ...draft, nome: e.target.value })} /></div>
              <div className="field">
                <label>Modalidade *</label>
                <select required value={draft.modalidadeId} onChange={(e) => setDraft({ ...draft, modalidadeId: e.target.value })}>
                  {db.modalidades.map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}
                </select>
              </div>
              <div className="field"><label>Tipo de faixa</label><select value={draft.tipoFaixa} onChange={(e) => setDraft({ ...draft, tipoFaixa: e.target.value as Categoria["tipoFaixa"] })}>{["Global", "Subclasses Oficiais", "Classes Oficiais", "Canada Age Groups", "FFN Categories", "USA Age Groups", "Masters Individual", "Masters Relay"].map((type) => <option key={type}>{type}</option>)}</select></div>
              <div className="field"><label>Escopo</label><select value={draft.escopo} onChange={(e) => setDraft({ ...draft, escopo: e.target.value as Categoria["escopo"] })}>{["Global", "BRA", "CAN", "FRA", "USA", "AQUA"].map((scope) => <option key={scope}>{scope}</option>)}</select></div>
              <div className="field">
                <label>Gênero</label>
                <select value={draft.genero} onChange={(e) => setDraft({ ...draft, genero: e.target.value as Categoria["genero"] })}>
                  {["All", "Mens", "Womens", "Mixed", "Other"].map((gender) => <option key={gender}>{gender}</option>)}
                </select>
              </div>
              <div className="field"><label>Nação</label><select value={draft.nacao || ""} onChange={(e) => setDraft({ ...draft, nacao: e.target.value, escopo: e.target.value === "" ? "Global" : draft.escopo })}><option value="">Selecione uma nação</option>{NATIONS.map((nation) => <option key={nation.code} value={nation.code}>{nation.code} — {nation.name}</option>)}</select></div>
              <div className="field">
                <label>Idade mínima</label>
                <input type="number" min={-1} value={draft.idadeMin} onChange={(e) => setDraft({ ...draft, idadeMin: Number(e.target.value) })} />
              </div>
              <div className="field">
                <label>Idade máxima</label>
                <input type="number" min={-1} value={draft.idadeMax} onChange={(e) => setDraft({ ...draft, idadeMax: Number(e.target.value) })} />
              </div>
              <div className="field field-full"><label>Lista (grupo de classes)</label><input value={(draft.listaClasses || []).join(", ")} onChange={(e) => setDraft({ ...draft, listaClasses: e.target.value.split(",").map((item) => item.trim()).filter(Boolean) })} placeholder="Ex.: MR, PT, IN" /></div>
              <div className="field field-full"><label className="checkbox-line"><input type="checkbox" checked={draft.somaIdades} onChange={(e) => setDraft({ ...draft, somaIdades: e.target.checked })} /><span>Usar soma de idades (revezamentos)</span></label><small>Ativa o método de faixa pela soma das idades da equipe.</small></div>
              <div className="field">
                <label>Situação</label>
                <select value={draft.situacao} onChange={(e) => setDraft({ ...draft, situacao: e.target.value as Categoria["situacao"] })}>
                  {["Ativa", "Inativa"].map((s) => <option key={s}>{s}</option>)}
                </select>
              </div>
              <div className="field field-full">
                <label>Regras técnicas</label>
                <textarea rows={2} value={draft.regras || ""} onChange={(e) => setDraft({ ...draft, regras: e.target.value })} />
              </div>
            </div>
            <div className="dialog-actions">
              <button type="button" className="secondary" onClick={() => setDraft(null)}>Cancelar</button>
              <button type="submit" className="primary">Salvar categoria</button>
            </div>
          </form>
        </Modal>
      )}
      </>}

      {tab === "provas" && <>
        <div className="toolbar-between">
          <div className="pill-filters">
            <button type="button" className={!sportFilter ? "pill-filter active" : "pill-filter"} onClick={() => setSportFilter("")}>Todas modalidades</button>
            {db.modalidades.map((m) => <button key={m.id} type="button" className={sportFilter === m.id ? "pill-filter active" : "pill-filter"} onClick={() => setSportFilter(m.id)}>{m.nome}</button>)}
          </div>
        </div>
        <div className="modern-grid cols-3-cards">
          {db.provas.filter((prova) => !sportFilter || prova.modalidadeId === sportFilter).map((prova) => (
            <article className="modern-card" key={prova.id}>
              <div className="modern-card-body">
                <div className="mc-head">
                  <div className="avatar-circle" style={{ background: "#e8f7f2", color: "#08785b" }}><Icon name="activity" size={16} /></div>
                  <div className="mc-title"><strong>{prova.nome}</strong><span className="muted-sm">{getSportName(db, prova.modalidadeId)}</span></div>
                  <span className={`status-dot-pill tone-${statusTone(prova.situacao)}`}><i /> {prova.situacao}</span>
                </div>
                <div className="chip-row">
                  <Badge label={prova.codigo} tone="blue" />
                  <Badge label={prova.tipo === "Equipe" ? `Equipe (${prova.integrantes})` : "Individual"} tone="gray" />
                  <Badge label={prova.estilo} tone="green" />
                  <Badge label={`${prova.distancia}${prova.unidadeDistancia === "Metros" ? "m" : "yd"}`} tone="gray" />
                  <Badge label={prova.escopo} tone="green" />
                </div>
                {prova.descricao && <p className="muted-sm">{prova.descricao}</p>}
                <div className="mc-foot"><span className="muted-sm">Vinculada à modalidade</span><div className="row-actions"><button type="button" className="icon-btn" onClick={() => setEventDraft({ ...prova })} aria-label="Editar prova"><Icon name="edit" size={14} /></button><button type="button" className="icon-btn danger" onClick={() => removeProva(prova)} aria-label="Remover prova"><Icon name="trash" size={14} /></button></div></div>
              </div>
            </article>
          ))}
          {db.provas.filter((prova) => !sportFilter || prova.modalidadeId === sportFilter).length === 0 && <section className="list-panel field-full"><EmptyState icon="activity" title="Nenhuma prova encontrada" description="Cadastre provas vinculadas a uma modalidade." /></section>}
        </div>
      </>}

      {eventDraft && (
        <Modal eyebrow="Provas" title={db.provas.some((prova) => prova.id === eventDraft.id) ? "Editar prova" : "Nova prova"} onClose={() => setEventDraft(null)}>
          <form onSubmit={saveProva}>
            <div className="fields-grid">
              <div className="field"><label>Código *</label><input required value={eventDraft.codigo} onChange={(e) => setEventDraft({ ...eventDraft, codigo: e.target.value.toUpperCase() })} placeholder="Ex.: 100L, R50M" /></div>
              <div className="field field-full"><label>Nome da prova *</label><input required value={eventDraft.nome} onChange={(e) => setEventDraft({ ...eventDraft, nome: e.target.value })} placeholder="Ex.: 100m Livre" /></div>
              <div className="field"><label>Modalidade *</label><select required value={eventDraft.modalidadeId} onChange={(e) => setEventDraft({ ...eventDraft, modalidadeId: e.target.value })}><option value="">Selecione...</option>{db.modalidades.map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}</select></div>
              <div className="field"><label>Unidade de distância</label><select value={eventDraft.unidadeDistancia} onChange={(e) => setEventDraft({ ...eventDraft, unidadeDistancia: e.target.value as Prova["unidadeDistancia"] })}>{["Metros", "Jardas"].map((unit) => <option key={unit}>{unit}</option>)}</select></div>
              <div className="field"><label>Distância</label><input type="number" min={1} value={eventDraft.distancia} onChange={(e) => setEventDraft({ ...eventDraft, distancia: Number(e.target.value) })} /></div>
              <div className="field"><label>Tipo</label><select value={eventDraft.tipo} onChange={(e) => setEventDraft({ ...eventDraft, tipo: e.target.value as Prova["tipo"], integrantes: e.target.value === "Equipe" ? eventDraft.integrantes || 4 : 1 })}>{["Individual", "Equipe"].map((type) => <option key={type}>{type}</option>)}</select></div>
              <div className="field"><label>Nº de integrantes</label><input type="number" min={1} max={20} disabled={eventDraft.tipo !== "Equipe"} value={eventDraft.integrantes} onChange={(e) => setEventDraft({ ...eventDraft, integrantes: Number(e.target.value) })} /></div>
              <div className="field"><label>Estilo</label><select value={eventDraft.estilo} onChange={(e) => setEventDraft({ ...eventDraft, estilo: e.target.value as Prova["estilo"] })}>{["Livre", "Costas", "Peito", "Borboleta", "Medley"].map((style) => <option key={style}>{style}</option>)}</select></div>
              <div className="field"><label>Escopo</label><select value={eventDraft.escopo} onChange={(e) => setEventDraft({ ...eventDraft, escopo: e.target.value as Prova["escopo"] })}>{["Global", "BRA", "CAN", "FRA", "USA", "AQUA"].map((scope) => <option key={scope}>{scope}</option>)}</select></div>
              <div className="field field-full"><label>Descrição</label><textarea rows={2} value={eventDraft.descricao || ""} onChange={(e) => setEventDraft({ ...eventDraft, descricao: e.target.value })} /></div>
              <div className="field"><label>Situação</label><select value={eventDraft.situacao} onChange={(e) => setEventDraft({ ...eventDraft, situacao: e.target.value as Prova["situacao"] })}>{["Ativa", "Inativa"].map((status) => <option key={status}>{status}</option>)}</select></div>
            </div>
            <div className="dialog-actions"><button type="button" className="secondary" onClick={() => setEventDraft(null)}>Cancelar</button><button type="submit" className="primary">Salvar prova</button></div>
          </form>
        </Modal>
      )}
    </div>
  );
}

// ============================================================
// 3. Atletas (Cadastro central moderno + cards + transferências)
// ============================================================
export function AtletasView({ db, selectedEntity, actorName, setDb, notify }: SharedProps) {
  const [search, setSearch] = useState("");
  const [sportFilter, setSportFilter] = useState("");
  const [viewMode, setViewMode] = useState<"cards" | "table">("cards");
  const [draft, setDraft] = useState<Atleta | null>(null);
  const [editing, setEditing] = useState(false);
  const [profileId, setProfileId] = useState<string | null>(null);
  const [profileTab, setProfileTab] = useState<"historico" | "inscricoes" | "resultados">("historico");
  const [transfer, setTransfer] = useState<{
    clubeId: string;
    entidadeId: string;
    modalidadeId: string;
    categoriaId: string;
    dataInicio: string;
    motivo: string;
  } | null>(null);

  const profile = profileId ? db.atletas.find((a) => a.id === profileId) || null : null;

  const list = useMemo(() => {
    const q = search.trim().toLocaleLowerCase("pt-BR");
    return db.atletas.filter((a) => {
      if (selectedEntity && !db.vinculosAtleta.some((v) => v.atletaId === a.id && v.entidadeId === selectedEntity)) return false;
      if (sportFilter && a.modalidadePrincipalId !== sportFilter) return false;
      if (!q) return true;
      return a.nome.toLocaleLowerCase("pt-BR").includes(q) || a.documento.includes(q) || a.cidade.toLocaleLowerCase("pt-BR").includes(q);
    });
  }, [db.atletas, db.vinculosAtleta, selectedEntity, sportFilter, search]);

  const duplicateMatch = useMemo(() => {
    if (!draft || editing) return null;
    const norm = normalizeDoc(draft.documento);
    return norm.length >= 5 ? db.atletas.find((a) => normalizeDoc(a.documento) === norm) || null : null;
  }, [draft, editing, db.atletas]);

  const totalTransfers = db.vinculosAtleta.filter((v) => v.situacao === "Transferido").length;
  const totalPodiums = db.resultados.filter((r) => r.situacao === "Publicado" && r.posicao <= 3 && (!selectedEntity || r.entidadeId === selectedEntity)).length;

  function saveAthlete(e: FormEvent) {
    e.preventDefault();
    if (!draft || !draft.nome.trim()) return;
    if (duplicateMatch) {
      notify("Já existe um atleta com este documento no cadastro central.");
      return;
    }
    setDb((prev) => ({
      ...prev,
      atletas: editing ? prev.atletas.map((a) => (a.id === draft.id ? draft : a)) : [draft, ...prev.atletas],
      historico: addAudit(prev, {
        usuario: actorName,
        modulo: "Atletas",
        acao: editing ? "Edição" : "Criação",
        resumo: `${editing ? "Atualizado" : "Cadastrado"} atleta central ${draft.nome}.`,
      }),
    }));
    setDraft(null);
    notify("Atleta salvo no cadastro central.");
  }

  function handleTransfer(e: FormEvent) {
    e.preventDefault();
    if (!profile || !transfer || !transfer.clubeId || !transfer.entidadeId || !transfer.modalidadeId) return;
    setDb((prev) => {
      const closed = prev.vinculosAtleta.map((v) =>
        v.atletaId === profile.id && v.modalidadeId === transfer.modalidadeId && v.situacao === "Ativo"
          ? { ...v, situacao: "Transferido" as const, dataFim: transfer.dataInicio, motivoEncerramento: transfer.motivo || "Transferência de clube" }
          : v
      );
      return {
        ...prev,
        vinculosAtleta: [
          { id: uid("va"), atletaId: profile.id, clubeId: transfer.clubeId, entidadeId: transfer.entidadeId, modalidadeId: transfer.modalidadeId, categoriaId: transfer.categoriaId || undefined, dataInicio: transfer.dataInicio, situacao: "Ativo" },
          ...closed,
        ],
        historico: addAudit(prev, {
          usuario: actorName,
          entidadeId: transfer.entidadeId,
          modulo: "Atletas",
          acao: "Transferência",
          resumo: `${profile.nome} transferido/vinculado para ${getClubName(prev, transfer.clubeId)}.`,
        }),
      };
    });
    setTransfer(null);
    notify("Transferência registrada preservando todo o histórico.");
  }

  return (
    <div className="page-stack">
      <div className="inst-banner sports-banner">
        <div className="inst-banner-copy">
          <div className="eyebrow blue">GESTÃO ESPORTIVA · CADASTRO CENTRAL</div>
          <h1>Atletas</h1>
          <p>Perfil único com prevenção de duplicidade por CPF, histórico de vínculos, transferências e desempenho esportivo.</p>
        </div>
        <div className="row-actions">
          <button
            type="button"
            className="secondary"
            onClick={() =>
              exportCsv(
                "sportfit-atletas.csv",
                ["Nome", "Documento", "Nascimento", "Gênero", "Cidade", "Modalidade", "Clube Atual", "Situação"],
                list.map((a) => {
                  const link = getActiveAthleteLink(db, a.id);
                  return [a.nome, a.documento, formatDate(a.nascimento), a.genero, a.cidade, getSportName(db, a.modalidadePrincipalId), link ? getClubName(db, link.clubeId) : "—", a.situacao];
                })
              )
            }
          >
            <Icon name="download" size={16} /> Exportar
          </button>
          <button
            type="button"
            className="primary"
            onClick={() => {
              setEditing(false);
              setDraft({ id: uid("atl"), nome: "", documento: "", nascimento: "", genero: "Masculino", email: "", telefone: "", cidade: "", modalidadePrincipalId: db.modalidades[0]?.id || "", situacao: "Ativo", criadoEm: todayIso() });
            }}
          >
            <Icon name="plus" size={16} /> Novo atleta
          </button>
        </div>
      </div>

      <div className="stats-grid">
        <div className="stat static">
          <span className="stat-icon"><Icon name="person" size={18} /></span>
          <span className="stat-label">Atletas listados</span>
          <strong>{list.length}</strong>
          <small>{list.filter((a) => a.situacao === "Ativo").length} ativos</small>
        </div>
        <div className="stat static">
          <span className="stat-icon green"><Icon name="link" size={18} /></span>
          <span className="stat-label">Vínculos ativos</span>
          <strong>{db.vinculosAtleta.filter((v) => v.situacao === "Ativo").length}</strong>
          <small>Clube ↔ Atleta</small>
        </div>
        <div className="stat static">
          <span className="stat-icon"><Icon name="transfer" size={18} /></span>
          <span className="stat-label">Transferências</span>
          <strong>{totalTransfers}</strong>
          <small>Histórico preservado</small>
        </div>
        <div className="stat static">
          <span className="stat-icon amber"><Icon name="trophy" size={18} /></span>
          <span className="stat-label">Pódios oficiais</span>
          <strong>{totalPodiums}</strong>
          <small>Resultados publicados</small>
        </div>
      </div>

      <section className="list-panel">
        <div className="list-toolbar">
          <div className="toolbar-left">
            <select className="compact-select" value={sportFilter} onChange={(e) => setSportFilter(e.target.value)}>
              <option value="">Todas as modalidades</option>
              {db.modalidades.map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}
            </select>
          </div>
          <div className="toolbar-left">
            <label className="search">
              <Icon name="search" size={15} />
              <input placeholder="Nome, CPF ou cidade..." value={search} onChange={(e) => setSearch(e.target.value)} />
            </label>
            <div className="segmented">
              <button type="button" className={viewMode === "cards" ? "seg active" : "seg"} onClick={() => setViewMode("cards")}>Cards</button>
              <button type="button" className={viewMode === "table" ? "seg active" : "seg"} onClick={() => setViewMode("table")}>Tabela</button>
            </div>
          </div>
        </div>

        {list.length ? (
          viewMode === "cards" ? (
            <div className="modern-grid">
              {list.map((a) => {
                const active = getActiveAthleteLink(db, a.id);
                const age = calcAge(a.nascimento);
                const results = db.resultados.filter((r) => r.atletaId === a.id && r.situacao === "Publicado");
                const wins = results.filter((r) => r.posicao === 1).length;
                const regs = db.inscricoes.filter((i) => i.atletaId === a.id).length;
                const entColor = active ? db.entidades.find((e) => e.id === active.entidadeId)?.corTema || "#005be8" : "#64748b";
                return (
                  <article className="modern-card" key={a.id}>
                    <div className="card-accent" style={{ background: entColor }} />
                    <div className="modern-card-body">
                      <div className="mc-head">
                        <div className="avatar-circle" style={{ background: `${entColor}18`, color: entColor }}>{initials(a.nome)}</div>
                        <div className="mc-title">
                          <strong>{a.nome}</strong>
                          <span className="muted-sm">{getSportName(db, a.modalidadePrincipalId)}{age !== null ? ` · ${age} anos` : ""} · {a.cidade || "—"}</span>
                        </div>
                        <span className={`status-dot-pill tone-${statusTone(a.situacao)}`}><i /> {a.situacao}</span>
                      </div>
                      <div className="mc-entity-chip">
                        <span className="mini-dot" style={{ background: entColor }} />
                        <span>{active ? `${getClubName(db, active.clubeId)}` : "Sem clube vinculado"}</span>
                      </div>
                      <div className="mc-metrics-2">
                        <div><strong>{regs}</strong><span>Inscrições</span></div>
                        <div><strong>{results.length}</strong><span>Provas</span></div>
                        <div><strong>{wins}</strong><span>Vitórias</span></div>
                      </div>
                      <div className="mc-foot">
                        <span className="muted-sm">Doc: {a.documento || "—"}</span>
                        <div className="row-actions">
                          <button type="button" className="primary sm" onClick={() => { setProfileId(a.id); setProfileTab("historico"); }}>
                            Perfil e histórico
                          </button>
                          <button type="button" className="icon-btn" onClick={() => { setEditing(true); setDraft({ ...a }); }} aria-label="Editar">
                            <Icon name="edit" size={14} />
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
                    <th>Atleta</th>
                    <th>Documento</th>
                    <th>Modalidade</th>
                    <th>Clube atual</th>
                    <th className="num">Inscr.</th>
                    <th className="num">Vitórias</th>
                    <th>Situação</th>
                    <th className="center">Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((a) => {
                    const active = getActiveAthleteLink(db, a.id);
                    const wins = db.resultados.filter((r) => r.atletaId === a.id && r.situacao === "Publicado" && r.posicao === 1).length;
                    return (
                      <tr key={a.id}>
                        <td><strong>{a.nome}</strong><div className="muted-sm">{a.cidade}</div></td>
                        <td>{a.documento || "—"}</td>
                        <td>{getSportName(db, a.modalidadePrincipalId)}</td>
                        <td>{active ? getClubName(db, active.clubeId) : "Sem vínculo"}</td>
                        <td className="num">{db.inscricoes.filter((i) => i.atletaId === a.id).length}</td>
                        <td className="num">{wins}</td>
                        <td><Badge label={a.situacao} tone={statusTone(a.situacao)} /></td>
                        <td className="center">
                          <button type="button" className="secondary sm" onClick={() => { setProfileId(a.id); setProfileTab("historico"); }}>Perfil</button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )
        ) : (
          <EmptyState icon="person" title="Nenhum atleta encontrado" description="Cadastre um atleta no registro central." />
        )}
      </section>

      {profile && (
        <Modal wide eyebrow={`PERFIL CENTRAL · ${profile.documento || "SEM DOCUMENTO"}`} title={profile.nome} onClose={() => { setProfileId(null); setTransfer(null); }}>
          <div className="detail-grid">
            <div><span className="muted">Nascimento</span><strong>{formatDate(profile.nascimento)}</strong></div>
            <div><span className="muted">Gênero</span><strong>{profile.genero}</strong></div>
            <div><span className="muted">Cidade</span><strong>{profile.cidade || "—"}</strong></div>
            <div><span className="muted">Modalidade principal</span><strong>{getSportName(db, profile.modalidadePrincipalId)}</strong></div>
            <div><span className="muted">E-mail</span><strong>{profile.email || "—"}</strong></div>
            <div><span className="muted">Responsável legal</span><strong>{profile.responsavelLegal || "—"}</strong></div>
          </div>

          <div className="tabs" style={{ marginTop: 16 }}>
            <button type="button" className={profileTab === "historico" ? "tab active" : "tab"} onClick={() => setProfileTab("historico")}>Vínculos e transferências</button>
            <button type="button" className={profileTab === "inscricoes" ? "tab active" : "tab"} onClick={() => setProfileTab("inscricoes")}>Inscrições ({db.inscricoes.filter((i) => i.atletaId === profile.id).length})</button>
            <button type="button" className={profileTab === "resultados" ? "tab active" : "tab"} onClick={() => setProfileTab("resultados")}>Resultados ({db.resultados.filter((r) => r.atletaId === profile.id).length})</button>
          </div>

          {profileTab === "historico" && (
            <div className="detail-section">
              <div className="panel-head">
                <h3>Linha do tempo de vínculos</h3>
                <button
                  type="button"
                  className="primary sm"
                  onClick={() => setTransfer({ clubeId: db.clubes[0]?.id || "", entidadeId: selectedEntity || db.entidades[0]?.id || "", modalidadeId: profile.modalidadePrincipalId || db.modalidades[0]?.id || "", categoriaId: "", dataInicio: todayIso(), motivo: "" })}
                >
                  <Icon name="transfer" size={14} /> Transferir / Novo vínculo
                </button>
              </div>
              {transfer && (
                <form className="subcard" onSubmit={handleTransfer}>
                  <strong>Encerra o vínculo ativo anterior e cria o novo preservando todo o histórico:</strong>
                  <div className="fields-grid" style={{ marginTop: 10 }}>
                    <div className="field"><label>Entidade *</label><select required value={transfer.entidadeId} onChange={(e) => setTransfer({ ...transfer, entidadeId: e.target.value })}>{db.entidades.map((ent) => <option key={ent.id} value={ent.id}>{ent.sigla} · {ent.nome}</option>)}</select></div>
                    <div className="field"><label>Novo clube *</label><select required value={transfer.clubeId} onChange={(e) => setTransfer({ ...transfer, clubeId: e.target.value })}>{db.clubes.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select></div>
                    <div className="field"><label>Modalidade *</label><select required value={transfer.modalidadeId} onChange={(e) => setTransfer({ ...transfer, modalidadeId: e.target.value })}>{db.modalidades.map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}</select></div>
                    <div className="field"><label>Data início *</label><input type="date" required value={transfer.dataInicio} onChange={(e) => setTransfer({ ...transfer, dataInicio: e.target.value })} /></div>
                    <div className="field field-full"><label>Motivo</label><input value={transfer.motivo} onChange={(e) => setTransfer({ ...transfer, motivo: e.target.value })} /></div>
                  </div>
                  <div className="dialog-actions" style={{ marginTop: 12 }}>
                    <button type="button" className="secondary sm" onClick={() => setTransfer(null)}>Cancelar</button>
                    <button type="submit" className="primary sm">Confirmar transferência</button>
                  </div>
                </form>
              )}
              <div className="timeline">
                {db.vinculosAtleta
                  .filter((v) => v.atletaId === profile.id)
                  .sort((a, b) => b.dataInicio.localeCompare(a.dataInicio))
                  .map((v) => (
                    <div className="timeline-item" key={v.id}>
                      <span className={v.situacao === "Ativo" ? "tl-dot active" : "tl-dot"} />
                      <div className="tl-body">
                        <div className="panel-head">
                          <strong>{getClubName(db, v.clubeId)}</strong>
                          <Badge label={v.situacao} tone={statusTone(v.situacao)} />
                        </div>
                        <span className="muted-sm">{getEntityName(db, v.entidadeId)} · {getSportName(db, v.modalidadeId)} · {formatDate(v.dataInicio)} até {v.dataFim ? formatDate(v.dataFim) : "Atual"}</span>
                        {v.motivoEncerramento && <small className="muted-sm">{v.motivoEncerramento}</small>}
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          )}

          {profileTab === "inscricoes" && (
            <div className="compact-list" style={{ marginTop: 12 }}>
              {db.inscricoes.filter((i) => i.atletaId === profile.id).map((i) => (
                <div className="compact-row" key={i.id}>
                  <div className="compact-main">
                    <strong>{getEventName(db, i.eventoId)} ({i.codigo})</strong>
                    <span>{getCategoryName(db, i.categoriaId)} · {formatDate(i.dataInscricao)} · {money(i.valor)}</span>
                  </div>
                  <Badge label={i.situacao} tone={statusTone(i.situacao)} />
                </div>
              ))}
              {db.inscricoes.filter((i) => i.atletaId === profile.id).length === 0 && <p className="muted">Nenhuma inscrição registrada.</p>}
            </div>
          )}

          {profileTab === "resultados" && (
            <div className="compact-list" style={{ marginTop: 12 }}>
              {db.resultados.filter((r) => r.atletaId === profile.id).map((r) => (
                <div className="compact-row" key={r.id}>
                  <div className={`rank-pos ${r.posicao <= 3 ? `medal-${r.posicao}` : ""}`}>{r.posicao}º</div>
                  <div className="compact-main">
                    <strong>{getEventName(db, r.eventoId)}</strong>
                    <span>{getCategoryName(db, r.categoriaId)} · Marca: {r.marca}</span>
                  </div>
                  <Badge label={r.situacao} tone={statusTone(r.situacao)} />
                </div>
              ))}
              {db.resultados.filter((r) => r.atletaId === profile.id).length === 0 && <p className="muted">Nenhum resultado registrado.</p>}
            </div>
          )}
        </Modal>
      )}

      {draft && (
        <Modal eyebrow="Cadastro central único" title={editing ? "Editar atleta" : "Novo atleta"} onClose={() => setDraft(null)}>
          <form onSubmit={saveAthlete}>
            {duplicateMatch && (
              <div className="inline-warning">
                <strong>Duplicidade detectada:</strong> {duplicateMatch.nome} ({duplicateMatch.documento}). Use o perfil existente para vincular a outro clube ou entidade.
              </div>
            )}
            <div className="fields-grid">
              <div className="field field-full"><label>Nome completo *</label><input required value={draft.nome} onChange={(e) => setDraft({ ...draft, nome: e.target.value })} /></div>
              <div className="field"><label>CPF / Documento *</label><input required value={draft.documento} onChange={(e) => setDraft({ ...draft, documento: e.target.value })} /></div>
              <div className="field"><label>Nascimento</label><input type="date" value={draft.nascimento} onChange={(e) => setDraft({ ...draft, nascimento: e.target.value })} /></div>
              <div className="field"><label>Gênero</label><select value={draft.genero} onChange={(e) => setDraft({ ...draft, genero: e.target.value as Atleta["genero"] })}>{["Masculino", "Feminino", "Outro"].map((g) => <option key={g}>{g}</option>)}</select></div>
              <div className="field"><label>Modalidade principal</label><select value={draft.modalidadePrincipalId} onChange={(e) => setDraft({ ...draft, modalidadePrincipalId: e.target.value })}>{db.modalidades.map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}</select></div>
              <div className="field"><label>E-mail</label><input type="email" value={draft.email} onChange={(e) => setDraft({ ...draft, email: e.target.value })} /></div>
              <div className="field"><label>Telefone</label><input value={draft.telefone} onChange={(e) => setDraft({ ...draft, telefone: e.target.value })} /></div>
              <div className="field"><label>Cidade</label><input value={draft.cidade} onChange={(e) => setDraft({ ...draft, cidade: e.target.value })} /></div>
              <div className="field"><label>Responsável legal</label><input value={draft.responsavelLegal || ""} onChange={(e) => setDraft({ ...draft, responsavelLegal: e.target.value })} /></div>
              <div className="field"><label>Situação</label><select value={draft.situacao} onChange={(e) => setDraft({ ...draft, situacao: e.target.value as Atleta["situacao"] })}>{["Ativo", "Inativo", "Suspenso"].map((s) => <option key={s}>{s}</option>)}</select></div>
            </div>
            <div className="dialog-actions">
              <button type="button" className="secondary" onClick={() => setDraft(null)}>Cancelar</button>
              <button type="submit" className="primary" disabled={Boolean(duplicateMatch)}>Salvar atleta</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

// ============================================================
// 4. Equipes (Elencos por clube e modalidade)
// ============================================================
export function EquipesView({ db, selectedEntity, actorName, setDb, notify }: SharedProps) {
  const [draft, setDraft] = useState<Equipe | null>(null);
  const [editing, setEditing] = useState(false);

  const list = db.equipes.filter((eq) => !selectedEntity || eq.entidadeId === selectedEntity);

  function save(e: FormEvent) {
    e.preventDefault();
    if (!draft || !draft.nome.trim() || !draft.clubeId) return;
    setDb((prev) => ({
      ...prev,
      equipes: editing ? prev.equipes.map((x) => (x.id === draft.id ? draft : x)) : [draft, ...prev.equipes],
      historico: addAudit(prev, {
        usuario: actorName,
        entidadeId: draft.entidadeId,
        modulo: "Equipes",
        acao: editing ? "Edição" : "Criação",
        resumo: `${editing ? "Atualizada" : "Criada"} equipe ${draft.nome} (${draft.atletaIds.length} atletas).`,
      }),
    }));
    setDraft(null);
    notify("Equipe salva com sucesso.");
  }

  function remove(eq: Equipe) {
    if (!window.confirm(`Remover equipe "${eq.nome}"?`)) return;
    setDb((prev) => ({
      ...prev,
      equipes: prev.equipes.filter((x) => x.id !== eq.id),
      historico: addAudit(prev, { usuario: actorName, entidadeId: eq.entidadeId, modulo: "Equipes", acao: "Exclusão", resumo: `Removida equipe ${eq.nome}.` }),
    }));
    notify("Equipe removida.");
  }

  return (
    <div className="page-stack">
      <div className="inst-banner sports-banner">
        <div className="inst-banner-copy">
          <div className="eyebrow blue">GESTÃO ESPORTIVA · ELENCOS</div>
          <h1>Equipes</h1>
          <p>Formação de times, revezamentos e elencos vinculados a clubes, modalidades e categorias.</p>
        </div>
        <button
          type="button"
          className="primary"
          onClick={() => {
            setEditing(false);
            setDraft({ id: uid("eq"), nome: "", entidadeId: selectedEntity || db.entidades[0]?.id || "", clubeId: db.clubes[0]?.id || "", modalidadeId: db.modalidades[0]?.id || "", tecnico: "", atletaIds: [], situacao: "Ativa" });
          }}
        >
          <Icon name="plus" size={16} /> Nova equipe
        </button>
      </div>

      {list.length ? (
        <div className="modern-grid">
          {list.map((eq) => {
            const ent = db.entidades.find((e) => e.id === eq.entidadeId);
            const color = ent?.corTema || "#005be8";
            const insCount = db.inscricoes.filter((i) => i.equipeId === eq.id).length;
            return (
              <article className="modern-card" key={eq.id}>
                <div className="card-accent" style={{ background: color }} />
                <div className="modern-card-body">
                  <div className="mc-head">
                    <div className="crest-square" style={{ background: `linear-gradient(135deg, ${color}, #10264b)` }}>
                      <Icon name="team" size={18} />
                    </div>
                    <div className="mc-title">
                      <strong>{eq.nome}</strong>
                      <span className="muted-sm">{getClubName(db, eq.clubeId)} · {getSportName(db, eq.modalidadeId)}</span>
                    </div>
                    <span className={`status-dot-pill tone-${statusTone(eq.situacao)}`}><i /> {eq.situacao}</span>
                  </div>

                  <div className="mc-metrics-2">
                    <div><strong>{eq.atletaIds.length}</strong><span>Atletas</span></div>
                    <div><strong>{insCount}</strong><span>Inscrições</span></div>
                    <div><strong>{getCategoryName(db, eq.categoriaId)}</strong><span>Categoria</span></div>
                  </div>

                  <div className="roster-chips">
                    {eq.atletaIds.length ? (
                      eq.atletaIds.map((aid) => (
                        <span className="roster-pill" key={aid}>
                          <i style={{ background: color }}>{initials(getAthleteName(db, aid))}</i>
                          {getAthleteName(db, aid)}
                        </span>
                      ))
                    ) : (
                      <span className="muted-sm">Nenhum atleta escalado ainda</span>
                    )}
                  </div>

                  <div className="mc-foot">
                    <span className="muted-sm"><strong>Técnico:</strong> {eq.tecnico || "—"}</span>
                    <div className="row-actions">
                      <button type="button" className="icon-btn" onClick={() => { setEditing(true); setDraft({ ...eq }); }} aria-label="Editar"><Icon name="edit" size={14} /></button>
                      <button type="button" className="icon-btn danger" onClick={() => remove(eq)} aria-label="Remover"><Icon name="trash" size={14} /></button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <section className="list-panel">
          <EmptyState icon="team" title="Nenhuma equipe cadastrada" description="Crie equipes para permitir inscrições coletivas e revezamentos." />
        </section>
      )}

      {draft && (
        <Modal eyebrow="Equipes" title={editing ? "Editar equipe" : "Nova equipe"} onClose={() => setDraft(null)}>
          <form onSubmit={save}>
            <div className="fields-grid">
              <div className="field field-full"><label>Nome da equipe *</label><input required value={draft.nome} onChange={(e) => setDraft({ ...draft, nome: e.target.value })} /></div>
              <div className="field"><label>Entidade *</label><select required value={draft.entidadeId} onChange={(e) => setDraft({ ...draft, entidadeId: e.target.value })}>{db.entidades.map((e) => <option key={e.id} value={e.id}>{e.sigla} · {e.nome}</option>)}</select></div>
              <div className="field"><label>Clube *</label><select required value={draft.clubeId} onChange={(e) => setDraft({ ...draft, clubeId: e.target.value })}>{db.clubes.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select></div>
              <div className="field"><label>Modalidade *</label><select required value={draft.modalidadeId} onChange={(e) => setDraft({ ...draft, modalidadeId: e.target.value })}>{db.modalidades.map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}</select></div>
              <div className="field"><label>Categoria</label><select value={draft.categoriaId || ""} onChange={(e) => setDraft({ ...draft, categoriaId: e.target.value || undefined })}><option value="">Geral</option>{db.categorias.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select></div>
              <div className="field"><label>Técnico / Responsável</label><input value={draft.tecnico} onChange={(e) => setDraft({ ...draft, tecnico: e.target.value })} /></div>
              <div className="field"><label>Situação</label><select value={draft.situacao} onChange={(e) => setDraft({ ...draft, situacao: e.target.value as Equipe["situacao"] })}>{["Ativa", "Inativa"].map((s) => <option key={s}>{s}</option>)}</select></div>
              <div className="field field-full">
                <label>Componentes do revezamento</label>
                <small>Configure a ordem dos atletas apenas para modalidades com revezamentos.</small>
                <div className="relay-components-grid">
                  {(draft.componentesRevezamento || []).map((component, index) => <div className="relay-component-row" key={`${component.etapa}-${index}`}><span>{component.etapa}º</span><select value={component.atletaId} onChange={(e) => setDraft({ ...draft, componentesRevezamento: (draft.componentesRevezamento || []).map((item, itemIndex) => itemIndex === index ? { ...item, atletaId: e.target.value } : item) })}><option value="">Selecione o atleta</option>{draft.atletaIds.map((athleteId) => <option key={athleteId} value={athleteId}>{getAthleteName(db, athleteId)}</option>)}</select><input value={component.tempoEntrada || ""} onChange={(e) => setDraft({ ...draft, componentesRevezamento: (draft.componentesRevezamento || []).map((item, itemIndex) => itemIndex === index ? { ...item, tempoEntrada: e.target.value } : item) })} placeholder="Tempo entrada" /></div>)}
                  <button type="button" className="secondary sm" onClick={() => setDraft({ ...draft, componentesRevezamento: [...(draft.componentesRevezamento || []), { atletaId: "", etapa: (draft.componentesRevezamento || []).length + 1, ordem: (draft.componentesRevezamento || []).length + 1 }] })}><Icon name="plus" size={14} /> Adicionar componente</button>
                </div>
              </div>
              <div className="field field-full">
                <label>Atletas escalados</label>
                <div className="multi">
                  {db.atletas.map((a) => (
                    <label key={a.id}>
                      <input
                        type="checkbox"
                        checked={draft.atletaIds.includes(a.id)}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            atletaIds: e.target.checked ? [...draft.atletaIds, a.id] : draft.atletaIds.filter((id) => id !== a.id),
                          })
                        }
                      />
                      <span>{a.nome} ({getSportName(db, a.modalidadePrincipalId)})</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>
            <div className="dialog-actions">
              <button type="button" className="secondary" onClick={() => setDraft(null)}>Cancelar</button>
              <button type="submit" className="primary">Salvar equipe</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
