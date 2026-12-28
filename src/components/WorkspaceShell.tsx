import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Icon } from "./Icons";
import { allNavItems } from "../navigation";
import type { NavGroup, NavGroupId, NavItem, PageId } from "../types";
import "./workspace.css";

interface WorkspaceShellProps {
  groups: NavGroup[];
  currentGroup: NavGroup;
  currentItem: NavItem;
  page: PageId;
  userName: string;
  profileName: string;
  scopeName: string;
  controls: ReactNode;
  onNavigate: (page: PageId) => void;
  onPortal: () => void;
  onLogout: () => void;
  children: ReactNode;
}

const favoritesKey = "sportfit-workspace-favorites-v1";
const normalize = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

function initialFavorites(): PageId[] {
  try {
    const stored = JSON.parse(localStorage.getItem(favoritesKey) || "null") as unknown;
    if (Array.isArray(stored)) {
      return stored.filter((id): id is PageId => typeof id === "string" && allNavItems.some((item) => item.id === id));
    }
  } catch { /* Use the default shortcuts when storage is unavailable. */ }
  return ["dashboard", "eventos", "circuitos"];
}

export function WorkspaceShell({
  groups, currentGroup, currentItem, page, userName, profileName, scopeName,
  controls, onNavigate, onPortal, onLogout, children,
}: WorkspaceShellProps) {
  const [compact, setCompact] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState<Partial<Record<NavGroupId, boolean>>>({ [currentGroup.id]: true });
  const [favorites, setFavorites] = useState<PageId[]>(initialFavorites);
  const searchRef = useRef<HTMLInputElement>(null);
  const visibleItems = useMemo(() => groups.flatMap((group) => group.items), [groups]);
  const favoriteItems = favorites.flatMap((id) => {
    const item = visibleItems.find((candidate) => candidate.id === id);
    return item ? [item] : [];
  });
  const term = normalize(query.trim());

  useEffect(() => {
    setExpanded((previous) => ({ ...previous, [currentGroup.id]: true }));
  }, [currentGroup.id]);

  useEffect(() => {
    try { localStorage.setItem(favoritesKey, JSON.stringify(favorites)); } catch { /* Preferences are optional. */ }
  }, [favorites]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setCompact(false);
        setMobileOpen(true);
        window.setTimeout(() => searchRef.current?.focus(), 0);
      }
      if (event.key === "Escape") setMobileOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function navigate(id: PageId) {
    onNavigate(id);
    setQuery("");
    setMobileOpen(false);
  }

  function toggleFavorite(id: PageId) {
    setFavorites((previous) => previous.includes(id) ? previous.filter((item) => item !== id) : [...previous, id]);
  }

  function navRow(item: NavItem) {
    const favorite = favorites.includes(item.id);
    return <div className={page === item.id ? "ws-nav-row selected" : "ws-nav-row"} key={item.id}>
      <button type="button" className="ws-nav-link" onClick={() => navigate(item.id)}
        aria-current={page === item.id ? "page" : undefined} title={item.label}>
        <Icon name={item.icon} size={19} /><span>{item.label}</span>
      </button>
      <button type="button" className={favorite ? "ws-pin pinned" : "ws-pin"} onClick={() => toggleFavorite(item.id)}
        aria-label={favorite ? `Remover ${item.label} dos atalhos` : `Adicionar ${item.label} aos atalhos`}
        aria-pressed={favorite}><Icon name="star" size={14} /></button>
    </div>;
  }

  return <div className={compact ? "workspace ws-compact" : "workspace"}>
    {mobileOpen && <button type="button" className="ws-backdrop" aria-label="Fechar navegação" onClick={() => setMobileOpen(false)} />}
    <aside className={mobileOpen ? "ws-sidebar mobile-open" : "ws-sidebar"}>
      <div className="ws-brand">
        <button type="button" className="ws-brand-home" onClick={() => navigate("dashboard")} aria-label="Sportfit, visão geral">
          <img src="/sportfit-symbol.png" alt="" />
          <span><strong>SPORT<span>FIT</span></strong><small>GESTÃO ESPORTIVA</small></span>
        </button>
        <button type="button" className="ws-collapse" onClick={() => setCompact(!compact)}
          aria-label={compact ? "Expandir menu" : "Recolher menu"} title={compact ? "Expandir menu" : "Recolher menu"}>
          <Icon name="chevronRight" size={17} />
        </button>
        <button type="button" className="ws-mobile-close" onClick={() => setMobileOpen(false)} aria-label="Fechar menu"><Icon name="close" /></button>
      </div>
      <div className="ws-sidebar-content">
        <label className="ws-search">
          <Icon name="search" size={17} />
          <input ref={searchRef} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar no painel" aria-label="Buscar no painel" />
          <kbd>⌘ K</kbd>
        </label>
        {!term && favoriteItems.length > 0 && <section className="ws-nav-section">
          <div className="ws-section-label">Atalhos</div>
          {favoriteItems.map(navRow)}
        </section>}
        <div className="ws-section-label">Áreas de gestão</div>
        {groups.map((group) => {
          const items = term ? group.items.filter((item) => normalize(`${item.label} ${item.description} ${group.label}`).includes(term)) : group.items;
          if (!items.length) return null;
          const open = Boolean(term) || Boolean(expanded[group.id]);
          return <section className="ws-group" key={group.id}>
            <button type="button" className="ws-group-heading" aria-expanded={open}
              onClick={() => setExpanded((previous) => ({ ...previous, [group.id]: !previous[group.id] }))}>
              <span>{group.label}</span><Icon name={open ? "chevronDown" : "chevronRight"} size={15} />
            </button>
            {(open || compact) && <div className="ws-group-items">{items.map(navRow)}</div>}
          </section>;
        })}
        {term && !visibleItems.some((item) => normalize(`${item.label} ${item.description} ${groups.find((g) => g.items.includes(item))?.label || ""}`).includes(term)) &&
          <p className="ws-no-results">Nenhuma área encontrada.</p>}
      </div>
      <div className="ws-sidebar-footer">
        <div className="ws-user"><span className="ws-avatar">{userName.trim().charAt(0).toUpperCase() || "S"}</span>
          <div><strong>{userName}</strong><small>{profileName}</small></div></div>
        <div className="ws-footer-actions">
          <button type="button" onClick={() => { setMobileOpen(false); onPortal(); }} title="Portal público"><Icon name="eye" size={16} /><span>Portal</span></button>
          <button type="button" onClick={onLogout} title="Sair"><span>Sair</span></button>
        </div>
      </div>
    </aside>
    <main className="ws-main">
      <header className="ws-topbar">
        <button type="button" className="ws-menu-button" onClick={() => { setCompact(false); setMobileOpen(true); }} aria-label="Abrir menu">
          <span /><span /><span />
        </button>
        <div className="ws-location">
          <div className="ws-breadcrumb"><span>Sportfit</span><Icon name="chevronRight" size={13} /><span>{currentGroup.label}</span></div>
          <strong>{currentItem.label}</strong>
        </div>
        <div className="ws-context">{controls}</div>
      </header>
      <div className="ws-scope"><span className="ws-scope-dot" /> Espaço de trabalho <strong>{scopeName}</strong></div>
      <div className="ws-content">{children}</div>
    </main>
  </div>;
}
