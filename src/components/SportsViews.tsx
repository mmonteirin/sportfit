import { useMemo, useState, type FormEvent } from "react";
import {
  addAudit,
  computeCircuitStandings,
  computeRankings,
  formatDate,
  printTableReport,
  getActiveAthleteLink,
  getAthleteName,
  getCategoryName,
  getClubName,
  getEnabledSportIds,
  getEntityName,
  getEventName,
  getSportName,
  getTeamName,
  money,
  normalizeDoc,
  statusTone,
  todayIso,
  uid,
} from "../domain";
import { readLogoFile } from "../image";
import { gerarBalizamento, gruposBalizamento } from "../balizamento";
import { BalizamentoModal } from "./BalizamentoModal";
import type {
  Atleta,
  AthleteEmergencyContact,
  AthleteSportLinkDraft,
  CompetitionConfig,
  CompetitionStage,
  Circuito,
  CircuitFrame,
  CircuitFrameGender,
  CircuitTieBreaker,
  Database,
  EtapaCircuito,
  Evento,
  EventStatus,
  FunctionalClassificationStatus,
  Inscricao,
  Modalidade,
  Recorde,
  RegistrationType,
  Resultado,
} from "../types";
import { Icon } from "./Icons";
import { Badge, EmptyState, Modal } from "./Modal";

interface SharedProps {
  db: Database;
  selectedEntity: string;
  actorName: string;
  setDb: (updater: (prev: Database) => Database) => void;
  notify: (msg: string) => void;
}

