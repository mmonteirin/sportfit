import { useMemo, useState, type FormEvent } from "react";
import {
  addAudit,
  computeCircuitStandings,
  computeRankings,
  formatDate,
  getEnabledSportIds,
  getEntityName,
  getAthleteName,
  getClubName,
  getEventName,
  getSportName,
  money,
  statusTone,
  todayIso,
  uid,
} from "../domain";
import type { Database, Evento, Noticia, Parceiro } from "../types";
import { Icon } from "./Icons";
import { Badge, Modal } from "./Modal";

export type PortalSection =
  | "inicio"
  | "entidades"
  | "modalidades"
  | "clubes"
  | "eventos"
  | "rankings"
  | "noticias"
  | "documentos"
  | "contato";

interface PublicPortalProps {
  db: Database;
  isAuthenticated: boolean;
  setDb: (updater: (prev: Database) => Database) => void;
  onOpenAdmin: () => void;
}

const SPORT_GRADIENTS = [
  "linear-gradient(135deg, #0b224a 0%, #005be8 100%)",
  "linear-gradient(135deg, #072c2a 0%, #0d9488 100%)",
  "linear-gradient(135deg, #10264b 0%, #00a862 100%)",
  "linear-gradient(135deg, #1e1b4b 0%, #2563eb 100%)",
];

