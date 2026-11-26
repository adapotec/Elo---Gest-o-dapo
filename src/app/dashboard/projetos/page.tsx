'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { Topbar } from '@/components/layout/Topbar';
import { PageHeader } from '@/components/ui/PageHeader';
import { DataTable, Column } from '@/components/ui/DataTable';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { DetailPanel } from '@/components/ui/DetailPanel';
import { Select } from '@/components/ui/Select';
import { FieldInfo } from '@/components/ui/FieldInfo';
import { Modal } from '@/components/ui/Modal';
import { createClient } from '@/lib/supabase/client';
import {
  Plus,
  Search,
  FolderKanban,
  Users,
  Calendar,
  Edit,
  Trash2,
  BookOpen,
  GraduationCap,
  Heart,
  Sparkles,
  Palette,
  Target,
  Trophy,
  Sun,
  Music,
  Globe,
  Award,
  Shield,
  Smile,
  Briefcase,
  Compass,
  Feather,
  Camera,
  Cpu,
  Pin,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  X,
  Eye,
  ExternalLink,
} from 'lucide-react';

const ICONES_MAP: { [key: string]: any } = {
  FolderKanban,
  BookOpen,
  GraduationCap,
  Heart,
  Sparkles,
  Palette,
  Users,
  Target,
  Trophy,
  Sun,
  Music,
  Globe,
  Award,
  Shield,
  Smile,
  Briefcase,
  Compass,
  Feather,
  Camera,
  Cpu,
};

interface Projeto {
  id: string;
  nome: string;
  descricao: string | null;
  tipo: string;
  data_inicio: string;
  data_fim: string | null;
  status: 'planejado' | 'em_planejamento' | 'ativo' | 'concluido' | 'cancelado';
  cor_identificacao: string;
  icone: string;
  created_at: string;
  updated_at?: string;
  is_pinned?: boolean;
  aceita_vinculo_beneficiarios?: boolean;
  num_beneficiarios_diretos?: number;
  num_beneficiarios_indiretos?: number;
  num_beneficiarios?: number;
  num_acoes?: number;
}

