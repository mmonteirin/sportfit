import { useMemo, useState, type FormEvent } from "react";
import { addAudit, formatDate, statusTone, uid } from "../domain";
import type { Database } from "../types";
import { Icon } from "./Icons";
import { Badge, EmptyState, Modal } from "./Modal";

export interface CrudOption {
  id: string;
  label: string;
}

export interface CrudField {
  key: string;
  label: string;
  type?: "text" | "email" | "date" | "number" | "textarea" | "select" | "multi" | "checkbox";
  required?: boolean;
  placeholder?: string;
  options?: (db: Database, draft: Record<string, unknown>) => CrudOption[];
  defaultValue?: unknown;
  display?: (value: unknown, row: Record<string, unknown>, db: Database) => string;
  hideInList?: boolean;
}

interface GenericCrudViewProps<K extends keyof Database> {
  collection: K;
  title: string;
  singular: string;
  description: string;
  icon: string;
  db: Database;
  selectedEntity: string;
  actorName: string;
  entityKey?: string; // e.g. "entidadeId"
  titleKey: string;
  statusKey?: string;
  fields: CrudField[];
  setDb: (updater: (prev: Database) => Database) => void;
  notify: (msg: string) => void;
  idPrefix: string;
  allowGlobalEntity?: boolean;
  autoGenerate?: (draft: Record<string, unknown>, db: Database) => Record<string, unknown>;
}

