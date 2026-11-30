'use client';

import React from 'react';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Eye, DollarSign, Calendar, Package, Trash2, Loader2, Gift } from 'lucide-react';

export interface Doacao {
  id: string;
  tipo: 'financeira' | 'item';
  nome_doador: string;
  cpf_cnpj_doador: string | null;
  telefone_doador: string | null;
  email_doador: string | null;
  valor: number;
  categoria: string;
  forma_pagamento: string;
  data_doacao: string;
  descricao: string | null;
  comprovante_url: string | null;
  observacoes: string | null;
  item_quantidade?: number;
  item_unidade?: string;
  created_at: string;
  programa_captacao_id?: string | null;
  programas_captacao?: {
    nome: string;
  } | null;
}

interface DoacoesTableProps {
  doacoes: Doacao[];
  loading: boolean;
  onSelectDoacao: (doacao: Doacao) => void;
  onDeleteDoacao: (doacao: Doacao) => void;
}

function formatDateBR(dateStr?: string | null): string {
  if (!dateStr) return '—';
  const normalized = dateStr.length === 10 ? `${dateStr}T12:00:00` : dateStr;
  const parsed = new Date(normalized);
  if (isNaN(parsed.getTime())) return '—';
  return parsed.toLocaleDateString('pt-BR');
}

