import { useEffect, useMemo, useState, type FormEvent } from "react";
import { createRoot } from "react-dom/client";
import { demoDatabase, emptyDatabase, modules, type Database, type Field, type ModuleId, type RecordItem } from "./model";
import "./styles.css";

const paths: Record<string, string> = {
  grid: "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
  building: "M4 21V5l8-3 8 3v16 M2 21h20 M8 8h2 M14 8h2 M8 12h2 M14 12h2 M10 21v-5h4v5",
  activity: "M2 12h5l3-8 4 16 3-8h5",
  users: "M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2 M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M17 4a4 4 0 0 1 0 8 M20 21v-2a4 4 0 0 0-3-4",
  person: "M12 12a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9 M4 21v-2a6 6 0 0 1 6-5h4a6 6 0 0 1 6 5v2",
  calendar: "M4 6h16v15H4z M8 3v6 M16 3v6 M4 11h16",
  route: "M6 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6 M18 22a3 3 0 1 0 0-6 3 3 0 0 0 0 6 M6 8v5a5 5 0 0 0 5 5h4 M18 16v-5a5 5 0 0 0-5-5h-2",
  wallet: "M3 6h17v14H3z M3 6l13-3v3 M15 11h6v5h-6z",
  plus: "M12 5v14 M5 12h14",
  search: "M10 17a7 7 0 1 0 0-14 7 7 0 0 0 0 14 M15 15l6 6",
  edit: "M4 20l4-1 12-12-3-3L5 16z M14 7l3 3",
  close: "M6 6l12 12 M18 6 6 18",
};
function Icon({ name, size = 20 }: { name: string; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name] || paths.grid} /></svg>;
}

const storageKey = "sportfit-workspace-v1";
function loadDatabase(): Database {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return emptyDatabase();
    const parsed = JSON.parse(raw) as Partial<Database>;
    return Object.fromEntries(modules.map(({ id }) => [id, Array.isArray(parsed[id]) ? parsed[id] : []])) as Database;
  } catch { return emptyDatabase(); }
}
function stringValue(value: string | string[] | undefined) { return typeof value === "string" ? value : ""; }
function recordName(db: Database, module: ModuleId, id: string) {
  return stringValue(db[module].find((item) => item.id === id)?.nome) || "—";
}
function formatDate(value: string) {
  if (!value) return "—";
  const [year, month, day] = value.split("-");
  return day ? `${day}/${month}/${year}` : value;
}
function money(value: number) { return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }); }

