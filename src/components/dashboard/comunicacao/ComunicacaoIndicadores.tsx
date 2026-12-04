'use client';

import React, { useState, useMemo } from 'react';
import { Card } from '@/components/ui/Card';
import { FieldInfo } from '@/components/ui/FieldInfo';
import { formatDisplayDate } from '@/lib/utils/dateTimeUtils';
import {
  TrendingUp,
  Share2,
  Users,
  Eye,
  Heart,
  MousePointerClick,
  Video,
  Sparkles,
  CheckCircle2,
  FolderKanban,
  HelpCircle,
  ChevronDown,
  ChevronUp,
  Key,
  Clock,
  FileText,
  Film,
  Info,
} from 'lucide-react';
import { ConteudoItem } from './ComunicacaoCalendario';

function InstagramIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
    </svg>
  );
}

export interface MetricasRedeRecord {
  id?: string;
  mes: number;
  ano: number;
  seguidores: number;
  alcance_mensal: number;
  impressoes: number;
  taxa_engajamento: number;
  visualizacoes_reels: number;
  cliques_bio: number;
  novos_seguidores?: number | null;
  fonte?: 'manual' | 'meta_api';
  updated_at?: string;
}

export interface MetaConfigRecord {
  id?: string;
  instagram_account_id?: string | null;
  ultima_sincronizacao?: string | null;
  status_conexao: 'conectado' | 'desconectado';
}

interface ProjetoSimples {
  id: string;
  nome: string;
  cor_identificacao?: string;
}

interface ComunicacaoIndicadoresProps {
  metricas: MetricasRedeRecord[];
  metaConfig: MetaConfigRecord | null;
  conteudos: ConteudoItem[];
  projetos: ProjetoSimples[];
  loading: boolean;
  onRefresh?: () => void;
}

const MESES_NOMES = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

function parseSafeLocalDate(dateStr?: string | null): Date | null {
  if (!dateStr) return null;
  const plainMatch = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (plainMatch) {
    const [, y, m, d] = plainMatch;
    return new Date(parseInt(y, 10), parseInt(m, 10) - 1, parseInt(d, 10), 12, 0, 0);
  }
  const normalized = dateStr.replace(' ', 'T').replace(/\+00$/, '+00:00');
  const parsed = new Date(normalized);
  return isNaN(parsed.getTime()) ? null : parsed;
}

