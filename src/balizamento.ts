import type { Inscricao } from "./types";

export interface GrupoBalizamento {
  chave: string;
  eventoId: string;
  inscricoes: Inscricao[];
}

export interface PosicaoBalizamento {
  inscricaoId: string;
  serie: number;
  raia: number;
}

export function chaveBalizamento(inscricao: Inscricao): string {
  return JSON.stringify([
    inscricao.eventoId,
    inscricao.provaId || inscricao.prova || "",
    inscricao.categoriaId || "",
    inscricao.etapaId || "",
    inscricao.tipo,
  ]);
}

export function gruposBalizamento(inscricoes: Inscricao[], eventoId: string): GrupoBalizamento[] {
  const grupos = new Map<string, GrupoBalizamento>();
  for (const inscricao of inscricoes) {
    if (inscricao.eventoId !== eventoId || inscricao.situacao !== "Confirmada" || inscricao.statusBalizamento === "Cortada") continue;
    const chave = chaveBalizamento(inscricao);
    const grupo = grupos.get(chave) || { chave, eventoId, inscricoes: [] };
    grupo.inscricoes.push(inscricao);
    grupos.set(chave, grupo);
  }
  return [...grupos.values()];
}

// Aceita segundos, minutos:segundos ou horas:minutos:segundos, com frações decimais.
export function tempoEmSegundos(value?: string): number | null {
  const text = value?.trim().replace(",", ".");
  if (!text || !/^\d+(?::\d{1,2}){0,2}(?:\.\d+)?$/.test(text)) return null;
  const parts = text.split(":").map(Number);
  if (parts.length > 1 && parts.slice(1).some((part) => part >= 60)) return null;
  const total = parts.reduce((acc, part) => acc * 60 + part, 0);
  return Number.isFinite(total) && total > 0 ? total : null;
}

export function gerarBalizamento(inscricoes: Inscricao[], primeiraRaia: number, ultimaRaia: number): PosicaoBalizamento[] {
  if (!Number.isInteger(primeiraRaia) || !Number.isInteger(ultimaRaia) ||
    primeiraRaia < 1 || ultimaRaia > 20 || ultimaRaia < primeiraRaia) return [];
  const capacidade = ultimaRaia - primeiraRaia + 1;
  const quantidadeSeries = Math.ceil(inscricoes.length / capacidade);
  if (!quantidadeSeries) return [];
  const centro = (primeiraRaia + ultimaRaia) / 2;
  const raias = Array.from({ length: capacidade }, (_, i) => primeiraRaia + i)
    .sort((a, b) => Math.abs(a - centro) - Math.abs(b - centro) || a - b);

  // Tempos desconhecidos ficam nas primeiras séries. Empates mantêm uma ordem estável.
  const ordenadas = [...inscricoes].sort((a, b) => {
    const ta = tempoEmSegundos(a.tempoEntrada);
    const tb = tempoEmSegundos(b.tempoEntrada);
    if (ta === null && tb !== null) return -1;
    if (tb === null && ta !== null) return 1;
    return (tb ?? 0) - (ta ?? 0) || a.codigo.localeCompare(b.codigo) || a.id.localeCompare(b.id);
  });
  const base = Math.floor(ordenadas.length / quantidadeSeries);
  const extras = ordenadas.length % quantidadeSeries;
  const posicoes: PosicaoBalizamento[] = [];
  let cursor = 0;
  for (let serie = 1; serie <= quantidadeSeries; serie++) {
    const tamanho = base + (serie > quantidadeSeries - extras ? 1 : 0);
    const grupo = ordenadas.slice(cursor, cursor + tamanho).reverse();
    cursor += tamanho;
    grupo.forEach((inscricao, index) => posicoes.push({ inscricaoId: inscricao.id, serie, raia: raias[index] }));
  }
  return posicoes;
}
