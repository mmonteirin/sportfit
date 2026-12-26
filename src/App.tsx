import { useEffect, useState } from "react";
import { HistoricoView, PerfisView, RelatoriosGerenciaisView } from "./components/AdminViews";
import { DashboardView } from "./components/DashboardView";
import {
  FluxoCaixaView,
  LancamentosView,
  PagamentosInscricoesView,
  ReembolsosView,
  RelatoriosFinanceirosView,
} from "./components/FinanceViews";
import { GenericCrudView } from "./components/GenericCrudView";
import { Icon } from "./components/Icons";
import { ClubesView, DirigentesView } from "./components/InstitutionalPeopleViews";
import { EntidadesView, FiliacoesView, ParceirosView } from "./components/InstitutionalViews";
import { LoginView, type AuthSession } from "./components/LoginView";
import { PublicPortal } from "./components/PublicPortal";
import {
  AtletasView,
  CircuitosView,
  EventosView,
  InscricoesView,
  ModalidadesView,
  RankingsView,
  ResultadosView,
} from "./components/SportsViews";
import { getEntityName, getProfileName, todayIso } from "./domain";
import { findNavInfo, navGroups } from "./navigation";
import { demoDatabase, emptyDatabase, loadDatabase, saveDatabase } from "./storage";
import type { Database, NavGroupId, PageId } from "./types";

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
  const [openGroups, setOpenGroups] = useState<Record<NavGroupId, boolean>>({
    administracao: true,
    institucional: true,
    esportiva: true,
    financeira: true,
    portal: true,
  });
  const [menuOpen, setMenuOpen] = useState(false);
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
    setMenuOpen(false);
  }

  function toggleGroup(id: NavGroupId) {
    setOpenGroups((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  function notify(msg: string) {
    setMessage(msg);
  }

  const visibleGroups = navGroups.filter(
    (g) => !activeProfile || activeProfile.permissoes.includes(g.id)
  );

  function renderPage() {
    const shared = { db, selectedEntity, actorName, setDb, notify };

    switch (page) {
      // Administração geral
      case "dashboard":
        return (
          <DashboardView
            db={db}
            selectedEntity={selectedEntity}
            onNavigate={navigate}
            onLoadDemo={() => {
              setDb(demoDatabase());
              setSelectedEntity("");
              notify("Dados completos de demonstração carregados.");
            }}
            onResetEmpty={() => {
              if (window.confirm("Limpar todos os registros locais do navegador?")) {
                setDb(emptyDatabase());
                setSelectedEntity("");
                notify("Base local limpa.");
              }
            }}
          />
        );
      case "usuarios":
        return (
          <GenericCrudView
            {...shared}
            collection="usuarios"
            idPrefix="usr"
            title="Usuários"
            singular="usuário"
            description="Contas de acesso associadas a perfis de gestão e entidades específicas."
            icon="userCog"
            titleKey="nome"
            fields={[
              { key: "nome", label: "Nome", required: true },
              { key: "email", label: "E-mail", type: "email", required: true },
              {
                key: "perfilId",
                label: "Perfil de gestão",
                type: "select",
                required: true,
                options: (d) => d.perfis.map((p) => ({ id: p.id, label: p.nome })),
                display: (v, _r, d) => getProfileName(d, String(v || "")),
              },
              {
                key: "entidadeIds",
                label: "Entidades permitidas",
                type: "multi",
                options: (d) => d.entidades.map((e) => ({ id: e.id, label: `${e.sigla} · ${e.nome}` })),
                display: (v, _r, d) =>
                  Array.isArray(v) && v.length
                    ? v.map((id) => d.entidades.find((e) => e.id === id)?.sigla || id).join(", ")
                    : "Todas (Plataforma)",
              },
              {
                key: "situacao",
                label: "Situação",
                type: "select",
                defaultValue: "Ativo",
                options: () => ["Ativo", "Convidado", "Bloqueado"].map((s) => ({ id: s, label: s })),
              },
            ]}
          />
        );
      case "perfis":
        return <PerfisView {...shared} />;
      case "historico":
        return <HistoricoView db={db} selectedEntity={selectedEntity} />;
      case "relatorios-gerenciais":
        return <RelatoriosGerenciaisView db={db} selectedEntity={selectedEntity} />;

      // Gestão institucional
      case "entidades":
        return (
          <EntidadesView
            {...shared}
            onSelectEntity={setSelectedEntity}
            onNavigate={navigate}
          />
        );
      case "dirigentes":
        return <DirigentesView {...shared} />;
      case "clubes":
        return <ClubesView {...shared} onNavigate={navigate} />;
      case "filiacoes":
        return <FiliacoesView {...shared} />;
      case "parceiros":
        return <ParceirosView {...shared} />;

      // Gestão esportiva
      case "modalidades":
        return <ModalidadesView {...shared} />;
      case "categorias":
        return (
          <GenericCrudView
            {...shared}
            collection="categorias"
            idPrefix="cat"
            title="Categorias"
            singular="categoria"
            description="Divisões técnicas por modalidade, gênero, faixa etária e prova."
            icon="tag"
            titleKey="nome"
            fields={[
              { key: "nome", label: "Nome da categoria", required: true, placeholder: "Ex: Sub-20 Masculino" },
              {
                key: "modalidadeId",
                label: "Modalidade",
                type: "select",
                required: true,
                options: (d) => d.modalidades.map((m) => ({ id: m.id, label: m.nome })),
                display: (v, _r, d) => d.modalidades.find((m) => m.id === String(v))?.nome || "—",
              },
              {
                key: "genero",
                label: "Gênero / Divisão",
                type: "select",
                defaultValue: "Aberto",
                options: () => ["Masculino", "Feminino", "Misto", "Aberto"].map((s) => ({ id: s, label: s })),
              },
              { key: "idadeMin", label: "Idade mínima", type: "number" },
              { key: "idadeMax", label: "Idade máxima", type: "number" },
              { key: "prova", label: "Prova / Distância", placeholder: "Ex: 10 km, 100m Livre" },
              { key: "regras", label: "Regras técnicas", type: "textarea", hideInList: true },
              {
                key: "situacao",
                label: "Situação",
                type: "select",
                defaultValue: "Ativa",
                options: () => ["Ativa", "Inativa"].map((s) => ({ id: s, label: s })),
              },
            ]}
          />
        );
      case "atletas":
        return <AtletasView {...shared} />;
      case "equipes":
        return (
          <GenericCrudView
            {...shared}
            collection="equipes"
            idPrefix="eq"
            entityKey="entidadeId"
            title="Equipes"
            singular="equipe"
            description="Times e elencos organizados por clube, modalidade e categoria."
            icon="team"
            titleKey="nome"
            fields={[
              { key: "nome", label: "Nome da equipe", required: true },
              {
                key: "entidadeId",
                label: "Entidade",
                type: "select",
                required: true,
                options: (d) => d.entidades.map((e) => ({ id: e.id, label: e.nome })),
                display: (v, _r, d) => getEntityName(d, String(v || "")),
              },
              {
                key: "clubeId",
                label: "Clube",
                type: "select",
                required: true,
                options: (d) => d.clubes.map((c) => ({ id: c.id, label: c.nome })),
                display: (v, _r, d) => d.clubes.find((c) => c.id === String(v))?.nome || "—",
              },
              {
                key: "modalidadeId",
                label: "Modalidade",
                type: "select",
                required: true,
                options: (d) => d.modalidades.map((m) => ({ id: m.id, label: m.nome })),
                display: (v, _r, d) => d.modalidades.find((m) => m.id === String(v))?.nome || "—",
              },
              {
                key: "categoriaId",
                label: "Categoria",
                type: "select",
                options: (d) => d.categorias.map((c) => ({ id: c.id, label: c.nome })),
                display: (v, _r, d) => d.categorias.find((c) => c.id === String(v))?.nome || "Geral",
              },
              { key: "tecnico", label: "Técnico / Responsável" },
              {
                key: "atletaIds",
                label: "Atletas integrantes",
                type: "multi",
                options: (d) => d.atletas.map((a) => ({ id: a.id, label: a.nome })),
                display: (v, _r, d) =>
                  Array.isArray(v) && v.length
                    ? `${v.length} atleta(s): ${v.map((id) => d.atletas.find((a) => a.id === id)?.nome || id).join(", ")}`
                    : "Sem atletas",
              },
              {
                key: "situacao",
                label: "Situação",
                type: "select",
                defaultValue: "Ativa",
                options: () => ["Ativa", "Inativa"].map((s) => ({ id: s, label: s })),
              },
            ]}
          />
        );
      case "eventos":
        return <EventosView {...shared} />;
      case "inscricoes":
        return <InscricoesView {...shared} />;
      case "resultados":
        return <ResultadosView {...shared} />;
      case "rankings":
        return <RankingsView {...shared} />;
      case "circuitos":
        return <CircuitosView {...shared} />;

      // Gestão financeira
      case "receitas":
        return <LancamentosView {...shared} mode="receitas" />;
      case "despesas":
        return <LancamentosView {...shared} mode="despesas" />;
      case "contas-receber":
        return <LancamentosView {...shared} mode="contas-receber" />;
      case "contas-pagar":
        return <LancamentosView {...shared} mode="contas-pagar" />;
      case "pagamentos":
        return <PagamentosInscricoesView {...shared} />;
      case "reembolsos":
        return <ReembolsosView {...shared} />;
      case "fluxo-caixa":
        return <FluxoCaixaView db={db} selectedEntity={selectedEntity} />;
      case "relatorios-financeiros":
        return <RelatoriosFinanceirosView db={db} selectedEntity={selectedEntity} />;

      // Gestão do portal
      case "noticias":
        return (
          <GenericCrudView
            {...shared}
            collection="noticias"
            idPrefix="not"
            entityKey="entidadeId"
            allowGlobalEntity
            title="Notícias"
            singular="notícia"
            description="Publicações editoriais, cobertura de eventos e comunicados oficiais."
            icon="news"
            titleKey="titulo"
            fields={[
              { key: "titulo", label: "Título", required: true },
              {
                key: "entidadeId",
                label: "Entidade",
                type: "select",
                options: (d) => d.entidades.map((e) => ({ id: e.id, label: e.nome })),
                display: (v, _r, d) => getEntityName(d, String(v || "")),
              },
              {
                key: "categoria",
                label: "Categoria",
                type: "select",
                defaultValue: "Geral",
                options: () => ["Geral", "Eventos", "Resultados", "Comunicado", "Institucional"].map((s) => ({ id: s, label: s })),
              },
              { key: "autor", label: "Autor", defaultValue: actorName },
              { key: "dataPublicacao", label: "Data", type: "date", defaultValue: todayIso },
              { key: "destaque", label: "Exibir como destaque", type: "checkbox" },
              { key: "resumo", label: "Resumo / Conteúdo", type: "textarea", required: true },
              {
                key: "situacao",
                label: "Situação",
                type: "select",
                defaultValue: "Rascunho",
                options: () => ["Rascunho", "Publicado", "Arquivado"].map((s) => ({ id: s, label: s })),
              },
            ]}
          />
        );
      case "banners":
        return (
          <GenericCrudView
            {...shared}
            collection="banners"
            idPrefix="ban"
            entityKey="entidadeId"
            allowGlobalEntity
            title="Banners"
            singular="banner"
            description="Destaques visuais, posicionamento e vigência de exibição no portal."
            icon="image"
            titleKey="titulo"
            fields={[
              { key: "titulo", label: "Título", required: true },
              {
                key: "entidadeId",
                label: "Entidade",
                type: "select",
                options: (d) => d.entidades.map((e) => ({ id: e.id, label: e.nome })),
                display: (v, _r, d) => getEntityName(d, String(v || "")),
              },
              {
                key: "posicao",
                label: "Posição",
                type: "select",
                defaultValue: "Topo principal",
                options: () => ["Topo principal", "Meio da página", "Lateral", "Calendário"].map((s) => ({ id: s, label: s })),
              },
              { key: "linkDestino", label: "Link de destino", placeholder: "/eventos/..." },
              { key: "inicioExibicao", label: "Início exibição", type: "date", defaultValue: todayIso },
              { key: "fimExibicao", label: "Fim exibição", type: "date" },
              { key: "ordem", label: "Ordem", type: "number", defaultValue: 1 },
              {
                key: "situacao",
                label: "Situação",
                type: "select",
                defaultValue: "Ativo",
                options: () => ["Ativo", "Agendado", "Inativo"].map((s) => ({ id: s, label: s })),
              },
            ]}
          />
        );
      case "documentos":
        return (
          <GenericCrudView
            {...shared}
            collection="documentos"
            idPrefix="doc"
            entityKey="entidadeId"
            allowGlobalEntity
            title="Documentos"
            singular="documento"
            description="Regulamentos, estatutos, editais, atas e boletins técnicos."
            icon="folder"
            titleKey="titulo"
            fields={[
              { key: "titulo", label: "Título do documento", required: true },
              {
                key: "entidadeId",
                label: "Entidade",
                type: "select",
                options: (d) => d.entidades.map((e) => ({ id: e.id, label: e.nome })),
                display: (v, _r, d) => getEntityName(d, String(v || "")),
              },
              {
                key: "eventoId",
                label: "Evento vinculado",
                type: "select",
                options: (d) => d.eventos.map((e) => ({ id: e.id, label: e.nome })),
                display: (v, _r, d) => (v ? d.eventos.find((e) => e.id === String(v))?.nome || "—" : "—"),
              },
              {
                key: "categoria",
                label: "Tipo",
                type: "select",
                defaultValue: "Regulamento",
                options: () => ["Regulamento", "Estatuto", "Edital", "Ata", "Boletim", "Planilha", "Outro"].map((s) => ({ id: s, label: s })),
              },
              { key: "versao", label: "Versão", defaultValue: "v1.0" },
              { key: "dataPublicacao", label: "Data", type: "date", defaultValue: todayIso },
              {
                key: "visibilidade",
                label: "Visibilidade",
                type: "select",
                defaultValue: "Público",
                options: () => ["Público", "Filiados", "Interno"].map((s) => ({ id: s, label: s })),
              },
              { key: "arquivoUrl", label: "Link / Arquivo", hideInList: true },
              {
                key: "situacao",
                label: "Situação",
                type: "select",
                defaultValue: "Publicado",
                options: () => ["Publicado", "Rascunho", "Revogado"].map((s) => ({ id: s, label: s })),
              },
            ]}
          />
        );
      case "portal-parceiros":
        return <ParceirosView {...shared} portalMode onNavigate={navigate} />;
      case "notificacoes":
        return (
          <GenericCrudView
            {...shared}
            collection="notificacoes"
            idPrefix="ntf"
            entityKey="entidadeId"
            allowGlobalEntity
            title="Notificações"
            singular="notificação"
            description="Comunicados segmentados por público-alvo e canal de envio."
            icon="bell"
            titleKey="titulo"
            fields={[
              { key: "titulo", label: "Título", required: true },
              {
                key: "entidadeId",
                label: "Entidade",
                type: "select",
                options: (d) => d.entidades.map((e) => ({ id: e.id, label: e.nome })),
                display: (v, _r, d) => getEntityName(d, String(v || "")),
              },
              {
                key: "publicoAlvo",
                label: "Público-alvo",
                type: "select",
                defaultValue: "Todos",
                options: () => ["Todos", "Atletas", "Clubes", "Dirigentes", "Inscritos do evento"].map((s) => ({ id: s, label: s })),
              },
              {
                key: "canal",
                label: "Canal",
                type: "select",
                defaultValue: "Painel",
                options: () => ["Painel", "E-mail", "WhatsApp", "Todos"].map((s) => ({ id: s, label: s })),
              },
              { key: "dataEnvio", label: "Data", type: "date", defaultValue: todayIso },
              { key: "mensagem", label: "Mensagem", type: "textarea", required: true },
              {
                key: "situacao",
                label: "Situação",
                type: "select",
                defaultValue: "Rascunho",
                options: () => ["Rascunho", "Agendada", "Enviada"].map((s) => ({ id: s, label: s })),
              },
            ]}
          />
        );
      case "atendimento":
        return (
          <GenericCrudView
            {...shared}
            collection="atendimentos"
            idPrefix="atd"
            entityKey="entidadeId"
            allowGlobalEntity
            title="Atendimento"
            singular="chamado"
            description="Central de protocolos, solicitações e suporte a atletas, clubes e dirigentes."
            icon="message"
            titleKey="assunto"
            autoGenerate={(draft, d) => ({
              ...draft,
              protocolo:
                draft.protocolo ||
                `SPF-${new Date().getFullYear()}-${String(d.atendimentos.length + 1).padStart(3, "0")}`,
            })}
            fields={[
              { key: "assunto", label: "Assunto", required: true },
              { key: "protocolo", label: "Protocolo (automático)", placeholder: "Gerado ao salvar" },
              {
                key: "entidadeId",
                label: "Entidade",
                type: "select",
                options: (d) => d.entidades.map((e) => ({ id: e.id, label: e.nome })),
                display: (v, _r, d) => getEntityName(d, String(v || "")),
              },
              { key: "solicitante", label: "Solicitante", required: true },
              { key: "email", label: "E-mail", type: "email" },
              {
                key: "categoria",
                label: "Categoria",
                type: "select",
                defaultValue: "Inscrição",
                options: () => ["Inscrição", "Pagamento", "Filiação", "Resultado", "Técnico", "Outro"].map((s) => ({ id: s, label: s })),
              },
              {
                key: "prioridade",
                label: "Prioridade",
                type: "select",
                defaultValue: "Média",
                options: () => ["Baixa", "Média", "Alta"].map((s) => ({ id: s, label: s })),
              },
              { key: "responsavel", label: "Responsável" },
              { key: "dataAbertura", label: "Abertura", type: "date", defaultValue: todayIso },
              { key: "mensagem", label: "Mensagem", type: "textarea", required: true },
              {
                key: "situacao",
                label: "Situação",
                type: "select",
                defaultValue: "Aberto",
                options: () => ["Aberto", "Em análise", "Aguardando retorno", "Resolvido"].map((s) => ({ id: s, label: s })),
              },
            ]}
          />
        );
    }
  }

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
    <div className="app">
      <aside className={menuOpen ? "sidebar open" : "sidebar"}>
        <button type="button" className="brand" onClick={() => navigate("dashboard")} aria-label="Sportfit, início">
          <img src="/sportfit-symbol.png" alt="" />
          <span>
            <strong>
              SPORT<span>FIT</span>
            </strong>
            <small>GESTÃO ESPORTIVA</small>
          </span>
        </button>

        <div className="sidebar-scroll">
          {visibleGroups.map((group) => {
            const isOpen = openGroups[group.id];
            return (
              <div className="nav-group" key={group.id}>
                <button type="button" className="nav-group-head" onClick={() => toggleGroup(group.id)}>
                  <span>{group.label}</span>
                  <Icon name={isOpen ? "chevronDown" : "chevronRight"} size={14} />
                </button>
                {isOpen && (
                  <nav className="nav-list">
                    {group.items.map((item) => (
                      <button
                        type="button"
                        key={item.id}
                        className={page === item.id ? "nav active" : "nav"}
                        onClick={() => navigate(item.id)}
                      >
                        <Icon name={item.icon} size={16} />
                        <span>{item.label}</span>
                      </button>
                    ))}
                  </nav>
                )}
              </div>
            );
          })}
        </div>

        <div className="sidebar-foot-wrap">
          <div className="sidebar-foot-actions">
            <button type="button" className="sf-btn" onClick={() => setRoute("portal")}>
              <Icon name="eye" size={14} /> Portal público
            </button>
            <button type="button" className="sf-btn logout" onClick={handleLogout}>
              Sair
            </button>
          </div>
          <div className="sidebar-foot">
            <span className="dot" />
            <div>
              <strong>{selectedEntity ? db.entidades.find((e) => e.id === selectedEntity)?.sigla : "Visão Global"}</strong>
              <small>{session.nome} · {activeProfile?.nome || "Admin"}</small>
            </div>
          </div>
        </div>
      </aside>

      {menuOpen && <button type="button" className="scrim" aria-label="Fechar menu" onClick={() => setMenuOpen(false)} />}

      <main>
        <header className="topbar">
          <button type="button" className="menu-toggle" onClick={() => setMenuOpen(!menuOpen)} aria-label="Abrir menu">
            ☰
          </button>
          <div className="breadcrumb">
            <span className="bc-group">{currentGroup.label}</span>
            <span className="sep">/</span>
            <strong>{currentItem.label}</strong>
          </div>

          <div className="topbar-controls">
            <label className="context">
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

            <label className="context">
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
          </div>
        </header>

        <div className="content">
          {message && (
            <div className="notice" role="status">
              <span>{message}</span>
              <button type="button" onClick={() => setMessage("")} aria-label="Fechar aviso">×</button>
            </div>
          )}
          {renderPage()}
        </div>
      </main>
    </div>
  );
}
