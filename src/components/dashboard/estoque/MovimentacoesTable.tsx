'use client';

import React from 'react';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { ArrowDownRight, ArrowUpRight, Calendar, Building2, FolderKanban, Loader2, Layers } from 'lucide-react';

export interface MovimentacaoEstoque {
  id: string;
  item_id: string;
  fornecedor_id: string | null;
  projeto_id: string | null;
  lote: number;
  tipo: 'entrada' | 'saida';
  quantidade: number;
  data_movimentacao: string;
  observacao: string | null;
  validade: string | null;
  estoque_itens?: {
    nome: string;
    categoria: string;
    unidade_medida: string;
  } | null;
  fornecedores?: {
    nome: string;
  } | null;
  projetos_sociais?: {
    nome: string;
  } | null;
}

interface MovimentacoesTableProps {
  movimentacoes: MovimentacaoEstoque[];
  loading: boolean;
}

function formatDateBR(dateStr?: string | null): string {
  if (!dateStr) return '—';
  const normalized = dateStr.length === 10 ? `${dateStr}T12:00:00` : dateStr;
  const parsed = new Date(normalized);
  if (isNaN(parsed.getTime())) return '—';
  return parsed.toLocaleDateString('pt-BR');
}

export function MovimentacoesTable({ movimentacoes, loading }: MovimentacoesTableProps) {
  if (loading) {
    return (
      <div className="p-12 text-center text-sm text-[var(--text-muted)] flex flex-col items-center justify-center gap-2 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-elevated)]">
        <Loader2 className="w-6 h-6 animate-spin text-[var(--color-primary)]" />
        <span>Carregando movimentações...</span>
      </div>
    );
  }

  if (movimentacoes.length === 0) {
    return (
      <div className="p-12 text-center rounded-2xl border border-[var(--border-default)] bg-[var(--bg-elevated)] space-y-2">
        <div className="w-12 h-12 rounded-xl bg-[var(--bg-secondary)] text-[var(--text-muted)] flex items-center justify-center mx-auto">
          <Layers className="w-6 h-6" />
        </div>
        <p className="text-sm font-semibold text-[var(--text-primary)]">
          Nenhuma movimentação encontrada
        </p>
        <p className="text-xs text-[var(--text-muted)] max-w-md mx-auto">
          Ajuste os filtros ou registre uma nova entrada ou saída de material.
        </p>
      </div>
    );
  }

  return (
    <>
      {/* Modo Desktop / Tablet: Tabela */}
      <div className="hidden md:block">
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-[var(--text-primary)]">
              <thead className="bg-[var(--bg-secondary)] border-b border-[var(--border-default)] text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                <tr>
                  <th className="p-4">Lote / Data</th>
                  <th className="p-4">Tipo</th>
                  <th className="p-4">Item</th>
                  <th className="p-4">Quantidade</th>
                  <th className="p-4">Origem / Destino</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-default)]">
                {movimentacoes.map((mov) => (
                  <tr key={mov.id} className="hover:bg-[var(--bg-secondary)]/50 transition-colors">
                    <td className="p-4">
                      <span className="font-mono text-xs font-bold text-[var(--text-primary)]">
                        Lote #{mov.lote}
                      </span>
                      <div className="flex items-center gap-1 text-[11px] text-[var(--text-muted)] mt-0.5">
                        <Calendar className="w-3 h-3" />
                        <span>{formatDateBR(mov.data_movimentacao)}</span>
                      </div>
                      {mov.validade && (
                        <p className="text-[10px] text-[var(--text-muted)] mt-0.5">
                          Validade: {formatDateBR(mov.validade)}
                        </p>
                      )}
                    </td>

                    <td className="p-4">
                      <Badge variant={mov.tipo === 'entrada' ? 'success' : 'danger'}>
                        <span className="flex items-center gap-1">
                          {mov.tipo === 'entrada' ? (
                            <ArrowDownRight className="w-3.5 h-3.5" />
                          ) : (
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          )}
                          {mov.tipo === 'entrada' ? 'Entrada' : 'Saída'}
                        </span>
                      </Badge>
                    </td>

                    <td className="p-4">
                      <p className="font-semibold text-[var(--text-primary)]">
                        {mov.estoque_itens?.nome || 'Item não especificado'}
                      </p>
                      <p className="text-xs text-[var(--text-muted)]">
                        {mov.estoque_itens?.categoria || 'Geral'}
                      </p>
                    </td>

                    <td className="p-4 font-bold text-[var(--text-primary)]">
                      {mov.quantidade} {mov.estoque_itens?.unidade_medida || 'un'}
                    </td>

                    <td className="p-4 text-xs text-[var(--text-secondary)] space-y-0.5">
                      {mov.fornecedores?.nome && (
                        <div className="flex items-center gap-1 text-xs">
                          <Building2 className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                          <span>Fornecedor: {mov.fornecedores.nome}</span>
                        </div>
                      )}
                      {mov.projetos_sociais?.nome && (
                        <div className="flex items-center gap-1 text-xs">
                          <FolderKanban className="w-3.5 h-3.5 text-[var(--color-primary)]" />
                          <span>Projeto: {mov.projetos_sociais.nome}</span>
                        </div>
                      )}
                      {!mov.fornecedores?.nome && !mov.projetos_sociais?.nome && (
                        <span className="text-[var(--text-muted)]">Movimentação avulsa</span>
                      )}
                      {mov.observacao && (
                        <p className="text-[11px] text-[var(--text-muted)] line-clamp-1">
                          {mov.observacao}
                        </p>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      {/* Modo Mobile: Cartões Bento Móveis */}
      <div className="md:hidden space-y-3">
        {movimentacoes.map((mov) => (
          <div
            key={mov.id}
            className="p-4 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-default)] shadow-[var(--shadow-card)] space-y-3"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-semibold text-sm text-[var(--text-primary)] truncate">
                  {mov.estoque_itens?.nome || 'Item não especificado'}
                </p>
                <p className="text-[11px] font-mono text-[var(--text-muted)]">
                  Lote #{mov.lote} • {formatDateBR(mov.data_movimentacao)}
                </p>
              </div>
              <Badge variant={mov.tipo === 'entrada' ? 'success' : 'danger'}>
                <span className="flex items-center gap-1">
                  {mov.tipo === 'entrada' ? (
                    <ArrowDownRight className="w-3.5 h-3.5" />
                  ) : (
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  )}
                  {mov.tipo === 'entrada' ? 'Entrada' : 'Saída'}
                </span>
              </Badge>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="p-2.5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] space-y-0.5">
                <span className="text-[10px] uppercase font-bold text-[var(--text-muted)] block">
                  Quantidade
                </span>
                <p className="font-bold text-sm text-[var(--text-primary)]">
                  {mov.quantidade} {mov.estoque_itens?.unidade_medida || 'un'}
                </p>
              </div>

              <div className="p-2.5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] space-y-0.5">
                <span className="text-[10px] uppercase font-bold text-[var(--text-muted)] block">
                  Origem / Destino
                </span>
                <p className="font-semibold text-xs text-[var(--text-primary)] truncate">
                  {mov.fornecedores?.nome || mov.projetos_sociais?.nome || 'Movimentação avulsa'}
                </p>
              </div>
            </div>

            {mov.observacao && (
              <p className="text-xs text-[var(--text-muted)] leading-relaxed">{mov.observacao}</p>
            )}
          </div>
        ))}
      </div>
    </>
  );
}