export function DoacoesTable({
  doacoes,
  loading,
  onSelectDoacao,
  onDeleteDoacao,
}: DoacoesTableProps) {
  if (loading) {
    return (
      <div className="p-12 text-center text-sm text-[var(--text-muted)] flex flex-col items-center justify-center gap-2 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-elevated)]">
        <Loader2 className="w-6 h-6 animate-spin text-[var(--color-primary)]" />
        <span>Carregando registros de doações...</span>
      </div>
    );
  }

  if (doacoes.length === 0) {
    return (
      <div className="p-12 text-center rounded-2xl border border-[var(--border-default)] bg-[var(--bg-elevated)] space-y-2">
        <div className="w-12 h-12 rounded-xl bg-[var(--bg-secondary)] text-[var(--text-muted)] flex items-center justify-center mx-auto">
          <Gift className="w-6 h-6" />
        </div>
        <p className="text-sm font-semibold text-[var(--text-primary)]">
          Nenhuma doação encontrada
        </p>
        <p className="text-xs text-[var(--text-muted)] max-w-md mx-auto">
          Ajuste os filtros de busca ou registre uma nova doação avulsa para visualizá-la aqui.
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
                  <th className="p-4">Doador / Origem</th>
                  <th className="p-4">Tipo & Categoria</th>
                  <th className="p-4">Valor / Item</th>
                  <th className="p-4">Data & Pagamento</th>
                  <th className="p-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-default)]">
                {doacoes.map((item) => (
                  <tr
                    key={item.id}
                    onClick={() => onSelectDoacao(item)}
                    className="hover:bg-[var(--bg-secondary)]/50 transition-colors cursor-pointer"
                  >
                    <td className="p-4">
                      <div>
                        <p className="font-semibold text-[var(--text-primary)]">
                          {item.nome_doador || 'Doador Anônimo'}
                        </p>
                        {item.programas_captacao?.nome && (
                          <span className="text-[11px] text-[var(--color-primary)] font-medium">
                            Programa: {item.programas_captacao.nome}
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="p-4 space-y-1">
                      <Badge variant={item.tipo === 'financeira' ? 'primary' : 'warning'}>
                        {item.tipo === 'financeira' ? 'Financeira' : 'Em Itens'}
                      </Badge>
                      <p className="text-xs text-[var(--text-muted)]">{item.categoria || 'Geral'}</p>
                    </td>

                    <td className="p-4">
                      {item.tipo === 'financeira' ? (
                        <span className="font-bold text-[var(--text-primary)] flex items-center gap-1">
                          <DollarSign className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                          {Number(item.valor || 0).toLocaleString('pt-BR', {
                            style: 'currency',
                            currency: 'BRL',
                          })}
                        </span>
                      ) : (
                        <span className="font-medium text-[var(--text-primary)] flex items-center gap-1.5">
                          <Package className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                          <span>
                            {item.item_quantidade || 1} {item.item_unidade || 'un'} —{' '}
                            {item.descricao || 'Itens diversos'}
                          </span>
                        </span>
                      )}
                    </td>

                    <td className="p-4 text-xs text-[var(--text-secondary)]">
                      <div className="flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                        <span>{formatDateBR(item.data_doacao)}</span>
                      </div>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        {item.forma_pagamento || (item.tipo === 'item' ? 'Entrega Direta' : 'Pix')}
                      </p>
                    </td>

                    <td className="p-4 text-right" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => onSelectDoacao(item)}
                          icon={<Eye className="w-3.5 h-3.5" />}
                        >
                          Ver
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => onDeleteDoacao(item)}
                          icon={<Trash2 className="w-3.5 h-3.5 text-[var(--color-danger)]" />}
                          title="Excluir doação"
                        >
                          <span className="sr-only">Excluir</span>
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      {/* Modo Mobile: Cartões Bento Móveis Táteis (>= 44px) */}
      <div className="md:hidden space-y-3">
        {doacoes.map((item) => (
          <div
            key={item.id}
            onClick={() => onSelectDoacao(item)}
            className="p-4 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-default)] shadow-[var(--shadow-card)] space-y-3 active:scale-[0.99] transition-all cursor-pointer"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-semibold text-sm text-[var(--text-primary)] truncate">
                  {item.nome_doador || 'Doador Anônimo'}
                </p>
                {item.programas_captacao?.nome ? (
                  <p className="text-[11px] text-[var(--color-primary)] font-medium truncate">
                    Programa: {item.programas_captacao.nome}
                  </p>
                ) : (
                  <p className="text-[11px] text-[var(--text-muted)]">{item.categoria || 'Geral'}</p>
                )}
              </div>
              <Badge variant={item.tipo === 'financeira' ? 'primary' : 'warning'}>
                {item.tipo === 'financeira' ? 'Financeira' : 'Em Itens'}
              </Badge>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="p-2.5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] space-y-0.5">
                <span className="text-[10px] uppercase font-bold text-[var(--text-muted)] block">
                  {item.tipo === 'financeira' ? 'Valor' : 'Quantidade'}
                </span>
                {item.tipo === 'financeira' ? (
                  <p className="font-bold text-emerald-600 dark:text-emerald-400">
                    {Number(item.valor || 0).toLocaleString('pt-BR', {
                      style: 'currency',
                      currency: 'BRL',
                    })}
                  </p>
                ) : (
                  <p className="font-semibold text-[var(--text-primary)] truncate">
                    {item.item_quantidade || 1} {item.item_unidade || 'un'}
                  </p>
                )}
              </div>

              <div className="p-2.5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] space-y-0.5">
                <span className="text-[10px] uppercase font-bold text-[var(--text-muted)] block">
                  Data & Forma
                </span>
                <p className="font-semibold text-[var(--text-primary)]">
                  {formatDateBR(item.data_doacao)}
                </p>
                <p className="text-[10px] text-[var(--text-muted)] truncate">
                  {item.forma_pagamento || (item.tipo === 'item' ? 'Entrega Direta' : 'Pix')}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 pt-1" onClick={(e) => e.stopPropagation()}>
              <Button
                size="sm"
                variant="secondary"
                className="flex-1 min-h-[44px]"
                icon={<Eye className="w-4 h-4" />}
                onClick={() => onSelectDoacao(item)}
              >
                Ver Detalhes
              </Button>
              <Button
                size="sm"
                variant="ghost"
                className="min-h-[44px] min-w-[44px] p-0 flex items-center justify-center text-[var(--color-danger)]"
                icon={<Trash2 className="w-4 h-4" />}
                onClick={() => onDeleteDoacao(item)}
                title="Excluir doação"
              >
                <span className="sr-only">Excluir</span>
              </Button>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
