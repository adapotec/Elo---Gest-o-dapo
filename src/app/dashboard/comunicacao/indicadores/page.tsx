'use client';

import React, { useState, useEffect, Suspense, useCallback } from 'react';
import Link from 'next/link';
import { Topbar } from '@/components/layout/Topbar';
import { PageHeader } from '@/components/ui/PageHeader';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { createClient } from '@/lib/supabase/client';
import {
  TrendingUp,
  RefreshCw,
  ArrowLeft,
  CheckCircle2,
  AlertTriangle,
  X,
} from 'lucide-react';
import {
  ComunicacaoIndicadores,
  MetricasRedeRecord,
  MetaConfigRecord,
} from '@/components/dashboard/comunicacao/ComunicacaoIndicadores';
import { ConteudoItem } from '@/components/dashboard/comunicacao/ComunicacaoCalendario';

const safeSetItem = (key: string, value: any) => {
  try {
    localStorage.setItem(key, typeof value === 'string' ? value : JSON.stringify(value));
  } catch (e) {
    console.warn(`[localStorage] Falha ao salvar chave ${key}:`, e);
  }
};

async function safeFetch<T>(
  promise: PromiseLike<{ data: T | null; error: any }>,
  timeoutMs = 10000
): Promise<{ data: T | null; error: any }> {
  try {
    const timeout = new Promise<{ data: null; error: any }>((resolve) =>
      setTimeout(() => resolve({ data: null, error: new Error('Timeout') }), timeoutMs)
    );
    return await Promise.race([Promise.resolve(promise), timeout]);
  } catch (err: any) {
    return { data: null, error: err };
  }
}