// ============================================================
// 1. Modalidades (Catálogo central + Habilitações por entidade)
// ============================================================
export function ModalidadesView({ db, selectedEntity, actorName, setDb, notify }: SharedProps) {
  const [tab, setTab] = useState<"catalogo" | "habilitacoes">("catalogo");
  const [draft, setDraft] = useState<Modalidade | null>(null);
  const [editing, setEditing] = useState(false);
  const [reqEnt, setReqEnt] = useState(selectedEntity);
  const [reqMod, setReqMod] = useState("");
  const [reqRules, setReqRules] = useState("");

  const links = db.vinculosModalidade.filter((v) => !selectedEntity || v.entidadeId === selectedEntity);

  function saveSport(e: FormEvent) {
    e.preventDefault();
    if (!draft || !draft.nome.trim()) return;
    setDb((prev) => ({
      ...prev,
      modalidades: editing
        ? prev.modalidades.map((m) => (m.id === draft.id ? draft : m))
        : [draft, ...prev.modalidades],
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
      notify("Essa modalidade já está vinculada a essa entidade.");
      return;
    }
    setDb((prev) => ({
      ...prev,
      vinculosModalidade: [
        {
          id: uid("vm"),
          entidadeId: reqEnt,
          modalidadeId: reqMod,
          dataSolicitacao: todayIso(),
          regrasLocais: reqRules,
          situacao: "Solicitada",
        },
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
          modulo: "Modalidades",
          acao: "Aprovação",
          resumo: `Modalidade ${target ? getSportName(prev, target.modalidadeId) : ""} marcada como ${situacao}.`,
        }),
      };
    });
    notify(`Status do vínculo atualizado para ${situacao}.`);
  }

  return (
    <div className="page-stack">
      <div className="page-heading">
        <div>
          <div className="eyebrow blue">GESTÃO ESPORTIVA</div>
          <h1>Modalidades</h1>
          <p>Catálogo esportivo central e habilitações independentes por entidade (apenas aprovadas liberam novos eventos).</p>
        </div>
        <button
          type="button"
          className="primary"
          onClick={() => {
            setEditing(false);
            setDraft({
              id: uid("mod"),
              nome: "",
              codigo: "",
              formato: "Misto",
              unidadeResultado: "Tempo",
              descricao: "",
              situacao: "Ativa",
            });
          }}
        >
          <Icon name="plus" size={16} /> Nova modalidade
        </button>
      </div>

      <div className="tabs">
        <button type="button" className={tab === "catalogo" ? "tab active" : "tab"} onClick={() => setTab("catalogo")}>
          Catálogo central <span className="count">{db.modalidades.length}</span>
        </button>
        <button type="button" className={tab === "habilitacoes" ? "tab active" : "tab"} onClick={() => setTab("habilitacoes")}>
          Habilitações por entidade <span className="count">{links.length}</span>
        </button>
      </div>

      {tab === "catalogo" ? (
        <section className="list-panel">
          {db.modalidades.length ? (
            <div className="records">
              {db.modalidades.map((m) => {
                const cats = db.categorias.filter((c) => c.modalidadeId === m.id).length;
                const enabledCount = db.vinculosModalidade.filter((v) => v.modalidadeId === m.id && v.situacao === "Aprovada").length;
                return (
                  <article className="record" key={m.id}>
                    <div className="record-main">
                      <strong>{m.nome} <span className="muted-sm">({m.codigo})</span></strong>
                      <div className="record-meta">
                        <span><em>Formato:</em> {m.formato}</span>
                        <span><em>Resultado:</em> {m.unidadeResultado}</span>
                        <span><em>Categorias:</em> {cats}</span>
                        <span><em>Entidades habilitadas:</em> {enabledCount}</span>
                        {m.descricao && <span>{m.descricao}</span>}
                      </div>
                    </div>
                    <Badge label={m.situacao} tone={statusTone(m.situacao)} />
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => {
                        setEditing(true);
                        setDraft({ ...m });
                      }}
                      aria-label="Editar"
                    >
                      <Icon name="edit" size={16} />
                    </button>
                  </article>
                );
              })}
            </div>
          ) : (
            <EmptyState icon="activity" title="Catálogo vazio" description="Adicione as modalidades oferecidas na plataforma." />
          )}
        </section>
      ) : (
        <div className="page-stack">
          <section className="panel">
            <h3>Solicitar vínculo de modalidade para entidade</h3>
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

          <section className="list-panel">
            {links.length ? (
              <div className="records">
                {links.map((v) => (
                  <article className="record" key={v.id}>
                    <div className="record-main">
                      <strong>{getSportName(db, v.modalidadeId)} · {getEntityName(db, v.entidadeId)}</strong>
                      <div className="record-meta">
                        <span><em>Solicitada:</em> {formatDate(v.dataSolicitacao)}</span>
                        {v.dataAprovacao && <span><em>Aprovada:</em> {formatDate(v.dataAprovacao)}</span>}
                        {v.regrasLocais && <span><em>Regras:</em> {v.regrasLocais}</span>}
                      </div>
                    </div>
                    <Badge label={v.situacao} tone={statusTone(v.situacao)} />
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
                  </article>
                ))}
              </div>
            ) : (
              <EmptyState icon="link" title="Sem habilitações registradas" description="Use o formulário acima para vincular modalidades às entidades." />
            )}
          </section>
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
// 2. Atletas (Cadastro central + Histórico esportivo + Transferências)
// ============================================================
const FUNCTIONAL_STATUSES: FunctionalClassificationStatus[] = ["Sem status", "Nova", "Em Revisão", "Em Observação", "Confirmada (CPB)", "Confirmada (IPC)"];
const DISABILITY_TYPES = ["Geral (não oficial)", "Física", "Visual", "Intelectual", "Auditiva (não oficial)"];
const BLOOD_TYPES = ["Não informado / Limpar", "A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];
const EMPTY_FUNCTIONAL_CLASSIFICATION: NonNullable<Atleta["classificacaoFuncional"]> = {
  livreCostasBorboleta: { classe: "", status: "Sem status" },
  peito: { classe: "", status: "Sem status" },
  medley: { classe: "", status: "Sem status" },
  tipoDeficiencia: "",
  codigosExcecao: [],
  tagsElegibilidade: [],
  licencaIpc: "",
};
const EMPTY_ATHLETE_ADDRESS = { cep: "", logradouro: "", numero: "", bairro: "", complemento: "", cidade: "", estado: "Paraná", pais: "Brasil" };

export function AtletasView({ db, selectedEntity, actorName, setDb, notify }: SharedProps) {
  const [search, setSearch] = useState("");
  const [draft, setDraft] = useState<Atleta | null>(null);
  const [editing, setEditing] = useState(false);
  const [profile, setProfile] = useState<Atleta | null>(null);
  const [profileTab, setProfileTab] = useState<"historico" | "inscricoes" | "resultados">("historico");
  const [emergencyContactDraft, setEmergencyContactDraft] = useState({ nome: "", ddi: "+55", telefone: "", parentesco: "" });
  const [transfer, setTransfer] = useState<{
    clubeId: string;
    entidadeId: string;
    modalidadeId: string;
    categoriaId: string;
    dataInicio: string;
    motivo: string;
  } | null>(null);

  const list = useMemo(() => {
    const q = search.trim().toLocaleLowerCase("pt-BR");
    return db.atletas.filter((a) => {
      if (selectedEntity) {
        const hasLink = db.vinculosAtleta.some((v) => v.atletaId === a.id && v.entidadeId === selectedEntity);
        if (!hasLink) return false;
      }
      if (!q) return true;
      return (
        a.nome.toLocaleLowerCase("pt-BR").includes(q) ||
        a.documento.includes(q) ||
        a.cidade.toLocaleLowerCase("pt-BR").includes(q)
      );
    });
  }, [db.atletas, db.vinculosAtleta, selectedEntity, search]);

  const duplicateMatch = useMemo(() => {
    if (!draft) return null;
    const norm = normalizeDoc(draft.documento);
    if (norm.length < 5) return null;
    return db.atletas.find((a) => a.id !== draft.id && normalizeDoc(a.documento) === norm) || null;
  }, [draft, db.atletas]);

  function updateFunctionalStroke(stroke: "livreCostasBorboleta" | "peito" | "medley", key: "classe" | "status", value: string) {
    if (!draft) return;
    const current = draft.classificacaoFuncional || EMPTY_FUNCTIONAL_CLASSIFICATION;
    const nextStroke = key === "status"
      ? { ...current[stroke], status: value as FunctionalClassificationStatus }
      : { ...current[stroke], classe: value };
    setDraft({ ...draft, classificacaoFuncional: { ...current, [stroke]: nextStroke } });
  }

  function updateAthleteAddress(key: keyof typeof EMPTY_ATHLETE_ADDRESS, value: string) {
    if (!draft) return;
    setDraft({
      ...draft,
      endereco: { ...EMPTY_ATHLETE_ADDRESS, ...draft.endereco, [key]: value },
      ...(key === "cidade" ? { cidade: value } : {}),
    });
  }

  function updateSportLink(index: number, key: keyof AthleteSportLinkDraft, value: string) {
    if (!draft) return;
    const links = [...(draft.vinculosEsportivos || [])];
    links[index] = { ...links[index], [key]: value };
    if (key === "entidadeId") links[index].clubeId = "";
    setDraft({ ...draft, vinculosEsportivos: links });
  }

  function addEmergencyContact() {
    if (!draft || !emergencyContactDraft.nome.trim() || !emergencyContactDraft.telefone.trim()) return;
    const contact: AthleteEmergencyContact = { ...emergencyContactDraft, id: uid("emg") };
    setDraft({ ...draft, contatosEmergencia: [...(draft.contatosEmergencia || []), contact] });
    setEmergencyContactDraft({ nome: "", ddi: "+55", telefone: "", parentesco: "" });
  }

  function saveAthlete(e: FormEvent) {
    e.preventDefault();
    if (!draft || !draft.nome.trim()) return;
    if (duplicateMatch) {
      notify("Já existe um atleta com este documento no cadastro central. Abra o perfil existente para vincular.");
      return;
    }
    const athleteLinks = draft.vinculosEsportivos || [];
    if (athleteLinks.some((link) => !link.entidadeId || !link.clubeId)) {
      notify("Complete a entidade e o clube de cada vínculo esportivo.");
      return;
    }
    const savedAthlete = { ...draft, atualizadoEm: todayIso() };
    setDb((prev) => {
      const currentActiveLinks = prev.vinculosAtleta.filter((link) => link.atletaId === draft.id && link.situacao === "Ativo");
      const retainedLinkIds = new Set<string>();
      const savedLinks = athleteLinks.map((link) => {
        const existing = currentActiveLinks.find((current) =>
          !retainedLinkIds.has(current.id) && current.modalidadeId === link.modalidadeId &&
          current.entidadeId === link.entidadeId && current.clubeId === link.clubeId
        );
        if (existing) {
          retainedLinkIds.add(existing.id);
          return { ...existing, categoriaId: link.categoriaId || undefined, registroFederativo: link.registroFederativo || undefined };
        }
        return {
          id: uid("va"), atletaId: draft.id, entidadeId: link.entidadeId, clubeId: link.clubeId,
          modalidadeId: link.modalidadeId, categoriaId: link.categoriaId || undefined,
          registroFederativo: link.registroFederativo || undefined, dataInicio: todayIso(), situacao: "Ativo" as const,
        };
      });
      const closedLinks = currentActiveLinks
        .filter((link) => !retainedLinkIds.has(link.id))
        .map((link) => ({ ...link, situacao: "Encerrado" as const, dataFim: todayIso(), motivoEncerramento: "Vínculo removido no cadastro do atleta" }));
      return {
        ...prev,
        atletas: editing
          ? prev.atletas.map((a) => (a.id === savedAthlete.id ? savedAthlete : a))
          : [savedAthlete, ...prev.atletas],
        vinculosAtleta: [
          ...prev.vinculosAtleta.filter((link) => link.atletaId !== draft.id || link.situacao !== "Ativo"),
          ...closedLinks,
          ...savedLinks,
        ],
        historico: addAudit(prev, {
          usuario: actorName,
          modulo: "Atletas",
          acao: editing ? "Edição" : "Criação",
          resumo: `${editing ? "Atualizado" : "Cadastrado"} atleta central ${draft.nome}.`,
        }),
      };
    });
    setDraft(null);
    notify("Atleta salvo no cadastro central.");
  }

  function handleTransfer(e: FormEvent) {
    e.preventDefault();
    if (!profile || !transfer || !transfer.clubeId || !transfer.entidadeId || !transfer.modalidadeId) return;
    setDb((prev) => {
      const closed = prev.vinculosAtleta.map((v) =>
        v.atletaId === profile.id && v.modalidadeId === transfer.modalidadeId && v.situacao === "Ativo"
          ? {
              ...v,
              situacao: "Transferido" as const,
              dataFim: transfer.dataInicio,
              motivoEncerramento: transfer.motivo || "Transferência de clube",
            }
          : v
      );
      const newLink = {
        id: uid("va"),
        atletaId: profile.id,
        clubeId: transfer.clubeId,
        entidadeId: transfer.entidadeId,
        modalidadeId: transfer.modalidadeId,
        categoriaId: transfer.categoriaId || undefined,
        dataInicio: transfer.dataInicio,
        situacao: "Ativo" as const,
      };
      return {
        ...prev,
        vinculosAtleta: [newLink, ...closed],
        historico: addAudit(prev, {
          usuario: actorName,
          entidadeId: transfer.entidadeId,
          modulo: "Atletas",
          acao: "Transferência",
          resumo: `${profile.nome} vinculado/transferido para ${getClubName(prev, transfer.clubeId)} (${getSportName(prev, transfer.modalidadeId)}).`,
        }),
      };
    });
    setTransfer(null);
    notify("Vínculo registrado preservando todo o histórico anterior.");
  }

  return (
    <div className="page-stack">
      <div className="page-heading">
        <div>
          <div className="eyebrow blue">GESTÃO ESPORTIVA</div>
          <h1>Atletas</h1>
          <p>Cadastro central único com prevenção de duplicidade, histórico de vínculos, transferências e resultados.</p>
        </div>
        <button
          type="button"
          className="primary"
          onClick={() => {
            setEditing(false);
            setDraft({
              id: uid("atl"),
              nome: "",
              documento: "",
              nascimento: "",
              genero: "Masculino",
              email: "",
              telefone: "",
              cidade: "",
              modalidadePrincipalId: db.modalidades[0]?.id || "",
              situacao: "Ativo",
              criadoEm: todayIso(),
              pais: "Brasil",
              classificacaoFuncional: structuredClone(EMPTY_FUNCTIONAL_CLASSIFICATION),
              filiacao: { genitor1Nome: "", genitor1Genero: "", genitor2Nome: "", genitor2Genero: "" },
              endereco: { ...EMPTY_ATHLETE_ADDRESS },
              usarCin: false,
              tipoSanguineo: "",
              alergias: "",
              contatosEmergencia: [],
              vinculosEsportivos: [],
              logoUrl: "",
            });
            setEmergencyContactDraft({ nome: "", ddi: "+55", telefone: "", parentesco: "" });
          }}
        >
          <Icon name="plus" size={16} /> Novo atleta
        </button>
      </div>

      <section className="list-panel">
        <div className="list-toolbar">
          <strong>Atletas <span className="count">{list.length}</span></strong>
          <label className="search">
            <Icon name="search" size={16} />
            <input placeholder="Buscar por nome, CPF ou cidade..." value={search} onChange={(e) => setSearch(e.target.value)} />
          </label>
        </div>

        {list.length ? (
          <div className="records">
            {list.map((a) => {
              const active = getActiveAthleteLink(db, a.id);
              const totalRes = db.resultados.filter((r) => r.atletaId === a.id && r.situacao === "Publicado").length;
              const totalReg = db.inscricoes.filter((i) => i.atletaId === a.id).length;
              return (
                <article className="record" key={a.id}>
                  <div className="record-main athlete-record-main">
                    <div className="athlete-logo-row">{a.logoUrl ? <img className="athlete-logo" src={a.logoUrl} alt={`Logo ${a.nome}`} /> : <div className="athlete-logo fallback">{a.nome.slice(0, 2).toUpperCase()}</div>}<strong>{a.nome}</strong></div>
                    <div className="record-meta">
                      <span><em>Doc.:</em> {a.documento || "—"}</span>
                      <span><em>Modalidade:</em> {getSportName(db, a.modalidadePrincipalId)}</span>
                      <span><em>Clube atual:</em> {active ? getClubName(db, active.clubeId) : "Sem vínculo ativo"}</span>
                      <span><em>Inscrições:</em> {totalReg}</span>
                      <span><em>Resultados:</em> {totalRes}</span>
                    </div>
                  </div>
                  <Badge label={a.situacao} tone={statusTone(a.situacao)} />
                  <div className="row-actions">
                    <button
                      type="button"
                      className="secondary sm"
                      onClick={() => {
                        setProfile(a);
                        setProfileTab("historico");
                      }}
                    >
                      Perfil e histórico
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => {
                        setEditing(true);
                        setDraft({
                          ...a,
                          classificacaoFuncional: a.classificacaoFuncional || structuredClone(EMPTY_FUNCTIONAL_CLASSIFICATION),
                          filiacao: a.filiacao || { genitor1Nome: "", genitor1Genero: "", genitor2Nome: "", genitor2Genero: "" },
                          endereco: { ...EMPTY_ATHLETE_ADDRESS, ...a.endereco },
                          contatosEmergencia: a.contatosEmergencia || [],
                          vinculosEsportivos: db.vinculosAtleta.filter((link) => link.atletaId === a.id && link.situacao === "Ativo").map((link) => ({
                            modalidadeId: link.modalidadeId, entidadeId: link.entidadeId, clubeId: link.clubeId,
                            categoriaId: link.categoriaId || "", registroFederativo: link.registroFederativo || "",
                          })),
                        });
                        setEmergencyContactDraft({ nome: "", ddi: "+55", telefone: "", parentesco: "" });
                      }}
                      aria-label="Editar"
                    >
                      <Icon name="edit" size={16} />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <EmptyState icon="person" title="Nenhum atleta encontrado" description="Cadastre um atleta ou mude a entidade selecionada." />
        )}
      </section>

      {profile && (
        <Modal
          wide
          eyebrow={`PERFIL CENTRAL · ${profile.documento || "SEM DOCUMENTO"}`}
          title={profile.nome}
          onClose={() => {
            setProfile(null);
            setTransfer(null);
          }}
        >
          <div className="detail-grid">
            <div><span className="muted">Nascimento</span><strong>{formatDate(profile.nascimento)}</strong></div>
            <div><span className="muted">Gênero</span><strong>{profile.genero}</strong></div>
            <div><span className="muted">Cidade</span><strong>{profile.cidade || "—"}</strong></div>
            <div><span className="muted">Modalidade principal</span><strong>{getSportName(db, profile.modalidadePrincipalId)}</strong></div>
            <div><span className="muted">E-mail</span><strong>{profile.email || "—"}</strong></div>
            <div><span className="muted">Responsável legal</span><strong>{profile.responsavelLegal || "—"}</strong></div>
          </div>

          <div className="tabs" style={{ marginTop: 18 }}>
            <button type="button" className={profileTab === "historico" ? "tab active" : "tab"} onClick={() => setProfileTab("historico")}>
              Vínculos e transferências
            </button>
            <button type="button" className={profileTab === "inscricoes" ? "tab active" : "tab"} onClick={() => setProfileTab("inscricoes")}>
              Inscrições ({db.inscricoes.filter((i) => i.atletaId === profile.id).length})
            </button>
            <button type="button" className={profileTab === "resultados" ? "tab active" : "tab"} onClick={() => setProfileTab("resultados")}>
              Resultados ({db.resultados.filter((r) => r.atletaId === profile.id).length})
            </button>
          </div>

          {profileTab === "historico" && (
            <div className="detail-section">
              <div className="panel-head">
                <h3>Histórico esportivo</h3>
                <button
                  type="button"
                  className="primary sm"
                  onClick={() =>
                    setTransfer({
                      clubeId: db.clubes[0]?.id || "",
                      entidadeId: selectedEntity || db.entidades[0]?.id || "",
                      modalidadeId: profile.modalidadePrincipalId || db.modalidades[0]?.id || "",
                      categoriaId: "",
                      dataInicio: todayIso(),
                      motivo: "",
                    })
                  }
                >
                  <Icon name="transfer" size={14} /> Novo vínculo / Transferir
                </button>
              </div>

              {transfer && (
                <form className="subcard" onSubmit={handleTransfer}>
                  <strong>Encerra o vínculo ativo da mesma modalidade e cria o novo preservando o histórico:</strong>
                  <div className="fields-grid" style={{ marginTop: 10 }}>
                    <div className="field">
                      <label>Entidade *</label>
                      <select required value={transfer.entidadeId} onChange={(e) => setTransfer({ ...transfer, entidadeId: e.target.value })}>
                        <option value="">Selecione...</option>
                        {db.entidades.map((ent) => <option key={ent.id} value={ent.id}>{ent.nome}</option>)}
                      </select>
                    </div>
                    <div className="field">
                      <label>Novo clube *</label>
                      <select required value={transfer.clubeId} onChange={(e) => setTransfer({ ...transfer, clubeId: e.target.value })}>
                        <option value="">Selecione...</option>
                        {db.clubes.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
                      </select>
                    </div>
                    <div className="field">
                      <label>Modalidade *</label>
                      <select required value={transfer.modalidadeId} onChange={(e) => setTransfer({ ...transfer, modalidadeId: e.target.value })}>
                        {db.modalidades.map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}
                      </select>
                    </div>
                    <div className="field">
                      <label>Data início *</label>
                      <input type="date" required value={transfer.dataInicio} onChange={(e) => setTransfer({ ...transfer, dataInicio: e.target.value })} />
                    </div>
                    <div className="field field-full">
                      <label>Motivo / observação</label>
                      <input value={transfer.motivo} onChange={(e) => setTransfer({ ...transfer, motivo: e.target.value })} />
                    </div>
                  </div>
                  <div className="dialog-actions" style={{ marginTop: 12 }}>
                    <button type="button" className="secondary sm" onClick={() => setTransfer(null)}>Cancelar</button>
                    <button type="submit" className="primary sm">Confirmar transferência</button>
                  </div>
                </form>
              )}

              <div className="compact-list">
                {db.vinculosAtleta
                  .filter((v) => v.atletaId === profile.id)
                  .sort((a, b) => b.dataInicio.localeCompare(a.dataInicio))
                  .map((v) => (
                    <div className="compact-row" key={v.id}>
                      <div className="compact-main">
                        <strong>{getClubName(db, v.clubeId)} · {getEntityName(db, v.entidadeId)}</strong>
                        <span>
                          {getSportName(db, v.modalidadeId)} · {formatDate(v.dataInicio)} até {v.dataFim ? formatDate(v.dataFim) : "Atual"}
                          {v.motivoEncerramento ? ` · ${v.motivoEncerramento}` : ""}
                        </span>
                      </div>
                      <Badge label={v.situacao} tone={statusTone(v.situacao)} />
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
              {db.inscricoes.filter((i) => i.atletaId === profile.id).length === 0 && (
                <p className="muted">Sem inscrições individuais registradas.</p>
              )}
            </div>
          )}

          {profileTab === "resultados" && (
            <div className="compact-list" style={{ marginTop: 12 }}>
              {db.resultados.filter((r) => r.atletaId === profile.id).map((r) => (
                <div className="compact-row" key={r.id}>
                  <div className="rank-pos">{r.posicao}º</div>
                  <div className="compact-main">
                    <strong>{getEventName(db, r.eventoId)}</strong>
                    <span>{getCategoryName(db, r.categoriaId)} · Marca: {r.marca} · {getClubName(db, r.clubeId)}</span>
                  </div>
                  <Badge label={r.situacao} tone={statusTone(r.situacao)} />
                </div>
              ))}
              {db.resultados.filter((r) => r.atletaId === profile.id).length === 0 && (
                <p className="muted">Nenhum resultado lançado ainda.</p>
              )}
            </div>
          )}
        </Modal>
      )}

      {draft && (
        <Modal eyebrow="Cadastro central único" title={editing ? "Editar atleta" : "Novo atleta"} wide onClose={() => setDraft(null)}>
          <form onSubmit={saveAthlete}>
            {duplicateMatch && (
              <div className="inline-warning">
                <strong>Cadastro existente encontrado:</strong> {duplicateMatch.nome} ({duplicateMatch.documento}). Use o perfil existente para adicionar vínculo em outra entidade ou clube.
              </div>
            )}
            <div className="athlete-form-sections">
              <section className="athlete-form-section">
                <div className="wizard-section-heading"><div><h3>Dados principais</h3><p>Identificação civil, esportiva e federativa.</p></div><span className="muted-sm">Atualizado em: {draft.atualizadoEm ? formatDate(draft.atualizadoEm) : "—"}</span></div>
                <div className="fields-grid">
                  <div className="field field-full logo-field"><label>Foto ou logo do atleta</label><div className="logo-upload-row">{draft.logoUrl && <img className="logo-preview" src={draft.logoUrl} alt="Prévia da foto ou logo" />}<input type="file" accept="image/png,image/jpeg,image/svg+xml" onChange={(e) => readLogoFile(e.currentTarget.files?.[0], (logoUrl) => setDraft({ ...draft, logoUrl }), (message) => notify(message))} />{draft.logoUrl && <button type="button" className="secondary" onClick={() => setDraft({ ...draft, logoUrl: "" })}>Remover imagem</button>}</div><small>PNG, JPG ou SVG · máximo 500 KB</small></div>
                  <div className="field"><label>Nome completo *</label><input required value={draft.nome} onChange={(e) => setDraft({ ...draft, nome: e.target.value })} /></div>
                  <div className="field"><label>Nome social</label><input value={draft.nomeSocial || ""} onChange={(e) => setDraft({ ...draft, nomeSocial: e.target.value })} /></div>
                  <div className="field"><label>Nome em eventos</label><input value={draft.nomeEventos || ""} onChange={(e) => setDraft({ ...draft, nomeEventos: e.target.value })} /></div>
                  <div className="field"><label>CPF *</label><div className="document-search-row"><input required placeholder="000.000.000-00" value={draft.documento} onChange={(e) => setDraft({ ...draft, documento: e.target.value })} /><button type="button" className="secondary" aria-label="Buscar CPF" onClick={() => notify(duplicateMatch ? `Atleta localizado: ${duplicateMatch.nome}.` : "Nenhum atleta encontrado com este CPF.")}><Icon name="search" size={16} /> Buscar</button></div></div>
                  <div className="field"><label>Data de nascimento *</label><input type="date" required value={draft.nascimento} onChange={(e) => setDraft({ ...draft, nascimento: e.target.value })} /></div>
                  <div className="field"><label>Gênero *</label><select required value={draft.genero} onChange={(e) => setDraft({ ...draft, genero: e.target.value as Atleta["genero"] })}>{["Masculino", "Feminino", "Misto", "Outro"].map((gender) => <option key={gender}>{gender}</option>)}</select></div>
                  <div className="field"><label>País *</label><select required value={draft.pais || "Brasil"} onChange={(e) => setDraft({ ...draft, pais: e.target.value })}>{["Brasil", "Argentina", "Chile", "Estados Unidos", "Portugal", "Uruguai", "Outro"].map((country) => <option key={country}>{country}</option>)}</select></div>
                  <div className="field"><label>Licença federativa</label><input value={draft.licenca || ""} onChange={(e) => setDraft({ ...draft, licenca: e.target.value })} /></div>
                  <div className="field"><label>Modalidade principal</label><select value={draft.modalidadePrincipalId} onChange={(e) => setDraft({ ...draft, modalidadePrincipalId: e.target.value })}>{db.modalidades.map((sport) => <option key={sport.id} value={sport.id}>{sport.nome}</option>)}</select></div>
                  <div className="field"><label>Situação do cadastro</label><select value={draft.situacao} onChange={(e) => setDraft({ ...draft, situacao: e.target.value as Atleta["situacao"] })}>{["Ativo", "Inativo", "Suspenso"].map((status) => <option key={status}>{status}</option>)}</select></div>
                </div>
              </section>

              <section className="athlete-form-section">
                <div className="wizard-section-heading"><div><h3>Classificação funcional</h3><p>Classes e status específicos por grupo de provas.</p></div></div>
                <div className="fields-grid">
                  {([{ key: "livreCostasBorboleta", label: "Livre, Costas e Borboleta" }, { key: "peito", label: "Peito" }, { key: "medley", label: "Medley" }] as const).map((group) => {
                    const functional = draft.classificacaoFuncional || EMPTY_FUNCTIONAL_CLASSIFICATION;
                    return <div className="field functional-class-field" key={group.key}><label>{group.label}</label><input aria-label={`Classe: ${group.label}`} value={functional[group.key].classe} onChange={(e) => updateFunctionalStroke(group.key, "classe", e.target.value)} placeholder="Classe" /><select aria-label={`Status: ${group.label}`} value={functional[group.key].status} onChange={(e) => updateFunctionalStroke(group.key, "status", e.target.value)}>{FUNCTIONAL_STATUSES.map((status) => <option key={status}>{status}</option>)}</select></div>;
                  })}
                  <div className="field"><label>Tipo de deficiência</label><select value={draft.classificacaoFuncional?.tipoDeficiencia || ""} onChange={(e) => { const current = draft.classificacaoFuncional || EMPTY_FUNCTIONAL_CLASSIFICATION; setDraft({ ...draft, classificacaoFuncional: { ...current, tipoDeficiencia: e.target.value } }); }}><option value="">Selecione...</option>{DISABILITY_TYPES.map((type) => <option key={type}>{type}</option>)}</select></div>
                  <div className="field"><label>Códigos de exceção</label><input value={(draft.classificacaoFuncional?.codigosExcecao || []).join(", ")} onChange={(e) => { const current = draft.classificacaoFuncional || EMPTY_FUNCTIONAL_CLASSIFICATION; setDraft({ ...draft, classificacaoFuncional: { ...current, codigosExcecao: e.target.value.split(",").map((value) => value.trim()).filter(Boolean) } }); }} placeholder="Separados por vírgula" /></div>
                  <div className="field"><label>Nível (tags de elegibilidade)</label><input value={(draft.classificacaoFuncional?.tagsElegibilidade || []).join(", ")} onChange={(e) => { const current = draft.classificacaoFuncional || EMPTY_FUNCTIONAL_CLASSIFICATION; setDraft({ ...draft, classificacaoFuncional: { ...current, tagsElegibilidade: e.target.value.split(",").map((value) => value.trim()).filter(Boolean) } }); }} placeholder="Ex.: Nacional, Junior" /></div>
                  <div className="field"><label>Licença (IPC)</label><input value={draft.classificacaoFuncional?.licencaIpc || ""} onChange={(e) => { const current = draft.classificacaoFuncional || EMPTY_FUNCTIONAL_CLASSIFICATION; setDraft({ ...draft, classificacaoFuncional: { ...current, licencaIpc: e.target.value } }); }} /></div>
                  <details className="functional-help field-full"><summary>Como preencher classe e status</summary><p>Informe a classe funcional conforme a modalidade e o grupo de provas. Use “Nova” para classificação solicitada, “Em revisão” ou “Em observação” durante a avaliação e “Confirmada” somente após homologação pela entidade indicada (CPB ou IPC).</p></details>
                </div>
              </section>

              <section className="athlete-form-section">
                <div className="wizard-section-heading"><div><h3>Filiação e contato</h3><p>Responsáveis familiares e canais de comunicação.</p></div></div>
                <div className="fields-grid">
                  <div className="field"><label>Genitor 1</label><input value={draft.filiacao?.genitor1Nome || ""} onChange={(e) => setDraft({ ...draft, filiacao: { ...(draft.filiacao || { genitor1Nome: "", genitor1Genero: "", genitor2Nome: "", genitor2Genero: "" }), genitor1Nome: e.target.value } })} /></div>
                  <div className="field"><label>Gênero do genitor 1</label><select value={draft.filiacao?.genitor1Genero || ""} onChange={(e) => setDraft({ ...draft, filiacao: { ...(draft.filiacao || { genitor1Nome: "", genitor1Genero: "", genitor2Nome: "", genitor2Genero: "" }), genitor1Genero: e.target.value as "Masculino" | "Feminino" | "" } })}><option value="">Selecione...</option><option>Masculino</option><option>Feminino</option></select></div>
                  <div className="field"><label>Genitor 2</label><input value={draft.filiacao?.genitor2Nome || ""} onChange={(e) => setDraft({ ...draft, filiacao: { ...(draft.filiacao || { genitor1Nome: "", genitor1Genero: "", genitor2Nome: "", genitor2Genero: "" }), genitor2Nome: e.target.value } })} /></div>
                  <div className="field"><label>Gênero do genitor 2</label><select value={draft.filiacao?.genitor2Genero || ""} onChange={(e) => setDraft({ ...draft, filiacao: { ...(draft.filiacao || { genitor1Nome: "", genitor1Genero: "", genitor2Nome: "", genitor2Genero: "" }), genitor2Genero: e.target.value as "Masculino" | "Feminino" | "" } })}><option value="">Selecione...</option><option>Masculino</option><option>Feminino</option></select></div>
                  <div className="field"><label>E-mail</label><input type="email" value={draft.email} onChange={(e) => setDraft({ ...draft, email: e.target.value })} /></div>
                  <div className="field"><label>DDI</label><input value={draft.ddiTelefone || "+55"} onChange={(e) => setDraft({ ...draft, ddiTelefone: e.target.value })} /></div>
                  <div className="field"><label>Telefone</label><input value={draft.telefone} onChange={(e) => setDraft({ ...draft, telefone: e.target.value })} /></div>
                  <div className="field"><label>Responsável legal (menores)</label><input value={draft.responsavelLegal || ""} onChange={(e) => setDraft({ ...draft, responsavelLegal: e.target.value })} /></div>
                </div>
              </section>

              <section className="athlete-form-section">
                <div className="wizard-section-heading"><div><h3>Endereço</h3><p>Localização residencial e país de residência.</p></div></div>
                <div className="fields-grid">
                  <div className="field"><label>CEP</label><input value={draft.endereco?.cep || ""} onChange={(e) => updateAthleteAddress("cep", e.target.value)} /></div>
                  <div className="field"><label>Endereço</label><input value={draft.endereco?.logradouro || ""} onChange={(e) => updateAthleteAddress("logradouro", e.target.value)} /></div>
                  <div className="field"><label>Número</label><input value={draft.endereco?.numero || ""} onChange={(e) => updateAthleteAddress("numero", e.target.value)} /></div>
                  <div className="field"><label>Bairro</label><input value={draft.endereco?.bairro || ""} onChange={(e) => updateAthleteAddress("bairro", e.target.value)} /></div>
                  <div className="field"><label>Complemento</label><input value={draft.endereco?.complemento || ""} onChange={(e) => updateAthleteAddress("complemento", e.target.value)} /></div>
                  <div className="field"><label>Cidade</label><input value={draft.endereco?.cidade || draft.cidade} onChange={(e) => updateAthleteAddress("cidade", e.target.value)} /></div>
                  <div className="field"><label>Estado/Província</label><select value={draft.endereco?.estado || "Paraná"} onChange={(e) => updateAthleteAddress("estado", e.target.value)}>{BRAZIL_STATES.map((state) => <option key={state}>{state}</option>)}</select></div>
                  <div className="field"><label>País</label><select value={draft.endereco?.pais || "Brasil"} onChange={(e) => updateAthleteAddress("pais", e.target.value)}>{["Brasil", "Argentina", "Chile", "Estados Unidos", "Portugal", "Uruguai", "Outro"].map((country) => <option key={country}>{country}</option>)}</select></div>
                </div>
              </section>

              <section className="athlete-form-section">
                <div className="wizard-section-heading"><div><h3>Documentos</h3><p>Documento de identificação e dados de emissão.</p></div></div>
                <label className="checkbox-line"><input type="checkbox" checked={Boolean(draft.usarCin)} onChange={(e) => setDraft({ ...draft, usarCin: e.target.checked })} /><span>Usar Carteira de Identidade Nacional (CIN)</span></label>
                <div className="fields-grid">
                  {draft.usarCin ? <div className="field"><label>CIN</label><input value={draft.cin || ""} onChange={(e) => setDraft({ ...draft, cin: e.target.value })} /></div> : <><div className="field"><label>RG</label><input value={draft.rg || ""} onChange={(e) => setDraft({ ...draft, rg: e.target.value })} /></div><div className="field"><label>Dígito</label><input value={draft.rgDigito || ""} onChange={(e) => setDraft({ ...draft, rgDigito: e.target.value })} /></div></>}
                  <div className="field"><label>Órgão emissor</label><input value={draft.orgaoEmissor || ""} onChange={(e) => setDraft({ ...draft, orgaoEmissor: e.target.value })} /></div>
                  <div className="field"><label>UF de emissão</label><select value={draft.ufDocumento || ""} onChange={(e) => setDraft({ ...draft, ufDocumento: e.target.value })}><option value="">Selecione...</option>{BRAZIL_STATES.map((state) => <option key={state}>{state}</option>)}</select></div>
                </div>
              </section>

              <section className="athlete-form-section">
                <div className="wizard-section-heading"><div><h3>Dados de emergência</h3><p>Informações relevantes para atendimento durante as atividades.</p></div></div>
                <div className="fields-grid">
                  <div className="field"><label>Tipo sanguíneo</label><select value={draft.tipoSanguineo || ""} onChange={(e) => setDraft({ ...draft, tipoSanguineo: e.target.value === "Não informado / Limpar" ? "" : e.target.value })}>{BLOOD_TYPES.map((type) => <option key={type} value={type === "Não informado / Limpar" ? "" : type}>{type}</option>)}</select></div>
                  <div className="field"><label>Alergias</label><select value={draft.alergias === "Não se aplica" ? "Não se aplica" : "Informar"} onChange={(e) => setDraft({ ...draft, alergias: e.target.value === "Não se aplica" ? "Não se aplica" : "" })}><option>Não se aplica</option><option>Informar</option></select>{draft.alergias !== "Não se aplica" && <input value={draft.alergias || ""} onChange={(e) => setDraft({ ...draft, alergias: e.target.value })} placeholder="Descreva alergias" />}</div>
                  <div className="field field-full"><label>Contatos de emergência</label>{draft.contatosEmergencia?.length ? <div className="emergency-contact-list">{draft.contatosEmergencia.map((contact) => <div className="emergency-contact-row" key={contact.id}><span><strong>{contact.nome}</strong><small>{contact.parentesco || "Contato"} · {contact.ddi} {contact.telefone}</small></span><button type="button" className="icon-btn" aria-label={`Remover ${contact.nome}`} onClick={() => setDraft({ ...draft, contatosEmergencia: draft.contatosEmergencia?.filter((item) => item.id !== contact.id) })}><Icon name="close" size={15} /></button></div>)}</div> : <p className="muted">Nenhum contato de emergência adicionado.</p>}
                    <div className="emergency-contact-form"><input aria-label="Nome do contato" placeholder="Nome" value={emergencyContactDraft.nome} onChange={(e) => setEmergencyContactDraft({ ...emergencyContactDraft, nome: e.target.value })} /><input aria-label="DDI do contato" value={emergencyContactDraft.ddi} onChange={(e) => setEmergencyContactDraft({ ...emergencyContactDraft, ddi: e.target.value })} /><input aria-label="Telefone do contato" placeholder="Telefone" value={emergencyContactDraft.telefone} onChange={(e) => setEmergencyContactDraft({ ...emergencyContactDraft, telefone: e.target.value })} /><input aria-label="Parentesco do contato" placeholder="Parentesco" value={emergencyContactDraft.parentesco} onChange={(e) => setEmergencyContactDraft({ ...emergencyContactDraft, parentesco: e.target.value })} /><button type="button" className="secondary" onClick={addEmergencyContact}><Icon name="plus" size={15} /> Adicionar</button></div>
                  </div>
                </div>
              </section>

              <section className="athlete-form-section">
                <div className="wizard-section-heading"><div><h3>Vínculos esportivos</h3><p>Associe o atleta a modalidades, entidades, clubes e categorias.</p></div></div>
                <div className="athlete-sport-list">{db.modalidades.map((sport) => {
                  const linkIndex = (draft.vinculosEsportivos || []).findIndex((link) => link.modalidadeId === sport.id);
                  const link = linkIndex >= 0 ? draft.vinculosEsportivos?.[linkIndex] : undefined;
                  return <article className="athlete-sport-card" key={sport.id}><div className="athlete-sport-card-head"><span className="athlete-sport-mark">{sport.codigo || sport.nome.slice(0, 3).toUpperCase()}</span><strong>{sport.nome}</strong>{link ? <button type="button" className="secondary sm" onClick={() => setDraft({ ...draft, vinculosEsportivos: draft.vinculosEsportivos?.filter((_, index) => index !== linkIndex) })}>Remover vínculo</button> : <button type="button" className="secondary sm" onClick={() => { const entidadeId = selectedEntity || db.entidades[0]?.id || ""; const affiliatedClubIds = db.filiacoes.filter((affiliation) => affiliation.entidadeId === entidadeId && affiliation.situacao === "Ativo").map((affiliation) => affiliation.clubeId); const clubeId = db.clubes.find((club) => affiliatedClubIds.includes(club.id))?.id || ""; setDraft({ ...draft, vinculosEsportivos: [...(draft.vinculosEsportivos || []), { modalidadeId: sport.id, entidadeId, clubeId, categoriaId: "", registroFederativo: "" }] }); }}>Adicionar vínculo</button>}</div>
                    {link && <div className="fields-grid athlete-link-fields"><div className="field"><label>Entidade *</label><select required value={link.entidadeId} onChange={(e) => updateSportLink(linkIndex, "entidadeId", e.target.value)}>{db.entidades.map((entity) => <option key={entity.id} value={entity.id}>{entity.nome}</option>)}</select></div><div className="field"><label>Clube *</label><select required value={link.clubeId} onChange={(e) => updateSportLink(linkIndex, "clubeId", e.target.value)}><option value="">Selecione...</option>{db.clubes.filter((club) => db.filiacoes.some((affiliation) => affiliation.entidadeId === link.entidadeId && affiliation.clubeId === club.id && affiliation.situacao === "Ativo")).map((club) => <option key={club.id} value={club.id}>{club.nome}</option>)}</select></div><div className="field"><label>Categoria</label><select value={link.categoriaId} onChange={(e) => updateSportLink(linkIndex, "categoriaId", e.target.value)}><option value="">Selecione...</option>{db.categorias.filter((category) => category.modalidadeId === sport.id).map((category) => <option key={category.id} value={category.id}>{category.nome}</option>)}</select></div><div className="field"><label>Licença / registro federativo</label><input value={link.registroFederativo} onChange={(e) => updateSportLink(linkIndex, "registroFederativo", e.target.value)} /></div></div>}
                  </article>;
                })}</div>
              </section>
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
// 3. Eventos e Campeonatos (Modalidades habilitadas + capacidade)
// ============================================================
const EVENT_STATUSES: EventStatus[] = [
  "Rascunho",
  "Publicado",
  "Inscrições abertas",
  "Inscrições encerradas",
  "Em andamento",
  "Resultados publicados",
  "Encerrado",
  "Cancelado",
];

const COMPETITION_STEPS = ["Competição", "Organização", "Inscrições", "Etapas", "Taxas", "Piscina", "Resultados"];
const BRAZIL_STATES = ["Acre", "Alagoas", "Amapá", "Amazonas", "Bahia", "Ceará", "Distrito Federal", "Espírito Santo", "Goiás", "Maranhão", "Mato Grosso", "Mato Grosso do Sul", "Minas Gerais", "Pará", "Paraíba", "Paraná", "Pernambuco", "Piauí", "Rio de Janeiro", "Rio Grande do Norte", "Rio Grande do Sul", "Rondônia", "Roraima", "Santa Catarina", "São Paulo", "Sergipe", "Tocantins"];
const PAYMENT_METHODS = ["Boleto Bancário", "Cartão de Crédito", "PIX"];
const TIMING_SYSTEMS = ["Swiss Timing Quantum", "CTS Gen7", "CTS Dolphin", "CTS Dolphin V6", "Time Drops", "CTS System 6", "CTS System 5", "SST Timer", "IST Timer", "Swiss Timing ARES 21", "Daktronics OmniSport 2000", "Splash TCP", "OSM6", "LSTR"];
const SCOREBOARDS = ["CTS Scoreboard RS-232", "CTS Dolphin", "CTS Dolphin V6", "Daktronics OmniSport 2000 RTD", "SST Scoreboard Server", "Swiss Timing OSM6", "Swiss Timing Quantum", "Time Drops ao Vivo"];

function createCompetitionConfig(): CompetitionConfig {
  return {
    pais: "Brasil", licenca: "", calculoIdade: "Ano de nascimento", idadeMinima: 14, idadeMaxima: 16,
    reservasRevezamento: 2, limiteInscricoesAtleta: 3, limiteInscricoesRevezamento: 0, indiceTecnico: "AQUA 2026",
    considerarTemposDesde: "", considerarTemposAte: "", apenasTemposOficiais: false,
    considerarAberturasRevezamento: false, considerarParciaisRecordes: false, homologarResultados: false,
    publicarResultados: false, entidadesParticipantes: [], nomeInstalacao: "", endereco: "", numero: "",
    bairro: "", complemento: "", cidade: "", estado: "Paraná", logoEsquerdo: "", logoDireito: "", logoRodape: "",
    permitirInscricoes: true, permitirCadastroAtletasTecnicos: false, permitirInclusaoTardia: false,
    autoInscricao: "Desligada", permitirCortes: true, prazoCancelamentos: "", permitirComponentesRevezamento: true,
    habilitarParaCBDA: false, excecaoClasseRevezamento: 0, etapas: [], moeda: "BRL",
    metodosPagamento: ["PIX", "Cartão de Crédito", "Boleto Bancário"], permitirCobrancaIndividual: false,
    taxaIndividualRegular: 0, taxaIndividualAtrasada: 0, taxaRevezamentoRegular: 0, taxaRevezamentoAtrasada: 0,
    taxaClube: 0, piscina: "25m (SCM)", primeiraRaia: 1, ultimaRaia: 8, tipoCronometragem: "Automático",
    touchpads: "2 Touchpads (Near/Far)", sistemasCronometragem: [], placarEletronico: "",
    pontuarTodasEliminatorias: false, finaisEmFaixas: false, tabelaPontos: "", tabelasRecordes: [], indicesAquaticos: [], regrasEspecificas: "",
    documentos: [], premiarAte: 3, premiarEliminatorias: false, arbitroGeral: "", escalaArbitragem: "",
  };
}

export function EventosView({ db, selectedEntity, actorName, setDb, notify }: SharedProps) {
  const [draft, setDraft] = useState<Evento | null>(null);
  const [editing, setEditing] = useState(false);
  const [config, setConfig] = useState<CompetitionConfig>(createCompetitionConfig);
  const [activeStep, setActiveStep] = useState(0);
  const [documentDraft, setDocumentDraft] = useState("");
  const [recordTableDraft, setRecordTableDraft] = useState("");
  const [creatingCircuit, setCreatingCircuit] = useState(false);
  const [newCircuitName, setNewCircuitName] = useState("");
  const [newCircuitSeason, setNewCircuitSeason] = useState(String(new Date().getFullYear()));

  const list = db.eventos
    .filter((ev) => !selectedEntity || ev.entidadeId === selectedEntity)
    .sort((a, b) => a.data.localeCompare(b.data));

  const enabledSportsForDraft = useMemo(() => {
    if (!draft?.entidadeId) return [];
    const ids = getEnabledSportIds(db, draft.entidadeId);
    return db.modalidades.filter((m) => ids.includes(m.id));
  }, [db, draft?.entidadeId]);

  const compatibleCircuits = useMemo(() => db.circuitos.filter(
    (circuit) => circuit.entidadeId === draft?.entidadeId && circuit.modalidadeId === draft?.modalidadeId
  ), [db, draft?.entidadeId, draft?.modalidadeId]);

  function updateConfig<K extends keyof CompetitionConfig>(key: K, value: CompetitionConfig[K]) {
    setConfig((prev) => ({ ...prev, [key]: value }));
  }

  function updateStage<K extends keyof CompetitionStage>(id: string, key: K, value: CompetitionStage[K]) {
    setConfig((prev) => ({
      ...prev,
      etapas: prev.etapas.map((stage) => stage.id === id ? { ...stage, [key]: value } : stage),
    }));
  }

  function addStage() {
    const number = config.etapas.length + 1;
    setConfig((prev) => ({
      ...prev,
      etapas: [...prev.etapas, {
        id: uid("etp"), nome: `${number}ª Etapa`, data: draft?.data || todayIso(),
        aquecimentoInicio: "07:30", aquecimentoFim: "08:30", inicio: "08:40", fim: "10:35",
        prazoRevezamento: "08:30", limiteInscricoesAtleta: 3, limiteRevezamento: 0, valorAtleta: 0, valorClube: 0,
      }],
    }));
  }

  function attachLogo(key: "logoEsquerdo" | "logoDireito" | "logoRodape", file?: File) {
    if (!file) return;
    if (file.size > 500_000) {
      notify("A imagem deve ter no máximo 500 KB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => updateConfig(key, typeof reader.result === "string" ? reader.result : "");
    reader.readAsDataURL(file);
  }

  function createCircuitForDraft() {
    if (!draft?.entidadeId || !draft.modalidadeId || !newCircuitName.trim()) {
      notify("Informe a organização, a modalidade e o nome do circuito.");
      return;
    }
    const circuit: Circuito = {
      id: uid("cir"), nome: newCircuitName.trim(), entidadeId: draft.entidadeId, modalidadeId: draft.modalidadeId,
      temporada: newCircuitSeason.trim() || String(new Date().getFullYear()), classificacaoTipo: "Ambas",
      tabelaPontos: "10, 8, 6, 4, 2, 1", descartes: 0, criterioDesempate: "Maior número de vitórias",
      observacoes: "", melhoresEtapas: 0, minimoEtapas: 0, bonusTodasEtapas: 0, rankingAtletas: false, quadros: [],
      situacao: "Planejado",
    };
    setDb((prev) => ({
      ...prev,
      circuitos: [circuit, ...prev.circuitos],
      historico: addAudit(prev, {
        usuario: actorName, entidadeId: circuit.entidadeId, modulo: "Circuitos e Temporadas", acao: "Criação",
        resumo: `Circuito ${circuit.nome} (${circuit.temporada}) criado pelo cadastro de competição.`,
      }),
    }));
    setDraft({ ...draft, circuitoId: circuit.id, tipo: "Etapa de circuito" });
    setCreatingCircuit(false);
    notify("Circuito criado e vinculado à competição.");
  }

  function saveEvent(e: FormEvent) {
    e.preventDefault();
    if (!draft || !draft.nome.trim() || !draft.entidadeId || !draft.modalidadeId || !draft.data) {
      notify("Preencha nome, organização, modalidade e data da competição.");
      return;
    }
    const circuit = db.circuitos.find((item) => item.id === draft.circuitoId && item.entidadeId === draft.entidadeId && item.modalidadeId === draft.modalidadeId);
    if (!circuit) {
      notify("Vincule a competição a um circuito da mesma organização e modalidade.");
      setActiveStep(0);
      return;
    }
    const eventToSave = { ...draft, circuitoId: circuit.id, configuracaoCompeticao: config };
    setDb((prev) => {
      const existingStage = prev.etapasCircuito.find((stage) => stage.eventoId === eventToSave.id && stage.circuitoId === circuit.id);
      const circuitStages = prev.etapasCircuito.filter((stage) => stage.circuitoId === circuit.id && stage.eventoId !== eventToSave.id);
      const stage: EtapaCircuito = {
        id: existingStage?.id || uid("etp"), circuitoId: circuit.id, eventoId: eventToSave.id,
        ordem: existingStage?.ordem || circuitStages.length + 1, nome: eventToSave.nome,
        peso: existingStage?.peso || 1,
        situacao: eventToSave.situacao === "Cancelado" ? "Cancelada" : eventToSave.situacao === "Encerrado" || eventToSave.situacao === "Resultados publicados" ? "Concluída" : "Agendada",
      };
      return ({
      ...prev,
      eventos: editing
        ? prev.eventos.map((ev) => (ev.id === eventToSave.id ? eventToSave : ev))
        : [eventToSave, ...prev.eventos],
      etapasCircuito: [...prev.etapasCircuito.filter((item) => item.eventoId !== eventToSave.id), stage],
      historico: addAudit(prev, {
        usuario: actorName,
        entidadeId: eventToSave.entidadeId,
        modulo: "Eventos e Campeonatos",
        acao: editing ? "Edição" : "Criação",
        resumo: `${editing ? "Atualizado" : "Criado"} evento ${eventToSave.nome} (${eventToSave.situacao}).`,
      }),
      });
    });
    setDraft(null);
    notify("Evento salvo com sucesso.");
  }

  return (
    <div className="page-stack">
      <div className="page-heading">
        <div>
          <div className="eyebrow blue">GESTÃO ESPORTIVA</div>
          <h1>Eventos e Campeonatos</h1>
          <p>Apenas modalidades habilitadas para a entidade podem receber novos eventos. Suporte a inscrições individuais e por equipe.</p>
        </div>
        <button
          type="button"
          className="primary"
          onClick={() => {
            setEditing(false);
            setConfig(createCompetitionConfig());
            setActiveStep(0);
            const entId = selectedEntity || db.entidades[0]?.id || "";
            const firstEnabled = getEnabledSportIds(db, entId)[0] || "";
            const firstCircuit = db.circuitos.find((circuit) => circuit.entidadeId === entId && circuit.modalidadeId === firstEnabled);
            setDraft({
              id: uid("evt"),
              nome: "",
              entidadeId: entId,
              modalidadeId: firstEnabled,
              circuitoId: firstCircuit?.id || "",
              tipo: "Evento",
              data: todayIso(),
              local: "",
              cidade: "",
              capacidade: 200,
              valorInscricao: 80,
              valorEquipe: 240,
              loteAtual: "1º Lote",
              permiteIndividual: true,
              permiteEquipe: true,
              situacao: "Rascunho",
            });
          }}
        >
          <Icon name="plus" size={16} /> Novo evento
        </button>
      </div>

      <section className="list-panel">
        {list.length ? (
          <div className="records">
            {list.map((ev) => {
              const circuitId = ev.circuitoId || db.etapasCircuito.find((stage) => stage.eventoId === ev.id)?.circuitoId;
              const circuitName = circuitId ? db.circuitos.find((circuit) => circuit.id === circuitId)?.nome : undefined;
              const count = db.inscricoes.filter((i) => i.eventoId === ev.id && i.situacao !== "Cancelada" && i.situacao !== "Reembolsada").length;
              const pct = ev.capacidade > 0 ? Math.min(100, Math.round((count / ev.capacidade) * 100)) : 0;
              const receitaEv = db.lancamentos
                .filter((l) => l.eventoId === ev.id && l.natureza === "Receita" && l.situacao === "Pago")
                .reduce((s, l) => s + l.valor, 0);
              return (
                <article className="record" key={ev.id}>
                  <div className="record-main">
                    <strong>{ev.nome}</strong>
                    <div className="record-meta">
                      <span><em>Entidade:</em> {getEntityName(db, ev.entidadeId)}</span>
                      <span><em>Modalidade:</em> {getSportName(db, ev.modalidadeId)}</span>
                      {circuitName && <span><em>Circuito:</em> {circuitName}</span>}
                      <span><em>Data:</em> {formatDate(ev.data)}</span>
                      <span><em>Local:</em> {ev.local} ({ev.cidade})</span>
                      <span><em>Valores:</em> Indiv. {money(ev.valorInscricao)}{ev.permiteEquipe ? ` · Equipe ${money(ev.valorEquipe || 0)}` : ""}</span>
                      <span><em>Receita paga:</em> {money(receitaEv)}</span>
                    </div>
                    <div className="progress-line">
                      <div className="progress-track"><div className="progress-fill" style={{ width: `${pct}%` }} /></div>
                      <small>{count}/{ev.capacidade} inscritos ({pct}%)</small>
                    </div>
                  </div>
                  <Badge label={ev.situacao} tone={statusTone(ev.situacao)} />
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={() => {
                      setEditing(true);
                      setConfig(ev.configuracaoCompeticao || createCompetitionConfig());
                      setActiveStep(0);
                      setDraft({ ...ev, circuitoId: ev.circuitoId || db.etapasCircuito.find((stage) => stage.eventoId === ev.id)?.circuitoId || "" });
                    }}
                    aria-label="Editar"
                  >
                    <Icon name="edit" size={16} />
                  </button>
                </article>
              );
            })}
          </div>
        ) : (
          <EmptyState icon="calendar" title="Nenhum evento encontrado" description="Crie um evento vinculado a uma modalidade habilitada da entidade." />
        )}
      </section>

      {draft && (
        <Modal eyebrow="Eventos e Campeonatos" title={editing ? "Editar competição" : "Cadastro de competição"} wide onClose={() => setDraft(null)}>
          <div className="competition-wizard">
            <div className="wizard-summary">
              <div><strong>Roteiro da competição</strong><span>{draft.nome || "Nova competição"}</span></div>
              <div className="wizard-progress" role="progressbar" aria-valuemin={1} aria-valuemax={7} aria-valuenow={activeStep + 1}>
                <span style={{ width: `${((activeStep + 1) / COMPETITION_STEPS.length) * 100}%` }} />
              </div>
              <strong>{activeStep + 1} de {COMPETITION_STEPS.length} passos</strong>
            </div>
            <nav className="wizard-steps" aria-label="Etapas do cadastro da competição">
              {COMPETITION_STEPS.map((label, index) => (
                <button type="button" key={label} className={activeStep === index ? "wizard-step active" : "wizard-step"} onClick={() => setActiveStep(index)} aria-current={activeStep === index ? "step" : undefined}>
                  <span>{index + 1}</span>{label}
                </button>
              ))}
            </nav>

            <form onSubmit={saveEvent}>
              <div className="wizard-content">
                {activeStep === 0 && <section className="wizard-section">
                  <div className="wizard-section-heading"><div><h3>Dados principais</h3><p>Identificação, faixa etária, critérios técnicos e publicação.</p></div></div>
                  <div className="fields-grid">
                    <div className="field field-full"><label>Nome da competição *</label><input required value={draft.nome} onChange={(e) => setDraft({ ...draft, nome: e.target.value })} /></div>
                    <div className="field"><label>Organização *</label><select required value={draft.entidadeId} onChange={(e) => setDraft({ ...draft, entidadeId: e.target.value, modalidadeId: "", circuitoId: "" })}><option value="">Selecione...</option>{db.entidades.map((ent) => <option key={ent.id} value={ent.id}>{ent.nome}</option>)}</select></div>
                    <div className="field"><label>Modalidade *</label><select required value={draft.modalidadeId} onChange={(e) => setDraft({ ...draft, modalidadeId: e.target.value, circuitoId: "" })}><option value="">{enabledSportsForDraft.length ? "Selecione..." : "Nenhuma modalidade aprovada"}</option>{enabledSportsForDraft.map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}</select></div>
                    <div className="field field-full"><label>Circuito *</label><div className="circuit-select-row"><select required value={draft.circuitoId || ""} onChange={(e) => setDraft({ ...draft, circuitoId: e.target.value })}><option value="">Selecione um circuito compatível...</option>{compatibleCircuits.map((circuit) => <option key={circuit.id} value={circuit.id}>{circuit.nome} · {circuit.temporada}</option>)}</select><button type="button" className="secondary" onClick={() => setCreatingCircuit((value) => !value)}><Icon name="plus" size={15} /> Criar circuito</button></div><small>Somente circuitos da organização e modalidade selecionadas são exibidos.</small>
                      {creatingCircuit && <div className="circuit-create-form"><div className="field"><label>Nome do circuito</label><input value={newCircuitName} onChange={(e) => setNewCircuitName(e.target.value)} placeholder="Ex.: Circuito Estadual de Natação" /></div><div className="field"><label>Temporada</label><input value={newCircuitSeason} onChange={(e) => setNewCircuitSeason(e.target.value)} placeholder="2026" /></div><button type="button" className="primary" onClick={createCircuitForDraft}>Criar e vincular</button></div>}
                    </div>
                    <div className="field"><label>Tipo</label><select value={draft.tipo} onChange={(e) => setDraft({ ...draft, tipo: e.target.value as Evento["tipo"] })}>{["Evento", "Campeonato", "Etapa de circuito", "Festival"].map((type) => <option key={type}>{type}</option>)}</select></div>
                    <div className="field"><label>Situação</label><select value={draft.situacao} onChange={(e) => setDraft({ ...draft, situacao: e.target.value as EventStatus })}>{EVENT_STATUSES.map((status) => <option key={status}>{status}</option>)}</select></div>
                    <div className="field"><label>País</label><input value={config.pais} onChange={(e) => updateConfig("pais", e.target.value)} /></div>
                    <div className="field"><label>Licença</label><input value={config.licenca} onChange={(e) => updateConfig("licenca", e.target.value)} /></div>
                    <div className="field"><label>Início do evento *</label><input type="date" required value={draft.data} onChange={(e) => setDraft({ ...draft, data: e.target.value })} /></div>
                    <div className="field"><label>Fim do evento</label><input type="date" value={draft.dataFim || ""} onChange={(e) => setDraft({ ...draft, dataFim: e.target.value })} /></div>
                    <div className="field"><label>Capacidade de inscritos</label><input type="number" min={1} value={draft.capacidade} onChange={(e) => setDraft({ ...draft, capacidade: Number(e.target.value) })} /></div>
                    <div className="field"><label>Cálculo de idade</label><select value={config.calculoIdade} onChange={(e) => updateConfig("calculoIdade", e.target.value as CompetitionConfig["calculoIdade"])}><option>Ano de nascimento</option><option>Idade na competição</option></select></div>
                    <div className="field"><label>Idade mínima</label><input type="number" min={0} value={config.idadeMinima} onChange={(e) => updateConfig("idadeMinima", Number(e.target.value))} /></div>
                    <div className="field"><label>Idade máxima</label><input type="number" min={0} value={config.idadeMaxima} onChange={(e) => updateConfig("idadeMaxima", Number(e.target.value))} /></div>
                    <div className="field"><label>Nº de reservas (revezamento)</label><input type="number" min={0} value={config.reservasRevezamento} onChange={(e) => updateConfig("reservasRevezamento", Number(e.target.value))} /></div>
                    <div className="field"><label>Limite de provas por atleta</label><input type="number" min={0} value={config.limiteInscricoesAtleta} onChange={(e) => updateConfig("limiteInscricoesAtleta", Number(e.target.value))} /></div>
                    <div className="field"><label>Índice técnico</label><select value={config.indiceTecnico} onChange={(e) => updateConfig("indiceTecnico", e.target.value as CompetitionConfig["indiceTecnico"])}><option value="AQUA 2026">AQUA Point Scoring (AQUA 2026)</option><option value="IPS">Pontos IPS (paralímpica)</option><option value="MASTER">Pontos MASTER</option></select></div>
                    <div className="field"><label>Considerar tempos desde</label><input type="date" value={config.considerarTemposDesde} onChange={(e) => updateConfig("considerarTemposDesde", e.target.value)} /></div>
                    <div className="field"><label>Considerar tempos até</label><input type="date" value={config.considerarTemposAte} onChange={(e) => updateConfig("considerarTemposAte", e.target.value)} /></div>
                    <div className="field field-full"><label className="checkbox-line"><input type="checkbox" checked={config.apenasTemposOficiais} onChange={(e) => updateConfig("apenasTemposOficiais", e.target.checked)} /><span>Considerar apenas tempos obtidos em competições oficiais</span></label></div>
                    <div className="field"><label className="checkbox-line"><input type="checkbox" checked={config.homologarResultados} onChange={(e) => updateConfig("homologarResultados", e.target.checked)} /><span>Homologar resultados (competição oficial)</span></label></div>
                    <div className="field"><label className="checkbox-line"><input type="checkbox" checked={config.publicarResultados} onChange={(e) => updateConfig("publicarResultados", e.target.checked)} /><span>Publicar resultados no site público</span></label></div>
                  </div>
                </section>}

                {activeStep === 1 && <section className="wizard-section">
                  <div className="wizard-section-heading"><div><h3>Organização</h3><p>Entidades participantes, instalação e identificação visual dos relatórios.</p></div></div>
                  <div className="field"><label>Entidades e federações participantes</label><div className="multi entity-multi">{db.entidades.map((entity) => <label key={entity.id}><input type="checkbox" checked={config.entidadesParticipantes.includes(entity.id)} onChange={(e) => updateConfig("entidadesParticipantes", e.target.checked ? [...config.entidadesParticipantes, entity.id] : config.entidadesParticipantes.filter((id) => id !== entity.id))} /><span>{entity.nome}</span></label>)}</div></div>
                  <div className="fields-grid wizard-address">
                    <div className="field field-full"><label>Nome da instalação</label><input value={config.nomeInstalacao || draft.local} onChange={(e) => { updateConfig("nomeInstalacao", e.target.value); setDraft({ ...draft, local: e.target.value }); }} /></div>
                    <div className="field field-full"><label>Endereço</label><input value={config.endereco} onChange={(e) => updateConfig("endereco", e.target.value)} /></div>
                    <div className="field"><label>Número</label><input value={config.numero} onChange={(e) => updateConfig("numero", e.target.value)} /></div>
                    <div className="field"><label>Bairro</label><input value={config.bairro} onChange={(e) => updateConfig("bairro", e.target.value)} /></div>
                    <div className="field"><label>Complemento</label><input value={config.complemento} onChange={(e) => updateConfig("complemento", e.target.value)} /></div>
                    <div className="field"><label>Cidade</label><input value={config.cidade || draft.cidade} onChange={(e) => { updateConfig("cidade", e.target.value); setDraft({ ...draft, cidade: e.target.value }); }} /></div>
                    <div className="field"><label>Estado</label><select value={config.estado} onChange={(e) => updateConfig("estado", e.target.value)}>{BRAZIL_STATES.map((state) => <option key={state}>{state}</option>)}</select></div>
                  </div>
                  <div className="logo-upload-grid">{([{ key: "logoEsquerdo", label: "Logo esquerdo para relatórios" }, { key: "logoDireito", label: "Logo direito para relatórios" }, { key: "logoRodape", label: "Logo de rodapé" }] as const).map((logo) => <div className="field logo-upload" key={logo.key}><label>{logo.label}</label><input type="file" accept="image/png,image/jpeg,image/svg+xml" onChange={(e) => attachLogo(logo.key, e.currentTarget.files?.[0])} /><small>PNG, JPG ou SVG · máximo 500 KB</small>{config[logo.key] && <img className="logo-preview" src={config[logo.key]} alt={`Prévia: ${logo.label}`} />}</div>)}</div>
                </section>}

                {activeStep === 2 && <section className="wizard-section">
                  <div className="wizard-section-heading"><div><h3>Inscrições e controle de acesso</h3><p>Defina quem pode inscrever, alterar e cancelar participações.</p></div></div>
                  <div className="fields-grid">
                    <div className="field"><label className="checkbox-line"><input type="checkbox" checked={config.permitirInscricoes} onChange={(e) => updateConfig("permitirInscricoes", e.target.checked)} /><span>Permitir inscrições</span></label></div>
                    <div className="field"><label className="checkbox-line"><input type="checkbox" checked={config.permitirCadastroAtletasTecnicos} onChange={(e) => updateConfig("permitirCadastroAtletasTecnicos", e.target.checked)} /><span>Permitir cadastro de atletas por técnicos</span></label></div>
                    <div className="field field-full"><label className="checkbox-line"><input type="checkbox" checked={config.permitirInclusaoTardia} onChange={(e) => updateConfig("permitirInclusaoTardia", e.target.checked)} /><span>Permitir inclusão tardia em provas e raias livres</span></label><small>O operador de resultados poderá incluir atletas durante o evento.</small></div>
                    <div className="field"><label>Auto-inscrição de atletas</label><select value={config.autoInscricao} onChange={(e) => updateConfig("autoInscricao", e.target.value as CompetitionConfig["autoInscricao"])}><option value="Desligada">Desligada (só o técnico inscreve)</option><option value="Atleta escolhe provas e paga">Atleta escolhe provas e paga</option><option value="Atleta confirma participação">Atleta só confirma participação</option></select></div>
                    <div className="field"><label className="checkbox-line"><input type="checkbox" checked={draft.permiteIndividual} onChange={(e) => setDraft({ ...draft, permiteIndividual: e.target.checked })} /><span>Permitir inscrições individuais</span></label></div>
                    <div className="field"><label className="checkbox-line"><input type="checkbox" checked={draft.permiteEquipe} onChange={(e) => setDraft({ ...draft, permiteEquipe: e.target.checked })} /><span>Permitir revezamentos e inscrições por equipe</span></label></div>
                    <div className="field"><label>Prazo dos cancelamentos</label><input type="datetime-local" value={config.prazoCancelamentos} onChange={(e) => updateConfig("prazoCancelamentos", e.target.value)} /></div>
                    <div className="field"><label className="checkbox-line"><input type="checkbox" checked={config.permitirCortes} onChange={(e) => updateConfig("permitirCortes", e.target.checked)} /><span>Permitir cortes e cancelamentos</span></label></div>
                    <div className="field"><label className="checkbox-line"><input type="checkbox" checked={config.permitirComponentesRevezamento} onChange={(e) => updateConfig("permitirComponentesRevezamento", e.target.checked)} /><span>Permitir indicação de componentes de revezamento</span></label></div>
                    <div className="field"><label className="checkbox-line"><input type="checkbox" checked={config.habilitarParaCBDA} onChange={(e) => updateConfig("habilitarParaCBDA", e.target.checked)} /><span>Habilitar competição para clubes filiados à CBDA</span></label></div>
                    <div className="field"><label>Exceções de classe no revezamento (por equipe)</label><input type="number" min={0} value={config.excecaoClasseRevezamento} onChange={(e) => updateConfig("excecaoClasseRevezamento", Number(e.target.value))} /></div>
                  </div>
                </section>}

                {activeStep === 3 && <section className="wizard-section">
                  <div className="wizard-section-heading"><div><h3>Etapas</h3><p>Horários, aquecimento, prazo de revezamento, limites e taxas por etapa.</p></div><button type="button" className="secondary" onClick={addStage}><Icon name="plus" size={15} /> Nova etapa</button></div>
                  {config.etapas.length ? <div className="competition-stages">{config.etapas.map((stage, index) => <article className="competition-stage" key={stage.id}>
                    <div className="stage-top"><strong>{stage.nome || `${index + 1}ª Etapa`}</strong><button type="button" className="icon-btn" aria-label={`Remover ${stage.nome}`} onClick={() => setConfig((prev) => ({ ...prev, etapas: prev.etapas.filter((item) => item.id !== stage.id) }))}><Icon name="close" size={15} /></button></div>
                    <div className="fields-grid">
                      <div className="field"><label>Descrição</label><input value={stage.nome} onChange={(e) => updateStage(stage.id, "nome", e.target.value)} /></div>
                      <div className="field"><label>Data</label><input type="date" value={stage.data} onChange={(e) => updateStage(stage.id, "data", e.target.value)} /></div>
                      <div className="field"><label>Aquecimento: início</label><input type="time" value={stage.aquecimentoInicio} onChange={(e) => updateStage(stage.id, "aquecimentoInicio", e.target.value)} /></div>
                      <div className="field"><label>Aquecimento: fim</label><input type="time" value={stage.aquecimentoFim} onChange={(e) => updateStage(stage.id, "aquecimentoFim", e.target.value)} /></div>
                      <div className="field"><label>Início das provas</label><input type="time" value={stage.inicio} onChange={(e) => updateStage(stage.id, "inicio", e.target.value)} /></div>
                      <div className="field"><label>Fim previsto</label><input type="time" value={stage.fim} onChange={(e) => updateStage(stage.id, "fim", e.target.value)} /></div>
                      <div className="field"><label>Prazo para informar revezamentos</label><input type="time" value={stage.prazoRevezamento} onChange={(e) => updateStage(stage.id, "prazoRevezamento", e.target.value)} /></div>
                      <div className="field"><label>Limite de provas por atleta</label><input type="number" min={0} value={stage.limiteInscricoesAtleta} onChange={(e) => updateStage(stage.id, "limiteInscricoesAtleta", Number(e.target.value))} /></div>
                      <div className="field"><label>Limite de revezamentos (0 = sem limite)</label><input type="number" min={0} value={stage.limiteRevezamento} onChange={(e) => updateStage(stage.id, "limiteRevezamento", Number(e.target.value))} /></div>
                      <div className="field"><label>Taxa por atleta (R$)</label><input type="number" min={0} step="0.01" value={stage.valorAtleta} onChange={(e) => updateStage(stage.id, "valorAtleta", Number(e.target.value))} /></div>
                      <div className="field"><label>Taxa do clube (R$)</label><input type="number" min={0} step="0.01" value={stage.valorClube} onChange={(e) => updateStage(stage.id, "valorClube", Number(e.target.value))} /></div>
                    </div>
                  </article>)}</div> : <div className="inline-info">Nenhuma etapa cadastrada. Adicione uma para configurar horários e limites individuais.</div>}
                </section>}

                {activeStep === 4 && <section className="wizard-section">
                  <div className="wizard-section-heading"><div><h3>Taxas de inscrição</h3><p>Moeda, formas de pagamento e valores regulares ou atrasados.</p></div></div>
                  <div className="fields-grid">
                    <div className="field"><label>Moeda</label><select value={config.moeda} onChange={(e) => updateConfig("moeda", e.target.value)}>{["BRL — R$ — Real brasileiro", "AED — د.إ — Dirham dos Emirados Árabes", "ARS — $ — Peso argentino", "AUD — $ — Dólar australiano", "CAD — $ — Dólar canadense", "CLP — $ — Peso chileno", "EUR — € — Euro", "GBP — £ — Libra esterlina", "JPY — ¥ — Iene", "USD — $ — Dólar americano", "UYU — $U — Peso uruguaio"].map((currency) => <option key={currency} value={currency.slice(0, 3)}>{currency}</option>)}</select></div>
                    <div className="field"><label className="checkbox-line"><input type="checkbox" checked={config.permitirCobrancaIndividual} onChange={(e) => updateConfig("permitirCobrancaIndividual", e.target.checked)} /><span>Permitir cobrança individual por atleta</span></label></div>
                    <div className="field field-full"><label>Métodos de pagamento</label><div className="choice-row">{PAYMENT_METHODS.map((method) => <label className="checkbox-line" key={method}><input type="checkbox" checked={config.metodosPagamento.includes(method)} onChange={(e) => updateConfig("metodosPagamento", e.target.checked ? [...config.metodosPagamento, method] : config.metodosPagamento.filter((item) => item !== method))} /><span>{method}</span></label>)}</div></div>
                    <div className="field"><label>Taxa global por atleta (R$)</label><input type="number" min={0} step="0.01" value={draft.valorInscricao} onChange={(e) => setDraft({ ...draft, valorInscricao: Number(e.target.value) })} /></div>
                    <div className="field"><label>Taxa global do clube (R$)</label><input type="number" min={0} step="0.01" value={draft.valorEquipe || 0} onChange={(e) => setDraft({ ...draft, valorEquipe: Number(e.target.value) })} /></div>
                    <div className="field"><label>Lote de inscrição atual</label><input value={draft.loteAtual} onChange={(e) => setDraft({ ...draft, loteAtual: e.target.value })} /></div>
                    <div className="field"><label>Prova individual: regular (R$)</label><input type="number" min={0} step="0.01" value={config.taxaIndividualRegular} onChange={(e) => updateConfig("taxaIndividualRegular", Number(e.target.value))} /></div>
                    <div className="field"><label>Prova individual: atrasada (R$)</label><input type="number" min={0} step="0.01" value={config.taxaIndividualAtrasada} onChange={(e) => updateConfig("taxaIndividualAtrasada", Number(e.target.value))} /></div>
                    <div className="field"><label>Revezamento: regular (R$)</label><input type="number" min={0} step="0.01" value={config.taxaRevezamentoRegular} onChange={(e) => updateConfig("taxaRevezamentoRegular", Number(e.target.value))} /></div>
                    <div className="field"><label>Revezamento: atrasada (R$)</label><input type="number" min={0} step="0.01" value={config.taxaRevezamentoAtrasada} onChange={(e) => updateConfig("taxaRevezamentoAtrasada", Number(e.target.value))} /></div>
                  </div>
                </section>}

                {activeStep === 5 && <section className="wizard-section">
                  <div className="wizard-section-heading"><div><h3>Piscina e cronometragem</h3><p>Configuração da piscina, raias, dispositivos de tempo e placar.</p></div></div>
                  <div className="fields-grid">
                    <div className="field"><label>Piscina</label><select value={config.piscina} onChange={(e) => updateConfig("piscina", e.target.value as CompetitionConfig["piscina"])}><option>25m (SCM)</option><option>50m (LCM)</option><option>25y (SCY)</option></select></div>
                    <div className="field"><label>Tipo de cronometragem</label><select value={config.tipoCronometragem} onChange={(e) => updateConfig("tipoCronometragem", e.target.value as CompetitionConfig["tipoCronometragem"])}><option>Automático</option><option>Semiautomático</option><option>Manual</option></select></div>
                    <div className="field"><label>Primeira raia</label><input type="number" min={1} max={20} value={config.primeiraRaia} onChange={(e) => updateConfig("primeiraRaia", Number(e.target.value))} /></div>
                    <div className="field"><label>Última raia</label><input type="number" min={config.primeiraRaia} max={20} value={config.ultimaRaia} onChange={(e) => updateConfig("ultimaRaia", Number(e.target.value))} /></div>
                    <div className="field"><label>Touchpads</label><select value={config.touchpads} onChange={(e) => updateConfig("touchpads", e.target.value as CompetitionConfig["touchpads"])}><option>2 Touchpads (Near/Far)</option><option>1 Touchpad (Near)</option></select></div>
                    <div className="field field-full"><label>Sistemas de cronometragem conectados</label><div className="multi device-grid">{TIMING_SYSTEMS.map((system) => <label key={system}><input type="checkbox" checked={config.sistemasCronometragem.includes(system)} onChange={(e) => updateConfig("sistemasCronometragem", e.target.checked ? [...config.sistemasCronometragem, system] : config.sistemasCronometragem.filter((item) => item !== system))} /><span>{system}</span></label>)}</div></div>
                    <div className="field field-full"><label>Placar eletrônico</label><select value={config.placarEletronico} onChange={(e) => updateConfig("placarEletronico", e.target.value)}><option value="">Não configurado</option>{SCOREBOARDS.map((board) => <option key={board}>{board}</option>)}</select></div>
                  </div>
                  <div className="pool-preview"><div className="pool-caption"><strong>Visualização da piscina</strong><span>{config.piscina}, {Math.max(0, config.ultimaRaia - config.primeiraRaia + 1)} raias</span></div><div className="pool-lanes">{Array.from({ length: Math.min(12, Math.max(0, config.ultimaRaia - config.primeiraRaia + 1)) }, (_, index) => <span key={index}>{config.primeiraRaia + index}</span>)}</div></div>
                </section>}

                {activeStep === 6 && <section className="wizard-section">
                  <div className="wizard-section-heading"><div><h3>Resultados, relatórios e premiação</h3><p>Critérios de pontuação, recordes, documentos e arbitragem.</p></div></div>
                  <div className="fields-grid">
                    <div className="field"><label>Tabela de pontos</label><input value={config.tabelaPontos} onChange={(e) => updateConfig("tabelaPontos", e.target.value)} placeholder="Nome da tabela padrão" /></div>
                    <div className="field"><label>Premiar até o lugar</label><input type="number" min={1} value={config.premiarAte} onChange={(e) => updateConfig("premiarAte", Number(e.target.value))} /></div>
                    <div className="field"><label className="checkbox-line"><input type="checkbox" checked={config.pontuarTodasEliminatorias} onChange={(e) => updateConfig("pontuarTodasEliminatorias", e.target.checked)} /><span>Pontuar todas as eliminatórias</span></label></div>
                    <div className="field"><label className="checkbox-line"><input type="checkbox" checked={config.finaisEmFaixas} onChange={(e) => updateConfig("finaisEmFaixas", e.target.checked)} /><span>Balizar finais em faixas (A/B/C)</span></label></div>
                    <div className="field"><label className="checkbox-line"><input type="checkbox" checked={config.considerarAberturasRevezamento} onChange={(e) => updateConfig("considerarAberturasRevezamento", e.target.checked)} /><span>Considerar aberturas de revezamento para recordes</span></label></div>
                    <div className="field"><label className="checkbox-line"><input type="checkbox" checked={config.considerarParciaisRecordes} onChange={(e) => updateConfig("considerarParciaisRecordes", e.target.checked)} /><span>Considerar parciais para recordes</span></label></div>
                    <div className="field"><label className="checkbox-line"><input type="checkbox" checked={config.premiarEliminatorias} onChange={(e) => updateConfig("premiarEliminatorias", e.target.checked)} /><span>Premiar também as eliminatórias</span></label></div>
                    <div className="field field-full"><h3>Índices aquáticos</h3><p className="muted-sm">Cadastre tempo base e pontos base por prova, sexo e faixa etária.</p><div className="choice-row"><button type="button" className="secondary sm" onClick={() => updateConfig("indicesAquaticos", [...(config.indicesAquaticos || []), { sistema: "AQUA 2026", provaId: "", idadeMin: -1, idadeMax: -1, sexo: "All", tempoBase: "", pontosBase: 1000 }])}><Icon name="plus" size={14} /> Novo índice</button></div></div>
                    {(config.indicesAquaticos || []).map((index, indexPosition) => <div className="field field-full subcard" key={`${index.sistema}-${indexPosition}`}><div className="fields-grid"><div className="field"><label>Sistema</label><select value={index.sistema} onChange={(e) => updateConfig("indicesAquaticos", (config.indicesAquaticos || []).map((item, position) => position === indexPosition ? { ...item, sistema: e.target.value as typeof item.sistema } : item))}><option>AQUA 2026</option><option>IPC</option><option>MASTER</option></select></div><div className="field"><label>Prova</label><select value={index.provaId} onChange={(e) => updateConfig("indicesAquaticos", (config.indicesAquaticos || []).map((item, position) => position === indexPosition ? { ...item, provaId: e.target.value } : item))}><option value="">Selecione...</option>{db.provas.filter((prova) => prova.modalidadeId === draft.modalidadeId).map((prova) => <option key={prova.id} value={prova.id}>{prova.nome}</option>)}</select></div><div className="field"><label>Sexo</label><select value={index.sexo} onChange={(e) => updateConfig("indicesAquaticos", (config.indicesAquaticos || []).map((item, position) => position === indexPosition ? { ...item, sexo: e.target.value as typeof item.sexo } : item))}>{["All", "Mens", "Womens", "Mixed"].map((gender) => <option key={gender}>{gender}</option>)}</select></div><div className="field"><label>Idade mínima</label><input type="number" min={-1} value={index.idadeMin} onChange={(e) => updateConfig("indicesAquaticos", (config.indicesAquaticos || []).map((item, position) => position === indexPosition ? { ...item, idadeMin: Number(e.target.value) } : item))} /></div><div className="field"><label>Idade máxima</label><input type="number" min={-1} value={index.idadeMax} onChange={(e) => updateConfig("indicesAquaticos", (config.indicesAquaticos || []).map((item, position) => position === indexPosition ? { ...item, idadeMax: Number(e.target.value) } : item))} /></div><div className="field"><label>Tempo base</label><input value={index.tempoBase} onChange={(e) => updateConfig("indicesAquaticos", (config.indicesAquaticos || []).map((item, position) => position === indexPosition ? { ...item, tempoBase: e.target.value } : item))} placeholder="Ex.: 00:24.20" /></div><div className="field"><label>Pontos base</label><input type="number" min={0} value={index.pontosBase} onChange={(e) => updateConfig("indicesAquaticos", (config.indicesAquaticos || []).map((item, position) => position === indexPosition ? { ...item, pontosBase: Number(e.target.value) } : item))} /></div><div className="field field-full"><button type="button" className="secondary sm" onClick={() => updateConfig("indicesAquaticos", (config.indicesAquaticos || []).filter((_, position) => position !== indexPosition))}>Remover índice</button></div></div></div>)}
                    <div className="field field-full"><label>Regras específicas da modalidade</label><textarea rows={3} value={config.regrasEspecificas || ""} onChange={(e) => updateConfig("regrasEspecificas", e.target.value)} placeholder="Regras locais, desqualificação, revezamento, records e arbitragem" /></div>
                    <div className="field field-full"><label>Tabelas de recordes</label><div className="inline-form"><input value={recordTableDraft} onChange={(e) => setRecordTableDraft(e.target.value)} placeholder="Nome da tabela de recordes" /><button type="button" className="secondary" onClick={() => { if (recordTableDraft.trim()) { updateConfig("tabelasRecordes", [...config.tabelasRecordes, recordTableDraft.trim()]); setRecordTableDraft(""); } }}><Icon name="plus" size={15} /> Adicionar</button></div><div className="wizard-tags">{config.tabelasRecordes.map((table) => <span key={table}>{table}<button type="button" aria-label={`Remover ${table}`} onClick={() => updateConfig("tabelasRecordes", config.tabelasRecordes.filter((item) => item !== table))}>×</button></span>)}</div></div>
                    <div className="field field-full"><label>Relatórios e documentos</label><div className="inline-form"><input value={documentDraft} onChange={(e) => setDocumentDraft(e.target.value)} placeholder="Ex.: Regulamento Geral.pdf" /><button type="button" className="secondary" onClick={() => { if (documentDraft.trim()) { updateConfig("documentos", [...config.documentos, documentDraft.trim()]); setDocumentDraft(""); } }}><Icon name="plus" size={15} /> Adicionar documento</button></div><div className="wizard-tags">{config.documentos.map((document) => <span key={document}>{document}<button type="button" aria-label={`Remover ${document}`} onClick={() => updateConfig("documentos", config.documentos.filter((item) => item !== document))}>×</button></span>)}</div></div>
                    <div className="field"><label>Árbitro geral</label><input value={config.arbitroGeral} onChange={(e) => updateConfig("arbitroGeral", e.target.value)} /></div>
                    <div className="field"><label>Escala de arbitragem</label><input value={config.escalaArbitragem} onChange={(e) => updateConfig("escalaArbitragem", e.target.value)} placeholder="Nome ou referência da escala" /></div>
                  </div>
                </section>}
              </div>
              <div className="dialog-actions wizard-actions">
                <button type="button" className="secondary" onClick={() => setDraft(null)}>Cancelar</button>
                {activeStep > 0 && <button type="button" className="secondary" onClick={() => setActiveStep((step) => step - 1)}>Voltar</button>}
                {activeStep < COMPETITION_STEPS.length - 1 ? <button type="button" className="primary" onClick={() => setActiveStep((step) => Math.min(COMPETITION_STEPS.length - 1, step + 1))}>Continuar <Icon name="arrow-right" size={15} /></button> : <button type="submit" className="primary">Salvar competição</button>}
              </div>
            </form>
          </div>
        </Modal>
      )}
    </div>
  );
}

// ============================================================
// 4. Inscrições (Individuais e por Equipes + Cobrança Financeira automática)
// ============================================================
export function InscricoesView({ db, selectedEntity, actorName, setDb, notify }: SharedProps) {
  const [balizamento, setBalizamento] = useState<{ inscricaoId?: string } | null>(null);
  const [typeFilter, setTypeFilter] = useState<"" | RegistrationType>("");
  const [draft, setDraft] = useState<{
    eventoId: string;
    tipo: RegistrationType;
    atletaId: string;
    equipeId: string;
    clubeId: string;
    categoriaId: string;
    provaId: string;
    etapaId: string;
    tempoEntrada: string;
    lote: string;
    valor: number;
    formaPagamento: "Pix" | "Cartão" | "Boleto" | "Transferência";
    observacoes: string;
  } | null>(null);

  const list = db.inscricoes.filter(
    (i) => (!selectedEntity || i.entidadeId === selectedEntity) && (!typeFilter || i.tipo === typeFilter)
  );

  const availableEvents = db.eventos.filter((e) => !selectedEntity || e.entidadeId === selectedEntity);

  function openNew(tipo: RegistrationType = "Individual") {
    const ev = availableEvents[0];
    setDraft({
      eventoId: ev?.id || "",
      tipo,
      atletaId: "",
      equipeId: "",
      clubeId: "",
      categoriaId: "",
      provaId: "",
      etapaId: ev?.configuracaoCompeticao?.etapas?.[0]?.id || "",
      tempoEntrada: "",
      lote: ev?.loteAtual || "1º Lote",
      valor: tipo === "Equipe" ? ev?.valorEquipe || 0 : ev?.valorInscricao || 0,
      formaPagamento: "Pix",
      observacoes: "",
    });
  }

  function createRegistration(e: FormEvent) {
    e.preventDefault();
    if (!draft || !draft.eventoId) return;
    const ev = db.eventos.find((x) => x.id === draft.eventoId);
    if (!ev) return;
    if (draft.tipo === "Individual" && !draft.atletaId) {
      notify("Selecione um atleta para a inscrição individual.");
      return;
    }
    if (draft.tipo === "Equipe" && !draft.equipeId) {
      notify("Selecione uma equipe para a inscrição por equipe.");
      return;
    }
    if (db.provas.some((prova) => prova.modalidadeId === ev.modalidadeId) && !draft.provaId) {
      notify("Selecione a prova disputada nesta modalidade.");
      return;
    }
    if (draft.tipo === "Individual" && draft.categoriaId) {
      const category = db.categorias.find((item) => item.id === draft.categoriaId);
      const athlete = db.atletas.find((item) => item.id === draft.atletaId);
      if (category && athlete?.nascimento) {
        const birth = new Date(`${athlete.nascimento}T00:00:00`);
        const eventDate = new Date(`${ev.data}T00:00:00`);
        let age = eventDate.getFullYear() - birth.getFullYear();
        if (eventDate.getMonth() < birth.getMonth() || (eventDate.getMonth() === birth.getMonth() && eventDate.getDate() < birth.getDate())) age -= 1;
        if ((category.idadeMin >= 0 && age < category.idadeMin) || (category.idadeMax >= 0 && age > category.idadeMax)) {
          notify(`O atleta tem ${age} anos e não atende à categoria ${category.nome}.`);
          return;
        }
      }
    }

    const dup = db.inscricoes.some(
      (i) =>
        i.eventoId === ev.id &&
        i.situacao !== "Cancelada" &&
        i.situacao !== "Reembolsada" &&
        ((draft.tipo === "Individual" && i.atletaId === draft.atletaId) ||
          (draft.tipo === "Equipe" && i.equipeId === draft.equipeId)) &&
        (!draft.provaId || i.provaId === draft.provaId)
    );
    if (dup) {
      notify("Este participante já possui inscrição ativa nesta prova do evento.");
      return;
    }

    const inscId = uid("ins");
    const finId = uid("fin");
    const codigo = `INS-${1000 + db.inscricoes.length + 1}`;
    const who =
      draft.tipo === "Equipe" ? getTeamName(db, draft.equipeId) : getAthleteName(db, draft.atletaId);
    const clubId =
      draft.clubeId ||
      (draft.tipo === "Equipe"
        ? db.equipes.find((t) => t.id === draft.equipeId)?.clubeId
        : getActiveAthleteLink(db, draft.atletaId)?.clubeId);

    const nova: Inscricao = {
      id: inscId,
      codigo,
      entidadeId: ev.entidadeId,
      eventoId: ev.id,
      tipo: draft.tipo,
      atletaId: draft.tipo === "Individual" ? draft.atletaId : undefined,
      equipeId: draft.tipo === "Equipe" ? draft.equipeId : undefined,
      clubeId: clubId || undefined,
      categoriaId: draft.categoriaId || undefined,
      provaId: draft.provaId || undefined,
      etapaId: draft.etapaId || undefined,
      tempoEntrada: draft.tempoEntrada || undefined,
      statusBalizamento: "Pendente",
      lote: draft.lote,
      valor: draft.valor,
      dataInscricao: todayIso(),
      situacao: draft.valor > 0 ? "Pendente" : "Confirmada",
      lancamentoId: draft.valor > 0 ? finId : undefined,
      observacoes: draft.observacoes,
    };

    setDb((prev) => ({
      ...prev,
      inscricoes: [nova, ...prev.inscricoes],
      lancamentos:
        draft.valor > 0
          ? [
              {
                id: finId,
                descricao: `Inscrição ${codigo} · ${who}`,
                entidadeId: ev.entidadeId,
                natureza: "Receita",
                categoria: "Inscrições",
                centroCusto: "Eventos",
                origem: "Inscrição",
                eventoId: ev.id,
                inscricaoId: inscId,
                formaPagamento: draft.formaPagamento,
                dataVencimento: todayIso(),
                valor: draft.valor,
                situacao: "Pendente",
              },
              ...prev.lancamentos,
            ]
          : prev.lancamentos,
      historico: addAudit(prev, {
        usuario: actorName,
        entidadeId: ev.entidadeId,
        modulo: "Inscrições",
        acao: "Criação",
        resumo: `Nova inscrição ${draft.tipo.toLowerCase()} ${codigo} (${who}) em ${ev.nome}. Cobrança gerada automaticamente no financeiro.`,
      }),
    }));
    setDraft(null);
    notify(
      draft.valor > 0
        ? `Inscrição ${codigo} criada e cobrança lançada em Contas a receber / Pagamentos.`
        : `Inscrição gratuita ${codigo} confirmada.`
    );
  }

  function aplicarBalizamento(chave: string, primeiraRaia: number, ultimaRaia: number) {
    const grupo = db.eventos
      .filter((ev) => !selectedEntity || ev.entidadeId === selectedEntity)
      .flatMap((ev) => gruposBalizamento(db.inscricoes, ev.id))
      .find((item) => item.chave === chave);
    if (!grupo) return;
    const posicoes = gerarBalizamento(grupo.inscricoes, primeiraRaia, ultimaRaia);
    if (!posicoes.length) return;
    const porInscricao = new Map(posicoes.map((posicao) => [posicao.inscricaoId, posicao]));
    const evento = db.eventos.find((ev) => ev.id === grupo.eventoId);
    if (!evento) return;
    setDb((prev) => ({
      ...prev,
      inscricoes: prev.inscricoes.map((item) => {
        const posicao = porInscricao.get(item.id);
        return posicao ? { ...item, serie: posicao.serie, raia: posicao.raia, statusBalizamento: "Confirmada" as const } : item;
      }),
      historico: addAudit(prev, {
        usuario: actorName, entidadeId: evento.entidadeId, modulo: "Balizamento", acao: "Edição",
        resumo: `Balizamento de ${posicoes.length} inscrições em ${evento.nome}, raias ${primeiraRaia} a ${ultimaRaia}.`,
      }),
    }));
    notify(`Balizamento confirmado para ${posicoes.length} inscrições.`);
  }

  function confirmPaymentQuick(ins: Inscricao) {
    setDb((prev) => ({
      ...prev,
      inscricoes: prev.inscricoes.map((i) => (i.id === ins.id ? { ...i, situacao: "Confirmada" } : i)),
      lancamentos: prev.lancamentos.map((l) =>
        l.id === ins.lancamentoId || l.inscricaoId === ins.id
          ? { ...l, situacao: "Pago", dataPagamento: todayIso() }
          : l
      ),
      historico: addAudit(prev, {
        usuario: actorName,
        entidadeId: ins.entidadeId,
        modulo: "Inscrições",
        acao: "Pagamento",
        resumo: `Pagamento confirmado e inscrição ${ins.codigo} ativada (${money(ins.valor)}).`,
      }),
    }));
    notify(`Inscrição ${ins.codigo} confirmada e pagamento baixado.`);
  }

  const selEvent = draft ? db.eventos.find((e) => e.id === draft.eventoId) : null;

  return (
    <div className="page-stack">
      <div className="page-heading">
        <div>
          <div className="eyebrow blue">GESTÃO ESPORTIVA</div>
          <h1>Inscrições</h1>
          <p>Inscrições individuais e por equipe com geração automática de cobrança em Gestão financeira.</p>
        </div>
        <div className="row-actions">
          <button type="button" className="secondary" onClick={() => setBalizamento({})}>Balizamento por séries</button>
          <button type="button" className="secondary" onClick={() => printTableReport("Relação de Inscritos / Startlist", selectedEntity ? getEntityName(db, selectedEntity) : "Visão global", ["Código", "Participante", "Evento", "Clube", "Categoria", "Prova", "Série", "Raia", "Tempo entrada", "Status"], list.map((item) => { const who = item.tipo === "Equipe" ? getTeamName(db, item.equipeId) : getAthleteName(db, item.atletaId); return [item.codigo, who, getEventName(db, item.eventoId), getClubName(db, item.clubeId), getCategoryName(db, item.categoriaId), db.provas.find((prova) => prova.id === item.provaId)?.nome || item.prova || "—", item.serie || "—", item.raia || "—", item.tempoEntrada || "—", item.statusBalizamento || "Pendente"]; }))}><Icon name="download" size={16} /> Imprimir inscritos</button>
          <button type="button" className="secondary" onClick={() => openNew("Equipe")}>
            <Icon name="team" size={16} /> Inscrever equipe
          </button>
          <button type="button" className="primary" onClick={() => openNew("Individual")}>
            <Icon name="plus" size={16} /> Inscrição individual
          </button>
        </div>
      </div>

      <div className="tabs">
        <button type="button" className={typeFilter === "" ? "tab active" : "tab"} onClick={() => setTypeFilter("")}>
          Todas <span className="count">{db.inscricoes.filter((i) => !selectedEntity || i.entidadeId === selectedEntity).length}</span>
        </button>
        <button type="button" className={typeFilter === "Individual" ? "tab active" : "tab"} onClick={() => setTypeFilter("Individual")}>
          Individuais
        </button>
        <button type="button" className={typeFilter === "Equipe" ? "tab active" : "tab"} onClick={() => setTypeFilter("Equipe")}>
          Por equipe
        </button>
      </div>

      <section className="list-panel">
        {list.length ? (
          <div className="records">
            {list.map((i) => {
              const who = i.tipo === "Equipe" ? getTeamName(db, i.equipeId) : getAthleteName(db, i.atletaId);
              const linked = db.lancamentos.find((l) => l.id === i.lancamentoId || l.inscricaoId === i.id);
              return (
                <article className="record" key={i.id}>
                  <div className="record-main">
                    <strong>
                      {i.codigo} · {who} <Badge label={i.tipo} tone={i.tipo === "Equipe" ? "blue" : "gray"} />
                    </strong>
                    <div className="record-meta">
                      <span><em>Evento:</em> {getEventName(db, i.eventoId)}</span>
                      <span><em>Clube:</em> {getClubName(db, i.clubeId)}</span>
                      <span><em>Categoria:</em> {getCategoryName(db, i.categoriaId)}</span>
                      {i.provaId && <span><em>Prova:</em> {db.provas.find((prova) => prova.id === i.provaId)?.nome || i.prova}</span>}
                      {i.tempoEntrada && <span><em>Tempo entrada:</em> {i.tempoEntrada}</span>}
                      {i.serie && i.raia && <span><em>Balizamento:</em> Série {i.serie} · Raia {i.raia}</span>}
                      <span><em>Valor:</em> {money(i.valor)}</span>
                      <span><em>Financeiro:</em> {linked ? linked.situacao : "Isenta"}</span>
                    </div>
                  </div>
                  <Badge label={i.situacao} tone={statusTone(i.situacao)} />
                  <div className="row-actions">
                    {i.situacao === "Confirmada" && i.statusBalizamento !== "Cortada" && (
                      <button type="button" className="secondary sm" onClick={() => setBalizamento({ inscricaoId: i.id })}>Balizar grupo</button>
                    )}
                    {i.situacao === "Pendente" && (
                      <button type="button" className="primary sm" onClick={() => confirmPaymentQuick(i)}>
                        Confirmar pago
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <EmptyState icon="ticket" title="Nenhuma inscrição registrada" description="Crie uma inscrição individual ou por equipe." />
        )}
      </section>

      {balizamento && <BalizamentoModal db={db} selectedEntity={selectedEntity} inscricaoId={balizamento.inscricaoId}
        onClose={() => setBalizamento(null)} onApply={aplicarBalizamento} />}

      {draft && (
        <Modal eyebrow="Integrado ao Financeiro" title={`Nova inscrição · ${draft.tipo}`} onClose={() => setDraft(null)}>
          <form onSubmit={createRegistration}>
            <div className="fields-grid">
              <div className="field">
                <label>Tipo de inscrição</label>
                <select
                  value={draft.tipo}
                  onChange={(e) => {
                    const nextType = e.target.value as RegistrationType;
                    setDraft({
                      ...draft,
                      tipo: nextType,
                      valor: nextType === "Equipe" ? selEvent?.valorEquipe || 0 : selEvent?.valorInscricao || 0,
                    });
                  }}
                >
                  <option value="Individual">Individual</option>
                  <option value="Equipe">Equipe</option>
                </select>
              </div>
              <div className="field">
                <label>Evento *</label>
                <select
                  required
                  value={draft.eventoId}
                  onChange={(e) => {
                    const ev = db.eventos.find((x) => x.id === e.target.value);
                    setDraft({
                      ...draft,
                      eventoId: e.target.value,
                      lote: ev?.loteAtual || "1º Lote",
                      etapaId: ev?.configuracaoCompeticao?.etapas?.[0]?.id || "",
                      provaId: "",
                      valor: draft.tipo === "Equipe" ? ev?.valorEquipe || 0 : ev?.valorInscricao || 0,
                    });
                  }}
                >
                  <option value="">Selecione...</option>
                  {availableEvents.map((ev) => <option key={ev.id} value={ev.id}>{ev.nome}</option>)}
                </select>
              </div>

              {draft.tipo === "Individual" ? (
                <div className="field field-full">
                  <label>Atleta *</label>
                  <select required value={draft.atletaId} onChange={(e) => setDraft({ ...draft, atletaId: e.target.value })}>
                    <option value="">Selecione o atleta no cadastro central...</option>
                    {db.atletas.map((a) => <option key={a.id} value={a.id}>{a.nome} ({a.documento})</option>)}
                  </select>
                </div>
              ) : (
                <div className="field field-full">
                  <label>Equipe *</label>
                  <select required value={draft.equipeId} onChange={(e) => setDraft({ ...draft, equipeId: e.target.value })}>
                    <option value="">Selecione a equipe...</option>
                    {db.equipes.map((eq) => (
                      <option key={eq.id} value={eq.id}>
                        {eq.nome} · {getClubName(db, eq.clubeId)} ({eq.atletaIds.length} atletas)
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="field">
                <label>Categoria</label>
                <select value={draft.categoriaId} onChange={(e) => setDraft({ ...draft, categoriaId: e.target.value })}>
                  <option value="">Geral / Sem categoria</option>
                  {db.categorias
                    .filter((c) => !selEvent || c.modalidadeId === selEvent.modalidadeId)
                    .map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
                </select>
              </div>
              <div className="field">
                <label>Etapa da competição</label>
                <select value={draft.etapaId} onChange={(e) => setDraft({ ...draft, etapaId: e.target.value })}><option value="">Selecione...</option>{selEvent?.configuracaoCompeticao?.etapas?.map((stage) => <option key={stage.id} value={stage.id}>{stage.nome} · {stage.data}</option>)}</select>
              </div>
              <div className="field">
                <label>Prova</label>
                <select value={draft.provaId} onChange={(e) => setDraft({ ...draft, provaId: e.target.value })}><option value="">Selecione uma prova</option>{db.provas.filter((prova) => !selEvent || prova.modalidadeId === selEvent.modalidadeId).map((prova) => <option key={prova.id} value={prova.id}>{prova.codigo} · {prova.nome}</option>)}</select>
              </div>
              {draft.tipo === "Individual" && <div className="field"><label>Tempo de entrada</label><input placeholder="Ex.: 01:02.34" value={draft.tempoEntrada} onChange={(e) => setDraft({ ...draft, tempoEntrada: e.target.value })} /></div>}
              <div className="field">
                <label>Forma de pagamento</label>
                <select value={draft.formaPagamento} onChange={(e) => setDraft({ ...draft, formaPagamento: e.target.value as "Pix" | "Cartão" | "Boleto" | "Transferência" })}>
                  {["Pix", "Cartão", "Boleto", "Transferência"].map((fp) => <option key={fp}>{fp}</option>)}
                </select>
              </div>
              <div className="field">
                <label>Lote</label>
                <input value={draft.lote} onChange={(e) => setDraft({ ...draft, lote: e.target.value })} />
              </div>
              <div className="field">
                <label>Valor (R$)</label>
                <input type="number" min={0} step="0.01" value={draft.valor} onChange={(e) => setDraft({ ...draft, valor: Number(e.target.value) })} />
              </div>
            </div>
            <div className="inline-info" style={{ marginTop: 12 }}>
              Ao salvar com valor maior que zero, uma cobrança pendente será criada automaticamente em <strong>Pagamentos de inscrições</strong> e <strong>Contas a receber</strong>.
            </div>
            <div className="dialog-actions">
              <button type="button" className="secondary" onClick={() => setDraft(null)}>Cancelar</button>
              <button type="submit" className="primary">Confirmar inscrição</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

// ============================================================
// 5. Resultados (Lançamento, revisão e publicação -> alimenta Rankings e Circuitos)
// ============================================================
export function ResultadosView({ db, selectedEntity, actorName, setDb, notify }: SharedProps) {
  const [eventFilter, setEventFilter] = useState("");
  const [draft, setDraft] = useState<Resultado | null>(null);

  const list = db.resultados
    .filter((r) => (!selectedEntity || r.entidadeId === selectedEntity) && (!eventFilter || r.eventoId === eventFilter))
    .sort((a, b) => a.eventoId.localeCompare(b.eventoId) || a.posicao - b.posicao);

  function saveResult(e: FormEvent) {
    e.preventDefault();
    if (!draft || !draft.eventoId) return;
    const ev = db.eventos.find((x) => x.id === draft.eventoId);
    if (!ev) return;
    const index = ev.configuracaoCompeticao?.indicesAquaticos?.find((item) => item.provaId === draft.provaId);
    let pontuacaoIndexada: number | undefined;
    if (index?.tempoBase && draft.marca && draft.marca !== "DQ") {
      const parseTime = (value: string) => {
        const parts = value.split(":").map((part) => Number(part));
        if (parts.some((part) => Number.isNaN(part))) return 0;
        if (parts.length === 3) return (parts[0] * 3600 + parts[1] * 60 + parts[2]) * 100;
        if (parts.length === 2) return (parts[0] * 60 + parts[1]) * 100;
        return parts[0] * 100;
      };
      const base = parseTime(index.tempoBase);
      const mark = parseTime(draft.marca);
      if (base > 0 && mark > 0) pontuacaoIndexada = Math.round(index.pontosBase * Math.pow(base / mark, 3));
    }
    const item: Resultado = {
      ...draft,
      entidadeId: ev.entidadeId,
      pontuacaoIndexada,
      indiceSistema: index?.sistema,
      modalidadeId: ev.modalidadeId,
      atualizadoEm: new Date().toISOString(),
    };
    setDb((prev) => ({
      ...prev,
      resultados: prev.resultados.some((r) => r.id === item.id)
        ? prev.resultados.map((r) => (r.id === item.id ? item : r))
        : [item, ...prev.resultados],
      historico: addAudit(prev, {
        usuario: actorName,
        entidadeId: item.entidadeId,
        modulo: "Resultados",
        acao: item.situacao === "Publicado" ? "Publicação" : "Edição",
        resumo: `Resultado ${item.posicao}º (${item.marca}) lançado em ${ev.nome}.`,
      }),
    }));
    setDraft(null);
    notify("Resultado salvo. Classificações de circuitos e rankings recalculadas.");
  }

  function publishResult(r: Resultado) {
    setDb((prev) => ({
      ...prev,
      resultados: prev.resultados.map((x) => (x.id === r.id ? { ...x, situacao: "Publicado" } : x)),
      historico: addAudit(prev, {
        usuario: actorName,
        entidadeId: r.entidadeId,
        modulo: "Resultados",
        acao: "Publicação",
        resumo: `Resultado oficial publicado para ${getEventName(prev, r.eventoId)} (${r.posicao}º lugar).`,
      }),
    }));
    notify("Resultado publicado e aplicado aos rankings/circuitos.");
  }

  return (
    <div className="page-stack">
      <div className="page-heading">
        <div>
          <div className="eyebrow blue">GESTÃO ESPORTIVA</div>
          <h1>Resultados</h1>
          <p>Resultados publicados alimentam automaticamente rankings gerais e pontuação acumulada dos circuitos.</p>
        </div>
        <div className="row-actions"><button
          type="button"
          className="secondary"
          onClick={() => printTableReport("Relatório de Resultados e Arbitragem", selectedEntity ? getEntityName(db, selectedEntity) : "Visão global", ["Pos.", "Participante", "Evento", "Prova", "Série", "Raia", "Marca", "Categoria", "Clube", "Situação", "Motivo DQ"], list.map((result) => { const who = result.tipoParticipacao === "Equipe" ? getTeamName(db, result.equipeId) : getAthleteName(db, result.atletaId); return [result.desqualificado ? "DQ" : result.posicao, who, getEventName(db, result.eventoId), db.provas.find((prova) => prova.id === result.provaId)?.nome || "—", result.serie || "—", result.raia || "—", result.marca, getCategoryName(db, result.categoriaId), getClubName(db, result.clubeId), result.situacao, result.motivoDesqualificacao || "—"]; }))}
        ><Icon name="download" size={16} /> Imprimir resultados</button>
        <button
          type="button"
          className="primary"
          onClick={() => {
            const ev = db.eventos.find((e) => !selectedEntity || e.entidadeId === selectedEntity) || db.eventos[0];
            setDraft({
              id: uid("res"),
              entidadeId: ev?.entidadeId || "",
              eventoId: ev?.id || "",
              modalidadeId: ev?.modalidadeId || "",
              tipoParticipacao: "Individual",
              atletaId: db.atletas[0]?.id || "",
              clubeId: db.clubes[0]?.id || "",
              posicao: 1,
              marca: "",
              serie: 1,
              raia: 1,
              desqualificado: false,
              situacao: "Rascunho",
              atualizadoEm: new Date().toISOString(),
            });
          }}
        >
          <Icon name="plus" size={16} /> Lançar resultado
        </button>
        </div>
      </div>

      <section className="list-panel">
        <div className="list-toolbar">
          <strong>Resultados <span className="count">{list.length}</span></strong>
          <select className="compact-select" value={eventFilter} onChange={(e) => setEventFilter(e.target.value)}>
            <option value="">Todos os eventos</option>
            {db.eventos.filter((e) => !selectedEntity || e.entidadeId === selectedEntity).map((ev) => (
              <option key={ev.id} value={ev.id}>{ev.nome}</option>
            ))}
          </select>
        </div>

        {list.length ? (
          <div className="records">
            {list.map((r) => {
              const who = r.tipoParticipacao === "Equipe" ? getTeamName(db, r.equipeId) : getAthleteName(db, r.atletaId);
              return (
                <article className="record" key={r.id}>
                  <div className="rank-pos">{r.posicao}º</div>
                  <div className="record-main">
                    <strong>{who} {r.recorde && <Badge label="Recorde" tone="amber" />}</strong>
                    <div className="record-meta">
                      <span><em>Evento:</em> {getEventName(db, r.eventoId)}</span>
                      <span><em>Marca:</em> {r.marca}</span>
                      <span><em>Clube:</em> {getClubName(db, r.clubeId)}</span>
                      <span><em>Categoria:</em> {getCategoryName(db, r.categoriaId)}</span>
                    </div>
                  </div>
                  <Badge label={r.situacao} tone={statusTone(r.situacao)} />
                  <div className="row-actions">
                    {r.situacao !== "Publicado" && (
                      <button type="button" className="primary sm" onClick={() => publishResult(r)}>Publicar</button>
                    )}
                    <button type="button" className="icon-btn" onClick={() => setDraft({ ...r })} aria-label="Editar">
                      <Icon name="edit" size={16} />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <EmptyState icon="flag" title="Nenhum resultado lançado" description="Lance os resultados dos eventos para atualizar rankings e circuitos." />
        )}
      </section>

      {draft && (
        <Modal eyebrow="Resultados" title="Lançamento de resultado" onClose={() => setDraft(null)}>
          <form onSubmit={saveResult}>
            <div className="fields-grid">
              <div className="field field-full">
                <label>Evento *</label>
                <select required value={draft.eventoId} onChange={(e) => setDraft({ ...draft, eventoId: e.target.value })}>
                  <option value="">Selecione...</option>
                  {db.eventos.map((ev) => <option key={ev.id} value={ev.id}>{ev.nome}</option>)}
                </select>
              </div>
              <div className="field">
                <label>Participação</label>
                <select value={draft.tipoParticipacao} onChange={(e) => setDraft({ ...draft, tipoParticipacao: e.target.value as RegistrationType })}>
                  <option value="Individual">Individual</option>
                  <option value="Equipe">Equipe</option>
                </select>
              </div>
              <div className="field">
                <label>Situação</label>
                <select value={draft.situacao} onChange={(e) => setDraft({ ...draft, situacao: e.target.value as Resultado["situacao"] })}>
                  {["Rascunho", "Revisão", "Publicado"].map((s) => <option key={s}>{s}</option>)}
                </select>
              </div>
              {draft.tipoParticipacao === "Individual" ? (
                <div className="field field-full">
                  <label>Atleta *</label>
                  <select required value={draft.atletaId || ""} onChange={(e) => setDraft({ ...draft, atletaId: e.target.value })}>
                    <option value="">Selecione...</option>
                    {db.atletas.map((a) => <option key={a.id} value={a.id}>{a.nome}</option>)}
                  </select>
                </div>
              ) : (
                <div className="field field-full">
                  <label>Equipe *</label>
                  <select required value={draft.equipeId || ""} onChange={(e) => setDraft({ ...draft, equipeId: e.target.value })}>
                    <option value="">Selecione...</option>
                    {db.equipes.map((eq) => <option key={eq.id} value={eq.id}>{eq.nome}</option>)}
                  </select>
                </div>
              )}
              <div className="field">
                <label>Clube</label>
                <select value={draft.clubeId || ""} onChange={(e) => setDraft({ ...draft, clubeId: e.target.value })}>
                  <option value="">Sem clube</option>
                  {db.clubes.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
                </select>
              </div>
              <div className="field">
                <label>Etapa</label>
                <select value={draft.etapaId || ""} onChange={(e) => setDraft({ ...draft, etapaId: e.target.value || undefined })}><option value="">Sem etapa específica</option>{db.etapasCircuito.filter((stage) => db.eventos.find((ev) => ev.id === stage.eventoId)?.id === draft.eventoId).map((stage) => <option key={stage.id} value={stage.id}>{stage.nome}</option>)}</select>
              </div>
              <div className="field">
                <label>Prova</label>
                <select value={draft.provaId || ""} onChange={(e) => setDraft({ ...draft, provaId: e.target.value || undefined })}><option value="">Selecione...</option>{db.provas.filter((prova) => !draft.eventoId || prova.modalidadeId === db.eventos.find((ev) => ev.id === draft.eventoId)?.modalidadeId).map((prova) => <option key={prova.id} value={prova.id}>{prova.nome}</option>)}</select>
              </div>
              <div className="field">
                <label>Série</label>
                <input type="number" min={1} value={draft.serie || 1} onChange={(e) => setDraft({ ...draft, serie: Number(e.target.value) })} />
              </div>
              <div className="field">
                <label>Raia</label>
                <input type="number" min={1} max={20} value={draft.raia || 1} onChange={(e) => setDraft({ ...draft, raia: Number(e.target.value) })} />
              </div>
              <div className="field">
                <label>Categoria</label>
                <select value={draft.categoriaId || ""} onChange={(e) => setDraft({ ...draft, categoriaId: e.target.value })}>
                  <option value="">Geral</option>
                  {db.categorias.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
                </select>
              </div>
              <div className="field">
                <label>Posição *</label>
                <input type="number" min={1} required value={draft.posicao} onChange={(e) => setDraft({ ...draft, posicao: Number(e.target.value) })} />
              </div>
              <div className="field">
                <label>Marca / Tempo / Pontos *</label>
                <input required placeholder="Ex: 00:32:18" value={draft.marca} onChange={(e) => setDraft({ ...draft, marca: e.target.value })} />
              </div>
              <div className="field"><label>Tempo de reação</label><input placeholder="Ex.: 0.68" value={draft.tempoReacao || ""} onChange={(e) => setDraft({ ...draft, tempoReacao: e.target.value })} /></div>
              <div className="field field-full"><label className="checkbox-line"><input type="checkbox" checked={draft.desqualificado || false} onChange={(e) => setDraft({ ...draft, desqualificado: e.target.checked, marca: e.target.checked ? "DQ" : draft.marca === "DQ" ? "" : draft.marca })} /><span>Desqualificado (DQ)</span></label></div>
              {draft.desqualificado && <div className="field field-full"><label>Motivo da desqualificação</label><input value={draft.motivoDesqualificacao || ""} onChange={(e) => setDraft({ ...draft, motivoDesqualificacao: e.target.value })} placeholder="Ex.: saída antecipada, falsa largada" /></div>}
              <div className="field"><label>Tempo de reação</label><input placeholder="Ex.: 0.68" value={draft.tempoReacao || ""} onChange={(e) => setDraft({ ...draft, tempoReacao: e.target.value })} /></div>
              <div className="field field-full"><label className="checkbox-line"><input type="checkbox" checked={draft.desqualificado || false} onChange={(e) => setDraft({ ...draft, desqualificado: e.target.checked, marca: e.target.checked ? "DQ" : draft.marca === "DQ" ? "" : draft.marca })} /><span>Desqualificado (DQ)</span></label></div>
              {draft.desqualificado && <div className="field field-full"><label>Motivo da desqualificação</label><input value={draft.motivoDesqualificacao || ""} onChange={(e) => setDraft({ ...draft, motivoDesqualificacao: e.target.value })} placeholder="Ex.: saída antecipada, falsa largada" /></div>}
              <div className="field field-full">
                <label className="checkbox-line">
                  <input type="checkbox" checked={Boolean(draft.recorde)} onChange={(e) => setDraft({ ...draft, recorde: e.target.checked })} />
                  <span>Marcar como novo recorde</span>
                </label>
              </div>
            </div>
            <div className="dialog-actions">
              <button type="button" className="secondary" onClick={() => setDraft(null)}>Cancelar</button>
              <button type="submit" className="primary">Salvar resultado</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

// ============================================================
// 6. Rankings e Recordes
// ============================================================
export function RankingsView({ db, selectedEntity, actorName, setDb, notify }: SharedProps) {
  const [tab, setTab] = useState<"ranking" | "recordes">("ranking");
  const [sportFilter, setSportFilter] = useState("");
  const [recDraft, setRecDraft] = useState<Recorde | null>(null);

  const ranking = useMemo(
    () => computeRankings(db, selectedEntity, sportFilter),
    [db, selectedEntity, sportFilter]
  );

  const recordes = db.recordes.filter(
    (r) => (!selectedEntity || r.entidadeId === selectedEntity) && (!sportFilter || r.modalidadeId === sportFilter)
  );

  function saveRecorde(e: FormEvent) {
    e.preventDefault();
    if (!recDraft || !recDraft.titulo.trim()) return;
    setDb((prev) => ({
      ...prev,
      recordes: [recDraft, ...prev.recordes],
      historico: addAudit(prev, {
        usuario: actorName,
        entidadeId: recDraft.entidadeId,
        modulo: "Rankings e Recordes",
        acao: "Criação",
        resumo: `Recorde registrado: ${recDraft.titulo} (${recDraft.marca}).`,
      }),
    }));
    setRecDraft(null);
    notify("Recorde cadastrado.");
  }

  return (
    <div className="page-stack">
      <div className="page-heading">
        <div>
          <div className="eyebrow blue">GESTÃO ESPORTIVA</div>
          <h1>Rankings e Recordes</h1>
          <p>Classificação consolidada a partir de resultados publicados e quadro histórico de recordes.</p>
        </div>
        {tab === "recordes" && (
          <button
            type="button"
            className="primary"
            onClick={() =>
              setRecDraft({
                id: uid("rec"),
                entidadeId: selectedEntity || db.entidades[0]?.id || "",
                modalidadeId: sportFilter || db.modalidades[0]?.id || "",
                titulo: "",
                marca: "",
                detentor: "",
                dataRegistro: todayIso(),
                ambito: "Entidade",
                situacao: "Em análise",
              })
            }
          >
            <Icon name="plus" size={16} /> Novo recorde
          </button>
        )}
      </div>

      <div className="toolbar-between">
        <div className="tabs">
          <button type="button" className={tab === "ranking" ? "tab active" : "tab"} onClick={() => setTab("ranking")}>
            Ranking geral ({ranking.length})
          </button>
          <button type="button" className={tab === "recordes" ? "tab active" : "tab"} onClick={() => setTab("recordes")}>
            Recordes ({recordes.length})
          </button>
        </div>
        <select className="compact-select" value={sportFilter} onChange={(e) => setSportFilter(e.target.value)}>
          <option value="">Todas as modalidades</option>
          {db.modalidades.map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}
        </select>
      </div>

      {tab === "ranking" ? (
        <section className="list-panel table-wrap">
          {ranking.length ? (
            <table className="data-table">
              <thead>
                <tr>
                  <th>Pos.</th>
                  <th>Atleta / Equipe</th>
                  <th>Clube</th>
                  <th>Modalidade</th>
                  <th className="num">Provas</th>
                  <th className="num">Vitórias</th>
                  <th className="num">Pódios</th>
                  <th className="num">Pontos</th>
                </tr>
              </thead>
              <tbody>
                {ranking.map((row, i) => (
                  <tr key={row.key}>
                    <td><strong>{i + 1}º</strong></td>
                    <td><strong>{row.nome}</strong></td>
                    <td>{row.clube}</td>
                    <td>{row.modalidade}</td>
                    <td className="num">{row.participacoes}</td>
                    <td className="num">{row.vitorias}</td>
                    <td className="num">{row.podios}</td>
                    <td className="num"><strong className="text-blue">{row.pontos} pts</strong></td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <EmptyState icon="trophy" title="Ranking sem dados publicados" description="Publique resultados no módulo Resultados para gerar o ranking." />
          )}
        </section>
      ) : (
        <section className="list-panel">
          {recordes.length ? (
            <div className="records">
              {recordes.map((r) => (
                <article className="record" key={r.id}>
                  <div className="record-main">
                    <strong>{r.titulo} — {r.marca}</strong>
                    <div className="record-meta">
                      <span><em>Detentor:</em> {r.detentor}</span>
                      <span><em>Âmbito:</em> {r.ambito}</span>
                      <span><em>Data:</em> {formatDate(r.dataRegistro)}</span>
                      <span><em>Modalidade:</em> {getSportName(db, r.modalidadeId)}</span>
                    </div>
                  </div>
                  <Badge label={r.situacao} tone={statusTone(r.situacao)} />
                </article>
              ))}
            </div>
          ) : (
            <EmptyState icon="trophy" title="Nenhum recorde cadastrado" description="Registre recordes homologados ou em análise." />
          )}
        </section>
      )}

      {recDraft && (
        <Modal eyebrow="Rankings e Recordes" title="Novo recorde" onClose={() => setRecDraft(null)}>
          <form onSubmit={saveRecorde}>
            <div className="fields-grid">
              <div className="field field-full">
                <label>Título da marca *</label>
                <input required value={recDraft.titulo} onChange={(e) => setRecDraft({ ...recDraft, titulo: e.target.value })} />
              </div>
              <div className="field">
                <label>Marca *</label>
                <input required value={recDraft.marca} onChange={(e) => setRecDraft({ ...recDraft, marca: e.target.value })} />
              </div>
              <div className="field">
                <label>Detentor *</label>
                <input required value={recDraft.detentor} onChange={(e) => setRecDraft({ ...recDraft, detentor: e.target.value })} />
              </div>
              <div className="field">
                <label>Entidade</label>
                <select value={recDraft.entidadeId} onChange={(e) => setRecDraft({ ...recDraft, entidadeId: e.target.value })}>
                  {db.entidades.map((ent) => <option key={ent.id} value={ent.id}>{ent.nome}</option>)}
                </select>
              </div>
              <div className="field">
                <label>Modalidade</label>
                <select value={recDraft.modalidadeId} onChange={(e) => setRecDraft({ ...recDraft, modalidadeId: e.target.value })}>
                  {db.modalidades.map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}
                </select>
              </div>
              <div className="field">
                <label>Âmbito</label>
                <select value={recDraft.ambito} onChange={(e) => setRecDraft({ ...recDraft, ambito: e.target.value as Recorde["ambito"] })}>
                  {["Entidade", "Circuito", "Estadual", "Nacional"].map((a) => <option key={a}>{a}</option>)}
                </select>
              </div>
              <div className="field">
                <label>Situação</label>
                <select value={recDraft.situacao} onChange={(e) => setRecDraft({ ...recDraft, situacao: e.target.value as Recorde["situacao"] })}>
                  {["Em análise", "Homologado"].map((s) => <option key={s}>{s}</option>)}
                </select>
              </div>
            </div>
            <div className="dialog-actions">
              <button type="button" className="secondary" onClick={() => setRecDraft(null)}>Cancelar</button>
              <button type="submit" className="primary">Salvar recorde</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

// ============================================================
// 7. Circuitos e Temporadas (Etapas, pesos, descartes e pontuação acumulada)
// ============================================================
export function CircuitosView({ db, selectedEntity, actorName, setDb, notify }: SharedProps) {
  const circuits = db.circuitos.filter((c) => !selectedEntity || c.entidadeId === selectedEntity);
  const [selectedId, setSelectedId] = useState<string>(circuits[0]?.id || "");
  const [standingMode, setStandingMode] = useState<"Individual" | "Por clube">("Individual");
  const [activeFrameId, setActiveFrameId] = useState("");
  const [draft, setDraft] = useState<Circuito | null>(null);
  const [stageDraft, setStageDraft] = useState<EtapaCircuito | null>(null);
  const [frameDraft, setFrameDraft] = useState<CircuitFrame | null>(null);

  const activeCircuit = circuits.find((c) => c.id === selectedId) || circuits[0] || null;
  const stages = activeCircuit
    ? db.etapasCircuito.filter((e) => e.circuitoId === activeCircuit.id).sort((a, b) => a.ordem - b.ordem)
    : [];
  const activeFrame = activeCircuit?.quadros?.find((frame) => frame.id === activeFrameId) || undefined;
  const standings = activeCircuit ? computeCircuitStandings(db, activeCircuit, standingMode, activeFrame) : [];

  function saveCircuit(e: FormEvent) {
    e.preventDefault();
    if (!draft || !draft.nome.trim()) return;
    setDb((prev) => ({
      ...prev,
      circuitos: prev.circuitos.some((c) => c.id === draft.id)
        ? prev.circuitos.map((c) => (c.id === draft.id ? draft : c))
        : [draft, ...prev.circuitos],
      historico: addAudit(prev, {
        usuario: actorName,
        entidadeId: draft.entidadeId,
        modulo: "Circuitos e Temporadas",
        acao: "Criação",
        resumo: `Circuito ${draft.nome} (${draft.temporada}) salvo.`,
      }),
    }));
    setSelectedId(draft.id);
    setDraft(null);
    notify("Circuito salvo com sucesso.");
  }

  function addFrame() {
    if (!activeCircuit) return;
    const frame: CircuitFrame = {
      id: uid("qdr"), nome: "", naipe: "Todos", melhoresEtapas: 0, minimoEtapas: 0,
      provasIndividuais: true, revezamentos: true, tabelasPorEtapa: stages.map((stage) => ({
        etapaId: stage.id, tabelaId: "", tabelaNome: "",
      })), criterioClubes: [], criterioAtletas: [],
    };
    setFrameDraft(frame);
  }

  function saveFrame(e: FormEvent) {
    e.preventDefault();
    if (!activeCircuit || !frameDraft || !frameDraft.nome.trim()) {
      notify("Informe o nome do quadro.");
      return;
    }
    setDb((prev) => ({
      ...prev,
      circuitos: prev.circuitos.map((circuit) => circuit.id === activeCircuit.id
        ? { ...circuit, quadros: [...(circuit.quadros || []).filter((frame) => frame.id !== frameDraft.id), frameDraft] }
        : circuit),
      historico: addAudit(prev, {
        usuario: actorName,
        entidadeId: activeCircuit.entidadeId,
        modulo: "Circuitos e Temporadas",
        acao: "Edição",
        resumo: `Quadro ${frameDraft.nome} atualizado no circuito ${activeCircuit.nome}.`,
      }),
    }));
    setFrameDraft(null);
    notify("Quadro salvo com sucesso.");
  }

  function removeFrame(frame: CircuitFrame) {
    if (!activeCircuit || !window.confirm(`Excluir quadro "${frame.nome}"?`)) return;
    setDb((prev) => ({
      ...prev,
      circuitos: prev.circuitos.map((circuit) => circuit.id === activeCircuit.id
        ? { ...circuit, quadros: (circuit.quadros || []).filter((item) => item.id !== frame.id) }
        : circuit),
      historico: addAudit(prev, {
        usuario: actorName,
        entidadeId: activeCircuit.entidadeId,
        modulo: "Circuitos e Temporadas",
        acao: "Exclusão",
        resumo: `Quadro ${frame.nome} excluído do circuito ${activeCircuit.nome}.`,
      }),
    }));
    setFrameDraft(null);
    notify("Quadro excluído.");
  }

  function saveStage(e: FormEvent) {
    e.preventDefault();
    if (!stageDraft || !stageDraft.eventoId) return;
    setDb((prev) => ({
      ...prev,
      etapasCircuito: [...prev.etapasCircuito, stageDraft],
      historico: addAudit(prev, {
        usuario: actorName,
        entidadeId: activeCircuit?.entidadeId,
        modulo: "Circuitos e Temporadas",
        acao: "Criação",
        resumo: `Etapa "${stageDraft.nome}" (peso ${stageDraft.peso}x) adicionada ao circuito.`,
      }),
    }));
    setStageDraft(null);
    notify("Etapa vinculada ao circuito.");
  }

  return (
    <div className="page-stack">
      <div className="page-heading">
        <div>
          <div className="eyebrow blue">GESTÃO ESPORTIVA</div>
          <h1>Circuitos e Temporadas</h1>
          <p>Etapas com pesos próprios, regra de descarte e pontuação acumulada recalculada a partir dos resultados publicados.</p>
        </div>
        <button
          type="button"
          className="primary"
          onClick={() => {
            const entId = selectedEntity || db.entidades[0]?.id || "";
            const modId = getEnabledSportIds(db, entId)[0] || db.modalidades[0]?.id || "";
            setDraft({
              id: uid("cir"),
              nome: "",
              entidadeId: entId,
              modalidadeId: modId,
              temporada: "2027",
              classificacaoTipo: "Ambas",
              tabelaPontos: "25, 18, 15, 12, 10, 8, 6, 4, 2, 1",
              descartes: 0,
              criterioDesempate: "Maior número de vitórias, depois pódios",
              observacoes: "",
              melhoresEtapas: 0,
              minimoEtapas: 0,
              bonusTodasEtapas: 0,
              rankingAtletas: false,
              quadros: [],
              situacao: "Ativo",
            });
          }}
        >
          <Icon name="plus" size={16} /> Novo circuito
        </button>
      </div>

      {circuits.length ? (
        <>
          <div className="chip-row">
            {circuits.map((c) => (
              <button
                key={c.id}
                type="button"
                className={activeCircuit?.id === c.id ? "chip-btn active" : "chip-btn"}
                onClick={() => setSelectedId(c.id)}
              >
                {c.nome} · {c.temporada}
              </button>
            ))}
          </div>

          {activeCircuit && (
            <>
              <section className="panel">
                <div className="panel-head">
                  <div>
                    <div className="eyebrow blue">TEMPORADA {activeCircuit.temporada}</div>
                    <h2>{activeCircuit.nome}</h2>
                    <p className="muted">
                      {getEntityName(db, activeCircuit.entidadeId)} · {getSportName(db, activeCircuit.modalidadeId)} ·{" "}
                      Pontos: {activeCircuit.tabelaPontos} · Melhores etapas: {activeCircuit.melhoresEtapas || "Todas"} · Mínimo: {activeCircuit.minimoEtapas || "Sem mínimo"}{activeCircuit.bonusTodasEtapas ? ` · Bônus completo: ${activeCircuit.bonusTodasEtapas}` : ""}
                    </p>
                  </div>
                  <div className="row-actions">
                    <Badge label={activeCircuit.situacao} tone={statusTone(activeCircuit.situacao)} />
                    <button type="button" className="secondary sm" onClick={() => printTableReport(`Circuito ${activeCircuit.nome}`, `${activeCircuit.temporada} · ${getEntityName(db, activeCircuit.entidadeId)} · ${getSportName(db, activeCircuit.modalidadeId)}`, ["Pos.", "Atleta / Equipe", "Etapas pontuadas", "Vitórias", "Pódios", "Descarte", "Total"], standings.map((row, index) => [index + 1, row.nome, row.etapasDisputadas, row.vitorias, row.podios, row.descarteValor, `${row.total} pts`]))}><Icon name="download" size={14} /> Relatório esportivo</button>
                    <button
                      type="button"
                      className="secondary sm"
                      onClick={() => setDraft({ ...activeCircuit })}
                    >
                      Editar regras
                    </button>
                    <button
                      type="button"
                      className="primary sm"
                      onClick={() =>
                        setStageDraft({
                          id: uid("etp"),
                          circuitoId: activeCircuit.id,
                          eventoId: db.eventos.find((e) => e.entidadeId === activeCircuit.entidadeId)?.id || "",
                          ordem: stages.length + 1,
                          nome: `Etapa ${stages.length + 1}`,
                          peso: 1,
                          situacao: "Agendada",
                        })
                      }
                    >
                      <Icon name="plus" size={14} /> Adicionar etapa
                    </button>
                  </div>
                </div>

                <div className="stage-grid">
                  {stages.map((st) => (
                    <div className="stage-card" key={st.id}>
                      <div className="stage-top">
                        <strong>#{st.ordem} {st.nome}</strong>
                        <Badge label={`Peso ${st.peso}x`} tone="blue" />
                      </div>
                      <span className="muted-sm">{getEventName(db, st.eventoId)}</span>
                      <div style={{ marginTop: 8 }}>
                        <Badge label={st.situacao} tone={statusTone(st.situacao)} />
                      </div>
                    </div>
                  ))}
                  {stages.length === 0 && <p className="muted">Nenhuma etapa vinculada a esta temporada.</p>}
                </div>
              </section>

              <section className="panel circuit-frames-panel">
                <div className="panel-head">
                  <div>
                    <div className="eyebrow blue">CLASSIFICAÇÕES DO CIRCUITO</div>
                    <h2>Quadros</h2>
                    <p className="muted">Cada quadro combina naipe, provas, regras próprias e uma tabela de pontuação por etapa.</p>
                  </div>
                  <button type="button" className="primary sm" onClick={addFrame}><Icon name="plus" size={14} /> Novo quadro</button>
                </div>
                {(activeCircuit.quadros || []).length ? (
                  <div className="modern-grid cols-3-cards">
                    {(activeCircuit.quadros || []).map((frame) => (
                      <article className="modern-card" key={frame.id}>
                        <div className="modern-card-body">
                          <div className="mc-head"><div className="avatar-circle" style={{ background: "#edf4ff", color: "#005be8" }}><Icon name="trophy" size={16} /></div><div className="mc-title"><strong>{frame.nome}</strong><span className="muted-sm">Naipe: {frame.naipe}</span></div></div>
                          <div className="chip-row"><Badge label={frame.provasIndividuais ? "Individuais" : "Sem individuais"} tone="blue" /><Badge label={frame.revezamentos ? "Revezamentos" : "Sem revezamentos"} tone="gray" /><Badge label={`${frame.tabelasPorEtapa.length} etapas`} tone="green" /></div>
                          <div className="mc-foot"><span className="muted-sm">Melhores: {frame.melhoresEtapas || "Todas"} · Mínimo: {frame.minimoEtapas || 0}</span><button type="button" className="icon-btn" onClick={() => setFrameDraft({ ...frame, tabelasPorEtapa: stages.map((stage) => frame.tabelasPorEtapa.find((item) => item.etapaId === stage.id) || { etapaId: stage.id, tabelaId: "", tabelaNome: "" }) })} aria-label="Editar quadro"><Icon name="edit" size={15} /></button></div>
                        </div>
                      </article>
                    ))}
                  </div>
                ) : <EmptyState icon="trophy" title="Nenhum quadro cadastrado" description="Crie um quadro para separar classificações por naipe e tipo de prova." />}
              </section>

              <section className="list-panel table-wrap">
                {(activeCircuit.quadros || []).length > 0 && <div className="tabs" style={{ marginBottom: 12 }}><button type="button" className={!activeFrameId ? "tab active" : "tab"} onClick={() => setActiveFrameId("")}>Geral</button>{(activeCircuit.quadros || []).map((frame) => <button type="button" key={frame.id} className={activeFrameId === frame.id ? "tab active" : "tab"} onClick={() => setActiveFrameId(frame.id)}>{frame.nome}</button>)}</div>}
                <div className="list-toolbar">
                  <strong>Classificação acumulada</strong>
                  {activeCircuit.rankingAtletas && <span className="inline-info">Ranking de atletas ativo: soma por atleta na sua classe.</span>}
                  <div className="tabs" style={{ margin: 0 }}>
                    <button
                      type="button"
                      className={standingMode === "Individual" ? "tab active" : "tab"}
                      onClick={() => setStandingMode("Individual")}
                    >
                      Individual / Equipes
                    </button>
                    <button
                      type="button"
                      className={standingMode === "Por clube" ? "tab active" : "tab"}
                      onClick={() => setStandingMode("Por clube")}
                    >
                      Por clube
                    </button>
                  </div>
                </div>
                {standings.length ? (
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Pos.</th>
                        <th>{standingMode === "Por clube" ? "Clube" : "Atleta / Equipe"}</th>
                        {stages.map((st) => (
                          <th key={st.id} className="num">E{st.ordem} ({st.peso}x)</th>
                        ))}
                        <th className="num">Descarte</th>
                        <th className="num">Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {standings.map((row, idx) => (
                        <tr key={row.key}>
                          <td><strong>{idx + 1}º</strong></td>
                          <td>
                            <strong>{row.nome}</strong>
                            <div className="muted-sm">{row.subtitulo} · {row.vitorias}V · {row.podios}P</div>
                          </td>
                          {stages.map((st) => {
                            const val = row.stagePoints[st.id] ?? 0;
                            const dropped = row.droppedStageIds.includes(st.id);
                            return (
                              <td key={st.id} className="num" style={dropped ? { textDecoration: "line-through", opacity: 0.5 } : undefined}>
                                {val ? val : "—"}
                              </td>
                            );
                          })}
                          <td className="num">{row.descarteValor ? `-${row.descarteValor}` : "—"}</td>
                          <td className="num"><strong className="text-blue">{row.total} pts</strong></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <EmptyState icon="route" title="Sem pontuação computada" description="Publique resultados nos eventos das etapas para calcular automaticamente." />
                )}
              </section>
            </>
          )}
        </>
      ) : (
        <EmptyState icon="route" title="Nenhum circuito cadastrado" description="Crie um circuito para organizar temporadas, etapas e pontuação acumulada." />
      )}

      {draft && (
        <Modal eyebrow="Circuitos e Temporadas" title="Novo circuito" wide onClose={() => setDraft(null)}>
          <form onSubmit={saveCircuit}>
            <div className="fields-grid">
              <div className="field field-full">
                <label>Nome do circuito *</label>
                <input required value={draft.nome} onChange={(e) => setDraft({ ...draft, nome: e.target.value })} />
              </div>
              <div className="field">
                <label>Entidade *</label>
                <select required value={draft.entidadeId} onChange={(e) => setDraft({ ...draft, entidadeId: e.target.value })}>
                  {db.entidades.map((ent) => <option key={ent.id} value={ent.id}>{ent.nome}</option>)}
                </select>
              </div>
              <div className="field">
                <label>Modalidade *</label>
                <select required value={draft.modalidadeId} onChange={(e) => setDraft({ ...draft, modalidadeId: e.target.value })}>
                  {db.modalidades.map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}
                </select>
              </div>
              <div className="field">
                <label>Temporada *</label>
                <input required placeholder="2027" value={draft.temporada} onChange={(e) => setDraft({ ...draft, temporada: e.target.value })} />
              </div>
              <div className="field field-full">
                <label>Observações</label>
                <textarea rows={3} value={draft.observacoes || ""} onChange={(e) => setDraft({ ...draft, observacoes: e.target.value })} placeholder="Regras gerais, critérios especiais ou notas da temporada" />
              </div>
              <div className="field field-full">
                <h3>Regras da classificação</h3>
              </div>
              <div className="field">
                <label>Melhores etapas</label>
                <input type="number" min={0} value={draft.melhoresEtapas || 0} onChange={(e) => setDraft({ ...draft, melhoresEtapas: Number(e.target.value) })} />
                <small>Em branco ou 0, todas as etapas contam.</small>
              </div>
              <div className="field">
                <label>Mínimo de etapas</label>
                <input type="number" min={0} value={draft.minimoEtapas || 0} onChange={(e) => setDraft({ ...draft, minimoEtapas: Number(e.target.value) })} />
                <small>0 = sem mínimo.</small>
              </div>
              <div className="field">
                <label>Bônus por todas as etapas</label>
                <input type="number" min={0} step="0.01" value={draft.bonusTodasEtapas || 0} onChange={(e) => setDraft({ ...draft, bonusTodasEtapas: Number(e.target.value) })} />
                <small>Somado uma vez a quem pontuou em todas as etapas.</small>
              </div>
              <div className="field"><label className="checkbox-line"><input type="checkbox" checked={draft.rankingAtletas || false} onChange={(e) => setDraft({ ...draft, rankingAtletas: e.target.checked })} /><span>Ranking de atletas</span></label><small>Mostra, além do quadro por clube, a soma de pontos de cada atleta na sua classe.</small></div>
              <div className="field">
                <label>Descartes permitidos</label>
                <input type="number" min={0} value={draft.descartes} onChange={(e) => setDraft({ ...draft, descartes: Number(e.target.value) })} />
              </div>
              <div className="field field-full">
                <label>Tabela de pontos por posição (separados por vírgula)</label>
                <input value={draft.tabelaPontos} onChange={(e) => setDraft({ ...draft, tabelaPontos: e.target.value })} />
              </div>
              <div className="field field-full">
                <label>Critério de desempate</label>
                <input value={draft.criterioDesempate} onChange={(e) => setDraft({ ...draft, criterioDesempate: e.target.value })} />
              </div>
            </div>
            <div className="dialog-actions">
              <button type="button" className="secondary" onClick={() => setDraft(null)}>Cancelar</button>
              <button type="submit" className="primary">Criar</button>
            </div>
          </form>
        </Modal>
      )}

      {frameDraft && activeCircuit && (
        <Modal eyebrow="Quadros do circuito" title={activeCircuit.quadros?.some((frame) => frame.id === frameDraft.id) ? "Editar quadro" : "Novo quadro"} wide onClose={() => setFrameDraft(null)}>
          <form onSubmit={saveFrame}>
            <div className="fields-grid">
              <div className="field field-full"><label>Nome do quadro *</label><input required value={frameDraft.nome} onChange={(e) => setFrameDraft({ ...frameDraft, nome: e.target.value })} placeholder="Ex.: Geral Masculino" /></div>
              <div className="field"><label>Naipe das provas</label><select value={frameDraft.naipe} onChange={(e) => setFrameDraft({ ...frameDraft, naipe: e.target.value as CircuitFrameGender })}>{["Todos", "Masculino", "Feminino", "Misto"].map((gender) => <option key={gender}>{gender}</option>)}</select></div>
              <div className="field"><label>Melhores etapas (só neste quadro)</label><input type="number" min={0} value={frameDraft.melhoresEtapas || 0} onChange={(e) => setFrameDraft({ ...frameDraft, melhoresEtapas: Number(e.target.value) })} /><small>0 considera todas as etapas.</small></div>
              <div className="field"><label>Mínimo de etapas (só neste quadro)</label><input type="number" min={0} value={frameDraft.minimoEtapas || 0} onChange={(e) => setFrameDraft({ ...frameDraft, minimoEtapas: Number(e.target.value) })} /><small>0 não exige mínimo.</small></div>
              <div className="field"><label className="checkbox-line"><input type="checkbox" checked={frameDraft.provasIndividuais} onChange={(e) => setFrameDraft({ ...frameDraft, provasIndividuais: e.target.checked })} /><span>Provas individuais</span></label></div>
              <div className="field"><label className="checkbox-line"><input type="checkbox" checked={frameDraft.revezamentos} onChange={(e) => setFrameDraft({ ...frameDraft, revezamentos: e.target.checked })} /><span>Revezamentos</span></label></div>
              <div className="field field-full"><h3>Tabelas por etapa</h3><p className="muted-sm">Escolha, etapa a etapa, qual tabela de pontuação forma este quadro.</p></div>
              {stages.map((stage, index) => {
                const event = db.eventos.find((item) => item.id === stage.eventoId);
                const tableNames = event?.configuracaoCompeticao?.tabelasRecordes?.length
                  ? event.configuracaoCompeticao.tabelasRecordes
                  : ["Tabela Não-Federados", "Tabela Infantil/Sênior", "Tabela Mirim/Petiz"];
                const selected = frameDraft.tabelasPorEtapa.find((item) => item.etapaId === stage.id);
                return <div className="field field-full circuit-frame-table-row" key={stage.id}><label>{index + 1}ª · {getEventName(db, stage.eventoId)}</label><select value={selected?.tabelaId || ""} onChange={(e) => {
                  const tabelaNome = e.target.value;
                  setFrameDraft({
                    ...frameDraft,
                    tabelasPorEtapa: frameDraft.tabelasPorEtapa.map((item) => item.etapaId === stage.id
                      ? { ...item, tabelaId: e.target.value, tabelaNome }
                      : item),
                  });
                }}><option value="">Selecione uma tabela</option>{tableNames.map((name) => <option key={name} value={name}>{name}</option>)}</select></div>;
              })}
              <div className="field field-full"><h3>Critérios de desempate</h3><p className="muted-sm">Aplicados em ordem quando dois participantes empatam em pontos.</p></div>
              <div className="field field-full"><label>Quadro de clubes</label><select multiple value={frameDraft.criterioClubes} onChange={(e) => setFrameDraft({ ...frameDraft, criterioClubes: Array.from(e.target.selectedOptions).map((option) => option.value as CircuitTieBreaker) })}>{(["Mais 1ºs lugares", "Mais 2ºs lugares", "Mais 3ºs lugares", "Mais atletas participantes", "Mais etapas pontuadas", "Maior pontuação numa etapa", "Mais pontos na última etapa"] as CircuitTieBreaker[]).map((item) => <option key={item} value={item}>{item}</option>)}</select></div>
              <div className="field field-full"><label>Ranking de atletas</label><select multiple value={frameDraft.criterioAtletas} onChange={(e) => setFrameDraft({ ...frameDraft, criterioAtletas: Array.from(e.target.selectedOptions).map((option) => option.value as CircuitTieBreaker) })}>{(["Menor tempo na prova", "Maior pontuação AQUA", "Mais 1ºs lugares", "Mais 2ºs lugares", "Mais 3ºs lugares", "Mais etapas pontuadas", "Maior pontuação numa etapa", "Mais pontos na última etapa"] as CircuitTieBreaker[]).map((item) => <option key={item} value={item}>{item}</option>)}</select></div>
            </div>
            <div className="dialog-actions"><button type="button" className="secondary" onClick={() => setFrameDraft(null)}>Cancelar</button>{activeCircuit.quadros?.some((frame) => frame.id === frameDraft.id) && <button type="button" className="secondary danger" onClick={() => removeFrame(frameDraft)}>Excluir quadro</button>}<button type="submit" className="primary">Salvar</button></div>
          </form>
        </Modal>
      )}

      {stageDraft && activeCircuit && (
        <Modal eyebrow={activeCircuit.nome} title="Vincular etapa à temporada" onClose={() => setStageDraft(null)}>
          <form onSubmit={saveStage}>
            <div className="fields-grid">
              <div className="field field-full">
                <label>Nome da etapa *</label>
                <input required value={stageDraft.nome} onChange={(e) => setStageDraft({ ...stageDraft, nome: e.target.value })} />
              </div>
              <div className="field field-full">
                <label>Evento correspondente *</label>
                <select required value={stageDraft.eventoId} onChange={(e) => setStageDraft({ ...stageDraft, eventoId: e.target.value })}>
                  <option value="">Selecione...</option>
                  {db.eventos.map((ev) => <option key={ev.id} value={ev.id}>{ev.nome} ({formatDate(ev.data)})</option>)}
                </select>
              </div>
              <div className="field">
                <label>Ordem</label>
                <input type="number" min={1} value={stageDraft.ordem} onChange={(e) => setStageDraft({ ...stageDraft, ordem: Number(e.target.value) })} />
              </div>
              <div className="field">
                <label>Peso / Multiplicador</label>
                <input type="number" min={0.5} step="0.5" value={stageDraft.peso} onChange={(e) => setStageDraft({ ...stageDraft, peso: Number(e.target.value) })} />
              </div>
            </div>
            <div className="dialog-actions">
              <button type="button" className="secondary" onClick={() => setStageDraft(null)}>Cancelar</button>
              <button type="submit" className="primary">Adicionar etapa</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
