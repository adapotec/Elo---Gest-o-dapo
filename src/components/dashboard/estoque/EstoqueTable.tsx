'use client';

import React from 'react';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { AlertTriangle, Eye, Package, Trash2, Loader2, MapPin } from 'lucide-react';

export interface EstoqueItem {
  id: string;
  nome: string;
  descricao: string | null;
  categoria: string;
  quantidade: number;
  quantidade_minima: number;
  unidade_medida: string;
  localizacao: string | null;
  updated_at: string | null;
}

interface EstoqueTableProps {
  itens: EstoqueItem[];
  loading: boolean;
  onSelectItem: (item: EstoqueItem) => void;
  onDeleteItem: (item: EstoqueItem) => void;
}

export function EstoqueTable({
  itens,
  loading,
  onSelectItem,
  onDeleteItem,
}: EstoqueTableProps) {
  if (loading) {
    return (
      <div className="p-12 text-center text-sm text-[var(--text-muted)] flex flex-col items-center justify-center gap-2 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-elevated)]">
        <Loader2 className="w-6 h-6 animate-spin text-[var(--color-primary)]" />
        <span>Carregando itens de estoque...</span>
      </div>
    );
  }

  if (itens.length === 0) {
    return (
      <div className="p-12 text-center rounded-2xl border border-[var(--border-default)] bg-[var(--bg-elevated)] space-y-2">
        <div className="w-12 h-12 rounded-xl bg-[var(--bg-secondary)] text-[var(--text-muted)] flex items-center justify-center mx-auto">
          <Package className="w-6 h-6" />
        </div>
        <p className="text-sm font-semibold text-[var(--text-primary)]">
          Nenhum item encontrado no estoque
        </p>
        <p className="text-xs text-[var(--text-muted)] max-w-md mx-auto">
          Ajuste os filtros de busca ou cadastre um novo item no almoxarifado.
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
                  <th className="p-4">Item & Descrição</th>
                  <th className="p-4">Categoria</th>
                  <th className="p-4">Saldo em Estoque</th>
                  <th className="p-4">Localização</th>
                  <th className="p-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-default)]">
                {itens.map((item) => {
                  const isBaixo = item.quantidade <= (item.quantidade_minima || 10);

                  return (
                    <tr
                      key={item.id}
                      onClick={() => onSelectItem(item)}
                      className="hover:bg-[var(--bg-secondary)]/50 transition-colors cursor-pointer"
                    >
                      <td className="p-4">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-lg bg-[var(--color-primary-soft)] text-[var(--color-primary)] font-bold flex items-center justify-center text-sm shrink-0">
                            <Package className="w-4 h-4" />
                          </div>
                          <div>
                            <p className="font-semibold text-[var(--text-primary)]">{item.nome}</p>
                            {item.descricao && (
                              <p className="text-xs text-[var(--text-muted)] line-clamp-1">
                                {item.descricao}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="p-4 text-xs text-[var(--text-secondary)]">
                        <Badge variant="neutral">{item.categoria || 'Geral'}</Badge>
                      </td>

                      <td className="p-4">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-base text-[var(--text-primary)]">
                            {item.quantidade} {item.unidade_medida || 'un'}
                          </span>
                          {isBaixo && (
                            <Badge variant="warning" size="sm">
                              <span className="flex items-center gap-1">
                                <AlertTriangle className="w-3 h-3" />
                                Estoque Baixo
                              </span>
                            </Badge>
                          )}
                        </div>
                      </td>

                      <td className="p-4 text-xs text-[var(--text-secondary)]">
                        {item.localizacao || 'Depósito Principal'}
                      </td>

                      <td className="p-4 text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => onSelectItem(item)}
                            icon={<Eye className="w-3.5 h-3.5" />}
                          >
                            Detalhes
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => onDeleteItem(item)}
                            icon={<Trash2 className="w-3.5 h-3.5 text-[var(--color-danger)]" />}
                            title="Excluir item"
                          >
                            <span className="sr-only">Excluir</span>
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      {/* Modo Mobile: Cartões Bento Móveis Táteis (>= 44px) */}
      <div className="md:hidden space-y-3">
        {itens.map((item) => {
          const isBaixo = item.quantidade <= (item.quantidade_minima || 10);

          return (
            <div
              key={item.id}
              onClick={() => onSelectItem(item)}
              className="p-4 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-default)] shadow-[var(--shadow-card)] space-y-3 active:scale-[0.99] transition-all cursor-pointer"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-[var(--color-primary-soft)] text-[var(--color-primary)] flex items-center justify-center shrink-0">
                    <Package className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-semibold text-sm text-[var(--text-primary)] truncate">
                      {item.nome}
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)] truncate">
                      {item.categoria || 'Geral'}
                    </p>
                  </div>
                </div>
                {isBaixo ? (
                  <Badge variant="warning" size="sm">
                    Estoque Baixo
                  </Badge>
                ) : (
                  <Badge variant="success" size="sm">
                    Normal
                  </Badge>
                )}
              </div>

              {item.descricao && (
                <p className="text-xs text-[var(--text-secondary)] line-clamp-2">{item.descricao}</p>
              )}

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="p-2.5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] space-y-0.5">
                  <span className="text-[10px] uppercase font-bold text-[var(--text-muted)] block">
                    Saldo Atual
                  </span>
                  <p className="font-bold text-sm text-[var(--color-primary)]">
                    {item.quantidade} {item.unidade_medida || 'un'}
                  </p>
                </div>

                <div className="p-2.5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] space-y-0.5">
                  <span className="text-[10px] uppercase font-bold text-[var(--text-muted)] block">
                    Localização
                  </span>
                  <p className="font-semibold text-xs text-[var(--text-primary)] flex items-center gap-1 truncate">
                    <MapPin className="w-3 h-3 text-[var(--text-muted)] shrink-0" />
                    <span className="truncate">{item.localizacao || 'Depósito Principal'}</span>
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1" onClick={(e) => e.stopPropagation()}>
                <Button
                  size="sm"
                  variant="secondary"
                  className="flex-1 min-h-[44px]"
                  icon={<Eye className="w-4 h-4" />}
                  onClick={() => onSelectItem(item)}
                >
                  Ver Detalhes
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  className="min-h-[44px] min-w-[44px] p-0 flex items-center justify-center text-[var(--color-danger)]"
                  icon={<Trash2 className="w-4 h-4" />}
                  onClick={() => onDeleteItem(item)}
                  title="Excluir item"
                >
                  <span className="sr-only">Excluir</span>
                </Button>
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}
