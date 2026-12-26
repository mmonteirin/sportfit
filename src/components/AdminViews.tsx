import { useMemo, useState } from "react";
import {
  addAudit,
  computeFinancialSummary,
  exportCsv,
  formatDateTime,
  getEntityName,
  money,
  statusTone,
} from "../domain";
import { navGroups } from "../navigation";
import type { Database, NavGroupId } from "../types";
import { Icon } from "./Icons";
import { Badge, EmptyState } from "./Modal";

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
