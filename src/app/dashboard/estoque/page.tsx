'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { Topbar } from '@/components/layout/Topbar';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { FieldInfo } from '@/components/ui/FieldInfo';
import { DetailPanel } from '@/components/ui/DetailPanel';
import { Modal } from '@/components/ui/Modal';
import { createClient } from '@/lib/supabase/client';
import { EstoqueTable, type EstoqueItem } from '@/components/dashboard/estoque/EstoqueTable';
import { MovimentacoesTable, type MovimentacaoEstoque } from '@/components/dashboard/estoque/MovimentacoesTable';
import {
  Package,
  Plus,
  Search,
  AlertTriangle,
  ArrowDownRight,
  Truck,
  ClipboardList,
  Layers,
  CheckCircle2,
  X,
  RefreshCw,
  Trash2,
  Loader2,
  MapPin,
  Save,
  Edit3,
} from 'lucide-react';

interface RequisicaoMaterial {
  id: string;
  projeto_id: string;
  item_nome: string;
  categoria: string | null;
  quantidade_solicitada: number;
  quantidade_liberada: number;
  valor_unitario: number | null;
  status: string;
  estoque_item_id: string | null;
  observacao_estoque: string | null;
  created_at: string;
  projetos_sociais?: {
    id: string;
    nome: string;
    cor_identificacao: string | null;
  } | null;
}

const REQUISICAO_STATUS_META: Record<
  string,
  { label: string; variant: 'warning' | 'primary' | 'success' | 'danger' | 'neutral' }
> = {
  pendente: { label: 'Pendente', variant: 'warning' },
  parcial: { label: 'Parcial', variant: 'primary' },
  liberado: { label: 'Liberado', variant: 'success' },
  recusado: { label: 'Recusado', variant: 'danger' },
};

