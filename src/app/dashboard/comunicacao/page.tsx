'use client';

import React, { useEffect, useState, Suspense, useCallback } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { Topbar } from '@/components/layout/Topbar';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { FieldInfo } from '@/components/ui/FieldInfo';
import { createClient } from '@/lib/supabase/client';
import {
  Megaphone,
  LayoutGrid,
  Calendar,
  FileText,
  BarChart3,
  Plus,
  RefreshCw,
  ArrowRight,
  Share2,
  Sparkles,
  Loader2,
  AlertTriangle,
  Images,
} from 'lucide-react';

interface HubMetrics {
  tarefasTotal: number;
  tarefasAbertas: number;
  ticketsTotal: number;
  ticketsAbertos: number;
  conteudosTotal: number;
  conteudosPublicados: number;
  campanhasTotal: number;
  campanhasAtivas: number;
}

function getRedirectTarget(tab: string | null, novo: string | null): string | null {
  if (!tab) return null;
  if (tab === 'indicadores') return '/dashboard/comunicacao/indicadores';
  if (tab === 'tarefas') return '/dashboard/comunicacao/tarefas';
  if (tab === 'tickets') {
    return `/dashboard/comunicacao/tickets${novo ? '?novo=true' : ''}`;
  }
  if (['calendario', 'campanhas', 'galeria'].includes(tab)) {
    return `/dashboard/comunicacao/gestao?tab=${tab}`;
  }
  return null;
}

