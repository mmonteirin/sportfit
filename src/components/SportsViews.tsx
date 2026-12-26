import { useMemo, useState, type FormEvent } from "react";
import {
  addAudit,
  computeCircuitStandings,
  computeRankings,
  formatDate,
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
import type {
  Atleta,
  Circuito,
  Database,
  EtapaCircuito,
  Evento,
  EventStatus,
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
export function AtletasView({ db, selectedEntity, actorName, setDb, notify }: SharedProps) {
  const [search, setSearch] = useState("");
  const [draft, setDraft] = useState<Atleta | null>(null);
  const [editing, setEditing] = useState(false);
  const [profile, setProfile] = useState<Atleta | null>(null);
  const [profileTab, setProfileTab] = useState<"historico" | "inscricoes" | "resultados">("historico");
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
    if (!draft || editing) return null;
    const norm = normalizeDoc(draft.documento);
    if (norm.length < 5) return null;
    return db.atletas.find((a) => normalizeDoc(a.documento) === norm) || null;
  }, [draft, editing, db.atletas]);

  function saveAthlete(e: FormEvent) {
    e.preventDefault();
    if (!draft || !draft.nome.trim()) return;
    if (duplicateMatch) {
      notify("Já existe um atleta com este documento no cadastro central. Abra o perfil existente para vincular.");
      return;
    }
    setDb((prev) => ({
      ...prev,
      atletas: editing
        ? prev.atletas.map((a) => (a.id === draft.id ? draft : a))
        : [draft, ...prev.atletas],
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
            });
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
                  <div className="record-main">
                    <strong>{a.nome}</strong>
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
                        setDraft({ ...a });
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
        <Modal eyebrow="Cadastro central único" title={editing ? "Editar atleta" : "Novo atleta"} onClose={() => setDraft(null)}>
          <form onSubmit={saveAthlete}>
            {duplicateMatch && (
              <div className="inline-warning">
                <strong>Cadastro existente encontrado:</strong> {duplicateMatch.nome} ({duplicateMatch.documento}). Use o perfil existente para adicionar vínculo em outra entidade ou clube.
              </div>
            )}
            <div className="fields-grid">
              <div className="field field-full">
                <label>Nome completo *</label>
                <input required value={draft.nome} onChange={(e) => setDraft({ ...draft, nome: e.target.value })} />
              </div>
              <div className="field">
                <label>CPF / Documento *</label>
                <input required placeholder="000.000.000-00" value={draft.documento} onChange={(e) => setDraft({ ...draft, documento: e.target.value })} />
              </div>
              <div className="field">
                <label>Nascimento</label>
                <input type="date" value={draft.nascimento} onChange={(e) => setDraft({ ...draft, nascimento: e.target.value })} />
              </div>
              <div className="field">
                <label>Gênero</label>
                <select value={draft.genero} onChange={(e) => setDraft({ ...draft, genero: e.target.value as Atleta["genero"] })}>
                  {["Masculino", "Feminino", "Outro"].map((g) => <option key={g}>{g}</option>)}
                </select>
              </div>
              <div className="field">
                <label>Modalidade principal</label>
                <select value={draft.modalidadePrincipalId} onChange={(e) => setDraft({ ...draft, modalidadePrincipalId: e.target.value })}>
                  {db.modalidades.map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}
                </select>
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
                <label>Cidade</label>
                <input value={draft.cidade} onChange={(e) => setDraft({ ...draft, cidade: e.target.value })} />
              </div>
              <div className="field">
                <label>Responsável legal (menores)</label>
                <input value={draft.responsavelLegal || ""} onChange={(e) => setDraft({ ...draft, responsavelLegal: e.target.value })} />
              </div>
              <div className="field">
                <label>Situação</label>
                <select value={draft.situacao} onChange={(e) => setDraft({ ...draft, situacao: e.target.value as Atleta["situacao"] })}>
                  {["Ativo", "Inativo", "Suspenso"].map((s) => <option key={s}>{s}</option>)}
                </select>
              </div>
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

export function EventosView({ db, selectedEntity, actorName, setDb, notify }: SharedProps) {
  const [draft, setDraft] = useState<Evento | null>(null);
  const [editing, setEditing] = useState(false);

  const list = db.eventos
    .filter((ev) => !selectedEntity || ev.entidadeId === selectedEntity)
    .sort((a, b) => a.data.localeCompare(b.data));

  const enabledSportsForDraft = useMemo(() => {
    if (!draft?.entidadeId) return [];
    const ids = getEnabledSportIds(db, draft.entidadeId);
    return db.modalidades.filter((m) => ids.includes(m.id));
  }, [db, draft?.entidadeId]);

  function saveEvent(e: FormEvent) {
    e.preventDefault();
    if (!draft || !draft.nome.trim() || !draft.entidadeId || !draft.modalidadeId) return;
    setDb((prev) => ({
      ...prev,
      eventos: editing
        ? prev.eventos.map((ev) => (ev.id === draft.id ? draft : ev))
        : [draft, ...prev.eventos],
      historico: addAudit(prev, {
        usuario: actorName,
        entidadeId: draft.entidadeId,
        modulo: "Eventos e Campeonatos",
        acao: editing ? "Edição" : "Criação",
        resumo: `${editing ? "Atualizado" : "Criado"} evento ${draft.nome} (${draft.situacao}).`,
      }),
    }));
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
            const entId = selectedEntity || db.entidades[0]?.id || "";
            const firstEnabled = getEnabledSportIds(db, entId)[0] || "";
            setDraft({
              id: uid("evt"),
              nome: "",
              entidadeId: entId,
              modalidadeId: firstEnabled,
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
                      setDraft({ ...ev });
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
        <Modal eyebrow="Eventos e Campeonatos" title={editing ? "Editar evento" : "Novo evento"} onClose={() => setDraft(null)}>
          <form onSubmit={saveEvent}>
            <div className="fields-grid">
              <div className="field field-full">
                <label>Nome do evento *</label>
                <input required value={draft.nome} onChange={(e) => setDraft({ ...draft, nome: e.target.value })} />
              </div>
              <div className="field">
                <label>Entidade organizadora *</label>
                <select
                  required
                  value={draft.entidadeId}
                  onChange={(e) => setDraft({ ...draft, entidadeId: e.target.value, modalidadeId: "" })}
                >
                  <option value="">Selecione...</option>
                  {db.entidades.map((ent) => <option key={ent.id} value={ent.id}>{ent.nome}</option>)}
                </select>
              </div>
              <div className="field">
                <label>Modalidade habilitada *</label>
                <select required value={draft.modalidadeId} onChange={(e) => setDraft({ ...draft, modalidadeId: e.target.value })}>
                  <option value="">{enabledSportsForDraft.length ? "Selecione..." : "Nenhuma modalidade aprovada"}</option>
                  {enabledSportsForDraft.map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}
                </select>
              </div>
              <div className="field">
                <label>Tipo</label>
                <select value={draft.tipo} onChange={(e) => setDraft({ ...draft, tipo: e.target.value as Evento["tipo"] })}>
                  {["Evento", "Campeonato", "Etapa de circuito", "Festival"].map((t) => <option key={t}>{t}</option>)}
                </select>
              </div>
              <div className="field">
                <label>Situação</label>
                <select value={draft.situacao} onChange={(e) => setDraft({ ...draft, situacao: e.target.value as EventStatus })}>
                  {EVENT_STATUSES.map((s) => <option key={s}>{s}</option>)}
                </select>
              </div>
              <div className="field">
                <label>Data *</label>
                <input type="date" required value={draft.data} onChange={(e) => setDraft({ ...draft, data: e.target.value })} />
              </div>
              <div className="field">
                <label>Capacidade</label>
                <input type="number" min={1} value={draft.capacidade} onChange={(e) => setDraft({ ...draft, capacidade: Number(e.target.value) })} />
              </div>
              <div className="field">
                <label>Local *</label>
                <input required value={draft.local} onChange={(e) => setDraft({ ...draft, local: e.target.value })} />
              </div>
              <div className="field">
                <label>Cidade</label>
                <input value={draft.cidade} onChange={(e) => setDraft({ ...draft, cidade: e.target.value })} />
              </div>
              <div className="field">
                <label>Valor individual (R$)</label>
                <input type="number" min={0} step="0.01" value={draft.valorInscricao} onChange={(e) => setDraft({ ...draft, valorInscricao: Number(e.target.value) })} />
              </div>
              <div className="field">
                <label>Valor equipe (R$)</label>
                <input type="number" min={0} step="0.01" value={draft.valorEquipe || 0} onChange={(e) => setDraft({ ...draft, valorEquipe: Number(e.target.value) })} />
              </div>
              <div className="field">
                <label className="checkbox-line">
                  <input type="checkbox" checked={draft.permiteIndividual} onChange={(e) => setDraft({ ...draft, permiteIndividual: e.target.checked })} />
                  <span>Aceita inscrição individual</span>
                </label>
              </div>
              <div className="field">
                <label className="checkbox-line">
                  <input type="checkbox" checked={draft.permiteEquipe} onChange={(e) => setDraft({ ...draft, permiteEquipe: e.target.checked })} />
                  <span>Aceita inscrição por equipe</span>
                </label>
              </div>
            </div>
            <div className="dialog-actions">
              <button type="button" className="secondary" onClick={() => setDraft(null)}>Cancelar</button>
              <button type="submit" className="primary">Salvar evento</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

// ============================================================
// 4. Inscrições (Individuais e por Equipes + Cobrança Financeira automática)
// ============================================================
export function InscricoesView({ db, selectedEntity, actorName, setDb, notify }: SharedProps) {
  const [typeFilter, setTypeFilter] = useState<"" | RegistrationType>("");
  const [draft, setDraft] = useState<{
    eventoId: string;
    tipo: RegistrationType;
    atletaId: string;
    equipeId: string;
    clubeId: string;
    categoriaId: string;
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

    const dup = db.inscricoes.some(
      (i) =>
        i.eventoId === ev.id &&
        i.situacao !== "Cancelada" &&
        i.situacao !== "Reembolsada" &&
        ((draft.tipo === "Individual" && i.atletaId === draft.atletaId) ||
          (draft.tipo === "Equipe" && i.equipeId === draft.equipeId))
    );
    if (dup) {
      notify("Este participante já possui inscrição ativa neste evento.");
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
                      <span><em>Valor:</em> {money(i.valor)}</span>
                      <span><em>Financeiro:</em> {linked ? linked.situacao : "Isenta"}</span>
                    </div>
                  </div>
                  <Badge label={i.situacao} tone={statusTone(i.situacao)} />
                  <div className="row-actions">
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
    const item: Resultado = {
      ...draft,
      entidadeId: ev.entidadeId,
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
              situacao: "Rascunho",
              atualizadoEm: new Date().toISOString(),
            });
          }}
        >
          <Icon name="plus" size={16} /> Lançar resultado
        </button>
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
  const [draft, setDraft] = useState<Circuito | null>(null);
  const [stageDraft, setStageDraft] = useState<EtapaCircuito | null>(null);

  const activeCircuit = circuits.find((c) => c.id === selectedId) || circuits[0] || null;
  const stages = activeCircuit
    ? db.etapasCircuito.filter((e) => e.circuitoId === activeCircuit.id).sort((a, b) => a.ordem - b.ordem)
    : [];
  const standings = activeCircuit ? computeCircuitStandings(db, activeCircuit, standingMode) : [];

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
                      Pontos: {activeCircuit.tabelaPontos} · Descartes: {activeCircuit.descartes}
                    </p>
                  </div>
                  <div className="row-actions">
                    <Badge label={activeCircuit.situacao} tone={statusTone(activeCircuit.situacao)} />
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

              <section className="list-panel table-wrap">
                <div className="list-toolbar">
                  <strong>Classificação acumulada</strong>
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
        <Modal eyebrow="Circuitos e Temporadas" title="Configuração do circuito" onClose={() => setDraft(null)}>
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
              <button type="submit" className="primary">Salvar circuito</button>
            </div>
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