export function PublicPortal({ db, isAuthenticated, setDb, onOpenAdmin }: PublicPortalProps) {
  const [section, setSection] = useState<PortalSection>("inicio");
  const [openMenu, setOpenMenu] = useState<"inst" | "comp" | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [selectedNews, setSelectedNews] = useState<Noticia | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<Evento | null>(null);
  const [eventSportFilter, setEventSportFilter] = useState("");
  const [eventEntFilter, setEventEntFilter] = useState("");
  const [newsCategoryFilter, setNewsCategoryFilter] = useState("");
  const [rankingSportFilter, setRankingSportFilter] = useState("");
  const [newsletterEmail, setNewsletterEmail] = useState("");
  const [newsletterMsg, setNewsletterMsg] = useState("");
  const [contactForm, setContactForm] = useState({
    nome: "",
    email: "",
    entidadeId: "",
    categoria: "Inscrição" as const,
    assunto: "",
    mensagem: "",
  });
  const [contactSent, setContactSent] = useState<string | null>(null);

  const publishedNews = useMemo(
    () =>
      db.noticias
        .filter((n) => n.situacao === "Publicado")
        .sort((a, b) => Number(b.destaque) - Number(a.destaque) || b.dataPublicacao.localeCompare(a.dataPublicacao)),
    [db.noticias]
  );

  const upcomingEvents = useMemo(
    () =>
      db.eventos
        .filter((e) => e.situacao !== "Cancelado" && e.situacao !== "Rascunho")
        .sort((a, b) => a.data.localeCompare(b.data)),
    [db.eventos]
  );

  const publishedResults = useMemo(
    () => db.resultados
      .filter((result) => result.situacao === "Publicado")
      .sort((a, b) => b.atualizadoEm.localeCompare(a.atualizadoEm) || a.posicao - b.posicao)
      .slice(0, 8),
    [db.resultados]
  );

  const portalPartners = useMemo(
    () =>
      db.parceiros
        .filter((p) => p.exibirNoPortal && p.situacao !== "Encerrado")
        .sort((a, b) => a.ordemPortal - b.ordemPortal),
    [db.parceiros]
  );

  const publicDocs = useMemo(
    () => db.documentos.filter((d) => d.situacao === "Publicado" && d.visibilidade === "Público"),
    [db.documentos]
  );

  const activeCircuit = db.circuitos.find((c) => c.situacao === "Ativo") || db.circuitos[0] || null;
  const topStandings = activeCircuit ? computeCircuitStandings(db, activeCircuit, "Individual").slice(0, 6) : [];
  const mainNews = publishedNews[0] || null;
  const secondaryNews = publishedNews[1] || null;
  const nextEvent = upcomingEvents.find((e) => e.situacao === "Inscrições abertas" || e.situacao === "Publicado") || upcomingEvents[0] || null;

  function go(next: PortalSection) {
    setSection(next);
    setOpenMenu(null);
    setMobileOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function submitNewsletter(e: FormEvent) {
    e.preventDefault();
    if (!newsletterEmail.trim()) return;
    setNewsletterMsg("Inscrição confirmada! Você receberá novidades e calendários Sportfit.");
    setNewsletterEmail("");
  }

  function submitContact(e: FormEvent) {
    e.preventDefault();
    if (!contactForm.nome.trim() || !contactForm.email.trim() || !contactForm.assunto.trim()) return;
    const protocol = `SPF-${new Date().getFullYear()}-${String(db.atendimentos.length + 1).padStart(3, "0")}`;
    setDb((prev) => ({
      ...prev,
      atendimentos: [
        {
          id: uid("atd"),
          protocolo: protocol,
          assunto: contactForm.assunto,
          entidadeId: contactForm.entidadeId || prev.entidades[0]?.id || "",
          solicitante: contactForm.nome,
          email: contactForm.email,
          categoria: contactForm.categoria,
          prioridade: "Média",
          mensagem: contactForm.mensagem,
          dataAbertura: todayIso(),
          situacao: "Aberto",
        },
        ...prev.atendimentos,
      ],
      historico: addAudit(prev, {
        usuario: `Portal · ${contactForm.nome}`,
        entidadeId: contactForm.entidadeId || undefined,
        modulo: "Atendimento",
        acao: "Criação",
        resumo: `Novo chamado enviado pelo portal público (${protocol}): ${contactForm.assunto}.`,
      }),
    }));
    setContactSent(protocol);
    setContactForm({ nome: "", email: "", entidadeId: "", categoria: "Inscrição", assunto: "", mensagem: "" });
  }

  return (
    <div className="portal-root">
      {/* TOP BAR (espelhando FCDA) */}
      <div className="portal-topbar">
        <div className="portal-container portal-topbar-inner">
          <div className="portal-topbar-left">
            <span>Brasil · Plataforma Multiesportiva</span>
            <a href="mailto:contato@sportfit.com.br">contato@sportfit.com.br</a>
            <a href="tel:+551133448800">(11) 3344-8800</a>
          </div>
          <span className="portal-topbar-tag">SPORTFIT · GESTÃO ESPORTIVA</span>
        </div>
      </div>

      {/* HEADER STICKY COM MEGA-MENUS */}
      <header className="portal-header">
        <div className="portal-container portal-header-inner">
          <button type="button" className="portal-brand" onClick={() => go("inicio")}>
            <img src="/sportfit-symbol.png" alt="" />
            <div>
              <strong>
                SPORT<span>FIT</span>
              </strong>
              <small>PERFORMANCE &amp; FITNESS</small>
            </div>
          </button>

          <nav className="portal-nav" aria-label="Navegação pública">
            <button type="button" className={section === "inicio" ? "pnav active" : "pnav"} onClick={() => go("inicio")}>
              Início
            </button>

            <div
              className="pnav-drop"
              onMouseEnter={() => setOpenMenu("inst")}
              onMouseLeave={() => setOpenMenu(null)}
            >
              <button
                type="button"
                className={["entidades", "clubes", "modalidades", "contato"].includes(section) ? "pnav active" : "pnav"}
                onClick={() => setOpenMenu(openMenu === "inst" ? null : "inst")}
              >
                Institucional <Icon name="chevronDown" size={14} />
              </button>
              {openMenu === "inst" && (
                <div className="pnav-panel wide">
                  <div className="pnav-grid">
                    <button type="button" onClick={() => go("entidades")}>
                      <strong>Entidades e Federações</strong>
                      <span>Organizações integradas ao Sportfit</span>
                    </button>
                    <button type="button" onClick={() => go("clubes")}>
                      <strong>Clubes Filiados</strong>
                      <span>Rede de associações participantes</span>
                    </button>
                    <button type="button" onClick={() => go("modalidades")}>
                      <strong>Modalidades</strong>
                      <span>Esportes, categorias e regras</span>
                    </button>
                    <button type="button" onClick={() => go("contato")}>
                      <strong>Filie-se / Atendimento</strong>
                      <span>Fale com a equipe ou entidade</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div
              className="pnav-drop"
              onMouseEnter={() => setOpenMenu("comp")}
              onMouseLeave={() => setOpenMenu(null)}
            >
              <button
                type="button"
                className={["eventos", "rankings"].includes(section) ? "pnav active" : "pnav"}
                onClick={() => setOpenMenu(openMenu === "comp" ? null : "comp")}
              >
                Competições <Icon name="chevronDown" size={14} />
              </button>
              {openMenu === "comp" && (
                <div className="pnav-panel">
                  <button type="button" className="pnav-item" onClick={() => go("eventos")}>
                    Calendário de Eventos
                  </button>
                  <button type="button" className="pnav-item" onClick={() => go("rankings")}>
                    Circuitos &amp; Rankings
                  </button>
                  <button type="button" className="pnav-item" onClick={() => go("rankings")}>
                    Quadro de Recordes
                  </button>
                </div>
              )}
            </div>

            <button type="button" className={section === "noticias" ? "pnav active" : "pnav"} onClick={() => go("noticias")}>
              Notícias
            </button>
            <button type="button" className={section === "documentos" ? "pnav active" : "pnav"} onClick={() => go("documentos")}>
              Transparência
            </button>
          </nav>

          <div className="portal-header-actions">
            <button type="button" className="portal-cta-admin" onClick={onOpenAdmin}>
              <Icon name="shield" size={15} />
              <span>{isAuthenticated ? "Ir para o painel" : "Área Administrativa"}</span>
            </button>
            <button
              type="button"
              className="portal-mobile-btn"
              onClick={() => setMobileOpen(!mobileOpen)}
              aria-label="Abrir menu"
            >
              ☰
            </button>
          </div>
        </div>

        {mobileOpen && (
          <div className="portal-mobile-menu">
            {([
              ["inicio", "Início"],
              ["eventos", "Calendário de Eventos"],
              ["rankings", "Circuitos, Rankings e Recordes"],
              ["modalidades", "Modalidades"],
              ["entidades", "Entidades e Federações"],
              ["clubes", "Clubes Filiados"],
              ["noticias", "Notícias"],
              ["documentos", "Documentos / Transparência"],
              ["contato", "Atendimento / Filie-se"],
            ] as [PortalSection, string][]).map(([id, label]) => (
              <button key={id} type="button" onClick={() => go(id)}>
                {label}
              </button>
            ))}
            <button type="button" className="mobile-admin-btn" onClick={onOpenAdmin}>
              {isAuthenticated ? "Ir para o painel" : "Área Administrativa"}
            </button>
          </div>
        )}
      </header>

      {/* CONTEÚDO PRINCIPAL */}
      <main className="portal-main">
        {section === "inicio" && (
          <>
            {/* HERO BENTO GRID (inspirado diretamente no HeroBanner FCDA) */}
            <section className="p-hero">
              <div className="p-hero-dots" />
              <div className="p-hero-glow-1" />
              <div className="p-hero-glow-2" />

              <div className="portal-container p-hero-inner">
                <div className="p-hero-head">
                  <div className="p-hero-copy">
                    <div className="p-pill-emerald">
                      <span className="pulse-dot" />
                      Plataforma oficial • {db.entidades.filter((e) => e.situacao === "Ativa").length} entidades integradas
                    </div>
                    <h1>O Esporte Conectado em Alta Performance</h1>
                    <p>
                      Acompanhe o calendário oficial de eventos, circuitos por temporada, rankings,
                      recordes e notícias de federações, clubes e atletas em um só lugar.
                    </p>
                  </div>
                  <div className="p-hero-buttons">
                    <button type="button" className="p-btn-emerald" onClick={() => go("eventos")}>
                      <Icon name="calendar" size={16} /> Calendário Oficial
                    </button>
                    <button type="button" className="p-btn-glass" onClick={() => go("rankings")}>
                      <Icon name="trophy" size={16} /> Rankings &amp; Circuitos
                    </button>
                  </div>
                </div>

                {/* BENTO GRID */}
                <div className="p-bento">
                  <button
                    type="button"
                    className="p-bento-main"
                    onClick={() => (mainNews ? setSelectedNews(mainNews) : go("noticias"))}
                  >
                    <img src="/sportfit-symbol.png" alt="" className="p-bento-watermark" />
                    <div className="p-bento-overlay" />
                    <div className="p-bento-content">
                      <span className="p-tag-emerald">Destaque Principal</span>
                      <h2>{mainNews ? mainNews.titulo : "Sportfit — Gestão e Eventos Esportivos"}</h2>
                      <p>
                        {mainNews
                          ? mainNews.resumo
                          : "Tecnologia completa para entidades, federações, clubes e atletas com inscrições e resultados em tempo real."}
                      </p>
                      <span className="p-bento-cta">Ler matéria completa →</span>
                    </div>
                  </button>

                  <div className="p-bento-side">
                    {/* Próxima Competição */}
                    <button
                      type="button"
                      className="p-bento-card p-bento-event"
                      onClick={() => (nextEvent ? setSelectedEvent(nextEvent) : go("eventos"))}
                    >
                      <div className="p-bento-card-top">
                        <span className="p-pill-live">
                          <i /> Próxima Competição
                        </span>
                        <span className="p-bento-chip">
                          {nextEvent ? getSportName(db, nextEvent.modalidadeId) : "Calendário"}
                        </span>
                      </div>
                      <div className="p-bento-card-body">
                        <div className="p-bento-date">
                          <Icon name="calendar" size={15} />
                          {nextEvent ? formatDate(nextEvent.data) : "Em breve"}
                        </div>
                        <h3>{nextEvent ? nextEvent.nome : "Confira as próximas etapas oficiais"}</h3>
                        {nextEvent && <small>{nextEvent.local} · {nextEvent.cidade}</small>}
                      </div>
                      <div className="p-bento-card-foot">
                        <span>Ver detalhes e inscrições</span>
                        <span>→</span>
                      </div>
                    </button>

                    {/* Em evidência / Circuito ativo */}
                    <button
                      type="button"
                      className="p-bento-card p-bento-secondary"
                      onClick={() => (secondaryNews ? setSelectedNews(secondaryNews) : go("rankings"))}
                    >
                      <div className="p-bento-card-top">
                        <span className="p-tag-blue">
                          {secondaryNews ? secondaryNews.categoria : "Circuito Oficial"}
                        </span>
                      </div>
                      <div className="p-bento-card-body">
                        <h3>
                          {secondaryNews
                            ? secondaryNews.titulo
                            : activeCircuit
                              ? `${activeCircuit.nome} · Temporada ${activeCircuit.temporada}`
                              : "Rankings e Recordes Oficiais"}
                        </h3>
                        <small>
                          {secondaryNews
                            ? formatDate(secondaryNews.dataPublicacao)
                            : "Acompanhe a pontuação acumulada e classificação por clubes"}
                        </small>
                      </div>
                      <div className="p-bento-card-foot">
                        <span>{secondaryNews ? "Ler mais" : "Ver classificação"}</span>
                        <span>→</span>
                      </div>
                    </button>
                  </div>
                </div>

                {/* FAIXA DE NÚMEROS (espelhando FCDA) */}
                <div className="p-stats-strip">
                  {[
                    { value: db.entidades.filter((e) => e.situacao === "Ativa").length, label: "Entidades ativas", ctx: "Gestão independente", icon: "building" },
                    { value: db.atletas.length, label: "Atletas registrados", ctx: "Cadastro central único", icon: "person" },
                    { value: db.clubes.length, label: "Clubes e associações", ctx: "Rede filiada", icon: "users" },
                    { value: upcomingEvents.length, label: "Eventos oficiais", ctx: "Temporada atual", icon: "calendar" },
                  ].map((s) => (
                    <div className="p-stat-cell" key={s.label}>
                      <span className="p-stat-icon"><Icon name={s.icon} size={17} /></span>
                      <strong>{s.value}</strong>
                      <span className="p-stat-label">{s.label}</span>
                      <small>{s.ctx}</small>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            {/* ACESSO RÁPIDO (6 cards como FCDA) */}
            <section className="portal-section">
              <div className="portal-container">
                <div className="p-sec-head">
                  <div>
                    <div className="eyebrow blue">SERVIÇOS &amp; PORTAIS</div>
                    <h2>Acesso Rápido</h2>
                  </div>
                  <p>Acesse calendários, rankings, clubes filiados, documentos oficiais e atendimento.</p>
                </div>

                <div className="p-quick-grid">
                  {[
                    { icon: "calendar", tone: "emerald", title: "Calendário de Eventos", desc: "Datas de etapas, campeonatos, valores individuais e por equipe e status de inscrições.", action: "Acessar calendário", to: "eventos" as PortalSection },
                    { icon: "trophy", tone: "blue", title: "Circuitos e Rankings", desc: "Pontuação acumulada por etapas, classificação individual, por clube e quadro de recordes.", action: "Ver pontuação geral", to: "rankings" as PortalSection },
                    { icon: "users", tone: "navy", title: "Clubes Filiados", desc: "Conheça a rede de clubes e associações vinculados às entidades e federações.", action: "Conhecer a rede", to: "clubes" as PortalSection },
                    { icon: "fileText", tone: "blue", title: "Portal da Transparência", desc: "Regulamentos, editais, atas e boletins técnicos publicados pelas organizações.", action: "Consultar documentos", to: "documentos" as PortalSection },
                    { icon: "building", tone: "emerald", title: "Entidades e Federações", desc: "Espaços institucionais independentes com modalidades e calendários próprios.", action: "Explorar entidades", to: "entidades" as PortalSection },
                    { icon: "message", tone: "navy", title: "Filiação e Atendimento", desc: "Solicite filiação do seu clube ou abra um chamado direto para nossa secretaria.", action: "Fale conosco", to: "contato" as PortalSection },
                  ].map((c) => (
                    <button key={c.title} type="button" className="p-quick-card" onClick={() => go(c.to)}>
                      <div className={`p-quick-icon tone-${c.tone}`}>
                        <Icon name={c.icon} size={22} />
                      </div>
                      <h3>{c.title}</h3>
                      <p>{c.desc}</p>
                      <div className="p-quick-foot">
                        <span>{c.action}</span>
                        <span>→</span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </section>

            {/* MODALIDADES */}
            <section className="portal-section alt">
              <div className="portal-container">
                <div className="p-sec-head">
                  <div>
                    <div className="eyebrow blue">ESPORTES INTEGRADOS</div>
                    <h2>Nossas Modalidades</h2>
                  </div>
                  <button type="button" className="link-btn" onClick={() => go("modalidades")}>
                    Ver todas as modalidades →
                  </button>
                </div>

                <div className="p-sports-grid">
                  {db.modalidades.slice(0, 4).map((m, i) => {
                    const catCount = db.categorias.filter((c) => c.modalidadeId === m.id).length;
                    const entCount = db.vinculosModalidade.filter((v) => v.modalidadeId === m.id && v.situacao === "Aprovada").length;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        className="p-sport-card"
                        style={{ background: SPORT_GRADIENTS[i % SPORT_GRADIENTS.length] }}
                        onClick={() => go("modalidades")}
                      >
                        <div className="p-sport-top">
                          <span className="p-sport-code">{m.codigo || "SPT"}</span>
                          <span className="p-sport-fmt">{m.formato}</span>
                        </div>
                        <div className="p-sport-bottom">
                          <h3>{m.nome}</h3>
                          <p>{m.descricao}</p>
                          <div className="p-sport-meta">
                            <span>{catCount} categorias</span>
                            <span>•</span>
                            <span>{entCount} entidades</span>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* ÚLTIMAS NOTÍCIAS */}
            <section className="portal-section">
              <div className="portal-container">
                <div className="p-sec-head">
                  <div>
                    <div className="eyebrow blue">COMUNICAÇÃO</div>
                    <h2>Últimas Notícias</h2>
                  </div>
                  <button type="button" className="link-btn" onClick={() => go("noticias")}>
                    Portal de notícias completo →
                  </button>
                </div>

                <div className="p-news-grid">
                  {publishedNews.slice(0, 3).map((n) => (
                    <button key={n.id} type="button" className="p-news-card" onClick={() => setSelectedNews(n)}>
                      <div className="p-news-cover">
                        <span className="p-news-cat">{n.categoria}</span>
                        <img src="/sportfit-symbol.png" alt="" />
                      </div>
                      <div className="p-news-body">
                        <small>{formatDate(n.dataPublicacao)} · {getEntityName(db, n.entidadeId)}</small>
                        <h3>{n.titulo}</h3>
                        <p>{n.resumo}</p>
                      </div>
                      <div className="p-news-foot">
                        <span>Ler matéria completa</span>
                        <span>→</span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </section>

            {/* PRÓXIMAS COMPETIÇÕES (seção escura como FCDA) */}
            {upcomingEvents.length > 0 && (
              <section className="p-events-dark">
                <div className="p-hero-dots" />
                <div className="portal-container p-events-grid">
                  <div className="p-events-intro">
                    <span className="p-pill-emerald">
                      <Icon name="calendar" size={13} /> Calendário Oficial
                    </span>
                    <h2>Próximas Competições</h2>
                    <p>
                      Confira as etapas e campeonatos homologados pelas entidades no Sportfit.
                      Consulte vagas, categorias e inscrições individuais ou por equipe.
                    </p>
                    <button type="button" className="p-btn-emerald" onClick={() => go("eventos")}>
                      Ver calendário completo →
                    </button>
                  </div>
                  <div className="p-events-list">
                    {upcomingEvents.slice(0, 4).map((ev) => (
                      <button key={ev.id} type="button" className="p-event-row" onClick={() => setSelectedEvent(ev)}>
                        <div className="p-event-icon">
                          <Icon name="calendar" size={18} />
                        </div>
                        <div className="p-event-main">
                          <div className="p-event-meta">
                            <span className="text-emerald-bright">{formatDate(ev.data)}</span>
                            <span>•</span>
                            <span>{getSportName(db, ev.modalidadeId)}</span>
                          </div>
                          <h3>{ev.nome}</h3>
                          <small>{ev.local} · {ev.cidade}</small>
                        </div>
                        <span className="p-event-arrow">Detalhes →</span>
                      </button>
                    ))}
                  </div>
                </div>
              </section>
            )}

            {publishedResults.length > 0 && (
              <section className="portal-section">
                <div className="portal-container page-stack">
                  <div className="p-sec-head"><div><div className="eyebrow blue">AO VIVO E PUBLICADO</div><h2>Últimos resultados oficiais</h2></div></div>
                  <div className="records p-public-results">
                    {publishedResults.map((result) => {
                      const athlete = result.tipoParticipacao === "Equipe" ? db.equipes.find((team) => team.id === result.equipeId)?.nome : getAthleteName(db, result.atletaId);
                      return <article className="record" key={result.id}><div className="rank-pos">{result.desqualificado ? "DQ" : `${result.posicao}º`}</div><div className="record-main"><strong>{athlete || "Participante"}</strong><div className="record-meta"><span><em>Evento:</em> {getEventName(db, result.eventoId)}</span><span><em>Clube:</em> {getClubName(db, result.clubeId)}</span>{result.serie && result.raia && <span><em>Série/Raia:</em> {result.serie}/{result.raia}</span>}<span><em>Marca:</em> {result.marca}</span></div></div>{result.recorde && <Badge label="Recorde" tone="amber" />}<Badge label="Publicado" tone="green" /></article>;
                    })}
                  </div>
                </div>
              </section>
            )}

            {/* PARCEIROS E APOIO INSTITUCIONAL (sincronizado ao vivo!) */}
            {portalPartners.length > 0 && (
              <section className="portal-section">
                <div className="portal-container">
                  <div className="p-sec-center">
                    <div className="eyebrow blue">PARCERIAS</div>
                    <h2>Quem Apoia o Esporte no Sportfit</h2>
                  </div>

                  {(["Patrocinador", "Parceiro institucional", "Apoiador", "Fornecedor"] as Parceiro["tipo"][]).map(
                    (tipo) => {
                      const items = portalPartners.filter((p) => p.tipo === tipo);
                      if (!items.length) return null;
                      return (
                        <div className="p-partner-group" key={tipo}>
                          <h4>{tipo === "Patrocinador" ? "Patrocinadores Oficiais" : tipo}</h4>
                          <div className="p-partner-grid">
                            {items.map((p) => (
                              <div key={p.id} className={p.destaquePortal ? "p-partner-card spotlight" : "p-partner-card"}>
                                <span className={`tier-badge tier-${p.cota.toLowerCase()}`}>{p.cota}</span>
                                <strong>{p.nome}</strong>
                                <small>{getEntityName(db, p.entidadeId)}</small>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    }
                  )}
                </div>
              </section>
            )}

            {/* BANNER FINAL DE CONVERSÃO */}
            <section className="p-final-cta">
              <div className="portal-container p-final-cta-inner">
                <span className="p-pill-emerald">Faça parte da plataforma</span>
                <h2>Filie seu clube ou gerencie sua federação com tecnologia Sportfit</h2>
                <p>
                  Gestão independente por entidade, inscrições individuais e por equipe,
                  circuitos automáticos e financeiro integrado em um único ecossistema.
                </p>
                <div className="p-hero-buttons" style={{ justifyContent: "center" }}>
                  <button type="button" className="p-btn-emerald" onClick={() => go("contato")}>
                    Solicitar filiação →
                  </button>
                  <button type="button" className="p-btn-glass" onClick={onOpenAdmin}>
                    Acessar Área Administrativa
                  </button>
                </div>
              </div>
            </section>
          </>
        )}

        {/* SUBPÁGINA: EVENTOS */}
        {section === "eventos" && (
          <section className="portal-section">
            <div className="portal-container page-stack">
              <div className="p-sec-head">
                <div>
                  <div className="eyebrow blue">COMPETIÇÕES</div>
                  <h1>Calendário de Eventos</h1>
                </div>
                <div className="row-actions">
                  <select className="compact-select" value={eventEntFilter} onChange={(e) => setEventEntFilter(e.target.value)}>
                    <option value="">Todas as entidades</option>
                    {db.entidades.map((e) => <option key={e.id} value={e.id}>{e.sigla} · {e.nome}</option>)}
                  </select>
                  <select className="compact-select" value={eventSportFilter} onChange={(e) => setEventSportFilter(e.target.value)}>
                    <option value="">Todas as modalidades</option>
                    {db.modalidades.map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}
                  </select>
                </div>
              </div>
              <div className="modern-grid">
                {upcomingEvents
                  .filter((e) => (!eventEntFilter || e.entidadeId === eventEntFilter) && (!eventSportFilter || e.modalidadeId === eventSportFilter))
                  .map((ev) => (
                    <article key={ev.id} className="modern-card">
                      <div className="card-accent" />
                      <div className="modern-card-body">
                        <div className="mc-head">
                          <div className="mc-title">
                            <strong>{ev.nome}</strong>
                            <span className="muted-sm">{getEntityName(db, ev.entidadeId)} · {getSportName(db, ev.modalidadeId)}</span>
                          </div>
                          <Badge label={ev.situacao} tone={statusTone(ev.situacao)} />
                        </div>
                        <div className="record-meta">
                          <span><em>Data:</em> {formatDate(ev.data)}</span>
                          <span><em>Local:</em> {ev.local} ({ev.cidade})</span>
                          <span><em>Individual:</em> {money(ev.valorInscricao)}</span>
                          {ev.permiteEquipe && <span><em>Equipe:</em> {money(ev.valorEquipe || 0)}</span>}
                        </div>
                        <div className="mc-foot">
                          <span className="muted-sm">{ev.loteAtual}</span>
                          <button type="button" className="primary sm" onClick={() => setSelectedEvent(ev)}>
                            Ver detalhes →
                          </button>
                        </div>
                      </div>
                    </article>
                  ))}
              </div>
            </div>
          </section>
        )}

        {/* SUBPÁGINA: MODALIDADES */}
        {section === "modalidades" && (
          <section className="portal-section">
            <div className="portal-container page-stack">
              <div className="p-sec-head">
                <div>
                  <div className="eyebrow blue">ESPORTES</div>
                  <h1>Modalidades Oficiais</h1>
                </div>
              </div>
              <div className="modern-grid">
                {db.modalidades.map((m, i) => {
                  const cats = db.categorias.filter((c) => c.modalidadeId === m.id);
                  const ents = db.vinculosModalidade
                    .filter((v) => v.modalidadeId === m.id && v.situacao === "Aprovada")
                    .map((v) => db.entidades.find((e) => e.id === v.entidadeId)?.sigla)
                    .filter(Boolean);
                  return (
                    <article key={m.id} className="modern-card">
                      <div className="card-accent" style={{ background: SPORT_GRADIENTS[i % SPORT_GRADIENTS.length] }} />
                      <div className="modern-card-body">
                        <div className="mc-head">
                          <div className="mc-title">
                            <strong>{m.nome}</strong>
                            <span className="muted-sm">{m.formato} · Resultado por {m.unidadeResultado}</span>
                          </div>
                          <Badge label={m.situacao} tone={statusTone(m.situacao)} />
                        </div>
                        <p className="muted">{m.descricao}</p>
                        <div className="chip-row">
                          {cats.map((c) => <Badge key={c.id} label={c.nome} tone="blue" />)}
                        </div>
                        <div className="mc-foot">
                          <span className="muted-sm">Entidades habilitadas: {ents.join(", ") || "Nenhuma ainda"}</span>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          </section>
        )}

        {/* SUBPÁGINA: ENTIDADES */}
        {section === "entidades" && (
          <section className="portal-section">
            <div className="portal-container page-stack">
              <div className="p-sec-head">
                <div>
                  <div className="eyebrow blue">INSTITUCIONAL</div>
                  <h1>Entidades e Federações</h1>
                </div>
              </div>
              <div className="modern-grid">
                {db.entidades.filter((e) => e.situacao !== "Inativa").map((ent) => (
                  <article key={ent.id} className="modern-card">
                    <div className="card-accent" style={{ background: ent.corTema }} />
                    <div className="modern-card-body">
                      <div className="mc-head">
                        <div className="entity-avatar" style={{ background: ent.corTema }}>{ent.sigla.slice(0, 4)}</div>
                        <div className="mc-title">
                          <strong>{ent.nome}</strong>
                          <span className="muted-sm">{ent.tipo} · {ent.cidade}/{ent.estado}</span>
                        </div>
                      </div>
                      <div className="chip-row">
                        {getEnabledSportIds(db, ent.id).map((sid) => (
                          <Badge key={sid} label={getSportName(db, sid)} tone="blue" />
                        ))}
                      </div>
                      <div className="mc-contacts">
                        <span className="muted-sm">{ent.email}</span>
                        <span className="muted-sm">{ent.telefone}</span>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* SUBPÁGINA: CLUBES */}
        {section === "clubes" && (
          <section className="portal-section">
            <div className="portal-container page-stack">
              <div className="p-sec-head">
                <div>
                  <div className="eyebrow blue">REDE ESPORTIVA</div>
                  <h1>Clubes e Associações Filiados</h1>
                </div>
              </div>
              <div className="modern-grid">
                {db.clubes.map((c) => (
                  <article key={c.id} className="modern-card">
                    <div className="modern-card-body">
                      <div className="mc-head">
                        <div className="crest-square logo-avatar" style={c.logoUrl ? { background: "#fff" } : undefined}>{c.logoUrl ? <img src={c.logoUrl} alt={`Logo ${c.nome}`} /> : (c.sigla || c.nome.slice(0, 2).toUpperCase())}</div>
                        <div className="mc-title">
                          <strong>{c.nome}</strong>
                          <span className="muted-sm">{c.cidade}/{c.estado}</span>
                        </div>
                        <Badge label={c.situacao} tone={statusTone(c.situacao)} />
                      </div>
                      <div className="chip-row">
                        {db.filiacoes.filter((f) => f.clubeId === c.id && f.situacao === "Ativo").map((f) => (
                          <Badge key={f.id} label={db.entidades.find((e) => e.id === f.entidadeId)?.sigla || "ENT"} tone="green" />
                        ))}
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* SUBPÁGINA: RANKINGS, CIRCUITOS E RECORDES */}
        {section === "rankings" && (
          <section className="portal-section">
            <div className="portal-container page-stack">
              <div className="p-sec-head">
                <div>
                  <div className="eyebrow blue">COMPETIÇÕES</div>
                  <h1>Circuitos, Rankings e Recordes</h1>
                </div>
                <select className="compact-select" value={rankingSportFilter} onChange={(e) => setRankingSportFilter(e.target.value)}>
                  <option value="">Todas as modalidades</option>
                  {db.modalidades.map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}
                </select>
              </div>

              {activeCircuit && (
                <section className="list-panel table-wrap">
                  <div className="list-toolbar">
                    <strong>{activeCircuit.nome} — Temporada {activeCircuit.temporada}</strong>
                    <Badge label="Classificação oficial" tone="green" />
                  </div>
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Pos.</th>
                        <th>Atleta / Equipe</th>
                        <th>Clube</th>
                        <th className="num">Etapas</th>
                        <th className="num">Vitórias</th>
                        <th className="num">Pontuação</th>
                      </tr>
                    </thead>
                    <tbody>
                      {topStandings.map((r, i) => (
                        <tr key={r.key}>
                          <td><strong>{i + 1}º</strong></td>
                          <td><strong>{r.nome}</strong></td>
                          <td>{r.subtitulo}</td>
                          <td className="num">{r.etapasDisputadas}</td>
                          <td className="num">{r.vitorias}</td>
                          <td className="num"><strong className="text-blue">{r.total} pts</strong></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </section>
              )}

              <section className="list-panel table-wrap">
                <div className="list-toolbar"><strong>Ranking Geral por Resultados Publicados</strong></div>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Pos.</th>
                      <th>Atleta</th>
                      <th>Clube</th>
                      <th>Modalidade</th>
                      <th className="num">Pódios</th>
                      <th className="num">Pontos</th>
                    </tr>
                  </thead>
                  <tbody>
                    {computeRankings(db, "", rankingSportFilter).map((r, i) => (
                      <tr key={r.key}>
                        <td><strong>{i + 1}º</strong></td>
                        <td><strong>{r.nome}</strong></td>
                        <td>{r.clube}</td>
                        <td>{r.modalidade}</td>
                        <td className="num">{r.podios}</td>
                        <td className="num"><strong>{r.pontos} pts</strong></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>

              <section className="list-panel">
                <div className="list-toolbar"><strong>Quadro de Recordes</strong></div>
                <div className="records">
                  {db.recordes.map((rec) => (
                    <article className="record" key={rec.id}>
                      <div className="record-main">
                        <strong>{rec.titulo} — {rec.marca}</strong>
                        <div className="record-meta">
                          <span><em>Detentor:</em> {rec.detentor}</span>
                          <span><em>Âmbito:</em> {rec.ambito}</span>
                          <span><em>Data:</em> {formatDate(rec.dataRegistro)}</span>
                        </div>
                      </div>
                      <Badge label={rec.situacao} tone={statusTone(rec.situacao)} />
                    </article>
                  ))}
                </div>
              </section>
            </div>
          </section>
        )}

        {/* SUBPÁGINA: NOTÍCIAS */}
        {section === "noticias" && (
          <section className="portal-section">
            <div className="portal-container page-stack">
              <div className="p-sec-head">
                <div>
                  <div className="eyebrow blue">COMUNICAÇÃO</div>
                  <h1>Notícias e Comunicados</h1>
                </div>
                <div className="pill-filters">
                  {["", "Eventos", "Resultados", "Comunicado", "Institucional", "Geral"].map((c) => (
                    <button key={c || "todas"} type="button" className={newsCategoryFilter === c ? "pill-filter active" : "pill-filter"} onClick={() => setNewsCategoryFilter(c)}>
                      {c || "Todas"}
                    </button>
                  ))}
                </div>
              </div>
              <div className="p-news-grid">
                {publishedNews
                  .filter((n) => !newsCategoryFilter || n.categoria === newsCategoryFilter)
                  .map((n) => (
                    <button key={n.id} type="button" className="p-news-card" onClick={() => setSelectedNews(n)}>
                      <div className="p-news-cover">
                        <span className="p-news-cat">{n.categoria}</span>
                        <img src="/sportfit-symbol.png" alt="" />
                      </div>
                      <div className="p-news-body">
                        <small>{formatDate(n.dataPublicacao)} · {n.autor}</small>
                        <h3>{n.titulo}</h3>
                        <p>{n.resumo}</p>
                      </div>
                      <div className="p-news-foot">
                        <span>Ler matéria completa</span>
                        <span>→</span>
                      </div>
                    </button>
                  ))}
              </div>
            </div>
          </section>
        )}

        {/* SUBPÁGINA: DOCUMENTOS / TRANSPARÊNCIA */}
        {section === "documentos" && (
          <section className="portal-section">
            <div className="portal-container page-stack">
              <div className="p-sec-head">
                <div>
                  <div className="eyebrow blue">TRANSPARÊNCIA</div>
                  <h1>Documentos Públicos</h1>
                </div>
              </div>
              <section className="list-panel">
                <div className="records">
                  {publicDocs.map((doc) => (
                    <article className="record" key={doc.id}>
                      <div className="record-main">
                        <strong>{doc.titulo}</strong>
                        <div className="record-meta">
                          <span><em>Entidade:</em> {getEntityName(db, doc.entidadeId)}</span>
                          <span><em>Tipo:</em> {doc.categoria}</span>
                          <span><em>Versão:</em> {doc.versao}</span>
                          <span><em>Publicado em:</em> {formatDate(doc.dataPublicacao)}</span>
                        </div>
                      </div>
                      <Badge label={doc.categoria} tone="blue" />
                    </article>
                  ))}
                </div>
              </section>
            </div>
          </section>
        )}

        {/* SUBPÁGINA: CONTATO / FILIAÇÃO (gera chamado real no painel!) */}
        {section === "contato" && (
          <section className="portal-section">
            <div className="portal-container">
              <div className="p-contact-grid">
                <div className="page-stack">
                  <div className="eyebrow blue">ATENDIMENTO &amp; FILIAÇÃO</div>
                  <h1>Fale com a equipe Sportfit</h1>
                  <p className="muted">
                    Envie dúvidas sobre inscrições, filiação de clubes, habilitação de entidades ou
                    suporte técnico. Sua mensagem entra automaticamente na fila de <strong>Atendimento</strong> do painel administrativo.
                  </p>
                  <div className="p-contact-info">
                    <div><strong>E-mail</strong><span>contato@sportfit.com.br</span></div>
                    <div><strong>Telefone</strong><span>(11) 3344-8800</span></div>
                    <div><strong>Atendimento</strong><span>Segunda a sexta, 8h às 18h</span></div>
                  </div>
                </div>

                <form className="panel" onSubmit={submitContact}>
                  <h3>Enviar solicitação</h3>
                  {contactSent && (
                    <div className="login-alert-success">
                      Chamado registrado com sucesso! Protocolo: <strong>{contactSent}</strong>
                    </div>
                  )}
                  <div className="fields-grid">
                    <div className="field">
                      <label>Nome *</label>
                      <input required value={contactForm.nome} onChange={(e) => setContactForm({ ...contactForm, nome: e.target.value })} />
                    </div>
                    <div className="field">
                      <label>E-mail *</label>
                      <input type="email" required value={contactForm.email} onChange={(e) => setContactForm({ ...contactForm, email: e.target.value })} />
                    </div>
                    <div className="field">
                      <label>Entidade destino</label>
                      <select value={contactForm.entidadeId} onChange={(e) => setContactForm({ ...contactForm, entidadeId: e.target.value })}>
                        <option value="">Sportfit (Geral)</option>
                        {db.entidades.map((e) => <option key={e.id} value={e.id}>{e.sigla} · {e.nome}</option>)}
                      </select>
                    </div>
                    <div className="field">
                      <label>Categoria</label>
                      <select
                        value={contactForm.categoria}
                        onChange={(e) => setContactForm({ ...contactForm, categoria: e.target.value as typeof contactForm.categoria })}
                      >
                        {["Inscrição", "Pagamento", "Filiação", "Resultado", "Técnico", "Outro"].map((c) => <option key={c}>{c}</option>)}
                      </select>
                    </div>
                    <div className="field field-full">
                      <label>Assunto *</label>
                      <input required value={contactForm.assunto} onChange={(e) => setContactForm({ ...contactForm, assunto: e.target.value })} />
                    </div>
                    <div className="field field-full">
                      <label>Mensagem *</label>
                      <textarea rows={4} required value={contactForm.mensagem} onChange={(e) => setContactForm({ ...contactForm, mensagem: e.target.value })} />
                    </div>
                  </div>
                  <button type="submit" className="primary">Enviar mensagem</button>
                </form>
              </div>
            </div>
          </section>
        )}
      </main>

      {/* FOOTER (5 colunas, espelhando FCDA) */}
      <footer className="portal-footer">
        <div className="portal-container portal-footer-grid">
          <div className="pf-brand-col">
            <div className="portal-brand light">
              <img src="/sportfit-symbol.png" alt="" />
              <div>
                <strong>
                  SPORT<span>FIT</span>
                </strong>
                <small>PERFORMANCE &amp; FITNESS</small>
              </div>
            </div>
            <p>
              Plataforma completa de gestão esportiva para entidades, federações, clubes e atletas,
              integrando eventos, circuitos, rankings e financeiro.
            </p>
          </div>

          <div>
            <h4>Navegação</h4>
            <ul>
              <li><button type="button" onClick={() => go("entidades")}>Entidades</button></li>
              <li><button type="button" onClick={() => go("modalidades")}>Modalidades</button></li>
              <li><button type="button" onClick={() => go("eventos")}>Competições</button></li>
              <li><button type="button" onClick={() => go("noticias")}>Notícias</button></li>
              <li><button type="button" onClick={() => go("contato")}>Contato</button></li>
            </ul>
          </div>

          <div>
            <h4>Recursos</h4>
            <ul>
              <li><button type="button" onClick={() => go("rankings")}>Rankings e Circuitos</button></li>
              <li><button type="button" onClick={() => go("documentos")}>Transparência</button></li>
              <li><button type="button" onClick={() => go("clubes")}>Clubes Filiados</button></li>
              <li><button type="button" onClick={() => go("contato")}>Filie-se</button></li>
              <li><button type="button" onClick={onOpenAdmin}>Área Administrativa</button></li>
            </ul>
          </div>

          <div>
            <h4>Contato &amp; Newsletter</h4>
            <p className="pf-info">contato@sportfit.com.br</p>
            <p className="pf-info">(11) 3344-8800</p>
            <p className="pf-info">Seg–Sex: 8h às 18h</p>
            <form onSubmit={submitNewsletter} className="pf-newsletter">
              <input
                type="email"
                required
                placeholder="Seu e-mail"
                value={newsletterEmail}
                onChange={(e) => setNewsletterEmail(e.target.value)}
              />
              <button type="submit">Enviar</button>
            </form>
            {newsletterMsg && <small className="text-emerald-bright">{newsletterMsg}</small>}
          </div>
        </div>
        <div className="portal-footer-bottom">
          <div className="portal-container portal-footer-bottom-inner">
            <span>Sportfit — Gestão Esportiva</span>
            <span>© {new Date().getFullYear()} Todos os direitos reservados.</span>
          </div>
        </div>
      </footer>

      {selectedNews && (
        <Modal eyebrow={`${selectedNews.categoria} · ${formatDate(selectedNews.dataPublicacao)}`} title={selectedNews.titulo} onClose={() => setSelectedNews(null)}>
          <div className="page-stack">
            <span className="muted-sm">Publicado por {selectedNews.autor} · {getEntityName(db, selectedNews.entidadeId)}</span>
            <p style={{ lineHeight: 1.7, color: "#273e5c" }}>{selectedNews.resumo}</p>
          </div>
        </Modal>
      )}

      {selectedEvent && (
        <Modal eyebrow={getSportName(db, selectedEvent.modalidadeId)} title={selectedEvent.nome} onClose={() => setSelectedEvent(null)}>
          <div className="page-stack">
            <div className="detail-grid">
              <div><span className="muted">Entidade</span><strong>{getEntityName(db, selectedEvent.entidadeId)}</strong></div>
              <div><span className="muted">Data</span><strong>{formatDate(selectedEvent.data)}</strong></div>
              <div><span className="muted">Local</span><strong>{selectedEvent.local} ({selectedEvent.cidade})</strong></div>
              <div><span className="muted">Individual</span><strong>{money(selectedEvent.valorInscricao)}</strong></div>
              <div><span className="muted">Equipe</span><strong>{selectedEvent.permiteEquipe ? money(selectedEvent.valorEquipe || 0) : "Não disponível"}</strong></div>
              <div><span className="muted">Situação</span><Badge label={selectedEvent.situacao} tone={statusTone(selectedEvent.situacao)} /></div>
            </div>
            <div className="dialog-actions">
              <button type="button" className="secondary" onClick={() => setSelectedEvent(null)}>Fechar</button>
              <button type="button" className="primary" onClick={() => { setSelectedEvent(null); onOpenAdmin(); }}>
                Gerenciar inscrições no painel →
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