export function GenericCrudView<K extends keyof Database>({
  collection,
  title,
  singular,
  description,
  icon,
  db,
  selectedEntity,
  actorName,
  entityKey,
  titleKey,
  statusKey = "situacao",
  fields,
  setDb,
  notify,
  idPrefix,
  allowGlobalEntity,
  autoGenerate,
}: GenericCrudViewProps<K>) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [draft, setDraft] = useState<Record<string, unknown> | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);

  const rawList = db[collection] as unknown as Record<string, unknown>[];

  const statuses = useMemo(() => {
    const set = new Set<string>();
    rawList.forEach((r) => {
      const s = r[statusKey];
      if (typeof s === "string" && s) set.add(s);
    });
    return Array.from(set);
  }, [rawList, statusKey]);

  const filtered = useMemo(() => {
    const q = search.trim().toLocaleLowerCase("pt-BR");
    return rawList.filter((row) => {
      if (selectedEntity && entityKey) {
        const entVal = String(row[entityKey] || "");
        if (allowGlobalEntity) {
          if (entVal && entVal !== selectedEntity) return false;
        } else if (entVal !== selectedEntity) {
          return false;
        }
      }
      if (statusFilter && String(row[statusKey] || "") !== statusFilter) return false;
      if (!q) return true;
      return Object.values(row).some((val) =>
        String(val ?? "").toLocaleLowerCase("pt-BR").includes(q)
      );
    });
  }, [rawList, selectedEntity, entityKey, allowGlobalEntity, statusFilter, statusKey, search]);

  function openNew() {
    const next: Record<string, unknown> = { id: uid(idPrefix) };
    for (const f of fields) {
      if (f.defaultValue !== undefined) {
        next[f.key] = typeof f.defaultValue === "function" ? f.defaultValue() : f.defaultValue;
      } else if (f.type === "multi") next[f.key] = [];
      else if (f.type === "checkbox") next[f.key] = false;
      else if (f.type === "number") next[f.key] = 0;
      else next[f.key] = "";
    }
    if (entityKey && selectedEntity) next[entityKey] = selectedEntity;
    setEditingId(null);
    setDraft(next);
  }

  function openEdit(row: Record<string, unknown>) {
    setEditingId(String(row.id));
    setDraft({ ...row });
  }

  function handleSave(e: FormEvent) {
    e.preventDefault();
    if (!draft) return;
    const processed = autoGenerate ? autoGenerate(draft, db) : draft;
    const itemTitle = String(processed[titleKey] || "").trim();
    if (!itemTitle) return;

    setDb((prev) => {
      const list = prev[collection] as unknown as Record<string, unknown>[];
      const nextList = editingId
        ? list.map((item) => (String(item.id) === editingId ? processed : item))
        : [processed, ...list];
      const entityId = entityKey ? String(processed[entityKey] || "") : undefined;
      return {
        ...prev,
        [collection]: nextList,
        historico: addAudit(prev, {
          usuario: actorName,
          entidadeId: entityId || undefined,
          modulo: title,
          acao: editingId ? "Edição" : "Criação",
          resumo: `${editingId ? "Atualizado" : "Cadastrado"} ${singular}: ${itemTitle}.`,
        }),
      };
    });
    setDraft(null);
    setEditingId(null);
    notify(`${singular.charAt(0).toUpperCase() + singular.slice(1)} salvo com sucesso.`);
  }

  function handleDelete(row: Record<string, unknown>) {
    const label = String(row[titleKey] || "registro");
    if (!window.confirm(`Remover "${label}"? Essa ação fica registrada no histórico.`)) return;
    setDb((prev) => {
      const list = prev[collection] as unknown as Record<string, unknown>[];
      return {
        ...prev,
        [collection]: list.filter((item) => String(item.id) !== String(row.id)),
        historico: addAudit(prev, {
          usuario: actorName,
          entidadeId: entityKey ? String(row[entityKey] || "") || undefined : undefined,
          modulo: title,
          acao: "Exclusão",
          resumo: `Removido ${singular}: ${label}.`,
        }),
      };
    });
    notify(`${singular.charAt(0).toUpperCase() + singular.slice(1)} removido.`);
  }

  function renderFieldDisplay(f: CrudField, row: Record<string, unknown>) {
    const val = row[f.key];
    if (f.display) return f.display(val, row, db);
    if (f.type === "checkbox") return val ? "Sim" : "Não";
    if (f.type === "date") return formatDate(String(val || ""));
    if (f.type === "multi" && Array.isArray(val)) {
      const opts = f.options ? f.options(db, row) : [];
      return val.map((id) => opts.find((o) => o.id === id)?.label || id).join(", ") || "—";
    }
    if (f.type === "select" && f.options) {
      const opts = f.options(db, row);
      return opts.find((o) => o.id === String(val || ""))?.label || String(val || "—");
    }
    return String(val ?? "—") || "—";
  }

  return (
    <div className="page-stack">
      <div className="page-heading">
        <div>
          <div className="eyebrow blue">ÁREA DE GESTÃO</div>
          <h1>{title}</h1>
          <p>{description}</p>
        </div>
        <button type="button" className="primary" onClick={openNew}>
          <Icon name="plus" size={16} /> Novo {singular}
        </button>
      </div>

      <section className="list-panel">
        <div className="list-toolbar">
          <div className="toolbar-left">
            <strong>
              Registros <span className="count">{filtered.length}</span>
            </strong>
            {statuses.length > 0 && (
              <select
                className="compact-select"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label="Filtrar por situação"
              >
                <option value="">Todas as situações</option>
                {statuses.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            )}
          </div>
          <label className="search">
            <Icon name="search" size={16} />
            <input
              placeholder="Buscar registros..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
        </div>

        {filtered.length ? (
          <div className="records">
            {filtered.map((row) => {
              const statusVal = String(row[statusKey] || "");
              return (
                <article className="record" key={String(row.id)}>
                  <div className="record-main">
                    <strong>{String(row[titleKey] || "—")}</strong>
                    <div className="record-meta">
                      {fields
                        .filter((f) => f.key !== titleKey && f.key !== statusKey && !f.hideInList)
                        .map((f) => {
                          const txt = renderFieldDisplay(f, row);
                          if (!txt || txt === "—") return null;
                          return (
                            <span key={f.key}>
                              <em>{f.label}:</em> {txt}
                            </span>
                          );
                        })}
                    </div>
                  </div>
                  {statusVal && <Badge label={statusVal} tone={statusTone(statusVal)} />}
                  <div className="row-actions">
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => openEdit(row)}
                      aria-label={`Editar ${String(row[titleKey])}`}
                    >
                      <Icon name="edit" size={16} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn danger"
                      onClick={() => handleDelete(row)}
                      aria-label={`Remover ${String(row[titleKey])}`}
                    >
                      <Icon name="trash" size={16} />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <EmptyState
            icon={icon}
            title={`Nenhum ${singular} encontrado`}
            description="Ajuste a entidade selecionada, os filtros ou cadastre um novo registro."
            action={
              <button type="button" className="secondary" onClick={openNew}>
                <Icon name="plus" size={15} /> Cadastrar {singular}
              </button>
            }
          />
        )}
      </section>

      {draft && (
        <Modal
          eyebrow={title}
          title={editingId ? `Editar ${singular}` : `Novo ${singular}`}
          onClose={() => {
            setDraft(null);
            setEditingId(null);
          }}
        >
          <form onSubmit={handleSave}>
            <div className="fields-grid">
              {fields.map((f) => {
                const value = draft[f.key];
                const isFull = f.type === "textarea" || f.type === "multi";
                return (
                  <div className={isFull ? "field field-full" : "field"} key={f.key}>
                    {f.type === "checkbox" ? (
                      <label className="checkbox-line">
                        <input
                          type="checkbox"
                          checked={Boolean(value)}
                          onChange={(e) =>
                            setDraft((old) => (old ? { ...old, [f.key]: e.target.checked } : old))
                          }
                        />
                        <span>{f.label}</span>
                      </label>
                    ) : (
                      <>
                        <label htmlFor={`fld-${f.key}`}>
                          {f.label}
                          {f.required && <span className="req"> *</span>}
                        </label>
                        {f.type === "textarea" ? (
                          <textarea
                            id={`fld-${f.key}`}
                            rows={3}
                            required={f.required}
                            placeholder={f.placeholder}
                            value={String(value ?? "")}
                            onChange={(e) =>
                              setDraft((old) => (old ? { ...old, [f.key]: e.target.value } : old))
                            }
                          />
                        ) : f.type === "select" ? (
                          <select
                            id={`fld-${f.key}`}
                            required={f.required}
                            value={String(value ?? "")}
                            onChange={(e) =>
                              setDraft((old) => (old ? { ...old, [f.key]: e.target.value } : old))
                            }
                          >
                            <option value="">
                              {allowGlobalEntity && f.key === entityKey
                                ? "Plataforma (Global)"
                                : "Selecione..."}
                            </option>
                            {(f.options ? f.options(db, draft) : []).map((opt) => (
                              <option key={opt.id} value={opt.id}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        ) : f.type === "multi" ? (
                          <div className="multi" id={`fld-${f.key}`}>
                            {(f.options ? f.options(db, draft) : []).length ? (
                              (f.options ? f.options(db, draft) : []).map((opt) => {
                                const arr = Array.isArray(value) ? (value as string[]) : [];
                                return (
                                  <label key={opt.id}>
                                    <input
                                      type="checkbox"
                                      checked={arr.includes(opt.id)}
                                      onChange={(e) =>
                                        setDraft((old) =>
                                          old
                                            ? {
                                                ...old,
                                                [f.key]: e.target.checked
                                                  ? [...arr, opt.id]
                                                  : arr.filter((id) => id !== opt.id),
                                              }
                                            : old
                                        )
                                      }
                                    />
                                    <span>{opt.label}</span>
                                  </label>
                                );
                              })
                            ) : (
                              <small>Nenhuma opção cadastrada no módulo relacionado.</small>
                            )}
                          </div>
                        ) : (
                          <input
                            id={`fld-${f.key}`}
                            type={f.type || "text"}
                            required={f.required}
                            placeholder={f.placeholder}
                            min={f.type === "number" ? 0 : undefined}
                            step={f.type === "number" ? "any" : undefined}
                            value={String(value ?? "")}
                            onChange={(e) =>
                              setDraft((old) =>
                                old
                                  ? {
                                      ...old,
                                      [f.key]:
                                        f.type === "number"
                                          ? e.target.value === ""
                                            ? ""
                                            : Number(e.target.value)
                                          : e.target.value,
                                    }
                                  : old
                              )
                            }
                          />
                        )}
                      </>
                    )}
                  </div>
                );
              })}
            </div>
            <div className="dialog-actions">
              <button
                type="button"
                className="secondary"
                onClick={() => {
                  setDraft(null);
                  setEditingId(null);
                }}
              >
                Cancelar
              </button>
              <button type="submit" className="primary">
                Salvar registro
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
