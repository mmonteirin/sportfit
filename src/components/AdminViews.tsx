import { useMemo, useState, type FormEvent } from "react";
import {
  addAudit,
  computeFinancialSummary,
  exportCsv,
  formatDateTime,
  getEntityName,
  getProfileName,
  money,
  statusTone,
  todayIso,
  uid,
} from "../domain";
import { navGroups } from "../navigation";
import type { Database, NavGroupId, Usuario } from "../types";
import { Icon } from "./Icons";
import { Badge, EmptyState, Modal } from "./Modal";

interface AdminProps {
  db: Database;
  selectedEntity: string;
  actorName: string;
  setDb: (updater: (prev: Database) => Database) => void;
  notify: (msg: string) => void;
}

// ============================================================
// Perfis de gestão (Matriz RBAC)
// ============================================================
export function PerfisView({ db, actorName, setDb, notify }: AdminProps) {
  function togglePermission(perfilId: string, groupId: NavGroupId) {
    setDb((prev) => ({
      ...prev,
      perfis: prev.perfis.map((p) => {
        if (p.id !== perfilId) return p;
        const has = p.permissoes.includes(groupId);
        const permissoes = has ? p.permissoes.filter((g) => g !== groupId) : [...p.permissoes, groupId];
        return { ...p, permissoes };
      }),
      historico: addAudit(prev, {
        usuario: actorName,
        modulo: "Perfis de gestão",
        acao: "Edição",
        resumo: `Matriz de permissões atualizada para o perfil ${prev.perfis.find((p) => p.id === perfilId)?.nome || ""}.`,
      }),
    }));
    notify("Permissões atualizadas.");
  }

  function toggleBool(perfilId: string, key: "podeAprovar" | "podeFinanceiro") {
    setDb((prev) => ({
      ...prev,
      perfis: prev.perfis.map((p) => (p.id === perfilId ? { ...p, [key]: !p[key] } : p)),
    }));
    notify("Permissão especial atualizada.");
  }

  return (
    <div className="page-stack">
      <div className="page-heading">
        <div>
          <div className="eyebrow blue">ADMINISTRAÇÃO GERAL</div>
          <h1>Perfis de gestão</h1>
          <p>Defina quais áreas do painel e aprovações cada papel pode operar no escopo da plataforma ou da entidade.</p>
        </div>
      </div>

      <section className="list-panel table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Perfil</th>
              <th>Escopo</th>
              {navGroups.map((g) => (
                <th key={g.id} className="center">{g.label.replace("Gestão ", "").replace("Administração ", "Admin ")}</th>
              ))}
              <th className="center">Aprovar</th>
              <th className="center">Financeiro</th>
            </tr>
          </thead>
          <tbody>
            {db.perfis.map((p) => (
              <tr key={p.id}>
                <td>
                  <strong>{p.nome}</strong>
                  <div className="muted-sm">{p.descricao}</div>
                </td>
                <td><Badge label={p.escopo} tone="blue" /></td>
                {navGroups.map((g) => (
                  <td key={g.id} className="center">
                    <input
                      type="checkbox"
                      aria-label={`${p.nome} - ${g.label}`}
                      checked={p.permissoes.includes(g.id)}
                      onChange={() => togglePermission(p.id, g.id)}
                    />
                  </td>
                ))}
                <td className="center">
                  <input
                    type="checkbox"
                    checked={p.podeAprovar}
                    onChange={() => toggleBool(p.id, "podeAprovar")}
                  />
                </td>
                <td className="center">
                  <input
                    type="checkbox"
                    checked={p.podeFinanceiro}
                    onChange={() => toggleBool(p.id, "podeFinanceiro")}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}

// ============================================================
// Usuários (Convites e acessos)
// ============================================================
export function UsuariosView({ db, actorName, setDb, notify }: AdminProps) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [draft, setDraft] = useState<Usuario | null>(null);
  const [editing, setEditing] = useState(false);

  const list = useMemo(() => db.usuarios.filter((user) => {
    const matchesStatus = !statusFilter || user.situacao === statusFilter;
    const query = search.trim().toLocaleLowerCase("pt-BR");
    const matchesSearch = !query || `${user.nome} ${user.email} ${user.cargo || ""}`.toLocaleLowerCase("pt-BR").includes(query);
    return matchesStatus && matchesSearch;
  }), [db.usuarios, search, statusFilter]);

  function openNew() {
    setEditing(false);
    setDraft({
      id: uid("usr"), nome: "", email: "", perfilId: db.perfis[0]?.id || "", entidadeIds: [], clubeId: "",
      cargo: "", telefone: "", situacao: "Convidado", conviteData: todayIso(), podeInscreverAtletas: false,
      podeLancarResultados: false, podeAprovarInscricoes: false,
    });
  }

  function saveUser(e: FormEvent) {
    e.preventDefault();
    if (!draft || !draft.nome.trim() || !draft.email.trim() || !draft.perfilId) {
      notify("Preencha nome, e-mail e perfil.");
      return;
    }
    const duplicate = db.usuarios.some((user) => user.id !== draft.id && user.email.toLocaleLowerCase() === draft.email.trim().toLocaleLowerCase());
    if (duplicate) {
      notify("Já existe um usuário com este e-mail.");
      return;
    }
    const normalized = {
      ...draft,
      nome: draft.nome.trim(),
      email: draft.email.trim().toLocaleLowerCase(),
      conviteData: draft.situacao === "Convidado" ? (draft.conviteData || todayIso()) : draft.conviteData,
    };
    setDb((prev) => ({
      ...prev,
      usuarios: editing ? prev.usuarios.map((user) => user.id === draft.id ? normalized : user) : [normalized, ...prev.usuarios],
      historico: addAudit(prev, {
        usuario: actorName,
        modulo: "Usuários",
        acao: editing ? "Edição" : "Criação",
        resumo: `${editing ? "Atualizado" : "Convidado"} usuário ${normalized.nome} (${normalized.email}).`,
      }),
    }));
    setDraft(null);
    notify(editing ? "Usuário atualizado." : "Convite registrado. ");
  }

  function resendInvite(user: Usuario) {
    setDb((prev) => ({
      ...prev,
      usuarios: prev.usuarios.map((item) => item.id === user.id ? { ...item, situacao: "Convidado", conviteData: todayIso() } : item),
      historico: addAudit(prev, { usuario: actorName, modulo: "Usuários", acao: "Edição", resumo: `Convite reenviado para ${user.nome} (${user.email}).` }),
    }));
    notify("Convite reenviado.");
  }

  function toggleBlocked(user: Usuario) {
    const nextSituation = user.situacao === "Bloqueado" ? "Ativo" : "Bloqueado";
    setDb((prev) => ({
      ...prev,
      usuarios: prev.usuarios.map((item) => item.id === user.id ? { ...item, situacao: nextSituation } : item),
      historico: addAudit(prev, { usuario: actorName, modulo: "Usuários", acao: "Edição", resumo: `Usuário ${user.nome} ${nextSituation === "Bloqueado" ? "bloqueado" : "reativado"}.` }),
    }));
    notify(nextSituation === "Bloqueado" ? "Usuário bloqueado." : "Usuário reativado.");
  }

  return (
    <div className="page-stack">
      <div className="page-heading">
        <div><div className="eyebrow blue">ADMINISTRAÇÃO GERAL</div><h1>Usuários</h1><p>Convide contas, vincule perfis e defina escopo por entidade ou clube.</p></div>
        <button type="button" className="primary" onClick={openNew}><Icon name="plus" size={16} /> Convidar usuário</button>
      </div>

      <section className="list-panel">
        <div className="list-toolbar">
          <div className="toolbar-left"><strong>Usuários <span className="count">{list.length}</span></strong><select className="compact-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}><option value="">Todos os status</option><option>Ativo</option><option>Convidado</option><option>Bloqueado</option></select></div>
          <label className="search"><Icon name="search" size={16} /><input placeholder="Buscar nome, e-mail ou cargo..." value={search} onChange={(e) => setSearch(e.target.value)} /></label>
        </div>
        {list.length ? <div className="records">{list.map((user) => (
          <article className="record" key={user.id}>
            <div className="record-main"><strong>{user.nome}</strong><div className="record-meta"><span><em>E-mail:</em> {user.email}</span><span><em>Perfil:</em> {getProfileName(db, user.perfilId)}</span><span><em>Entidades:</em> {user.entidadeIds.length ? user.entidadeIds.map((id) => db.entidades.find((entity) => entity.id === id)?.sigla || id).join(", ") : "Todas (Plataforma)"}</span>{user.clubeId && <span><em>Clube:</em> {db.clubes.find((club) => club.id === user.clubeId)?.nome || "—"}</span>}{user.cargo && <span><em>Cargo:</em> {user.cargo}</span>}</div></div>
            <Badge label={user.situacao} tone={statusTone(user.situacao)} />
            <div className="row-actions">{user.situacao === "Convidado" && <button type="button" className="secondary sm" onClick={() => resendInvite(user)}>Reenviar convite</button>}<button type="button" className="icon-btn" onClick={() => { setEditing(true); setDraft({ ...user, entidadeIds: user.entidadeIds || [] }); }} aria-label="Editar usuário"><Icon name="edit" size={15} /></button><button type="button" className="secondary sm" onClick={() => toggleBlocked(user)}>{user.situacao === "Bloqueado" ? "Reativar" : "Bloquear"}</button></div>
          </article>
        ))}</div> : <EmptyState icon="userCog" title="Nenhum usuário encontrado" description="Convide um usuário ou ajuste os filtros." />}
      </section>

      {draft && <Modal eyebrow="Administração geral" title={editing ? "Editar usuário" : "Convidar usuário"} onClose={() => setDraft(null)}><form onSubmit={saveUser}><div className="fields-grid">
        <div className="field field-full"><label>Nome *</label><input required value={draft.nome} onChange={(e) => setDraft({ ...draft, nome: e.target.value })} /></div>
        <div className="field"><label>E-mail *</label><input required type="email" value={draft.email} onChange={(e) => setDraft({ ...draft, email: e.target.value })} /></div>
        <div className="field"><label>Telefone</label><input value={draft.telefone || ""} onChange={(e) => setDraft({ ...draft, telefone: e.target.value })} /></div>
        <div className="field"><label>Perfil de gestão *</label><select required value={draft.perfilId} onChange={(e) => setDraft({ ...draft, perfilId: e.target.value })}><option value="">Selecione...</option>{db.perfis.map((profile) => <option key={profile.id} value={profile.id}>{profile.nome}</option>)}</select></div>
        <div className="field"><label>Cargo</label><input value={draft.cargo || ""} onChange={(e) => setDraft({ ...draft, cargo: e.target.value })} placeholder="Técnico, árbitro, secretário..." /></div>
        <div className="field"><label>Clube</label><select value={draft.clubeId || ""} onChange={(e) => setDraft({ ...draft, clubeId: e.target.value || undefined })}><option value="">Nenhum</option>{db.clubes.map((club) => <option key={club.id} value={club.id}>{club.nome}</option>)}</select></div>
        <div className="field"><label>Entidades permitidas</label><div className="multi">{db.entidades.map((entity) => <label key={entity.id}><input type="checkbox" checked={draft.entidadeIds.includes(entity.id)} onChange={(e) => setDraft({ ...draft, entidadeIds: e.target.checked ? [...draft.entidadeIds, entity.id] : draft.entidadeIds.filter((id) => id !== entity.id) })} /><span>{entity.nome}</span></label>)}</div><small>Sem seleção, o perfil usa acesso global conforme o perfil.</small></div>
        <div className="field"><label>Situação</label><select value={draft.situacao} onChange={(e) => setDraft({ ...draft, situacao: e.target.value as Usuario["situacao"] })}>{["Ativo", "Convidado", "Bloqueado"].map((status) => <option key={status}>{status}</option>)}</select></div>
        <div className="field field-full"><label>Permissões operacionais</label><div className="choice-row"><label className="checkbox-line"><input type="checkbox" checked={draft.podeInscreverAtletas || false} onChange={(e) => setDraft({ ...draft, podeInscreverAtletas: e.target.checked })} /><span>Inscrever atletas</span></label><label className="checkbox-line"><input type="checkbox" checked={draft.podeAprovarInscricoes || false} onChange={(e) => setDraft({ ...draft, podeAprovarInscricoes: e.target.checked })} /><span>Aprovar inscrições</span></label><label className="checkbox-line"><input type="checkbox" checked={draft.podeLancarResultados || false} onChange={(e) => setDraft({ ...draft, podeLancarResultados: e.target.checked })} /><span>Lançar resultados</span></label></div></div>
      </div><div className="dialog-actions"><button type="button" className="secondary" onClick={() => setDraft(null)}>Cancelar</button><button type="submit" className="primary">{editing ? "Salvar usuário" : "Enviar convite"}</button></div></form></Modal>}
    </div>
  );
}

// ============================================================
// Histórico (Auditoria)
// ============================================================
export function HistoricoView({ db, selectedEntity }: Pick<AdminProps, "db" | "selectedEntity">) {
  const [search, setSearch] = useState("");
  const [acaoFilter, setAcaoFilter] = useState("");

  const list = useMemo(() => {
    const q = search.trim().toLocaleLowerCase("pt-BR");
    return db.historico.filter((h) => {
      if (selectedEntity && h.entidadeId && h.entidadeId !== selectedEntity) return false;
      if (acaoFilter && h.acao !== acaoFilter) return false;
      if (!q) return true;
      return (
        h.resumo.toLocaleLowerCase("pt-BR").includes(q) ||
        h.modulo.toLocaleLowerCase("pt-BR").includes(q) ||
        h.usuario.toLocaleLowerCase("pt-BR").includes(q)
      );
    });
  }, [db.historico, selectedEntity, acaoFilter, search]);

  const actions = ["Criação", "Edição", "Exclusão", "Aprovação", "Transferência", "Pagamento", "Reembolso", "Publicação"];

  return (
    <div className="page-stack">
      <div className="page-heading">
        <div>
          <div className="eyebrow blue">ADMINISTRAÇÃO GERAL</div>
          <h1>Histórico de auditoria</h1>
          <p>Registro automático de criações, aprovações, transferências de atletas, pagamentos e reembolsos.</p>
        </div>
        <button
          type="button"
          className="secondary"
          onClick={() =>
            exportCsv(
              "sportfit-historico.csv",
              ["Data/Hora", "Usuário", "Entidade", "Módulo", "Ação", "Resumo"],
              list.map((h) => [
                formatDateTime(h.dataHora),
                h.usuario,
                getEntityName(db, h.entidadeId),
                h.modulo,
                h.acao,
                h.resumo,
              ])
            )
          }
        >
          <Icon name="download" size={16} /> Exportar CSV
        </button>
      </div>

      <section className="list-panel">
        <div className="list-toolbar">
          <div className="toolbar-left">
            <strong>Eventos <span className="count">{list.length}</span></strong>
            <select className="compact-select" value={acaoFilter} onChange={(e) => setAcaoFilter(e.target.value)}>
              <option value="">Todas as ações</option>
              {actions.map((a) => <option key={a} value={a}>{a}</option>)}
            </select>
          </div>
          <label className="search">
            <Icon name="search" size={16} />
            <input placeholder="Buscar no histórico..." value={search} onChange={(e) => setSearch(e.target.value)} />
          </label>
        </div>

        {list.length ? (
          <div className="records">
            {list.map((h) => (
              <article className="record" key={h.id}>
                <div className="record-main">
                  <strong>{h.resumo}</strong>
                  <div className="record-meta">
                    <span><em>Quando:</em> {formatDateTime(h.dataHora)}</span>
                    <span><em>Responsável:</em> {h.usuario}</span>
                    <span><em>Módulo:</em> {h.modulo}</span>
                    {h.entidadeId && <span><em>Entidade:</em> {getEntityName(db, h.entidadeId)}</span>}
                  </div>
                </div>
                <Badge label={h.acao} tone={statusTone(h.acao) === "gray" ? "blue" : statusTone(h.acao)} />
              </article>
            ))}
          </div>
        ) : (
          <EmptyState icon="history" title="Nenhum registro de auditoria" description="As ações realizadas no painel aparecerão automaticamente aqui." />
        )}
      </section>
    </div>
  );
}

// ============================================================
// Relatórios gerenciais (Consolidado por entidade)
// ============================================================
export function RelatoriosGerenciaisView({ db, selectedEntity }: Pick<AdminProps, "db" | "selectedEntity">) {
  const entities = selectedEntity ? db.entidades.filter((e) => e.id === selectedEntity) : db.entidades;

  const rows = entities.map((ent) => {
    const lanc = db.lancamentos.filter((l) => l.entidadeId === ent.id);
    const reb = db.reembolsos
      .filter((r) => r.entidadeId === ent.id && r.situacao === "Concluído")
      .reduce((s, r) => s + r.valorReembolso, 0);
    const fin = computeFinancialSummary(lanc, reb);
    const ins = db.inscricoes.filter((i) => i.entidadeId === ent.id);
    return {
      ent,
      modalidades: db.vinculosModalidade.filter((v) => v.entidadeId === ent.id && v.situacao === "Aprovada").length,
      clubes: db.filiacoes.filter((f) => f.entidadeId === ent.id && f.situacao === "Ativo").length,
      atletas: new Set(db.vinculosAtleta.filter((v) => v.entidadeId === ent.id && v.situacao === "Ativo").map((v) => v.atletaId)).size,
      eventos: db.eventos.filter((ev) => ev.entidadeId === ent.id).length,
      inscricoesIndiv: ins.filter((i) => i.tipo === "Individual").length,
      inscricoesEquipe: ins.filter((i) => i.tipo === "Equipe").length,
      resultadosPub: db.resultados.filter((r) => r.entidadeId === ent.id && r.situacao === "Publicado").length,
      saldoRealizado: fin.saldoRealizado,
      aReceber: fin.aReceber,
    };
  });

  return (
    <div className="page-stack">
      <div className="page-heading">
        <div>
          <div className="eyebrow blue">ADMINISTRAÇÃO GERAL</div>
          <h1>Relatórios gerenciais</h1>
          <p>Consolidado esportivo, institucional e financeiro por entidade ou federação.</p>
        </div>
        <button
          type="button"
          className="primary"
          onClick={() =>
            exportCsv(
              "sportfit-relatorio-gerencial.csv",
              ["Entidade", "Modalidades", "Clubes", "Atletas", "Eventos", "Inscr. Individual", "Inscr. Equipe", "Resultados Pub.", "Saldo Realizado", "A Receber"],
              rows.map((r) => [
                r.ent.nome,
                r.modalidades,
                r.clubes,
                r.atletas,
                r.eventos,
                r.inscricoesIndiv,
                r.inscricoesEquipe,
                r.resultadosPub,
                r.saldoRealizado,
                r.aReceber,
              ])
            )
          }
        >
          <Icon name="download" size={16} /> Exportar CSV
        </button>
      </div>

      <section className="list-panel table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Entidade</th>
              <th className="num">Modalidades</th>
              <th className="num">Clubes</th>
              <th className="num">Atletas</th>
              <th className="num">Eventos</th>
              <th className="num">Inscr. indiv.</th>
              <th className="num">Inscr. equipe</th>
              <th className="num">Resultados</th>
              <th className="num">Saldo realizado</th>
              <th className="num">A receber</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.ent.id}>
                <td>
                  <strong>{r.ent.nome}</strong>
                  <div className="muted-sm">{r.ent.sigla} · {r.ent.tipo}</div>
                </td>
                <td className="num">{r.modalidades}</td>
                <td className="num">{r.clubes}</td>
                <td className="num">{r.atletas}</td>
                <td className="num">{r.eventos}</td>
                <td className="num">{r.inscricoesIndiv}</td>
                <td className="num">{r.inscricoesEquipe}</td>
                <td className="num">{r.resultadosPub}</td>
                <td className={r.saldoRealizado >= 0 ? "num text-green" : "num text-red"}>
                  <strong>{money(r.saldoRealizado)}</strong>
                </td>
                <td className="num">{money(r.aReceber)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