export function ComunicacaoIndicadores({
  metricas,
  metaConfig,
  conteudos,
  projetos,
  loading,
}: ComunicacaoIndicadoresProps) {
  const agora = new Date();
  const mesAtual = agora.getMonth() + 1;
  const anoAtual = agora.getFullYear();

  const [selectedMes, setSelectedMes] = useState(mesAtual);
  const [selectedAno, setSelectedAno] = useState(anoAtual);
  const [selectedProjetoFilter, setSelectedProjetoFilter] = useState('todos');
  const [selectedFormatoFilter, setSelectedFormatoFilter] = useState('todos');
  const [showApiGuide, setShowApiGuide] = useState(false);

  // Anos dinâmicos combinando base atual e registros reais
  const availableYears = useMemo(() => {
    const set = new Set<number>([anoAtual + 1, anoAtual, anoAtual - 1, anoAtual - 2]);
    metricas.forEach((m) => {
      if (m.ano) set.add(m.ano);
    });
    conteudos.forEach((c) => {
      const d = parseSafeLocalDate(c.data_publicacao);
      if (d) set.add(d.getFullYear());
    });
    return Array.from(set).sort((a, b) => b - a);
  }, [anoAtual, metricas, conteudos]);

  // Registro oficial do período selecionado (nunca inventa dados fictícios)
  const metricaVigente = useMemo(() => {
    return metricas.find((m) => m.mes === selectedMes && m.ano === selectedAno) || null;
  }, [metricas, selectedMes, selectedAno]);

  // Publicações filtradas por mês, ano, projeto e formato com data local segura
  const postsFiltrados = useMemo(() => {
    return conteudos.filter((c) => {
      const dataPost = parseSafeLocalDate(c.data_publicacao);
      if (!dataPost) return false;

      const postMes = dataPost.getMonth() + 1;
      const postAno = dataPost.getFullYear();

      const matchData = postMes === selectedMes && postAno === selectedAno;
      const matchProj =
        selectedProjetoFilter === 'todos'
          ? true
          : selectedProjetoFilter === 'institucional'
          ? !c.projeto_id
          : c.projeto_id === selectedProjetoFilter;
      const matchFormato =
        selectedFormatoFilter === 'todos' || c.tipo_conteudo === selectedFormatoFilter;

      return matchData && matchProj && matchFormato;
    });
  }, [conteudos, selectedMes, selectedAno, selectedProjetoFilter, selectedFormatoFilter]);

  // Distribuição real por formato de conteúdo
  const formatosPerformance = useMemo(() => {
    const counts: Record<string, { total: number; publicados: number }> = {
      reels: { total: 0, publicados: 0 },
      carrossel: { total: 0, publicados: 0 },
      stories: { total: 0, publicados: 0 },
      estatico: { total: 0, publicados: 0 },
      video_longo: { total: 0, publicados: 0 },
      artigo: { total: 0, publicados: 0 },
    };

    postsFiltrados.forEach((c) => {
      const fmt = c.tipo_conteudo && c.tipo_conteudo in counts ? c.tipo_conteudo : 'estatico';
      counts[fmt].total += 1;
      if (c.status === 'publicado') counts[fmt].publicados += 1;
    });

    const totalPeriodo = postsFiltrados.length;
    const items = [
      { id: 'reels', nome: 'Reels / Vídeo Curto', icon: Video, ...counts.reels },
      { id: 'carrossel', nome: 'Carrossel de Fotos', icon: Share2, ...counts.carrossel },
      { id: 'stories', nome: 'Stories de Ações', icon: Eye, ...counts.stories },
      { id: 'estatico', nome: 'Post Estático', icon: Heart, ...counts.estatico },
      { id: 'video_longo', nome: 'Vídeo Longo', icon: Film, ...counts.video_longo },
      { id: 'artigo', nome: 'Artigo / Comunicado', icon: FileText, ...counts.artigo },
    ];

    return items.map((item) => ({
      ...item,
      participacaoPerc: totalPeriodo > 0 ? Math.round((item.total / totalPeriodo) * 100) : 0,
    }));
  }, [postsFiltrados]);

  // Ranking real de cobertura editorial por projeto social
  const rankingProjetos = useMemo(() => {
    const list = [
      { id: 'institucional', nome: 'Institucional Ádapo', cor: '#0D9488' },
      ...projetos.map((p) => ({
        id: p.id,
        nome: p.nome,
        cor: p.cor_identificacao || '#F2632D',
      })),
    ];

    return list
      .map((proj) => {
        const postsDoProj = postsFiltrados.filter((c) =>
          proj.id === 'institucional' ? !c.projeto_id : c.projeto_id === proj.id
        );
        const publicados = postsDoProj.filter((c) => c.status === 'publicado').length;
        const totalPosts = postsDoProj.length;
        const percVolume =
          postsFiltrados.length > 0 ? Math.round((totalPosts / postsFiltrados.length) * 100) : 0;

        return {
          ...proj,
          totalPosts,
          publicados,
          percVolume,
        };
      })
      .sort((a, b) => b.totalPosts - a.totalPosts);
  }, [projetos, postsFiltrados]);

  const totalPublicadosPeriodo = useMemo(
    () => postsFiltrados.filter((p) => p.status === 'publicado').length,
    [postsFiltrados]
  );

  const isMetaConnected = metaConfig?.status_conexao === 'conectado';

  return (
    <div className="space-y-6">
      {/* ── 1. BARRA SUPERIOR DE CONEXÃO & FILTROS ── */}
      <div className="p-4 sm:p-5 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-elevated)] shadow-[var(--shadow-card)] flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 card-contrast">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-amber-500 via-rose-500 to-orange-600 text-white flex items-center justify-center shadow-xs shrink-0">
            <InstagramIcon className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="font-display font-bold text-base sm:text-lg text-[var(--text-primary)]">
                Instagram Institucional (@adapo)
              </h3>
              {isMetaConnected ? (
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-950 border border-emerald-300 dark:bg-emerald-900/70 dark:text-emerald-100 dark:border-emerald-600 inline-flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-300" />
                  <span>Meta API Conectada</span>
                </span>
              ) : (
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-950 border border-amber-300 dark:bg-amber-900/70 dark:text-amber-100 dark:border-amber-600 inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-amber-700 dark:text-amber-300" />
                  <span>Integração API Pendente</span>
                </span>
              )}
            </div>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              {metaConfig?.ultima_sincronizacao
                ? `Última sincronização via Meta Graph API em ${formatDisplayDate(metaConfig.ultima_sincronizacao)}`
                : 'Painel analítico de alcance, seguidores e produção editorial da Comunicação.'}
            </p>
          </div>
        </div>

        {/* Filtros de Período e Recorte (Anti-Zoom iOS & Touch 44px) */}
        <div className="grid grid-cols-2 sm:flex items-center gap-2.5 w-full lg:w-auto flex-wrap justify-start lg:justify-end">
          <select
            value={selectedMes}
            onChange={(e) => setSelectedMes(Number(e.target.value))}
            aria-label="Selecionar mês"
            className="px-3 py-2.5 min-h-[44px] rounded-xl text-base sm:text-sm bg-[var(--bg-secondary)] border border-[var(--border-default)] text-[var(--text-primary)] font-bold cursor-pointer focus:outline-none focus:border-[var(--color-primary)]"
          >
            {MESES_NOMES.map((m, idx) => (
              <option key={idx} value={idx + 1}>
                {m}
              </option>
            ))}
          </select>

          <select
            value={selectedAno}
            onChange={(e) => setSelectedAno(Number(e.target.value))}
            aria-label="Selecionar ano"
            className="px-3 py-2.5 min-h-[44px] rounded-xl text-base sm:text-sm bg-[var(--bg-secondary)] border border-[var(--border-default)] text-[var(--text-primary)] font-bold cursor-pointer focus:outline-none focus:border-[var(--color-primary)]"
          >
            {availableYears.map((ano) => (
              <option key={ano} value={ano}>
                {ano}
              </option>
            ))}
          </select>

          <select
            value={selectedProjetoFilter}
            onChange={(e) => setSelectedProjetoFilter(e.target.value)}
            aria-label="Filtrar por projeto"
            className="col-span-2 sm:col-span-1 px-3 py-2.5 min-h-[44px] rounded-xl text-base sm:text-sm bg-[var(--bg-secondary)] border border-[var(--border-default)] text-[var(--text-primary)] font-semibold cursor-pointer focus:outline-none focus:border-[var(--color-primary)]"
          >
            <option value="todos">Todos os Projetos</option>
            <option value="institucional">Institucional Geral</option>
            {projetos.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nome}
              </option>
            ))}
          </select>

          <select
            value={selectedFormatoFilter}
            onChange={(e) => setSelectedFormatoFilter(e.target.value)}
            aria-label="Filtrar por formato"
            className="col-span-2 sm:col-span-1 px-3 py-2.5 min-h-[44px] rounded-xl text-base sm:text-sm bg-[var(--bg-secondary)] border border-[var(--border-default)] text-[var(--text-primary)] font-semibold cursor-pointer focus:outline-none focus:border-[var(--color-primary)]"
          >
            <option value="todos">Todos os Formatos</option>
            <option value="reels">Reels / Vídeo Curto</option>
            <option value="carrossel">Carrossel de Fotos</option>
            <option value="stories">Stories</option>
            <option value="estatico">Post Estático</option>
            <option value="video_longo">Vídeo Longo</option>
            <option value="artigo">Artigo / Comunicado</option>
          </select>

          <button
            type="button"
            onClick={() => setShowApiGuide(!showApiGuide)}
            className="col-span-2 sm:col-span-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 min-h-[44px] rounded-xl text-xs font-bold bg-[var(--color-primary-soft)] text-[var(--color-primary)] hover:opacity-90 border border-[var(--color-primary)]/25 transition-all cursor-pointer"
            title="Como vincular e conectar a API do Instagram Graph"
          >
            <HelpCircle className="w-4 h-4" />
            <span>Guia da API</span>
            {showApiGuide ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* ── 2. GUIA EXPLICATIVO DA CONEXÃO META GRAPH API ── */}
      {showApiGuide && (
        <Card className="p-5 sm:p-6 bg-[var(--bg-elevated)] border-[var(--color-primary)]/30 shadow-md space-y-4 animate-in fade-in duration-150">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="p-2.5 rounded-xl bg-[var(--color-primary)] text-white shadow-xs shrink-0">
                <Key className="w-5 h-5" />
              </div>
              <div>
                <h4 className="font-bold text-sm sm:text-base text-[var(--text-primary)]">
                  Como vincular a API oficial do Instagram à Comunicação Ádapo
                </h4>
                <p className="text-xs text-[var(--text-secondary)]">
                  Entenda como os dados do Instagram são coletados automaticamente via Meta Graph API
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowApiGuide(false)}
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-secondary)] cursor-pointer"
              aria-label="Fechar guia da API"
            >
              <ChevronUp className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 text-xs">
            <div className="p-4 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] space-y-1.5">
              <span className="w-6 h-6 rounded-full bg-[var(--color-primary-soft)] text-[var(--color-primary)] font-extrabold flex items-center justify-center text-xs">
                1
              </span>
              <h5 className="font-bold text-[var(--text-primary)]">Conta Profissional</h5>
              <p className="text-[var(--text-secondary)] leading-relaxed text-[11px]">
                A conta do Instagram da ONG precisa ser do tipo <strong>Comercial (Business)</strong> ou{' '}
                <strong>Criador</strong> e estar vinculada a uma Página no <em>Meta Business Suite</em>.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] space-y-1.5">
              <span className="w-6 h-6 rounded-full bg-[var(--color-primary-soft)] text-[var(--color-primary)] font-extrabold flex items-center justify-center text-xs">
                2
              </span>
              <h5 className="font-bold text-[var(--text-primary)]">App no Meta Developers</h5>
              <p className="text-[var(--text-secondary)] leading-relaxed text-[11px]">
                No portal <em>developers.facebook.com</em>, habilite o produto <strong>Instagram Graph API</strong> com permissões{' '}
                <code className="bg-[var(--bg-elevated)] px-1 rounded text-[10px]">instagram_basic</code> e{' '}
                <code className="bg-[var(--bg-elevated)] px-1 rounded text-[10px]">instagram_manage_insights</code>.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] space-y-1.5">
              <span className="w-6 h-6 rounded-full bg-[var(--color-primary-soft)] text-[var(--color-primary)] font-extrabold flex items-center justify-center text-xs">
                3
              </span>
              <h5 className="font-bold text-[var(--text-primary)]">Sincronização Automática</h5>
              <p className="text-[var(--text-secondary)] leading-relaxed text-[11px]">
                Credenciais e token ficam protegidos no servidor e alimentam a tabela{' '}
                <code className="bg-[var(--bg-elevated)] px-1 rounded text-[10px]">metricas_redes_sociais</code>{' '}
                periodicamente sem necessidade de preenchimento manual.
              </p>
            </div>
          </div>
        </Card>
      )}

      {/* Aviso transparente caso não exista registro de métricas do Instagram neste período */}
      {!loading && !metricaVigente && (
        <div className="p-4 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-elevated)] flex items-start sm:items-center gap-3 text-xs sm:text-sm card-contrast">
          <div className="w-9 h-9 rounded-xl bg-[var(--bg-secondary)] text-[var(--color-primary)] flex items-center justify-center shrink-0">
            <Info className="w-4 h-4" />
          </div>
          <div>
            <p className="font-bold text-[var(--text-primary)]">
              Sem métricas do Instagram registradas em {MESES_NOMES[selectedMes - 1]}/{selectedAno}
            </p>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              Os cartões de redes sociais abaixo aguardam sincronização oficial via Meta Graph API. Os gráficos editoriais já exibem dados reais do Calendário Editorial ({postsFiltrados.length} publicações no filtro).
            </p>
          </div>
        </div>
      )}

      {/* ── 3. CARDS BENTO DE KPIS DO INSTAGRAM ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* Seguidores */}
        <Card className="p-4 sm:p-5 bg-[var(--bg-elevated)] border-[var(--border-default)] shadow-[var(--shadow-card)] space-y-2 card-contrast">
          <div className="flex items-center justify-between text-[var(--text-muted)]">
            <span className="text-xs font-bold uppercase tracking-wider flex items-center">
              Seguidores
              <FieldInfo text="Total de seguidores na conta oficial durante o mês selecionado, conforme dados sincronizados." />
            </span>
            <Users className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
          </div>
          <div className="flex items-baseline justify-between gap-2 flex-wrap">
            <h4 className="text-xl sm:text-2xl font-display font-extrabold text-[var(--text-primary)]">
              {metricaVigente ? metricaVigente.seguidores.toLocaleString('pt-BR') : '--'}
            </h4>
            {typeof metricaVigente?.novos_seguidores === 'number' && metricaVigente.novos_seguidores > 0 && (
              <span className="text-xs font-bold text-emerald-900 bg-emerald-100 border border-emerald-300 dark:text-emerald-100 dark:bg-emerald-900/70 dark:border-emerald-600 px-2 py-0.5 rounded-full">
                +{metricaVigente.novos_seguidores.toLocaleString('pt-BR')}
              </span>
            )}
          </div>
          <p className="text-[11px] text-[var(--text-muted)]">
            {metricaVigente ? 'Base consolidada no período' : 'Aguardando dados do mês'}
          </p>
        </Card>

        {/* Contas Alcançadas */}
        <Card className="p-4 sm:p-5 bg-[var(--bg-elevated)] border-[var(--border-default)] shadow-[var(--shadow-card)] space-y-2 card-contrast">
          <div className="flex items-center justify-between text-[var(--text-muted)]">
            <span className="text-xs font-bold uppercase tracking-wider flex items-center">
              Alcance Mensal
              <FieldInfo text="Contas únicas alcançadas e total de impressões geradas pelas postagens no mês." />
            </span>
            <Eye className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          </div>
          <div className="flex items-baseline justify-between gap-2 flex-wrap">
            <h4 className="text-xl sm:text-2xl font-display font-extrabold text-[var(--text-primary)]">
              {metricaVigente ? metricaVigente.alcance_mensal.toLocaleString('pt-BR') : '--'}
            </h4>
            {metricaVigente && (
              <span className="text-xs font-bold text-emerald-900 bg-emerald-100 border border-emerald-300 dark:text-emerald-100 dark:bg-emerald-900/70 dark:border-emerald-600 px-2 py-0.5 rounded-full">
                Únicas
              </span>
            )}
          </div>
          <p className="text-[11px] text-[var(--text-muted)]">
            {metricaVigente
              ? `Total de ${metricaVigente.impressoes.toLocaleString('pt-BR')} impressões`
              : 'Sem registro de impressões'}
          </p>
        </Card>

        {/* Taxa de Engajamento */}
        <Card className="p-4 sm:p-5 bg-[var(--bg-elevated)] border-[var(--border-default)] shadow-[var(--shadow-card)] space-y-2 card-contrast">
          <div className="flex items-center justify-between text-[var(--text-muted)]">
            <span className="text-xs font-bold uppercase tracking-wider flex items-center">
              Engajamento
              <FieldInfo text="Taxa média de interações (curtidas, comentários, salvamentos e compartilhamentos) sobre o alcance." />
            </span>
            <TrendingUp className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
          </div>
          <div className="flex items-baseline justify-between gap-2 flex-wrap">
            <h4 className="text-xl sm:text-2xl font-display font-extrabold text-[var(--text-primary)]">
              {metricaVigente ? `${metricaVigente.taxa_engajamento}%` : '--'}
            </h4>
            {metricaVigente && (
              <span className="text-xs font-bold text-amber-950 bg-amber-100 border border-amber-300 dark:text-amber-100 dark:bg-amber-900/70 dark:border-amber-600 px-2 py-0.5 rounded-full">
                Reels: {metricaVigente.visualizacoes_reels.toLocaleString('pt-BR')}
              </span>
            )}
          </div>
          <p className="text-[11px] text-[var(--text-muted)]">
            {metricaVigente ? 'Curtidas, comentários e envios' : 'Aguardando sincronização'}
          </p>
        </Card>

        {/* Cliques na Bio */}
        <Card className="p-4 sm:p-5 bg-[var(--bg-elevated)] border-[var(--border-default)] shadow-[var(--shadow-card)] space-y-2 card-contrast">
          <div className="flex items-center justify-between text-[var(--text-muted)]">
            <span className="text-xs font-bold uppercase tracking-wider flex items-center">
              Cliques na Bio
              <FieldInfo text="Cliques direcionados no link institucional da biografia do perfil." />
            </span>
            <MousePointerClick className="w-4 h-4 text-[var(--color-primary)] shrink-0" />
          </div>
          <div className="flex items-baseline justify-between gap-2 flex-wrap">
            <h4 className="text-xl sm:text-2xl font-display font-extrabold text-[var(--text-primary)]">
              {metricaVigente ? metricaVigente.cliques_bio.toLocaleString('pt-BR') : '--'}
            </h4>
            {metricaVigente && (
              <span className="text-xs font-bold text-[var(--color-primary)] bg-[var(--color-primary-soft)] border border-[var(--color-primary)]/25 px-2 py-0.5 rounded-full">
                Conversões
              </span>
            )}
          </div>
          <p className="text-[11px] text-[var(--text-muted)]">
            {metricaVigente ? 'Tráfego para ações e doações' : 'Sem cliques registrados'}
          </p>
        </Card>
      </div>

      {/* ── 4. DISTRIBUIÇÃO REAL POR FORMATO & DIVULGAÇÃO POR PROJETO ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Distribuição Editorial por Formato */}
        <Card className="p-5 bg-[var(--bg-elevated)] border-[var(--border-default)] shadow-[var(--shadow-card)] space-y-4 card-contrast">
          <div className="flex items-center justify-between pb-3 border-b border-[var(--border-default)]">
            <div>
              <h4 className="font-bold text-sm sm:text-base text-[var(--text-primary)] flex items-center">
                Distribuição por Formato Editorial
                <FieldInfo text="Quantidade real de conteúdos planejados e publicados no Calendário Editorial por formato no mês selecionado." />
              </h4>
              <p className="text-xs text-[var(--text-muted)]">
                {totalPublicadosPeriodo} publicados de {postsFiltrados.length} programados no período
              </p>
            </div>
            <Sparkles className="w-4 h-4 text-amber-500 shrink-0" />
          </div>

          <div className="space-y-2.5">
            {formatosPerformance.map((fmt) => {
              const Icon = fmt.icon;
              return (
                <div
                  key={fmt.id}
                  className="p-3 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] space-y-2 text-xs"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-[var(--color-primary-soft)] text-[var(--color-primary)] flex items-center justify-center shrink-0">
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="font-bold text-[var(--text-primary)] truncate">{fmt.nome}</p>
                        <p className="text-[11px] text-[var(--text-muted)]">
                          {fmt.publicados} publicados ({fmt.total} agendados)
                        </p>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <span className="font-bold text-[var(--text-primary)] text-sm">
                        {fmt.participacaoPerc}%
                      </span>
                      <p className="text-[10px] text-[var(--text-muted)]">do volume</p>
                    </div>
                  </div>

                  <div className="w-full h-1.5 rounded-full bg-[var(--bg-elevated)] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[var(--color-primary)] transition-all duration-300"
                      style={{ width: `${fmt.participacaoPerc}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </Card>

        {/* Cobertura por Projeto Social */}
        <Card className="p-5 bg-[var(--bg-elevated)] border-[var(--border-default)] shadow-[var(--shadow-card)] space-y-4 card-contrast">
          <div className="flex items-center justify-between pb-3 border-b border-[var(--border-default)]">
            <div>
              <h4 className="font-bold text-sm sm:text-base text-[var(--text-primary)] flex items-center">
                Divulgação por Projeto Social
                <FieldInfo text="Proporção real de publicações do Calendário Editorial associadas a cada projeto social ou conteúdo institucional." />
              </h4>
              <p className="text-xs text-[var(--text-muted)]">
                Participação de cada frente no calendário do mês
              </p>
            </div>
            <FolderKanban className="w-4 h-4 text-[var(--color-primary)] shrink-0" />
          </div>

          <div className="space-y-3 max-h-[420px] overflow-y-auto custom-scrollbar pr-1">
            {rankingProjetos.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)] text-center py-8">
                Nenhum projeto cadastrado para exibir no ranking.
              </p>
            ) : (
              rankingProjetos.map((proj) => (
                <div
                  key={proj.id}
                  className="p-3 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] space-y-2 text-xs"
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: proj.cor }}
                      />
                      <span className="font-bold text-[var(--text-primary)] truncate">
                        {proj.nome}
                      </span>
                    </div>
                    <span className="text-[var(--text-secondary)] font-semibold shrink-0">
                      {proj.publicados}/{proj.totalPosts} publicados ({proj.percVolume}%)
                    </span>
                  </div>

                  <div className="w-full h-1.5 rounded-full bg-[var(--bg-elevated)] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{ width: `${proj.percVolume}%`, backgroundColor: proj.cor }}
                    />
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