function IndicadoresContent() {
  const [metricas, setMetricas] = useState<MetricasRedeRecord[]>([]);
  const [metaConfig, setMetaConfig] = useState<MetaConfigRecord | null>(null);
  const [conteudos, setConteudos] = useState<ConteudoItem[]>([]);
  const [projetos, setProjetos] = useState<{ id: string; nome: string; cor_identificacao?: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ type: 'success' | 'danger' | 'warning'; message: string } | null>(null);

  const supabase = createClient();

  const notify = useCallback((type: 'success' | 'danger' | 'warning', message: string) => {
    setToast({ type, message });
    setTimeout(() => {
      setToast((curr) => (curr?.message === message ? null : curr));
    }, 5500);
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [respMetricas, respMetaConfig, respCont, respProj] = await Promise.all([
        safeFetch(
          supabase
            .from('metricas_redes_sociais')
            .select(
              'id, mes, ano, seguidores, alcance_mensal, impressoes, taxa_engajamento, visualizacoes_reels, cliques_bio, novos_seguidores, fonte, updated_at'
            )
            .order('ano', { ascending: false })
            .order('mes', { ascending: false })
        ),
        safeFetch(
          supabase
            .from('meta_integracao_config')
            .select('id, instagram_account_id, ultima_sincronizacao, status_conexao')
            .maybeSingle()
        ),
        safeFetch(
          supabase
            .from('conteudos_comunicacao')
            .select(
              'id, titulo, descricao, observacoes, status, tipo_conteudo, categoria, data_publicacao, link_producao, link_publicacao, projeto_id, responsavel_id, created_at, projetos_sociais(nome, cor_identificacao), campanhas_comunicacao(titulo), voluntarios(nome_completo)'
            )
            .order('data_publicacao', { ascending: false })
        ),
        safeFetch(
          supabase
            .from('projetos_sociais')
            .select('id, nome, cor_identificacao')
            .order('nome')
        ),
      ]);

      const errors = [respMetricas?.error, respMetaConfig?.error, respCont?.error, respProj?.error].filter(Boolean);
      if (errors.length > 0) {
        console.warn('[Indicadores] Erros ao consultar Supabase:', errors);
        notify('warning', 'Alguns dados não puderam ser atualizados no momento.');
      }

      if (respMetricas?.data) {
        setMetricas(respMetricas.data as MetricasRedeRecord[]);
        safeSetItem('elo_comunicacao_metricas', respMetricas.data);
      }
      if (respMetaConfig && !respMetaConfig.error) {
        setMetaConfig((respMetaConfig.data as MetaConfigRecord) || null);
        if (respMetaConfig.data) {
          safeSetItem('elo_comunicacao_meta_config', respMetaConfig.data);
        }
      }
      if (respCont?.data) {
        setConteudos(respCont.data as ConteudoItem[]);
        safeSetItem('elo_comunicacao_conteudos', respCont.data);
      }
      if (respProj?.data) {
        setProjetos(respProj.data as any);
        safeSetItem('elo_comunicacao_projetos', respProj.data);
      }
    } catch (err) {
      console.error('Erro ao carregar dados de indicadores:', err);
      notify('danger', 'Falha de conexão ao carregar indicadores da Comunicação.');
    } finally {
      setLoading(false);
    }
  }, [supabase, notify]);

  useEffect(() => {
    try {
      const cachedMetricas = localStorage.getItem('elo_comunicacao_metricas');
      const cachedMetaConfig = localStorage.getItem('elo_comunicacao_meta_config');
      const cachedCont = localStorage.getItem('elo_comunicacao_conteudos');
      const cachedProj = localStorage.getItem('elo_comunicacao_projetos');

      if (cachedMetricas) setMetricas(JSON.parse(cachedMetricas));
      if (cachedMetaConfig) setMetaConfig(JSON.parse(cachedMetaConfig));
      if (cachedCont) setConteudos(JSON.parse(cachedCont));
      if (cachedProj) setProjetos(JSON.parse(cachedProj));

      if (cachedMetricas || cachedCont) {
        setLoading(false);
      }
    } catch (e) {
      console.warn('Erro ao restaurar cache inicial de indicadores:', e);
    }

    loadData();
  }, [loadData]);

  return (
    <div className="flex-1 flex flex-col min-w-0">
      <Topbar />

      <div className="p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto space-y-6 flex-1 overflow-y-auto">
        <PageHeader
          title="Indicadores de Comunicação"
          description="Métricas do Instagram, volume editorial por formato, distribuição por projeto social e guia da Meta Graph API"
          icon={<TrendingUp className="w-6 h-6" />}
          badge={<Badge variant="primary">Analytics &amp; Alcance</Badge>}
          action={
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={loadData}
                disabled={loading}
                icon={<RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />}
                className="min-h-[44px]"
              >
                Atualizar
              </Button>
              <Link href="/dashboard/comunicacao">
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<ArrowLeft className="w-4 h-4" />}
                  className="min-h-[44px]"
                >
                  Hub Comunicação
                </Button>
              </Link>
            </div>
          }
        />

        {toast && (
          <div
            role="status"
            className={`p-3.5 sm:p-4 rounded-xl text-xs sm:text-sm font-medium border shadow-xs flex items-center justify-between gap-3 animate-in fade-in slide-in-from-top-2 duration-200 ${
              toast.type === 'success'
                ? 'bg-[var(--color-success-soft)] text-[var(--color-success)] border-[var(--color-success)]/20'
                : toast.type === 'warning'
                ? 'bg-amber-500/10 text-amber-800 dark:text-amber-200 border-amber-500/30'
                : 'bg-[var(--color-danger-soft)] text-[var(--color-danger)] border-[var(--color-danger)]/20'
            }`}
          >
            <div className="flex items-center gap-2.5">
              {toast.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 shrink-0" />
              )}
              <span>{toast.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="p-2 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 min-w-[36px] min-h-[36px] flex items-center justify-center cursor-pointer"
              aria-label="Fechar aviso"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        <ComunicacaoIndicadores
          metricas={metricas}
          metaConfig={metaConfig}
          conteudos={conteudos}
          projetos={projetos}
          loading={loading}
          onRefresh={loadData}
        />
      </div>
    </div>
  );
}

export default function IndicadoresPage() {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-center text-sm text-[var(--text-muted)]">
          Carregando Indicadores...
        </div>
      }
    >
      <IndicadoresContent />
    </Suspense>
  );
}