function ComunicacaoHubContent() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const tab = searchParams.get('tab');
  const novo = searchParams.get('novo');
  const redirectTarget = getRedirectTarget(tab, novo);

  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [metrics, setMetrics] = useState<HubMetrics>({
    tarefasTotal: 0,
    tarefasAbertas: 0,
    ticketsTotal: 0,
    ticketsAbertos: 0,
    conteudosTotal: 0,
    conteudosPublicados: 0,
    campanhasTotal: 0,
    campanhasAtivas: 0,
  });

  useEffect(() => {
    if (redirectTarget) {
      router.replace(redirectTarget);
    }
  }, [redirectTarget, router]);

  const fetchMetrics = useCallback(async () => {
    if (redirectTarget) return;
    setLoading(true);
    setFetchError(null);

    try {
      const supabase = createClient();
      const [respTarefas, respTickets, respConteudos, respCampanhas] = await Promise.all([
        supabase.from('tarefas_comunicacao').select('id, status'),
        supabase.from('solicitacoes_comunicacao').select('id, status'),
        supabase.from('conteudos_comunicacao').select('id, status'),
        supabase.from('campanhas_comunicacao').select('id, status'),
      ]);

      if (respTarefas.error) throw respTarefas.error;
      if (respTickets.error) throw respTickets.error;
      if (respConteudos.error) throw respConteudos.error;
      if (respCampanhas.error) throw respCampanhas.error;

      const tarefas = respTarefas.data || [];
      const tickets = respTickets.data || [];
      const conteudos = respConteudos.data || [];
      const campanhas = respCampanhas.data || [];

      setMetrics({
        tarefasTotal: tarefas.length,
        tarefasAbertas: tarefas.filter((t: any) => t.status !== 'concluido').length,
        ticketsTotal: tickets.length,
        ticketsAbertos: tickets.filter(
          (s: any) => s.status !== 'concluido' && s.status !== 'recusado'
        ).length,
        conteudosTotal: conteudos.length,
        conteudosPublicados: conteudos.filter((c: any) => c.status === 'publicado').length,
        campanhasTotal: campanhas.length,
        campanhasAtivas: campanhas.filter(
          (cp: any) => cp.status === 'em_andamento' || cp.status === 'ativa'
        ).length,
      });
    } catch (err: any) {
      console.error('Erro ao carregar resumo de comunicação:', err);
      setFetchError(err?.message || 'Não foi possível carregar os indicadores de comunicação.');
    } finally {
      setLoading(false);
    }
  }, [redirectTarget]);

  useEffect(() => {
    fetchMetrics();
  }, [fetchMetrics]);

  if (redirectTarget) {
    return (
      <div className="flex-1 flex flex-col min-w-0">
        <Topbar />
        <div className="flex-1 flex flex-col items-center justify-center p-8 text-sm text-[var(--text-muted)] gap-2">
          <Loader2 className="w-6 h-6 animate-spin text-[var(--color-primary)]" />
          <span>Redirecionando para o sub-módulo de comunicação...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col min-w-0">
      <Topbar />

      <main className="p-4 sm:p-6 lg:p-8 w-full max-w-7xl mx-auto space-y-6 flex-1 overflow-y-auto">
        <PageHeader
          title="Hub de Comunicação & Mídia"
          description="Central operacional de demandas, fluxo Kanban de tarefas, calendário editorial, campanhas e indicadores do Instituto Ádapo"
          icon={<Megaphone className="w-6 h-6" />}
          badge={<Badge variant="primary">Comunicação & Mídia</Badge>}
          action={
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={fetchMetrics}
                disabled={loading}
                icon={<RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />}
                className="min-h-[44px]"
              >
                Atualizar
              </Button>
              <Link href="/dashboard/comunicacao/gestao?tab=calendario">
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<Calendar className="w-4 h-4" />}
                  className="min-h-[44px]"
                >
                  Calendário Editorial
                </Button>
              </Link>
              <Link href="/dashboard/comunicacao/tickets?novo=true">
                <Button
                  variant="primary"
                  size="sm"
                  icon={<Plus className="w-4 h-4" />}
                  className="min-h-[44px]"
                >
                  Novo Ticket
                </Button>
              </Link>
            </div>
          }
        />

        {fetchError && (
          <div className="p-4 rounded-2xl bg-[var(--color-danger-soft)] border border-[var(--color-danger)]/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs sm:text-sm text-[var(--color-danger)] font-medium">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <span>{fetchError}</span>
            </div>
            <Button
              size="sm"
              variant="secondary"
              onClick={fetchMetrics}
              icon={<RefreshCw className="w-4 h-4" />}
              className="min-h-[44px]"
            >
              Tentar novamente
            </Button>
          </div>
        )}

        {/* 4 Bento KPIs ao Vivo */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-5 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-elevated)] shadow-[var(--shadow-card)] flex items-center justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <span className="text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1">
                Tarefas em Aberto
                <FieldInfo text="Atividades no quadro Kanban ainda não concluídas pela equipe de comunicação." />
              </span>
              <p className="font-display text-2xl font-bold text-[var(--text-primary)]">
                {loading ? '—' : metrics.tarefasAbertas}
              </p>
              <p className="text-[11px] text-[var(--text-muted)]">
                de {loading ? '—' : metrics.tarefasTotal} tarefas totais
              </p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-[var(--color-primary-soft)] text-[var(--color-primary)] flex items-center justify-center shrink-0">
              <LayoutGrid className="w-5 h-5" />
            </div>
          </div>

          <div className="p-5 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-elevated)] shadow-[var(--shadow-card)] flex items-center justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <span className="text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1">
                Solicitações & Tickets
                <FieldInfo text="Demandas internas enviadas pelos projetos e áreas institucionais em atendimento." />
              </span>
              <p className="font-display text-2xl font-bold text-sky-600 dark:text-sky-400">
                {loading ? '—' : metrics.ticketsAbertos}
              </p>
              <p className="text-[11px] text-[var(--text-muted)]">
                em andamento ({loading ? '—' : metrics.ticketsTotal} totais)
              </p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
              <FileText className="w-5 h-5" />
            </div>
          </div>

          <div className="p-5 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-elevated)] shadow-[var(--shadow-card)] flex items-center justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <span className="text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1">
                Conteúdos & Posts
                <FieldInfo text="Peças editoriais planejadas, em produção ou já publicadas nas redes do Instituto." />
              </span>
              <p className="font-display text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                {loading ? '—' : metrics.conteudosTotal}
              </p>
              <p className="text-[11px] text-[var(--text-muted)]">
                {loading ? '—' : metrics.conteudosPublicados} publicados
              </p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <Share2 className="w-5 h-5" />
            </div>
          </div>

          <div className="p-5 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-elevated)] shadow-[var(--shadow-card)] flex items-center justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <span className="text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1">
                Campanhas Ativas
                <FieldInfo text="Campanhas institucionais e sazonais em execução pela comunicação." />
              </span>
              <p className="font-display text-2xl font-bold text-amber-600 dark:text-amber-400">
                {loading ? '—' : metrics.campanhasAtivas}
              </p>
              <p className="text-[11px] text-[var(--text-muted)]">
                de {loading ? '—' : metrics.campanhasTotal} campanhas
              </p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
          </div>
        </div>

        {/* Grid de Sub-módulos de Comunicação */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          {/* Card 1: Quadro de Tarefas */}
          <Card className="p-5 sm:p-6 flex flex-col justify-between space-y-5 hover:border-[var(--color-primary)]/40 transition-colors">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="w-11 h-11 rounded-xl bg-red-500/10 text-red-600 dark:text-red-400 flex items-center justify-center shrink-0">
                  <LayoutGrid className="w-5 h-5" />
                </div>
                <Badge variant="warning">
                  {loading ? '...' : `${metrics.tarefasAbertas} em aberto`}
                </Badge>
              </div>
              <div>
                <h2 className="font-display font-bold text-lg text-[var(--text-primary)]">
                  Quadro de Tarefas
                </h2>
                <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-1 leading-relaxed">
                  Fluxo Kanban unificado para acompanhar demandas avulsas, produções editoriais, checklists e prazos da equipe.
                </p>
              </div>
            </div>

            <Link href="/dashboard/comunicacao/tarefas" className="block">
              <Button
                variant="secondary"
                className="w-full min-h-[44px]"
                icon={<ArrowRight className="w-4 h-4" />}
              >
                Acessar Quadro de Tarefas
              </Button>
            </Link>
          </Card>

          {/* Card 2: Gestão Editorial & Galeria */}
          <Card className="p-5 sm:p-6 flex flex-col justify-between space-y-5 hover:border-[var(--color-primary)]/40 transition-colors">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="w-11 h-11 rounded-xl bg-[var(--color-primary-soft)] text-[var(--color-primary)] flex items-center justify-center shrink-0">
                  <Calendar className="w-5 h-5" />
                </div>
                <Badge variant="primary">
                  {loading ? '...' : `${metrics.conteudosTotal} conteúdos`}
                </Badge>
              </div>
              <div>
                <h2 className="font-display font-bold text-lg text-[var(--text-primary)]">
                  Gestão Editorial & Galeria
                </h2>
                <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-1 leading-relaxed">
                  Planejamento do calendário editorial de postagens, gerenciamento de campanhas institucionais e acervo de mídias.
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <Link href="/dashboard/comunicacao/gestao" className="flex-1">
                <Button
                  variant="secondary"
                  className="w-full min-h-[44px]"
                  icon={<ArrowRight className="w-4 h-4" />}
                >
                  Abrir Gestão Editorial
                </Button>
              </Link>
              <Link href="/dashboard/comunicacao/gestao?tab=galeria">
                <Button
                  variant="ghost"
                  className="w-full sm:w-auto min-h-[44px]"
                  icon={<Images className="w-4 h-4" />}
                >
                  Galeria
                </Button>
              </Link>
            </div>
          </Card>

          {/* Card 3: Solicitações & Tickets */}
          <Card className="p-5 sm:p-6 flex flex-col justify-between space-y-5 hover:border-[var(--color-primary)]/40 transition-colors">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="w-11 h-11 rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
                  <FileText className="w-5 h-5" />
                </div>
                <Badge variant="neutral">
                  {loading ? '...' : `${metrics.ticketsAbertos} em atendimento`}
                </Badge>
              </div>
              <div>
                <h2 className="font-display font-bold text-lg text-[var(--text-primary)]">
                  Solicitações & Tickets
                </h2>
                <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-1 leading-relaxed">
                  Canal estruturado para pedidos de artes, coberturas fotográficas, vídeos, releases e materiais dos projetos sociais.
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <Link href="/dashboard/comunicacao/tickets" className="flex-1">
                <Button
                  variant="secondary"
                  className="w-full min-h-[44px]"
                  icon={<ArrowRight className="w-4 h-4" />}
                >
                  Ver Solicitações
                </Button>
              </Link>
              <Link href="/dashboard/comunicacao/tickets?novo=true">
                <Button
                  variant="primary"
                  className="w-full sm:w-auto min-h-[44px]"
                  icon={<Plus className="w-4 h-4" />}
                >
                  Abrir Ticket
                </Button>
              </Link>
            </div>
          </Card>

          {/* Card 4: Indicadores de Comunicação */}
          <Card className="p-5 sm:p-6 flex flex-col justify-between space-y-5 hover:border-[var(--color-primary)]/40 transition-colors">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="w-11 h-11 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <BarChart3 className="w-5 h-5" />
                </div>
                <Badge variant="success">
                  {loading ? '...' : `${metrics.conteudosPublicados} publicados`}
                </Badge>
              </div>
              <div>
                <h2 className="font-display font-bold text-lg text-[var(--text-primary)]">
                  Indicadores de Comunicação
                </h2>
                <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-1 leading-relaxed">
                  Painel analítico de publicações, cadência por formato, engajamento e desempenho das campanhas do Instituto.
                </p>
              </div>
            </div>

            <Link href="/dashboard/comunicacao/indicadores" className="block">
              <Button
                variant="secondary"
                className="w-full min-h-[44px]"
                icon={<ArrowRight className="w-4 h-4" />}
              >
                Explorar Indicadores
              </Button>
            </Link>
          </Card>
        </div>
      </main>
    </div>
  );
}

export default function ComunicacaoPage() {
  return (
    <Suspense
      fallback={
        <div className="flex-1 flex flex-col min-w-0">
          <Topbar />
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-sm text-[var(--text-muted)] gap-2">
            <Loader2 className="w-6 h-6 animate-spin text-[var(--color-primary)]" />
            <span>Carregando Hub de Comunicação...</span>
          </div>
        </div>
      }
    >
      <ComunicacaoHubContent />
    </Suspense>
  );
}