export default function GestaoEstoquePage() {
  const [activeTab, setActiveTab] = useState<'itens' | 'movimentacoes' | 'requisicoes'>('itens');
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const [itens, setItens] = useState<EstoqueItem[]>([]);
  const [movimentacoes, setMovimentacoes] = useState<MovimentacaoEstoque[]>([]);
  const [requisicoes, setRequisicoes] = useState<RequisicaoMaterial[]>([]);

  // Filtros Aba Itens
  const [searchItens, setSearchItens] = useState('');
  const [selectedCategoria, setSelectedCategoria] = useState('todas');
  const [onlyEstoqueBaixo, setOnlyEstoqueBaixo] = useState(false);

  // Filtros Aba Movimentações
  const [searchMov, setSearchMov] = useState('');
  const [filterTipoMov, setFilterTipoMov] = useState('todos');

  // Filtros Aba Requisições
  const [searchReq, setSearchReq] = useState('');
  const [filterStatusReq, setFilterStatusReq] = useState('todos');

  // DetailPanel Item
  const [selectedItem, setSelectedItem] = useState<EstoqueItem | null>(null);

  // Modal de Exclusão de Item
  const [itemToDelete, setItemToDelete] = useState<EstoqueItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Modal de Atendimento de Requisição
  const [reqToEdit, setReqToEdit] = useState<RequisicaoMaterial | null>(null);
  const [savingReq, setSavingReq] = useState(false);
  const [reqForm, setReqForm] = useState({
    status: 'pendente',
    quantidade_liberada: '0',
    estoque_item_id: '',
    observacao_estoque: '',
  });

  // Notificação Toast
  const [toast, setToast] = useState<{ type: 'success' | 'danger'; message: string } | null>(null);

  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => setToast(null), 4000);
      return () => clearTimeout(timer);
    }
  }, [toast]);

  useEffect(() => {
    fetchDados();
  }, []);

  async function fetchDados() {
    try {
      setLoading(true);
      setFetchError(null);
      const supabase = createClient();

      // Execução paralela em lote
      const [
        { data: itensData, error: itensErr },
        { data: movData, error: movErr },
        { data: reqData, error: reqErr },
      ] = await Promise.all([
        supabase.from('estoque_itens').select('*').order('nome', { ascending: true }),
        supabase
          .from('estoque_movimentacoes')
          .select(
            '*, estoque_itens (nome, categoria, unidade_medida), fornecedores (nome), projetos_sociais (nome)'
          )
          .order('data_movimentacao', { ascending: false }),
        supabase
          .from('requisicoes_material')
          .select('*, projetos_sociais (id, nome, cor_identificacao)')
          .order('created_at', { ascending: false }),
      ]);

      if (itensErr) throw itensErr;
      if (movErr) throw movErr;
      if (reqErr) throw reqErr;

      setItens(itensData || []);
      setMovimentacoes(movData || []);
      setRequisicoes(reqData || []);
    } catch (err: any) {
      console.error('Erro ao buscar dados do estoque:', err);
      const msg = err?.message || 'Não foi possível carregar os dados do almoxarifado.';
      setFetchError(msg);
      setToast({ type: 'danger', message: msg });
    } finally {
      setLoading(false);
    }
  }

  const categoriasUnicas = useMemo(
    () => Array.from(new Set(itens.map((i) => i.categoria).filter(Boolean))),
    [itens]
  );

  // Filtragem de Itens
  const itensFiltrados = useMemo(() => {
    const q = searchItens.toLowerCase().trim();
    return itens.filter((i) => {
      const matchesSearch =
        !q ||
        i.nome.toLowerCase().includes(q) ||
        (i.categoria && i.categoria.toLowerCase().includes(q)) ||
        (i.localizacao && i.localizacao.toLowerCase().includes(q));

      const matchesCategoria = selectedCategoria === 'todas' || i.categoria === selectedCategoria;
      const isBaixo = i.quantidade <= (i.quantidade_minima || 10);
      const matchesBaixo = !onlyEstoqueBaixo || isBaixo;

      return matchesSearch && matchesCategoria && matchesBaixo;
    });
  }, [itens, searchItens, selectedCategoria, onlyEstoqueBaixo]);

  // Filtragem de Movimentações
  const movimentacoesFiltradas = useMemo(() => {
    const q = searchMov.toLowerCase().trim();
    return movimentacoes.filter((m) => {
      const matchesSearch =
        !q ||
        m.estoque_itens?.nome?.toLowerCase().includes(q) ||
        m.fornecedores?.nome?.toLowerCase().includes(q) ||
        m.projetos_sociais?.nome?.toLowerCase().includes(q) ||
        String(m.lote).includes(q);

      const matchesTipo = filterTipoMov === 'todos' || m.tipo === filterTipoMov;
      return matchesSearch && matchesTipo;
    });
  }, [movimentacoes, searchMov, filterTipoMov]);

  // Filtragem de Requisições
  const requisicoesFiltradas = useMemo(() => {
    const q = searchReq.toLowerCase().trim();
    return requisicoes.filter((r) => {
      const matchesSearch =
        !q ||
        r.item_nome.toLowerCase().includes(q) ||
        r.projetos_sociais?.nome?.toLowerCase().includes(q) ||
        (r.categoria && r.categoria.toLowerCase().includes(q));

      const matchesStatus = filterStatusReq === 'todos' || r.status === filterStatusReq;
      return matchesSearch && matchesStatus;
    });
  }, [requisicoes, searchReq, filterStatusReq]);

  // KPIs Bento Reativos
  const totalEstoqueBaixoFiltrado = useMemo(
    () => itensFiltrados.filter((i) => i.quantidade <= (i.quantidade_minima || 10)).length,
    [itensFiltrados]
  );

  const requisicoesPendentesFiltradas = useMemo(
    () => requisicoesFiltradas.filter((r) => r.status === 'pendente').length,
    [requisicoesFiltradas]
  );

  const handleOpenReqModal = (req: RequisicaoMaterial) => {
    setReqToEdit(req);
    setReqForm({
      status: req.status || 'pendente',
      quantidade_liberada: String(req.quantidade_liberada ?? 0),
      estoque_item_id: req.estoque_item_id || '',
      observacao_estoque: req.observacao_estoque || '',
    });
  };

  const handleSaveRequisicao = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reqToEdit) return;
    setSavingReq(true);

    try {
      const supabase = createClient();
      const { error } = await supabase
        .from('requisicoes_material')
        .update({
          status: reqForm.status,
          quantidade_liberada: parseInt(reqForm.quantidade_liberada || '0', 10) || 0,
          estoque_item_id: reqForm.estoque_item_id || null,
          observacao_estoque: reqForm.observacao_estoque || null,
        })
        .eq('id', reqToEdit.id);

      if (error) throw error;

      setToast({
        type: 'success',
        message: `Requisição de "${reqToEdit.item_nome}" atualizada com sucesso!`,
      });
      setReqToEdit(null);
      await fetchDados();
    } catch (err: any) {
      console.error('Erro ao atualizar requisição:', err);
      setToast({
        type: 'danger',
        message: 'Erro ao atualizar requisição: ' + (err?.message || 'falha inesperada.'),
      });
    } finally {
      setSavingReq(false);
    }
  };

  const handleConfirmDeleteItem = async () => {
    if (!itemToDelete) return;
    setIsDeleting(true);

    try {
      const supabase = createClient();
      const { error } = await supabase.from('estoque_itens').delete().eq('id', itemToDelete.id);
      if (error) throw error;

      if (selectedItem?.id === itemToDelete.id) {
        setSelectedItem(null);
      }

      setToast({
        type: 'success',
        message: `Item "${itemToDelete.nome}" removido do inventário.`,
      });
      setItemToDelete(null);
      await fetchDados();
    } catch (err: any) {
      console.error('Erro ao excluir item:', err);
      setToast({
        type: 'danger',
        message: 'Não foi possível excluir o item (verifique se há movimentações vinculadas).',
      });
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col min-w-0">
      <Topbar />

      <main className="p-4 sm:p-6 lg:p-8 w-full max-w-7xl mx-auto space-y-6 flex-1 overflow-y-auto">
        <PageHeader
          title="Controle de Estoque & Suprimentos"
          description="Gerencie inventário, entradas e saídas por lote e atendimento às requisições de materiais dos projetos"
          icon={<Package className="w-6 h-6" />}
          badge={<Badge variant="primary">Almoxarifado</Badge>}
          action={
            <div className="flex flex-wrap items-center gap-2">
              <Link href="/dashboard/fornecedores">
                <Button variant="secondary" icon={<Truck className="w-4 h-4" />} className="min-h-[44px]">
                  Fornecedores
                </Button>
              </Link>
              <Link href="/dashboard/estoque/item/novo">
                <Button variant="secondary" icon={<Plus className="w-4 h-4" />} className="min-h-[44px]">
                  Novo Item
                </Button>
              </Link>
              <Link href="/dashboard/estoque/movimentacao/nova">
                <Button variant="primary" icon={<Layers className="w-4 h-4" />} className="min-h-[44px]">
                  Registrar Movimentação
                </Button>
              </Link>
            </div>
          }
        />

        {/* Notificação Toast */}
        {toast && (
          <div
            className={`p-4 rounded-xl text-xs sm:text-sm font-medium border shadow-xs flex items-center justify-between gap-3 animate-in fade-in slide-in-from-top-2 duration-200 ${
              toast.type === 'success'
                ? 'bg-[var(--color-success-soft)] text-[var(--color-success)] border-[var(--color-success)]/20'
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

        {/* Erro de Carregamento com Retry */}
        {fetchError && (
          <div className="p-4 rounded-2xl bg-[var(--color-danger-soft)] border border-[var(--color-danger)]/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs sm:text-sm text-[var(--color-danger)] font-medium">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <span>{fetchError}</span>
            </div>
            <Button
              size="sm"
              variant="secondary"
              onClick={fetchDados}
              icon={<RefreshCw className="w-4 h-4" />}
              className="min-h-[44px]"
            >
              Tentar novamente
            </Button>
          </div>
        )}

        {/* KPI Cards Bento Reativos */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-5 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-elevated)] shadow-[var(--shadow-card)] flex items-center justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <span className="text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1">
                Itens em Inventário
                <FieldInfo text="Quantidade de itens diferentes cadastrados no almoxarifado conforme filtros ativos." />
              </span>
              <p className="font-display text-2xl font-bold text-[var(--text-primary)]">
                {itensFiltrados.length}
              </p>
              <p className="text-[11px] text-[var(--text-muted)]">
                {categoriasUnicas.length}{' '}
                {categoriasUnicas.length === 1 ? 'categoria ativa' : 'categorias ativas'}
              </p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-[var(--color-primary-soft)] text-[var(--color-primary)] flex items-center justify-center shrink-0">
              <Package className="w-5 h-5" />
            </div>
          </div>

          <div className="p-5 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-elevated)] shadow-[var(--shadow-card)] flex items-center justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <span className="text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1">
                Alertas de Estoque Baixo
                <FieldInfo text="Itens cujo saldo atual está igual ou abaixo do mínimo configurado." />
              </span>
              <p className="font-display text-2xl font-bold text-amber-600 dark:text-amber-400">
                {totalEstoqueBaixoFiltrado}
              </p>
              <p className="text-[11px] text-[var(--text-muted)]">Necessitam reposição</p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
          </div>

          <div className="p-5 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-elevated)] shadow-[var(--shadow-card)] flex items-center justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <span className="text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1">
                Requisições de Projetos
                <FieldInfo text="Solicitações de materiais enviadas pelos planos de trabalho dos projetos sociais." />
              </span>
              <p className="font-display text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                {requisicoesPendentesFiltradas}
              </p>
              <p className="text-[11px] text-[var(--text-muted)]">
                pendentes de {requisicoesFiltradas.length} totais
              </p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <ClipboardList className="w-5 h-5" />
            </div>
          </div>
        </div>

        {/* Abas em Carrossel Tátil Horizontal */}
        <div className="flex items-center gap-2 border-b border-[var(--border-default)] overflow-x-auto scrollbar-none touch-pan-x">
          <button
            type="button"
            onClick={() => setActiveTab('itens')}
            className={`px-4 py-2.5 text-xs sm:text-sm font-semibold border-b-2 transition-all flex items-center gap-2 whitespace-nowrap shrink-0 min-h-[44px] cursor-pointer ${
              activeTab === 'itens'
                ? 'border-[var(--color-primary)] text-[var(--color-primary)]'
                : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Package className="w-4 h-4 shrink-0" />
            Saldo de Itens ({itensFiltrados.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('movimentacoes')}
            className={`px-4 py-2.5 text-xs sm:text-sm font-semibold border-b-2 transition-all flex items-center gap-2 whitespace-nowrap shrink-0 min-h-[44px] cursor-pointer ${
              activeTab === 'movimentacoes'
                ? 'border-[var(--color-primary)] text-[var(--color-primary)]'
                : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            <ArrowDownRight className="w-4 h-4 shrink-0" />
            Movimentações & Lotes ({movimentacoesFiltradas.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('requisicoes')}
            className={`px-4 py-2.5 text-xs sm:text-sm font-semibold border-b-2 transition-all flex items-center gap-2 whitespace-nowrap shrink-0 min-h-[44px] cursor-pointer ${
              activeTab === 'requisicoes'
                ? 'border-[var(--color-primary)] text-[var(--color-primary)]'
                : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            <ClipboardList className="w-4 h-4 shrink-0" />
            Requisições de Projetos ({requisicoesFiltradas.length})
          </button>
        </div>

        {/* ABA 1: SALDO DE ITENS */}
        {activeTab === 'itens' && (
          <div className="space-y-4">
            <Card className="p-4">
              <div className="flex flex-col md:flex-row gap-3 justify-between items-stretch md:items-center">
                <div className="w-full md:w-80">
                  <Input
                    icon={<Search className="w-4 h-4" />}
                    placeholder="Buscar por item, categoria ou local..."
                    value={searchItens}
                    onChange={(e) => setSearchItens(e.target.value)}
                  />
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full md:w-auto">
                  <Button
                    type="button"
                    size="sm"
                    variant={onlyEstoqueBaixo ? 'primary' : 'secondary'}
                    onClick={() => setOnlyEstoqueBaixo((prev) => !prev)}
                    icon={<AlertTriangle className="w-4 h-4" />}
                    className="min-h-[44px]"
                  >
                    Apenas Estoque Baixo
                  </Button>

                  <div className="w-full sm:w-52">
                    <Select
                      value={selectedCategoria}
                      onChange={(e) => setSelectedCategoria(e.target.value)}
                      options={[
                        { value: 'todas', label: 'Todas as Categorias' },
                        ...categoriasUnicas.map((cat) => ({ value: cat, label: cat })),
                      ]}
                    />
                  </div>
                </div>
              </div>
            </Card>

            <EstoqueTable
              itens={itensFiltrados}
              loading={loading}
              onSelectItem={(item) => setSelectedItem(item)}
              onDeleteItem={(item) => setItemToDelete(item)}
            />
          </div>
        )}

        {/* ABA 2: MOVIMENTAÇÕES & LOTES */}
        {activeTab === 'movimentacoes' && (
          <div className="space-y-4">
            <Card className="p-4">
              <div className="flex flex-col md:flex-row gap-3 justify-between items-stretch md:items-center">
                <div className="w-full md:w-96">
                  <Input
                    icon={<Search className="w-4 h-4" />}
                    placeholder="Buscar por item, lote, fornecedor ou projeto..."
                    value={searchMov}
                    onChange={(e) => setSearchMov(e.target.value)}
                  />
                </div>

                <div className="w-full md:w-52">
                  <Select
                    value={filterTipoMov}
                    onChange={(e) => setFilterTipoMov(e.target.value)}
                    options={[
                      { value: 'todos', label: 'Todas (Entradas e Saídas)' },
                      { value: 'entrada', label: 'Apenas Entradas' },
                      { value: 'saida', label: 'Apenas Saídas' },
                    ]}
                  />
                </div>
              </div>
            </Card>

            <MovimentacoesTable movimentacoes={movimentacoesFiltradas} loading={loading} />
          </div>
        )}

        {/* ABA 3: REQUISIÇÕES DE PROJETOS */}
        {activeTab === 'requisicoes' && (
          <div className="space-y-4">
            <Card className="p-4">
              <div className="flex flex-col md:flex-row gap-3 justify-between items-stretch md:items-center">
                <div className="w-full md:w-96">
                  <Input
                    icon={<Search className="w-4 h-4" />}
                    placeholder="Buscar por material solicitado ou projeto..."
                    value={searchReq}
                    onChange={(e) => setSearchReq(e.target.value)}
                  />
                </div>

                <div className="w-full md:w-52">
                  <Select
                    value={filterStatusReq}
                    onChange={(e) => setFilterStatusReq(e.target.value)}
                    options={[
                      { value: 'todos', label: 'Todos os Status' },
                      { value: 'pendente', label: 'Pendente' },
                      { value: 'parcial', label: 'Parcial' },
                      { value: 'liberado', label: 'Liberado' },
                      { value: 'recusado', label: 'Recusado' },
                    ]}
                  />
                </div>
              </div>
            </Card>

            {loading ? (
              <div className="p-12 text-center text-sm text-[var(--text-muted)] flex flex-col items-center justify-center gap-2 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-elevated)]">
                <Loader2 className="w-6 h-6 animate-spin text-[var(--color-primary)]" />
                <span>Carregando requisições dos projetos...</span>
              </div>
            ) : requisicoesFiltradas.length === 0 ? (
              <div className="p-12 text-center rounded-2xl border border-[var(--border-default)] bg-[var(--bg-elevated)] space-y-2">
                <div className="w-12 h-12 rounded-xl bg-[var(--bg-secondary)] text-[var(--text-muted)] flex items-center justify-center mx-auto">
                  <ClipboardList className="w-6 h-6" />
                </div>
                <p className="text-sm font-semibold text-[var(--text-primary)]">
                  Nenhuma requisição encontrada
                </p>
                <p className="text-xs text-[var(--text-muted)] max-w-md mx-auto">
                  As solicitações de materiais cadastradas nos planos de trabalho dos projetos sociais aparecerão aqui.
                </p>
              </div>
            ) : (
              <>
                {/* Desktop / Tablet: Tabela */}
                <div className="hidden md:block">
                  <Card className="overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm text-[var(--text-primary)]">
                        <thead className="bg-[var(--bg-secondary)] border-b border-[var(--border-default)] text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                          <tr>
                            <th className="p-4">Projeto Social</th>
                            <th className="p-4">Item Solicitado</th>
                            <th className="p-4">Solicitado / Liberado</th>
                            <th className="p-4">Status</th>
                            <th className="p-4 text-right">Ações</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--border-default)]">
                          {requisicoesFiltradas.map((req) => {
                            const meta = REQUISICAO_STATUS_META[req.status] || {
                              label: req.status,
                              variant: 'neutral' as const,
                            };

                            return (
                              <tr
                                key={req.id}
                                onClick={() => handleOpenReqModal(req)}
                                className="hover:bg-[var(--bg-secondary)]/50 transition-colors cursor-pointer"
                              >
                                <td className="p-4 font-semibold text-[var(--text-primary)]">
                                  {req.projetos_sociais?.nome || 'Projeto Geral'}
                                </td>
                                <td className="p-4">
                                  <p className="font-medium text-[var(--text-primary)]">{req.item_nome}</p>
                                  {req.categoria && (
                                    <p className="text-xs text-[var(--text-muted)]">{req.categoria}</p>
                                  )}
                                </td>
                                <td className="p-4 font-bold text-[var(--text-primary)]">
                                  {req.quantidade_solicitada} /{' '}
                                  <span className="text-emerald-600 dark:text-emerald-400">
                                    {req.quantidade_liberada || 0}
                                  </span>
                                </td>
                                <td className="p-4">
                                  <Badge variant={meta.variant}>{meta.label}</Badge>
                                </td>
                                <td className="p-4 text-right" onClick={(e) => e.stopPropagation()}>
                                  <Button
                                    size="sm"
                                    variant="secondary"
                                    icon={<Edit3 className="w-3.5 h-3.5" />}
                                    onClick={() => handleOpenReqModal(req)}
                                  >
                                    Atender
                                  </Button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </Card>
                </div>

                {/* Mobile: Cartões Bento Móveis Táteis */}
                <div className="md:hidden space-y-3">
                  {requisicoesFiltradas.map((req) => {
                    const meta = REQUISICAO_STATUS_META[req.status] || {
                      label: req.status,
                      variant: 'neutral' as const,
                    };

                    return (
                      <div
                        key={req.id}
                        onClick={() => handleOpenReqModal(req)}
                        className="p-4 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-default)] shadow-[var(--shadow-card)] space-y-3 active:scale-[0.99] transition-all cursor-pointer"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-semibold text-sm text-[var(--text-primary)] truncate">
                              {req.item_nome}
                            </p>
                            <p className="text-xs text-[var(--color-primary)] font-medium truncate">
                              {req.projetos_sociais?.nome || 'Projeto Geral'}
                            </p>
                          </div>
                          <Badge variant={meta.variant}>{meta.label}</Badge>
                        </div>

                        <div className="grid grid-cols-2 gap-2 text-xs">
                          <div className="p-2.5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)]">
                            <span className="text-[10px] uppercase font-bold text-[var(--text-muted)] block">
                              Solicitado / Liberado
                            </span>
                            <p className="font-bold text-sm text-[var(--text-primary)]">
                              {req.quantidade_solicitada} /{' '}
                              <span className="text-emerald-600 dark:text-emerald-400">
                                {req.quantidade_liberada || 0}
                              </span>
                            </p>
                          </div>

                          <div className="p-2.5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)]">
                            <span className="text-[10px] uppercase font-bold text-[var(--text-muted)] block">
                              Categoria
                            </span>
                            <p className="font-semibold text-xs text-[var(--text-primary)] truncate">
                              {req.categoria || 'Geral'}
                            </p>
                          </div>
                        </div>

                        <div onClick={(e) => e.stopPropagation()}>
                          <Button
                            size="sm"
                            variant="secondary"
                            className="w-full min-h-[44px]"
                            icon={<Edit3 className="w-4 h-4" />}
                            onClick={() => handleOpenReqModal(req)}
                          >
                            Atender Requisição
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        )}
      </main>

      {/* DetailPanel: Detalhes do Item de Estoque */}
      <DetailPanel
        isOpen={!!selectedItem}
        onClose={() => setSelectedItem(null)}
        title="Detalhes do Item de Estoque"
        subtitle={selectedItem?.nome || ''}
      >
        {selectedItem && (
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <Badge variant="neutral">{selectedItem.categoria || 'Geral'}</Badge>
              {selectedItem.quantidade <= (selectedItem.quantidade_minima || 10) ? (
                <Badge variant="warning">Estoque Baixo</Badge>
              ) : (
                <Badge variant="success">Saldo Normal</Badge>
              )}
            </div>

            <div className="p-4 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] space-y-1">
              <span className="text-[10px] uppercase font-bold text-[var(--text-muted)] block">
                Nome do Item
              </span>
              <p className="font-bold text-[var(--text-primary)] text-base">{selectedItem.nome}</p>
              {selectedItem.descricao && (
                <p className="text-xs text-[var(--text-secondary)] pt-1 leading-relaxed">
                  {selectedItem.descricao}
                </p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3.5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] space-y-1">
                <span className="text-[10px] uppercase font-bold text-[var(--text-muted)] block">
                  Saldo Atual
                </span>
                <p className="font-bold text-lg text-[var(--color-primary)]">
                  {selectedItem.quantidade} {selectedItem.unidade_medida || 'un'}
                </p>
                <p className="text-[11px] text-[var(--text-muted)]">
                  Mínimo: {selectedItem.quantidade_minima || 10}
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] space-y-1">
                <span className="text-[10px] uppercase font-bold text-[var(--text-muted)] block">
                  Localização
                </span>
                <p className="font-semibold text-sm text-[var(--text-primary)] flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                  <span>{selectedItem.localizacao || 'Depósito Principal'}</span>
                </p>
              </div>
            </div>

            <div className="space-y-2.5 pt-2">
              <Link
                href={`/dashboard/estoque/movimentacao/nova?item_id=${selectedItem.id}`}
                className="block"
              >
                <Button
                  variant="primary"
                  className="w-full min-h-[44px]"
                  icon={<Layers className="w-4 h-4" />}
                >
                  Movimentar este Item
                </Button>
              </Link>
              <Button
                variant="danger"
                className="w-full min-h-[44px]"
                icon={<Trash2 className="w-4 h-4" />}
                onClick={() => setItemToDelete(selectedItem)}
              >
                Excluir Item do Inventário
              </Button>
            </div>
          </div>
        )}
      </DetailPanel>

      {/* Modal In-App: Atendimento de Requisição de Material */}
      <Modal
        isOpen={!!reqToEdit}
        onClose={() => !savingReq && setReqToEdit(null)}
        title="Atender Requisição de Material"
        subtitle={reqToEdit ? `Projeto: ${reqToEdit.projetos_sociais?.nome || 'Projeto Geral'}` : ''}
        icon={<ClipboardList className="w-5 h-5 text-[var(--color-primary)]" />}
        maxWidth="md"
        footer={
          <div className="flex items-center justify-end gap-3 w-full">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setReqToEdit(null)}
              disabled={savingReq}
              className="min-h-[44px]"
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              form="req-atendimento-form"
              variant="primary"
              disabled={savingReq}
              icon={savingReq ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              className="min-h-[44px]"
            >
              {savingReq ? 'Salvando...' : 'Atualizar Requisição'}
            </Button>
          </div>
        }
      >
        {reqToEdit && (
          <form id="req-atendimento-form" onSubmit={handleSaveRequisicao} className="space-y-4">
            <div className="p-3.5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] space-y-1 text-xs">
              <p className="font-bold text-sm text-[var(--text-primary)]">{reqToEdit.item_nome}</p>
              <p className="text-[var(--text-muted)]">
                Categoria: {reqToEdit.categoria || 'Geral'} • Qtd. Solicitada:{' '}
                <strong className="text-[var(--text-primary)]">{reqToEdit.quantidade_solicitada}</strong>
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Select
                label="Status do Atendimento"
                value={reqForm.status}
                onChange={(e) => setReqForm({ ...reqForm, status: e.target.value })}
                options={[
                  { value: 'pendente', label: 'Pendente' },
                  { value: 'parcial', label: 'Atendido Parcialmente' },
                  { value: 'liberado', label: 'Liberado / Atendido' },
                  { value: 'recusado', label: 'Recusado / Indisponível' },
                ]}
              />

              <Input
                label="Quantidade Liberada"
                type="number"
                min="0"
                value={reqForm.quantidade_liberada}
                onChange={(e) => setReqForm({ ...reqForm, quantidade_liberada: e.target.value })}
              />
            </div>

            <Select
              label="Vincular a Item do Estoque (Opcional)"
              value={reqForm.estoque_item_id}
              onChange={(e) => setReqForm({ ...reqForm, estoque_item_id: e.target.value })}
              options={[
                { value: '', label: 'Nenhum item vinculado' },
                ...itens.map((it) => ({
                  value: it.id,
                  label: `${it.nome} (${it.quantidade} ${it.unidade_medida || 'un'})`,
                })),
              ]}
            />

            <div>
              <label className="text-sm font-medium text-[var(--text-secondary)] block mb-1.5">
                Observações do Almoxarifado
              </label>
              <textarea
                className="w-full rounded-xl border border-[var(--border-default)] bg-[var(--bg-secondary)] p-3.5 text-base sm:text-sm focus:border-[var(--color-primary)] focus:outline-none min-h-[88px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                placeholder="Ex: Entregue ao coordenador em lote único, ou item em cotação..."
                value={reqForm.observacao_estoque}
                onChange={(e) => setReqForm({ ...reqForm, observacao_estoque: e.target.value })}
              />
            </div>
          </form>
        )}
      </Modal>

      {/* Modal In-App: Excluir Item do Inventário */}
      <Modal
        isOpen={!!itemToDelete}
        onClose={() => !isDeleting && setItemToDelete(null)}
        title="Excluir Item do Estoque"
        subtitle="Esta ação removerá o registro do almoxarifado."
        icon={<Trash2 className="w-5 h-5 text-[var(--color-danger)]" />}
        maxWidth="sm"
        footer={
          <div className="flex items-center justify-end gap-3 w-full">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setItemToDelete(null)}
              disabled={isDeleting}
              className="min-h-[44px]"
            >
              Cancelar
            </Button>
            <Button
              type="button"
              variant="danger"
              onClick={handleConfirmDeleteItem}
              disabled={isDeleting}
              icon={isDeleting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
              className="min-h-[44px]"
            >
              {isDeleting ? 'Excluindo...' : 'Confirmar Exclusão'}
            </Button>
          </div>
        }
      >
        {itemToDelete && (
          <div className="space-y-3">
            <div className="p-3.5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] space-y-1">
              <p className="font-semibold text-sm text-[var(--text-primary)]">{itemToDelete.nome}</p>
              <p className="text-xs text-[var(--text-muted)]">
                Saldo atual: {itemToDelete.quantidade} {itemToDelete.unidade_medida || 'un'}
              </p>
            </div>
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              Tem certeza de que deseja remover este item do inventário? Caso possua histórico de movimentações, prefira zerar o saldo com uma saída registrada.
            </p>
          </div>
        )}
      </Modal>
    </div>
  );
}