export default function ProjetosPage() {
  const [projetos, setProjetos] = useState<Projeto[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('todos');
  const [sortBy, setSortBy] = useState('recente');
  const [selectedProjeto, setSelectedProjeto] = useState<Projeto | null>(null);

  // Controle do Modal In-App de Exclusão
  const [projetoToDelete, setProjetoToDelete] = useState<Projeto | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Notificações Toast
  const [toast, setToast] = useState<{ type: 'success' | 'danger'; message: string } | null>(null);

  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => setToast(null), 4000);
      return () => clearTimeout(timer);
    }
  }, [toast]);

  const fetchProjetos = async () => {
    setLoading(true);
    try {
      const supabase = createClient();
      let query = supabase
        .from('projetos_sociais')
        .select(
          'id, nome, descricao, tipo, data_inicio, data_fim, status, cor_identificacao, icone, is_pinned, aceita_vinculo_beneficiarios, num_beneficiarios_diretos, num_beneficiarios_indiretos, created_at, updated_at'
        );

      if (statusFilter !== 'todos') {
        query = query.eq('status', statusFilter);
      }

      // Execução em lote paralela para evitar N+1 queries
      const [{ data: projetosData, error: projError }, { data: inscData }, { data: acoesData }] =
        await Promise.all([
          query,
          supabase.from('inscricoes').select('id, projeto_id'),
          supabase.from('acoes_projeto').select('id, projeto_id, data_hora'),
        ]);

      if (projError) throw projError;

      const inscMap: Record<string, number> = {};
      (inscData || []).forEach((item: any) => {
        if (item.projeto_id) {
          inscMap[item.projeto_id] = (inscMap[item.projeto_id] || 0) + 1;
        }
      });

      const acoesMap: Record<string, number> = {};
      (acoesData || []).forEach((item: any) => {
        if (item.projeto_id) {
          acoesMap[item.projeto_id] = (acoesMap[item.projeto_id] || 0) + 1;
        }
      });

      const projetosMapeados: Projeto[] = (projetosData || []).map((p: any) => ({
        ...p,
        is_pinned: Boolean(p.is_pinned),
        num_beneficiarios: inscMap[p.id] || 0,
        num_acoes: acoesMap[p.id] || 0,
      }));

      setProjetos(projetosMapeados);
    } catch (err: any) {
      console.error('Erro ao carregar projetos:', err);
      setToast({ type: 'danger', message: 'Erro ao carregar a lista de projetos sociais.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProjetos();
  }, [statusFilter]);

  const handleTogglePin = async (projetoId: string, newPinned: boolean) => {
    setProjetos((prev) =>
      prev.map((p) => (p.id === projetoId ? { ...p, is_pinned: newPinned } : p))
    );
    if (selectedProjeto?.id === projetoId) {
      setSelectedProjeto((prev) => (prev ? { ...prev, is_pinned: newPinned } : null));
    }

    try {
      const supabase = createClient();
      await supabase
        .from('projetos_sociais')
        .update({ is_pinned: newPinned, updated_at: new Date().toISOString() })
        .eq('id', projetoId);

      setToast({
        type: 'success',
        message: newPinned ? 'Projeto fixado no topo!' : 'Projeto desafixado do topo.',
      });
    } catch (err) {
      console.error('Erro ao alternar fixação do projeto:', err);
      setToast({ type: 'danger', message: 'Falha ao atualizar fixação do projeto.' });
    }
  };

  const handleConfirmDelete = async () => {
    if (!projetoToDelete) return;
    setIsDeleting(true);

    try {
      const supabase = createClient();
      const { error } = await supabase
        .from('projetos_sociais')
        .delete()
        .eq('id', projetoToDelete.id);

      if (error) throw error;

      if (selectedProjeto?.id === projetoToDelete.id) {
        setSelectedProjeto(null);
      }

      setToast({
        type: 'success',
        message: `Projeto "${projetoToDelete.nome}" removido com sucesso.`,
      });

      setProjetoToDelete(null);
      await fetchProjetos();
    } catch (err: any) {
      console.error('Erro ao excluir projeto:', err);
      setToast({ type: 'danger', message: 'Erro ao excluir o projeto social.' });
    } finally {
      setIsDeleting(false);
    }
  };

  // Lista filtrada e ordenada
  const filteredAndSortedProjetos = useMemo(() => {
    return [...projetos]
      .filter((p) => {
        const term = search.toLowerCase().trim();
        if (!term) return true;
        return (
          p.nome.toLowerCase().includes(term) ||
          (p.descricao && p.descricao.toLowerCase().includes(term))
        );
      })
      .sort((a, b) => {
        const aPinned = Boolean(a.is_pinned);
        const bPinned = Boolean(b.is_pinned);
        if (aPinned && !bPinned) return -1;
        if (!aPinned && bPinned) return 1;

        if (sortBy === 'recente') {
          const timeA = new Date(a.updated_at || a.created_at).getTime();
          const timeB = new Date(b.updated_at || b.created_at).getTime();
          return timeB - timeA;
        }
        if (sortBy === 'criacao') {
          const timeA = new Date(a.created_at).getTime();
          const timeB = new Date(b.created_at).getTime();
          return timeB - timeA;
        }
        if (sortBy === 'nome_asc') {
          return a.nome.localeCompare(b.nome, 'pt-BR');
        }
        if (sortBy === 'nome_desc') {
          return b.nome.localeCompare(a.nome, 'pt-BR');
        }
        if (sortBy === 'data_inicio') {
          const timeA = new Date(a.data_inicio).getTime();
          const timeB = new Date(b.data_inicio).getTime();
          return timeB - timeA;
        }
        return 0;
      });
  }, [projetos, search, sortBy]);

  // Indicadores Bento Reativos
  const metrics = useMemo(() => {
    const total = filteredAndSortedProjetos.length;
    const ativos = filteredAndSortedProjetos.filter((p) => p.status === 'ativo').length;

    const beneficiariosAtendidos = filteredAndSortedProjetos.reduce((acc, p) => {
      if (p.aceita_vinculo_beneficiarios) {
        return acc + (p.num_beneficiarios || p.num_beneficiarios_diretos || 0);
      }
      return acc + (p.num_beneficiarios_diretos || 0);
    }, 0);

    const acoesRealizadas = filteredAndSortedProjetos.reduce((acc, p) => {
      return acc + (p.num_acoes || 0);
    }, 0);

    return {
      total,
      ativos,
      beneficiariosAtendidos,
      acoesRealizadas,
    };
  }, [filteredAndSortedProjetos]);

  const columns: Column<Projeto>[] = [
    {
      key: 'nome',
      header: 'Projeto Social',
      render: (item) => {
        const IconComp = ICONES_MAP[item.icone] || FolderKanban;
        return (
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleTogglePin(item.id, !item.is_pinned);
              }}
              title={item.is_pinned ? 'Desafixar do topo' : 'Fixar no topo'}
              className={`p-2 rounded-xl transition-all cursor-pointer shrink-0 min-h-[36px] min-w-[36px] flex items-center justify-center ${
                item.is_pinned
                  ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 hover:bg-amber-500/25'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-secondary)] opacity-40 hover:opacity-100'
              }`}
            >
              <Pin className={`w-4 h-4 ${item.is_pinned ? 'fill-current rotate-45' : ''}`} />
            </button>
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center text-white font-bold text-xs shrink-0 shadow-xs transition-transform hover:scale-105"
              style={{ backgroundColor: item.cor_identificacao || '#F2632D' }}
            >
              <IconComp className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <p className="font-semibold text-sm text-[var(--text-primary)] truncate">{item.nome}</p>
                {item.is_pinned && (
                  <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 shrink-0">
                    Fixado
                  </span>
                )}
              </div>
              <p className="text-xs text-[var(--text-muted)] line-clamp-1 max-w-[280px]">
                {item.descricao || 'Sem descrição cadastrada'}
              </p>
            </div>
          </div>
        );
      },
    },
    {
      key: 'atendimento',
      header: 'Público & Atendimento',
      render: (item) => {
        const isAberto = item.aceita_vinculo_beneficiarios === false;
        return (
          <div className="text-xs space-y-1">
            <div className="flex items-center gap-1.5">
              <Badge variant={isAberto ? 'neutral' : 'primary'}>
                {isAberto ? 'Público Aberto' : 'Matrícula Nominal'}
              </Badge>
            </div>
            <p className="text-[11px] font-semibold text-[var(--text-primary)] flex items-center gap-1">
              <Users className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              {isAberto ? (
                <span>
                  {item.num_beneficiarios_diretos || 0} Atendidos
                  {item.num_beneficiarios_indiretos ? (
                    <span className="text-[var(--text-muted)] font-normal ml-1">
                      (+{item.num_beneficiarios_indiretos} indiretos)
                    </span>
                  ) : null}
                </span>
              ) : (
                <span>{item.num_beneficiarios || 0} Inscritos</span>
              )}
            </p>
          </div>
        );
      },
    },
    {
      key: 'acoes',
      header: 'Ações Cadastradas',
      align: 'center',
      render: (item) => (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold bg-[var(--bg-secondary)] border border-[var(--border-default)] text-[var(--text-primary)]">
          <CheckCircle2 className="w-3.5 h-3.5 text-[var(--color-primary)]" />
          {item.num_acoes || 0} {item.num_acoes === 1 ? 'Ação' : 'Ações'}
        </span>
      ),
    },
    {
      key: 'datas',
      header: 'Período',
      render: (item) => (
        <div className="text-xs">
          <p className="font-medium text-[var(--text-primary)]">
            {new Date(item.data_inicio).toLocaleDateString('pt-BR')}
          </p>
          {item.data_fim && (
            <p className="text-[11px] text-[var(--text-muted)]">
              até {new Date(item.data_fim).toLocaleDateString('pt-BR')}
            </p>
          )}
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (item) => {
        const variants = {
          ativo: 'success',
          em_planejamento: 'primary',
          planejado: 'warning',
          concluido: 'neutral',
          cancelado: 'danger',
        } as const;

        const labels = {
          ativo: 'ATIVO',
          em_planejamento: 'EM PLANEJAMENTO',
          planejado: 'PLANEJADO',
          concluido: 'CONCLUÍDO',
          cancelado: 'CANCELADO',
        } as const;

        return (
          <Badge variant={variants[item.status] || 'neutral'}>
            {labels[item.status] || item.status.toUpperCase()}
          </Badge>
        );
      },
    },
    {
      key: 'actions',
      header: 'Ações',
      align: 'right',
      render: (item) => (
        <div className="flex items-center justify-end gap-2" onClick={(e) => e.stopPropagation()}>
          <Link href={`/dashboard/projetos/${item.id}`}>
            <Button size="sm" variant="ghost" icon={<Edit className="w-3.5 h-3.5" />}>
              Gerenciar
            </Button>
          </Link>
          <Button
            size="sm"
            variant="ghost"
            icon={<Trash2 className="w-3.5 h-3.5 text-[var(--color-danger)]" />}
            onClick={() => setProjetoToDelete(item)}
            title="Excluir projeto"
          >
            <span className="sr-only">Excluir</span>
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="flex-1 flex flex-col min-w-0">
      <Topbar />

      <div className="p-4 sm:p-6 lg:p-8 w-full max-w-7xl mx-auto space-y-6 flex-1 overflow-y-auto">
        {/* PageHeader Oficial */}
        <PageHeader
          title="Projetos Sociais"
          description="Gestão do Plano de Trabalho e Ciclo de Vida em 4 Etapas do Instituto Ádapo"
          icon={<FolderKanban className="w-6 h-6" />}
          badge={
            <Badge variant="primary">
              Ciclo de 4 Etapas
            </Badge>
          }
          action={
            <Link href="/dashboard/projetos/novo">
              <Button icon={<Plus className="w-4 h-4" />} className="min-h-[44px]">
                Novo Projeto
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
              className="p-1 rounded-lg hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer"
              title="Fechar notificação"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Cards Bento Reativos aos Filtros */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-5 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-elevated)] shadow-[var(--shadow-card)] flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1">
                Total de Projetos
                <FieldInfo text="Quantidade de projetos sociais de acordo com os filtros selecionados." />
              </span>
              <p className="font-display text-2xl font-bold text-[var(--text-primary)]">
                {metrics.total}
              </p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-[var(--color-primary-soft)] text-[var(--color-primary)] flex items-center justify-center">
              <FolderKanban className="w-5 h-5" />
            </div>
          </div>

          <div className="p-5 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-elevated)] shadow-[var(--shadow-card)] flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1">
                Projetos Ativos
                <FieldInfo text="Projetos em execução neste momento." />
              </span>
              <p className="font-display text-2xl font-bold text-[var(--color-success)]">
                {metrics.ativos}
              </p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-[var(--color-success-soft)] text-[var(--color-success)] flex items-center justify-center">
              <Sparkles className="w-5 h-5" />
            </div>
          </div>

          <div className="p-5 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-elevated)] shadow-[var(--shadow-card)] flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1">
                Beneficiários Atendidos
                <FieldInfo text="Crianças e jovens atendidos pelos projetos filtrados (matrículas nominais + público aberto)." />
              </span>
              <p className="font-display text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                {metrics.beneficiariosAtendidos}
              </p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <Users className="w-5 h-5" />
            </div>
          </div>

          <div className="p-5 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-elevated)] shadow-[var(--shadow-card)] flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1">
                Ações Realizadas
                <FieldInfo text="Total de oficinas, encontros e ações cadastradas nos projetos filtrados." />
              </span>
              <p className="font-display text-2xl font-bold text-[var(--color-primary)]">
                {metrics.acoesRealizadas}
              </p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-[var(--color-primary-soft)] text-[var(--color-primary)] flex items-center justify-center">
              <CheckCircle2 className="w-5 h-5" />
            </div>
          </div>
        </div>

        {/* Barra de Filtros e Busca com Prevenção de Auto-zoom no iOS */}
        <div className="flex flex-col md:flex-row items-center justify-between gap-4 p-4 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-default)] shadow-[var(--shadow-card)]">
          <div className="relative w-full md:w-80">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="text"
              placeholder="Buscar por nome ou descrição..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-3.5 py-2.5 rounded-xl text-base sm:text-sm bg-[var(--bg-secondary)] text-[var(--text-primary)] border border-[var(--border-default)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--color-primary)] transition-colors"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
            <div className="w-full sm:w-auto">
              <Select
                options={[
                  { value: 'recente', label: 'Última Movimentação' },
                  { value: 'criacao', label: 'Data de Criação' },
                  { value: 'nome_asc', label: 'Nome (A-Z)' },
                  { value: 'nome_desc', label: 'Nome (Z-A)' },
                  { value: 'data_inicio', label: 'Data de Início' },
                ]}
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
              />
            </div>

            <div className="w-full sm:w-auto">
              <Select
                options={[
                  { value: 'todos', label: 'Todos os Status' },
                  { value: 'ativo', label: 'Ativo' },
                  { value: 'em_planejamento', label: 'Em Planejamento' },
                  { value: 'planejado', label: 'Planejado' },
                  { value: 'concluido', label: 'Concluído' },
                  { value: 'cancelado', label: 'Cancelado' },
                ]}
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              />
            </div>
          </div>
        </div>

        {/* Visualização de Dados */}
        {loading ? (
          <div className="p-12 text-center text-sm text-[var(--text-muted)] flex flex-col items-center justify-center gap-2">
            <Loader2 className="w-6 h-6 animate-spin text-[var(--color-primary)]" />
            <span>Carregando projetos sociais...</span>
          </div>
        ) : filteredAndSortedProjetos.length === 0 ? (
          <div className="p-12 text-center rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-default)] space-y-3">
            <div className="w-12 h-12 rounded-xl bg-[var(--bg-secondary)] text-[var(--text-muted)] flex items-center justify-center mx-auto">
              <FolderKanban className="w-6 h-6" />
            </div>
            <p className="text-sm font-semibold text-[var(--text-primary)]">
              Nenhum projeto social encontrado.
            </p>
            <p className="text-xs text-[var(--text-muted)] max-w-md mx-auto">
              Ajuste os filtros de busca ou crie um novo projeto social clicando em &quot;Novo Projeto&quot;.
            </p>
            <Link href="/dashboard/projetos/novo" className="inline-block pt-2">
              <Button icon={<Plus className="w-4 h-4" />} size="sm">
                Criar Primeiro Projeto
              </Button>
            </Link>
          </div>
        ) : (
          <>
            {/* Modo Desktop / Tablet: DataTable */}
            <div className="hidden md:block">
              <DataTable
                columns={columns}
                data={filteredAndSortedProjetos}
                keyExtractor={(p) => p.id}
                onRowClick={(p) => setSelectedProjeto(p)}
                selectedRowId={selectedProjeto?.id}
                emptyMessage="Nenhum projeto encontrado."
              />
            </div>

            {/* Modo Mobile: Cartões Bento Móveis Táteis (Touch Targets >= 44px) */}
            <div className="md:hidden space-y-3">
              {filteredAndSortedProjetos.map((item) => {
                const IconComp = ICONES_MAP[item.icone] || FolderKanban;
                const isAberto = item.aceita_vinculo_beneficiarios === false;

                const statusVariants = {
                  ativo: 'success',
                  em_planejamento: 'primary',
                  planejado: 'warning',
                  concluido: 'neutral',
                  cancelado: 'danger',
                } as const;

                const statusLabels = {
                  ativo: 'ATIVO',
                  em_planejamento: 'EM PLANEJAMENTO',
                  planejado: 'PLANEJADO',
                  concluido: 'CONCLUÍDO',
                  cancelado: 'CANCELADO',
                } as const;

                return (
                  <div
                    key={item.id}
                    onClick={() => setSelectedProjeto(item)}
                    className="p-4 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-default)] shadow-[var(--shadow-card)] space-y-3.5 transition-all active:scale-[0.99] cursor-pointer"
                  >
                    {/* Topo do Card Mobile */}
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className="w-11 h-11 rounded-xl flex items-center justify-center text-white font-bold shrink-0 shadow-xs"
                          style={{ backgroundColor: item.cor_identificacao || '#F2632D' }}
                        >
                          <IconComp className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <h4 className="font-semibold text-sm text-[var(--text-primary)] truncate">
                              {item.nome}
                            </h4>
                            {item.is_pinned && (
                              <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 shrink-0">
                                Fixado
                              </span>
                            )}
                          </div>
                          <Badge variant={statusVariants[item.status] || 'neutral'}>
                            {statusLabels[item.status] || item.status.toUpperCase()}
                          </Badge>
                        </div>
                      </div>

                      {/* Botão de Fixação Tátil (44x44px) */}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleTogglePin(item.id, !item.is_pinned);
                        }}
                        title={item.is_pinned ? 'Desafixar do topo' : 'Fixar no topo'}
                        className={`min-h-[44px] min-w-[44px] p-2.5 rounded-xl transition-all cursor-pointer flex items-center justify-center shrink-0 ${
                          item.is_pinned
                            ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                            : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] bg-[var(--bg-secondary)]'
                        }`}
                      >
                        <Pin className={`w-4 h-4 ${item.is_pinned ? 'fill-current rotate-45' : ''}`} />
                      </button>
                    </div>

                    {/* Descrição curta */}
                    {item.descricao && (
                      <p className="text-xs text-[var(--text-muted)] line-clamp-2 leading-relaxed">
                        {item.descricao}
                      </p>
                    )}

                    {/* Métricas e Atendimento */}
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div className="p-2.5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] space-y-1">
                        <span className="text-[10px] uppercase font-bold text-[var(--text-muted)]">
                          {isAberto ? 'Público Aberto' : 'Matrícula Nominal'}
                        </span>
                        <p className="font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1 text-xs">
                          <Users className="w-3.5 h-3.5 shrink-0" />
                          {isAberto ? (
                            <span>{item.num_beneficiarios_diretos || 0} Atendidos</span>
                          ) : (
                            <span>{item.num_beneficiarios || 0} Inscritos</span>
                          )}
                        </p>
                      </div>

                      <div className="p-2.5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] space-y-1">
                        <span className="text-[10px] uppercase font-bold text-[var(--text-muted)]">
                          Plano de Ação
                        </span>
                        <p className="font-semibold text-[var(--color-primary)] flex items-center gap-1 text-xs">
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          {item.num_acoes || 0} {item.num_acoes === 1 ? 'Ação' : 'Ações'}
                        </p>
                      </div>
                    </div>

                    {/* Período */}
                    <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-secondary)]">
                      <Calendar className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                      <span>
                        Início: {new Date(item.data_inicio).toLocaleDateString('pt-BR')}
                        {item.data_fim && ` | Fim: ${new Date(item.data_fim).toLocaleDateString('pt-BR')}`}
                      </span>
                    </div>

                    {/* Botões de Ação com Touch Target de 44px */}
                    <div className="flex items-center gap-2 pt-1" onClick={(e) => e.stopPropagation()}>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="flex-1 min-h-[44px]"
                        icon={<Eye className="w-4 h-4" />}
                        onClick={() => setSelectedProjeto(item)}
                      >
                        Ver Detalhes
                      </Button>
                      <Link href={`/dashboard/projetos/${item.id}`} className="flex-1">
                        <Button
                          size="sm"
                          variant="secondary"
                          className="w-full min-h-[44px]"
                          icon={<Edit className="w-4 h-4" />}
                        >
                          Gerenciar
                        </Button>
                      </Link>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="min-h-[44px] min-w-[44px] p-0 flex items-center justify-center text-[var(--color-danger)]"
                        icon={<Trash2 className="w-4 h-4" />}
                        onClick={() => setProjetoToDelete(item)}
                        title="Excluir projeto"
                      >
                        <span className="sr-only">Excluir</span>
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>

      {/* Painel Contextual Lateral de Detalhes */}
      <DetailPanel
        isOpen={!!selectedProjeto}
        onClose={() => setSelectedProjeto(null)}
        title={selectedProjeto?.nome || ''}
        subtitle={`Iniciado em ${new Date(selectedProjeto?.data_inicio || '').toLocaleDateString('pt-BR')}`}
      >
        {selectedProjeto && (
          <div className="space-y-6">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <Badge
                variant={
                  selectedProjeto.status === 'ativo'
                    ? 'success'
                    : selectedProjeto.status === 'em_planejamento'
                    ? 'primary'
                    : selectedProjeto.status === 'concluido'
                    ? 'neutral'
                    : selectedProjeto.status === 'cancelado'
                    ? 'danger'
                    : 'warning'
                }
              >
                {selectedProjeto.status === 'em_planejamento'
                  ? 'EM PLANEJAMENTO'
                  : selectedProjeto.status === 'concluido'
                  ? 'CONCLUÍDO'
                  : selectedProjeto.status.toUpperCase()}
              </Badge>

              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant={selectedProjeto.is_pinned ? 'primary' : 'secondary'}
                  icon={<Pin className={`w-3.5 h-3.5 ${selectedProjeto.is_pinned ? 'fill-current rotate-45' : ''}`} />}
                  onClick={() => handleTogglePin(selectedProjeto.id, !selectedProjeto.is_pinned)}
                >
                  {selectedProjeto.is_pinned ? 'Fixado no Topo' : 'Fixar no Topo'}
                </Button>
                <Link href={`/dashboard/projetos/${selectedProjeto.id}`}>
                  <Button size="sm" variant="secondary" icon={<Edit className="w-3.5 h-3.5" />}>
                    Gerenciar
                  </Button>
                </Link>
                <Button
                  size="sm"
                  variant="danger"
                  icon={<Trash2 className="w-3.5 h-3.5" />}
                  onClick={() => setProjetoToDelete(selectedProjeto)}
                >
                  Excluir
                </Button>
              </div>
            </div>

            {selectedProjeto.descricao && (
              <div className="space-y-1">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Descrição do Projeto
                </h4>
                <p className="text-xs p-3 rounded-lg bg-[var(--bg-secondary)] text-[var(--text-primary)] leading-relaxed">
                  {selectedProjeto.descricao}
                </p>
              </div>
            )}

            {/* Métricas e Atendimento no Painel Lateral */}
            <div className="space-y-2">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Público & Metas de Atendimento
              </h4>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-3.5 rounded-xl bg-[var(--bg-secondary)] space-y-1 border border-[var(--border-default)]">
                  <span className="text-[10px] uppercase font-bold text-[var(--text-muted)]">
                    {selectedProjeto.aceita_vinculo_beneficiarios === false
                      ? 'Público Aberto'
                      : 'Matrícula Nominal'}
                  </span>
                  <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 font-bold">
                    <Users className="w-4 h-4" />
                    <span>
                      {selectedProjeto.aceita_vinculo_beneficiarios === false
                        ? `${selectedProjeto.num_beneficiarios_diretos || 0} Atendidos`
                        : `${selectedProjeto.num_beneficiarios || 0} Inscritos`}
                    </span>
                  </div>
                  {selectedProjeto.num_beneficiarios_indiretos ? (
                    <p className="text-[11px] text-[var(--text-muted)]">
                      +{selectedProjeto.num_beneficiarios_indiretos} indiretos
                    </p>
                  ) : null}
                </div>

                <div className="p-3.5 rounded-xl bg-[var(--bg-secondary)] space-y-1 border border-[var(--border-default)]">
                  <span className="text-[10px] uppercase font-bold text-[var(--text-muted)]">
                    Plano de Ações
                  </span>
                  <div className="flex items-center gap-2 text-[var(--color-primary)] font-bold">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{selectedProjeto.num_acoes || 0} Ações</span>
                  </div>
                  <p className="text-[11px] text-[var(--text-muted)]">Cadastradas no ciclo</p>
                </div>
              </div>
            </div>

            {/* Atalho Direto para Gerenciamento */}
            <div className="pt-2">
              <Link href={`/dashboard/projetos/${selectedProjeto.id}`} className="block">
                <Button className="w-full min-h-[44px]" icon={<ExternalLink className="w-4 h-4" />}>
                  Acessar Plano de Trabalho Completo
                </Button>
              </Link>
            </div>
          </div>
        )}
      </DetailPanel>

      {/* Modal In-App de Confirmação de Exclusão */}
      <Modal
        isOpen={!!projetoToDelete}
        onClose={() => !isDeleting && setProjetoToDelete(null)}
        title="Excluir Projeto Social"
        subtitle="Esta ação é permanente e removerá o registro do projeto."
        icon={<Trash2 className="w-5 h-5 text-[var(--color-danger)]" />}
        maxWidth="md"
        footer={
          <div className="flex items-center justify-end gap-3 w-full">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setProjetoToDelete(null)}
              disabled={isDeleting}
              className="min-h-[44px]"
            >
              Cancelar
            </Button>
            <Button
              type="button"
              variant="danger"
              onClick={handleConfirmDelete}
              disabled={isDeleting}
              icon={
                isDeleting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Trash2 className="w-4 h-4" />
                )
              }
              className="min-h-[44px]"
            >
              {isDeleting ? 'Excluindo...' : 'Confirmar Exclusão'}
            </Button>
          </div>
        }
      >
        {projetoToDelete && (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] flex items-center gap-3">
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center text-white font-bold shrink-0 shadow-xs"
                style={{ backgroundColor: projetoToDelete.cor_identificacao || '#F2632D' }}
              >
                {React.createElement(
                  ICONES_MAP[projetoToDelete.icone] || FolderKanban,
                  { className: 'w-5 h-5' }
                )}
              </div>
              <div className="min-w-0">
                <h4 className="font-semibold text-sm text-[var(--text-primary)] truncate">
                  {projetoToDelete.nome}
                </h4>
                <p className="text-xs text-[var(--text-muted)]">
                  Status: {projetoToDelete.status.toUpperCase()}
                </p>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-[var(--color-danger-soft)] text-[var(--color-danger)] text-xs space-y-1 border border-[var(--color-danger)]/20">
              <p className="font-semibold flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                Atenção: Ação Irreversível
              </p>
              <p className="opacity-90 leading-relaxed">
                Tem certeza de que deseja remover este projeto social? O plano de trabalho e as ações vinculadas serão afetados.
              </p>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
