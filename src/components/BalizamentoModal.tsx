import { useMemo, useState } from "react";
import {
  chaveBalizamento, gerarBalizamento, gruposBalizamento, tempoEmSegundos,
} from "../balizamento";
import { getAthleteName, getCategoryName, getTeamName } from "../domain";
import type { Database } from "../types";
import { Modal } from "./Modal";

interface Props {
  db: Database;
  selectedEntity: string;
  inscricaoId?: string;
  onClose: () => void;
  onApply: (chave: string, primeiraRaia: number, ultimaRaia: number) => void;
}

export function BalizamentoModal({ db, selectedEntity, inscricaoId, onClose, onApply }: Props) {
  const initial = db.inscricoes.find((i) => i.id === inscricaoId);
  const events = db.eventos.filter((e) => !selectedEntity || e.entidadeId === selectedEntity);
  const [eventoId, setEventoId] = useState(initial?.eventoId || events[0]?.id || "");
  const [chave, setChave] = useState(initial ? chaveBalizamento(initial) : "");
  const initialConfig = db.eventos.find((e) => e.id === (initial?.eventoId || events[0]?.id))?.configuracaoCompeticao;
  const [primeiraRaia, setPrimeiraRaia] = useState(initialConfig?.primeiraRaia ?? 1);
  const [ultimaRaia, setUltimaRaia] = useState(initialConfig?.ultimaRaia ?? 8);
  const grupos = useMemo(() => gruposBalizamento(db.inscricoes, eventoId), [db.inscricoes, eventoId]);
  const grupo = grupos.find((g) => g.chave === chave);
  const validRange = Number.isInteger(primeiraRaia) && Number.isInteger(ultimaRaia) &&
    primeiraRaia >= 1 && ultimaRaia <= 20 && ultimaRaia >= primeiraRaia;
  const preview = useMemo(
    () => grupo && validRange ? gerarBalizamento(grupo.inscricoes, primeiraRaia, ultimaRaia) : [],
    [grupo, validRange, primeiraRaia, ultimaRaia],
  );
  const hasExisting = grupo?.inscricoes.some((i) => i.statusBalizamento === "Confirmada");
  const unknownTimes = grupo?.inscricoes.filter((i) => tempoEmSegundos(i.tempoEntrada) === null).length || 0;
  const series = [...new Set(preview.map((p) => p.serie))];

  function groupLabel(index: number) {
    const first = grupos[index].inscricoes[0];
    const prova = db.provas.find((p) => p.id === first.provaId)?.nome || first.prova || "Sem prova";
    const categoria = first.categoriaId ? getCategoryName(db, first.categoriaId) : "Sem categoria";
    const etapa = db.eventos.find((e) => e.id === eventoId)?.configuracaoCompeticao?.etapas.find((e) => e.id === first.etapaId)?.nome;
    return [prova, categoria, etapa, first.tipo].filter(Boolean).join(" · ");
  }

  function changeEvent(id: string) {
    setEventoId(id);
    setChave("");
    const config = db.eventos.find((e) => e.id === id)?.configuracaoCompeticao;
    setPrimeiraRaia(config?.primeiraRaia ?? 1);
    setUltimaRaia(config?.ultimaRaia ?? 8);
  }

  return <Modal title="Balizamento por séries e raias" eyebrow="Operação esportiva" wide onClose={onClose}>
    <div className="competition-wizard">
      <p className="muted">Selecione um grupo de inscrições confirmadas. A prévia distribui os participantes pelo tempo de entrada, com os mais rápidos nas séries finais e nas raias centrais.</p>
      <div className="fields-grid">
        <div className="field field-full"><label htmlFor="bal-event">Evento</label>
          <select id="bal-event" value={eventoId} onChange={(e) => changeEvent(e.target.value)}>
            <option value="">Selecione um evento</option>
            {events.map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}
          </select>
        </div>
        <div className="field field-full"><label htmlFor="bal-group">Prova e categoria</label>
          <select id="bal-group" value={chave} onChange={(e) => setChave(e.target.value)} disabled={!grupos.length}>
            <option value="">Selecione um grupo</option>
            {grupos.map((g, index) => <option key={g.chave} value={g.chave}>{groupLabel(index)} · {g.inscricoes.length} inscrições</option>)}
          </select>
          {eventoId && !grupos.length && <small>Este evento não possui inscrições confirmadas disponíveis para balizamento.</small>}
        </div>
        <div className="field"><label htmlFor="bal-first">Primeira raia</label>
          <input id="bal-first" type="number" min={1} max={20} value={primeiraRaia} onChange={(e) => setPrimeiraRaia(Number(e.target.value))} />
        </div>
        <div className="field"><label htmlFor="bal-last">Última raia</label>
          <input id="bal-last" type="number" min={1} max={20} value={ultimaRaia} onChange={(e) => setUltimaRaia(Number(e.target.value))} />
        </div>
      </div>
      {!validRange && <p className="notice">Informe uma faixa de raias válida entre 1 e 20.</p>}
      {grupo && validRange && <>
        <div className="wizard-section-heading"><div><h3>Prévia do balizamento</h3><p>{series.length} séries · {preview.length} inscrições</p></div></div>
        {unknownTimes > 0 && <p className="notice">{unknownTimes} inscrição(ões) sem tempo válido serão posicionadas nas primeiras séries.</p>}
        {hasExisting && <p className="notice">Aplicar a prévia substituirá o balizamento atual deste grupo.</p>}
        <div className="table-wrap"><table className="data-table">
          <thead><tr><th>Série</th><th>Raia</th><th>Participante</th><th>Tempo de entrada</th></tr></thead>
          <tbody>{[...preview].sort((a, b) => a.serie - b.serie || a.raia - b.raia).map((p) => {
            const i = grupo.inscricoes.find((item) => item.id === p.inscricaoId)!;
            return <tr key={p.inscricaoId}><td>{p.serie}</td><td>{p.raia}</td>
              <td>{i.tipo === "Equipe" ? getTeamName(db, i.equipeId) : getAthleteName(db, i.atletaId)}</td>
              <td>{i.tempoEntrada || "Sem tempo"}</td></tr>;
          })}</tbody>
        </table></div>
      </>}
      <div className="row-actions">
        <button type="button" className="secondary" onClick={onClose}>Cancelar</button>
        <button type="button" className="primary" disabled={!preview.length}
          onClick={() => { if (grupo && validRange) { onApply(grupo.chave, primeiraRaia, ultimaRaia); onClose(); } }}>
          {hasExisting ? "Substituir balizamento do grupo" : "Confirmar balizamento"}
        </button>
      </div>
    </div>
  </Modal>;
}
