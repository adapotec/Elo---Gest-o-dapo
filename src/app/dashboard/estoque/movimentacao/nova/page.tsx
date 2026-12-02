'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Topbar } from '@/components/layout/Topbar';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { FieldInfo } from '@/components/ui/FieldInfo';
import { createClient } from '@/lib/supabase/client';
import {
  Layers,
  ArrowLeft,
  Save,
  ArrowDownRight,
  ArrowUpRight,
  Package,
  Calendar,
  AlertTriangle,
  CheckCircle2,
  X,
  Loader2,
  Plus,
  Building2,
  FolderKanban,
} from 'lucide-react';

interface ItemEstoqueOption {
  id: string;
  nome: string;
  quantidade: number;
  quantidade_minima: number;
  unidade_medida: string;
  categoria: string;
}

interface SelectOption {
  id: string;
  nome: string;
}

function formatDateBR(dateStr?: string | null): string {
  if (!dateStr) return '—';
  const normalized = dateStr.length === 10 ? `${dateStr}T12:00:00` : dateStr;
  const parsed = new Date(normalized);
  if (isNaN(parsed.getTime())) return '—';
  return parsed.toLocaleDateString('pt-BR');
}

function NovaMovimentacaoContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialItemId = searchParams.get('item_id') || '';

  const [loading, setLoading] = useState(false);
  const [loadingAux, setLoadingAux] = useState(true);
  const [toast, setToast] = useState<{ type: 'success' | 'danger' | 'warning'; message: string } | null>(null);

  const [itensOptions, setItensOptions] = useState<ItemEstoqueOption[]>([]);
  const [fornecedoresOptions, setFornecedoresOptions] = useState<SelectOption[]>([]);
  const [projetosOptions, setProjetosOptions] = useState<SelectOption[]>([]);

  const [form, setForm] = useState({
    tipo: 'entrada' as 'entrada' | 'saida',
    item_id: initialItemId,
    quantidade: '1',
    fornecedor_id: '',
    projeto_id: '',
    data_movimentacao: new Date().toISOString().split('T')[0],
    validade: '',
    observacao: '',
  });

  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => setToast(null), 4500);
      return () => clearTimeout(timer);
    }
  }, [toast]);

  useEffect(() => {
    const fetchAuxiliares = async () => {
      setLoadingAux(true);
      try {
        const supabase = createClient();
        const [{ data: iData, error: iErr }, { data: fData }, { data: pData }] = await Promise.all([
          supabase
            .from('estoque_itens')
            .select('id, nome, quantidade, quantidade_minima, unidade_medida, categoria')
            .order('nome'),
          supabase.from('fornecedores').select('id, nome').order('nome'),
          supabase.from('projetos_sociais').select('id, nome').order('nome'),
        ]);

        if (iErr) throw iErr;

        if (iData) {
          setItensOptions(iData as ItemEstoqueOption[]);
          if (initialItemId && iData.some((item: any) => item.id === initialItemId)) {
            setForm((prev) => ({ ...prev, item_id: initialItemId }));
          }
        }
        if (fData) setFornecedoresOptions(fData);
        if (pData) setProjetosOptions(pData);
      } catch (err: any) {
        console.error('Erro ao carregar dados auxiliares de movimentação:', err);
        setToast({
          type: 'danger',
          message: 'Falha ao carregar lista de itens do almoxarifado.',
        });
      } finally {
        setLoadingAux(false);
      }
    };

    fetchAuxiliares();
  }, [initialItemId]);

  const itemSelecionado = itensOptions.find((i) => i.id === form.item_id) || null;
  const fornecedorSelecionado = fornecedoresOptions.find((f) => f.id === form.fornecedor_id) || null;
  const projetoSelecionado = projetosOptions.find((p) => p.id === form.projeto_id) || null;

  const qtdNum = parseInt(form.quantidade || '0', 10) || 0;
  const saldoAtual = itemSelecionado ? itemSelecionado.quantidade : 0;
  const saldoProjetado =
    form.tipo === 'entrada' ? saldoAtual + qtdNum : saldoAtual - qtdNum;
  const saldoInsuficiente = !!itemSelecionado && form.tipo === 'saida' && saldoProjetado < 0;
  const ficaraBaixo =
    !!itemSelecionado &&
    !saldoInsuficiente &&
    saldoProjetado <= (itemSelecionado.quantidade_minima || 10);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!form.item_id) {
      setToast({
        type: 'warning',
        message: 'Selecione o produto do almoxarifado antes de confirmar.',
      });
      return;
    }

    if (qtdNum <= 0) {
      setToast({
        type: 'warning',
        message: 'A quantidade da movimentação deve ser maior que zero.',
      });
      return;
    }

    setLoading(true);
    const supabase = createClient();

    try {
      const { data: itemAtual, error: fetchErr } = await supabase
        .from('estoque_itens')
        .select('quantidade')
        .eq('id', form.item_id)
        .single();

      if (fetchErr || !itemAtual) {
        throw new Error('Item de estoque não encontrado.');
      }

      if (form.tipo === 'saida' && itemAtual.quantidade < qtdNum) {
        setToast({
          type: 'danger',
          message: `Saldo insuficiente! Estoque atual disponível: ${itemAtual.quantidade} ${itemSelecionado?.unidade_medida || 'un'}.`,
        });
        setLoading(false);
        return;
      }

      const loteAuto = Date.now();
      const { error: movErr } = await supabase.from('estoque_movimentacoes').insert({
        item_id: form.item_id,
        tipo: form.tipo,
        quantidade: qtdNum,
        fornecedor_id: form.tipo === 'entrada' ? form.fornecedor_id || null : null,
        projeto_id: form.tipo === 'saida' ? form.projeto_id || null : null,
        lote: loteAuto,
        data_movimentacao: form.data_movimentacao,
        validade: form.validade || null,
        observacao: form.observacao.trim() || null,
      });

      if (movErr) throw movErr;

      const novaQuantidade =
        form.tipo === 'entrada' ? itemAtual.quantidade + qtdNum : itemAtual.quantidade - qtdNum;

      const { error: updErr } = await supabase
        .from('estoque_itens')
        .update({
          quantidade: novaQuantidade,
          updated_at: new Date().toISOString(),
        })
        .eq('id', form.item_id);

      if (updErr) throw updErr;

      setToast({
        type: 'success',
        message: `Movimentação de ${form.tipo === 'entrada' ? 'ENTRADA' : 'SAÍDA'} registrada! Lote #${loteAuto}`,
      });
      setTimeout(() => {
        router.push('/dashboard/estoque');
      }, 700);
    } catch (err: any) {
      console.error('Erro ao registrar movimentação:', err);
      setToast({
        type: 'danger',
        message: 'Erro ao registrar movimentação: ' + (err?.message || 'falha inesperada.'),
      });
      setLoading(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col min-w-0">
      <Topbar />

      <main className="p-4 sm:p-6 lg:p-8 w-full max-w-7xl mx-auto space-y-6 flex-1 overflow-y-auto">
        <PageHeader
          title="Lançar Movimentação de Estoque"
          description="Registre abastecimento de lote (Entrada) ou consumo de materiais por projetos (Saída)"
          icon={<Layers className="w-6 h-6" />}
          badge={
            <Badge variant={form.tipo === 'entrada' ? 'success' : 'primary'}>
              {form.tipo === 'entrada' ? 'Entrada de Lote' : 'Saída para Projeto'}
            </Badge>
          }
          action={
            <Link href="/dashboard/estoque">
              <Button variant="secondary" size="sm" icon={<ArrowLeft className="w-4 h-4" />} className="min-h-[44px]">
                Voltar para Estoque
              </Button>
            </Link>
          }
        />

        {/* Notificação Toast */}
        {toast && (
          <div
            className={`p-4 rounded-xl text-xs sm:text-sm font-medium border shadow-xs flex items-center justify-between gap-3 animate-in fade-in slide-in-from-top-2 duration-200 ${
              toast.type === 'success'
                ? 'bg-[var(--color-success-soft)] text-[var(--color-success)] border-[var(--color-success)]/20'
                : toast.type === 'warning'
                ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20'
                : 'bg-[var(--color-danger-soft)] text-[var(--color-danger)] border-[var(--color-danger)]/20'
            }`}
          >
            <div className="flex items-center gap-2">
              {toast.type === 'success' ? (
                <CheckCircle2 className="w-5 h-5 shrink-0" />
              ) : (
                <AlertTriangle className="w-5 h-5 shrink-0" />
              )}
              <span>{toast.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="p-2 rounded-lg hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer min-h-[36px] min-w-[36px] flex items-center justify-center"
              title="Fechar notificação"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Master-Detail Bento Grid: 1/3 Simulação de Saldo + 2/3 Formulário */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          {/* COLUNA LATERAL (1/3): Simulação de Saldo em Tempo Real */}
          <div className="space-y-4 lg:sticky lg:top-6">
            <Card className="p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] uppercase font-bold text-[var(--text-muted)] tracking-wider">
                  Simulação de Saldo
                </span>
                <Badge variant={form.tipo === 'entrada' ? 'success' : 'danger'}>
                  {form.tipo === 'entrada' ? 'Entrada (+)' : 'Saída (-)'}
                </Badge>
              </div>

              {itemSelecionado ? (
                <div className="space-y-3">
                  <div className="p-4 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] space-y-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-[var(--color-primary-soft)] text-[var(--color-primary)] flex items-center justify-center shrink-0">
                        <Package className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <p className="font-semibold text-sm text-[var(--text-primary)] truncate">
                          {itemSelecionado.nome}
                        </p>
                        <p className="text-[11px] text-[var(--text-muted)] truncate">
                          {itemSelecionado.categoria}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[var(--border-default)] text-xs">
                      <div>
                        <span className="text-[10px] uppercase font-bold text-[var(--text-muted)] block">
                          Saldo Atual
                        </span>
                        <span className="font-bold text-base text-[var(--text-primary)]">
                          {saldoAtual} {itemSelecionado.unidade_medida || 'un'}
                        </span>
                      </div>

                      <div>
                        <span className="text-[10px] uppercase font-bold text-[var(--text-muted)] block">
                          Novo Saldo
                        </span>
                        <span
                          className={`font-bold text-base ${
                            saldoInsuficiente
                              ? 'text-[var(--color-danger)]'
                              : form.tipo === 'entrada'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-[var(--color-primary)]'
                          }`}
                        >
                          {saldoProjetado} {itemSelecionado.unidade_medida || 'un'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {saldoInsuficiente && (
                    <div className="p-3.5 rounded-xl bg-[var(--color-danger-soft)] border border-[var(--color-danger)]/20 text-xs text-[var(--color-danger)] flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>
                        Saldo insuficiente para retirar {qtdNum} {itemSelecionado.unidade_medida || 'un'}. Disponível no momento: <strong>{saldoAtual}</strong>.
                      </span>
                    </div>
                  )}

                  {ficaraBaixo && (
                    <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-700 dark:text-amber-300 flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>
                        O saldo projetado ({saldoProjetado}) ficará igual ou abaixo do mínimo configurado ({itemSelecionado.quantidade_minima || 10}).
                      </span>
                    </div>
                  )}
                </div>
              ) : (
                <div className="p-4 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] text-xs text-[var(--text-muted)] text-center space-y-1">
                  <Package className="w-6 h-6 mx-auto opacity-60" />
                  <p>Selecione um produto ao lado para visualizar o saldo atual e simular o impacto do lote.</p>
                </div>
              )}

              <div className="p-3.5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] space-y-1.5 text-xs">
                <div className="flex items-center gap-2 text-[var(--text-secondary)]">
                  <Calendar className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                  <span>Data: {formatDateBR(form.data_movimentacao)}</span>
                </div>
                {form.tipo === 'entrada' ? (
                  <div className="flex items-center gap-2 text-[var(--text-secondary)]">
                    <Building2 className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                    <span className="truncate">
                      Origem: {fornecedorSelecionado ? fornecedorSelecionado.nome : 'Entrada Direta / Doação'}
                    </span>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 text-[var(--text-secondary)]">
                    <FolderKanban className="w-3.5 h-3.5 text-[var(--color-primary)] shrink-0" />
                    <span className="truncate">
                      Destino: {projetoSelecionado ? projetoSelecionado.nome : 'Consumo Geral Institucional'}
                    </span>
                  </div>
                )}
              </div>
            </Card>
          </div>

          {/* COLUNA PRINCIPAL (2/3): Formulário */}
          <div className="lg:col-span-2">
            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Card 1: Alternador Entrada vs Saída */}
              <Card className="p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[var(--color-primary-soft)] text-[var(--color-primary)] flex items-center justify-center shrink-0">
                    <Layers className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-display font-bold text-base text-[var(--text-primary)]">
                      Tipo de Movimentação
                    </h3>
                    <p className="text-xs text-[var(--text-muted)] mt-0.5">
                      Entrada de lote ou saída para uso em projeto
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 bg-[var(--bg-secondary)] p-1.5 rounded-xl border border-[var(--border-default)] w-full sm:w-auto">
                  <Button
                    type="button"
                    size="sm"
                    variant={form.tipo === 'entrada' ? 'primary' : 'ghost'}
                    icon={<ArrowDownRight className="w-4 h-4" />}
                    onClick={() => setForm({ ...form, tipo: 'entrada' })}
                    className="flex-1 sm:flex-initial min-h-[44px]"
                  >
                    Entrada
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={form.tipo === 'saida' ? 'primary' : 'ghost'}
                    icon={<ArrowUpRight className="w-4 h-4" />}
                    onClick={() => setForm({ ...form, tipo: 'saida' })}
                    className="flex-1 sm:flex-initial min-h-[44px]"
                  >
                    Saída
                  </Button>
                </div>
              </Card>

              {/* Card 2: Detalhes do Lançamento */}
              <Card className="p-5 sm:p-6 space-y-5">
                <h3 className="font-display font-bold text-base text-[var(--text-primary)] border-b border-[var(--border-default)] pb-3">
                  {form.tipo === 'entrada' ? 'Dados da Entrada de Lote' : 'Dados da Saída de Estoque'}
                </h3>

                <div className="space-y-4">
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1.5 flex-wrap">
                      <div className="flex items-center gap-1">
                        <label className="text-xs font-semibold text-[var(--text-primary)]">
                          Selecione o Produto no Almoxarifado *
                        </label>
                        <FieldInfo text="Selecione o item cadastrado no catálogo que terá seu saldo alterado." />
                      </div>
                      <Link
                        href="/dashboard/estoque/item/novo"
                        className="text-xs font-semibold text-[var(--color-primary)] hover:underline inline-flex items-center gap-1"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Cadastrar novo item
                      </Link>
                    </div>
                    <Select
                      value={form.item_id}
                      onChange={(e) => setForm({ ...form, item_id: e.target.value })}
                      disabled={loadingAux}
                      options={[
                        {
                          label: loadingAux ? 'Carregando produtos...' : 'Selecione o produto...',
                          value: '',
                        },
                        ...itensOptions.map((i) => ({
                          label: `${i.nome} (Saldo: ${i.quantidade} ${i.unidade_medida || 'un'})`,
                          value: i.id,
                        })),
                      ]}
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs font-semibold text-[var(--text-primary)] block mb-1.5">
                        Quantidade a {form.tipo === 'entrada' ? 'Adicionar' : 'Retirar'} *
                      </label>
                      <Input
                        type="number"
                        value={form.quantidade}
                        onChange={(e) => setForm({ ...form, quantidade: e.target.value })}
                        min={1}
                        required
                      />
                    </div>

                    <div>
                      <label className="text-xs font-semibold text-[var(--text-primary)] block mb-1.5">
                        Data da Movimentação
                      </label>
                      <Input
                        type="date"
                        value={form.data_movimentacao}
                        onChange={(e) => setForm({ ...form, data_movimentacao: e.target.value })}
                      />
                    </div>
                  </div>

                  {form.tipo === 'entrada' ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <div className="flex items-center gap-1 mb-1.5">
                          <label className="text-xs font-semibold text-[var(--text-primary)]">
                            Fornecedor / Origem do Material
                          </label>
                          <FieldInfo text="Opcional: fornecedor comercial ou doador de origem." />
                        </div>
                        <Select
                          value={form.fornecedor_id}
                          onChange={(e) => setForm({ ...form, fornecedor_id: e.target.value })}
                          options={[
                            { label: 'Entrada Direta / Doação', value: '' },
                            ...fornecedoresOptions.map((f) => ({ label: f.nome, value: f.id })),
                          ]}
                        />
                      </div>

                      <div>
                        <label className="text-xs font-semibold text-[var(--text-primary)] block mb-1.5">
                          Data de Validade do Lote (Opcional)
                        </label>
                        <Input
                          type="date"
                          value={form.validade}
                          onChange={(e) => setForm({ ...form, validade: e.target.value })}
                        />
                      </div>
                    </div>
                  ) : (
                    <div>
                      <div className="flex items-center gap-1 mb-1.5">
                        <label className="text-xs font-semibold text-[var(--text-primary)]">
                          Destinar ao Projeto Social
                        </label>
                        <FieldInfo text="Selecione qual projeto social está recebendo este lote do estoque." />
                      </div>
                      <Select
                        value={form.projeto_id}
                        onChange={(e) => setForm({ ...form, projeto_id: e.target.value })}
                        options={[
                          { label: 'Consumo Geral Institucional', value: '' },
                          ...projetosOptions.map((p) => ({ label: p.nome, value: p.id })),
                        ]}
                      />
                    </div>
                  )}

                  <div>
                    <label className="text-xs font-semibold text-[var(--text-primary)] block mb-1.5">
                      Observações e Justificativa
                    </label>
                    <textarea
                      className="w-full rounded-xl border border-[var(--border-default)] bg-[var(--bg-secondary)] p-3.5 text-base sm:text-sm focus:border-[var(--color-primary)] focus:outline-none min-h-[96px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] transition-colors"
                      placeholder="Motivo da saída, nota fiscal de entrada ou detalhes adicionais..."
                      value={form.observacao}
                      onChange={(e) => setForm({ ...form, observacao: e.target.value })}
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-3 pt-4 border-t border-[var(--border-default)]">
                  <Link href="/dashboard/estoque">
                    <Button type="button" variant="secondary" className="min-h-[44px]">
                      Cancelar
                    </Button>
                  </Link>
                  <Button
                    type="submit"
                    variant="primary"
                    disabled={loading || saldoInsuficiente}
                    icon={loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                    className="min-h-[44px]"
                  >
                    {loading ? 'Registrando...' : 'Confirmar Movimentação'}
                  </Button>
                </div>
              </Card>
            </form>
          </div>
        </div>
      </main>
    </div>
  );
}

export default function NovaMovimentacaoEstoquePage() {
  return (
    <Suspense
      fallback={
        <div className="flex-1 flex flex-col min-w-0">
          <Topbar />
          <div className="flex-1 flex items-center justify-center p-12 text-sm text-[var(--text-muted)] gap-2">
            <Loader2 className="w-5 h-5 animate-spin text-[var(--color-primary)]" />
            <span>Carregando formulário de movimentação...</span>
          </div>
        </div>
      }
    >
      <NovaMovimentacaoContent />
    </Suspense>
  );
}