function App() {
  const [db, setDb] = useState<Database>(loadDatabase);
  const [page, setPage] = useState<ModuleId | "dashboard">("dashboard");
  const [entity, setEntity] = useState("");
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<RecordItem | null>(null);
  const [draft, setDraft] = useState<RecordItem | null>(null);
  const [message, setMessage] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const current = modules.find((m) => m.id === page);

  useEffect(() => {
    try { localStorage.setItem(storageKey, JSON.stringify(db)); }
    catch { setMessage("Não foi possível salvar os dados neste navegador."); }
  }, [db]);
  useEffect(() => {
    if (!draft) return;
    const close = (event: KeyboardEvent) => { if (event.key === "Escape") { setDraft(null); setEditing(null); } };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [draft]);

  function navigate(next: ModuleId | "dashboard") {
    setPage(next); setSearch(""); setMenuOpen(false); setMessage("");
  }
  function options(field: Field): { id: string; label: string }[] {
    if (field.options) return field.options.map((label) => ({ id: label, label }));
    if (!field.reference) return [];
    let list = db[field.reference];
    const selectedEntity = stringValue(draft?.entidade) || entity;
    if (field.reference === "modalidades" && (page === "eventos" || page === "circuitos") && selectedEntity) {
      const enabled = db.entidades.find((e) => e.id === selectedEntity)?.modalidades;
      list = list.filter((m) => Array.isArray(enabled) && enabled.includes(m.id));
    }
    if (field.reference === "eventos" && selectedEntity) list = list.filter((e) => e.entidade === selectedEntity);
    return list.map((item) => ({ id: item.id, label: stringValue(item.nome) }));
  }
  function openNew() {
    if (!current) return;
    const item: RecordItem = { id: crypto.randomUUID(), nome: "" };
    for (const field of current.fields) {
      item[field.key] = field.type === "multi" ? [] : field.options?.[0] || "";
      if (field.key === "entidade" && entity) item[field.key] = entity;
    }
    setEditing(null); setDraft(item); setMessage("");
  }
  function openEdit(item: RecordItem) { setEditing(item); setDraft({ ...item }); setMessage(""); }
  function update(key: string, value: string | string[]) {
    setDraft((old) => old ? { ...old, [key]: value, ...(key === "entidade" && (page === "eventos" || page === "circuitos") ? { modalidade: "", etapas: [] } : {}) } : old);
  }
  function save(event: FormEvent) {
    event.preventDefault();
    if (!draft || !current) return;
    if (!stringValue(draft.nome).trim()) return;
    if (draft.valor && (!Number.isFinite(Number(draft.valor)) || Number(draft.valor) < 0)) {
      setMessage("Informe um valor válido."); return;
    }
    const updated = { ...draft, nome: stringValue(draft.nome).trim() };
    setDb((old) => ({ ...old, [current.id]: editing ? old[current.id].map((r) => r.id === updated.id ? updated : r) : [...old[current.id], updated] }));
    setDraft(null); setEditing(null); setMessage("Registro salvo.");
  }
  function display(field: Field, value: string | string[] | undefined): string {
    if (Array.isArray(value)) return value.map((id) => field.reference ? recordName(db, field.reference, id) : id).join(", ") || "—";
    if (!value) return "—";
    if (field.reference) return recordName(db, field.reference, value);
    if (field.type === "date") return formatDate(value);
    if (field.key === "valor") return money(Number(value));
    return value;
  }
  const scoped = useMemo(() => {
    if (!current) return [];
    return db[current.id].filter((r) => !entity || !("entidade" in r) || r.entidade === entity)
      .filter((r) => stringValue(r.nome).toLocaleLowerCase("pt-BR").includes(search.toLocaleLowerCase("pt-BR")));
  }, [db, current, entity, search]);
  const events = db.eventos.filter((r) => !entity || r.entidade === entity);
  const finance = db.financeiro.filter((r) => (!entity || r.entidade === entity) && r.situacao === "Pago");
  const total = (type: string) => finance.filter((r) => r.tipo === type).reduce((sum, r) => sum + Number(r.valor || 0), 0);

  return <div className="app">
    <aside className={menuOpen ? "sidebar open" : "sidebar"}>
      <button className="brand" onClick={() => navigate("dashboard")} aria-label="Sportfit, início">
        <img src="/sportfit-symbol.png" alt="" />
        <span><strong>SPORT<span>FIT</span></strong><small>PERFORMANCE & FITNESS</small></span>
      </button>
      <div className="nav-label">ÁREA DE GESTÃO</div>
      <nav>
        <button className={page === "dashboard" ? "nav active" : "nav"} onClick={() => navigate("dashboard")}><Icon name="grid" /> Visão geral</button>
        {modules.map((m) => <button key={m.id} className={page === m.id ? "nav active" : "nav"} onClick={() => navigate(m.id)}><Icon name={m.icon} /> {m.title}</button>)}
      </nav>
      <div className="sidebar-foot"><span className="dot" /> Espaço de gestão Sportfit</div>
    </aside>
    {menuOpen && <button className="scrim" aria-label="Fechar menu" onClick={() => setMenuOpen(false)} />}
    <main>
      <header className="topbar">
        <button className="menu-toggle" onClick={() => setMenuOpen(!menuOpen)}>☰</button>
        <span className="breadcrumb">Sportfit <span>/</span> {current?.title || "Visão geral"}</span>
        <label className="context">Entidade
          <select value={entity} onChange={(e) => { setEntity(e.target.value); setMessage(""); }}>
            <option value="">Todas as entidades</option>
            {db.entidades.map((e) => <option key={e.id} value={e.id}>{stringValue(e.nome)}</option>)}
          </select>
        </label>
      </header>
      <div className="content">
        {message && <div className="notice" role="status">{message}<button onClick={() => setMessage("")} aria-label="Fechar aviso">×</button></div>}
        {page === "dashboard" ? <>
          <section className="hero">
            <div className="hero-copy"><div className="eyebrow">SPORTFIT · GESTÃO ESPORTIVA</div>
              <h1>Visão geral</h1><p>Acompanhe organizações, atletas e competições em um só lugar.</p>
            </div>
            <img src="/sportfit-symbol.png" alt="" />
          </section>
          <div className="section-heading"><div><div className="eyebrow blue">ACOMPANHAMENTO</div><h2>Indicadores da plataforma</h2></div></div>
          <div className="stats">
            {[
              { label: "Entidades", value: db.entidades.length, icon: "building", page: "entidades" },
              { label: "Atletas", value: db.atletas.length, icon: "person", page: "atletas" },
              { label: "Eventos", value: events.length, icon: "calendar", page: "eventos" },
              { label: "Saldo realizado", value: money(total("Receita") - total("Despesa")), icon: "wallet", page: "financeiro" },
            ].map((s) => <button className="stat" key={s.label} onClick={() => navigate(s.page as ModuleId)}>
              <span className="stat-icon"><Icon name={s.icon} /></span><span className="stat-label">{s.label}</span><strong>{s.value}</strong>
            </button>)}
          </div>
          <div className="section-heading"><div><div className="eyebrow blue">MÓDULOS</div><h2>Áreas de gestão</h2></div></div>
          <div className="module-grid">{modules.map((m) => <button className="module-card" key={m.id} onClick={() => navigate(m.id)}>
            <span className="stat-icon"><Icon name={m.icon} /></span><strong>{m.title}</strong><span>{m.description}</span><b>Organizar área →</b>
          </button>)}</div>
          {modules.every((m) => db[m.id].length === 0) && <div className="empty-demo"><div><strong>Conheça a área de gestão</strong><p>Carregue dados de exemplo para explorar os módulos.</p></div>
            <button className="secondary" onClick={() => { setDb(demoDatabase()); setMessage("Dados de exemplo carregados."); }}>Carregar exemplo</button></div>}
        </> : current && <>
          <div className="page-heading"><div><div className="eyebrow blue">ÁREA DE GESTÃO</div><h1>{current.title}</h1><p>{current.description}</p></div>
            <button className="primary" onClick={openNew}><Icon name="plus" size={18} /> Novo registro</button></div>
          <section className="list-panel">
            <div className="list-toolbar"><strong>Registros <span className="count">{scoped.length}</span></strong>
              <label className="search"><Icon name="search" size={18} /><input placeholder="Buscar por nome" value={search} onChange={(e) => setSearch(e.target.value)} /></label></div>
            {scoped.length ? <div className="records">{scoped.map((r) => <article className="record" key={r.id}>
              <div className="record-main"><strong>{stringValue(r.nome)}</strong>
                <div className="record-meta">{current.fields.filter((f) => f.key !== "nome" && f.key !== "situacao" && r[f.key] && (Array.isArray(r[f.key]) ? r[f.key].length : true)).map((f) =>
                  <span key={f.key}>{f.label} · {display(f, r[f.key])}</span>)}</div></div>
              <span className="status">{stringValue(r.situacao)}</span>
              <button className="edit" onClick={() => openEdit(r)} aria-label={`Editar ${stringValue(r.nome)}`}><Icon name="edit" size={18} /></button>
            </article>)}</div> : <div className="empty"><Icon name={current.icon} size={32} /><strong>Nenhum registro encontrado</strong><p>Crie um registro para começar ou ajuste os filtros.</p></div>}
          </section>
        </>}
      </div>
    </main>
    {draft && current && <div className="overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) { setDraft(null); setEditing(null); } }}>
      <section className="dialog" role="dialog" aria-modal="true" aria-labelledby="dialog-title">
        <div className="dialog-head"><div><div className="eyebrow blue">{current.title}</div><h2 id="dialog-title">{editing ? "Editar" : "Novo"} {current.singular}</h2></div>
          <button className="edit" onClick={() => { setDraft(null); setEditing(null); }} aria-label="Fechar"><Icon name="close" /></button></div>
        <form onSubmit={save}>
          <div className="fields">{current.fields.map((field) => <div className="field" key={field.key}>
            <label htmlFor={field.key}>{field.label}{field.required && <span> *</span>}</label>
            {field.type === "multi" ? <div className="multi" id={field.key}>
              {options(field).length ? options(field).map((o) => {
                const selected = Array.isArray(draft[field.key]) ? draft[field.key] as string[] : [];
                return <label key={o.id}><input type="checkbox" checked={selected.includes(o.id)} onChange={(e) => update(field.key, e.target.checked ? [...selected, o.id] : selected.filter((id) => id !== o.id))} /> {o.label}</label>;
              }) : <small>Cadastre opções no módulo correspondente.</small>}
            </div> : field.type === "select" ? <select id={field.key} required={field.required} value={stringValue(draft[field.key])} onChange={(e) => update(field.key, e.target.value)}>
              <option value="">Selecione</option>{options(field).map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
            </select> : <input id={field.key} autoFocus={field.key === "nome"} type={field.type || "text"} min={field.type === "number" ? "0" : undefined} step={field.type === "number" ? "0.01" : undefined}
              required={field.required} value={stringValue(draft[field.key])} onChange={(e) => update(field.key, e.target.value)} />}
          </div>)}</div>
          {message && <p className="notice">{message}</p>}
          <div className="dialog-actions"><button type="button" className="secondary" onClick={() => { setDraft(null); setEditing(null); }}>Cancelar</button><button type="submit" className="primary">Salvar registro</button></div>
        </form>
      </section>
    </div>}
  </div>;
}

createRoot(document.getElementById("root")!).render(<App />);
