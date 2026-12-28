import { useEffect, useState } from "react";
import { WorkspaceShell } from "./components/WorkspaceShell";
import { WorkspacePage } from "./components/WorkspacePage";
import { LoginView, type AuthSession } from "./components/LoginView";
import { PublicPortal } from "./components/PublicPortal";
import { getProfileName } from "./domain";
import { findNavInfo, navGroups } from "./navigation";
import { loadDatabase, saveDatabase } from "./storage";
import type { Database, PageId } from "./types";

const SESSION_KEY = "sportfit-session-v1";
type AppRoute = "portal" | "login" | "admin";

function loadSession(): AuthSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as AuthSession) : null;
  } catch {
    return null;
  }
}

function initialRoute(hasSession: boolean): AppRoute {
  const hash = window.location.hash.replace("#", "");
  if (hash === "admin") return hasSession ? "admin" : "login";
  if (hash === "login") return hasSession ? "admin" : "login";
  return "portal";
}

export function App() {
  const [db, setDb] = useState<Database>(loadDatabase);
  const [session, setSession] = useState<AuthSession | null>(loadSession);
  const [route, setRoute] = useState<AppRoute>(() => initialRoute(Boolean(loadSession())));
  const [page, setPage] = useState<PageId>("dashboard");
  const [selectedEntity, setSelectedEntity] = useState<string>(() => loadSession()?.entidadeId || "");
  const [activeProfileId, setActiveProfileId] = useState<string>(() => loadSession()?.perfilId || "perfil-admin");
  const [message, setMessage] = useState("");

  const activeProfile = db.perfis.find((p) => p.id === activeProfileId) || db.perfis[0];
  const actorName = activeProfile ? activeProfile.nome : "Administrador Sportfit";
  const { group: currentGroup, item: currentItem } = findNavInfo(page);

  useEffect(() => {
    window.location.hash = route;
  }, [route]);

  useEffect(() => {
    try {
      if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session));
      else localStorage.removeItem(SESSION_KEY);
    } catch {
      // ignore storage errors
    }
  }, [session]);

  useEffect(() => {
    if (!saveDatabase(db)) {
      setMessage("Não foi possível salvar os dados neste navegador (limite de armazenamento atingido).");
    }
  }, [db]);

  useEffect(() => {
    if (!message) return;
    const t = window.setTimeout(() => setMessage(""), 5000);
    return () => window.clearTimeout(t);
  }, [message]);

  function navigate(next: PageId) {
    setPage(next);
  }

  function notify(msg: string) {
    setMessage(msg);
  }

  const visibleGroups = navGroups.filter(
    (g) => !activeProfile || activeProfile.permissoes.includes(g.id)
  );

  function handleLogin(nextSession: AuthSession) {
    setSession(nextSession);
    setActiveProfileId(nextSession.perfilId);
    setSelectedEntity(nextSession.entidadeId || "");
    setRoute("admin");
    setPage("dashboard");
    setMessage(`Bem-vindo, ${nextSession.nome}!`);
  }

  function handleLogout() {
    setSession(null);
    setRoute("login");
  }

  if (route === "portal") {
    return (
      <PublicPortal
        db={db}
        isAuthenticated={Boolean(session)}
        setDb={setDb}
        onOpenAdmin={() => setRoute(session ? "admin" : "login")}
      />
    );
  }

  if (route === "login" || !session) {
    return (
      <LoginView
        db={db}
        setDb={setDb}
        onLogin={handleLogin}
        onBackToPortal={() => setRoute("portal")}
      />
    );
  }

  return (
    <WorkspaceShell
      groups={visibleGroups}
      currentGroup={currentGroup}
      currentItem={currentItem}
      page={page}
      userName={session.nome}
      profileName={activeProfile?.nome || "Administrador"}
      scopeName={selectedEntity ? db.entidades.find((e) => e.id === selectedEntity)?.nome || "Entidade" : "Visão global"}
      onNavigate={navigate}
      onPortal={() => setRoute("portal")}
      onLogout={handleLogout}
      controls={<>
            <label className="context ws-context-field">
              <span>Perfil</span>
              <select
                value={activeProfileId}
                onChange={(e) => {
                  setActiveProfileId(e.target.value);
                  notify(`Visualizando painel como: ${getProfileName(db, e.target.value)}`);
                }}
              >
                {db.perfis.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nome}
                  </option>
                ))}
              </select>
            </label>

            <label className="context ws-context-field">
              <span>Entidade</span>
              <select
                value={selectedEntity}
                onChange={(e) => setSelectedEntity(e.target.value)}
              >
                <option value="">Todas as entidades</option>
                {db.entidades.map((ent) => (
                  <option key={ent.id} value={ent.id}>
                    {ent.sigla} · {ent.nome}
                  </option>
                ))}
              </select>
            </label>
      </>}
    >
      <div className="content">
        {message && (
          <div className="notice" role="status">
            <span>{message}</span>
            <button type="button" onClick={() => setMessage("")} aria-label="Fechar aviso">×</button>
          </div>
        )}
        <WorkspacePage
          page={page}
          db={db}
          selectedEntity={selectedEntity}
          actorName={actorName}
          setDb={setDb}
          notify={notify}
          onNavigate={navigate}
          onSelectEntity={setSelectedEntity}
        />
      </div>
    </WorkspaceShell>
  );
}
