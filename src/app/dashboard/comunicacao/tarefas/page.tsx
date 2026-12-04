'use client';

import React, { useState, useEffect, Suspense, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Topbar } from '@/components/layout/Topbar';
import { PageHeader } from '@/components/ui/PageHeader';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { createClient } from '@/lib/supabase/client';
import { useUserRole } from '@/lib/hooks/useUserRole';
import {
  Layers,
  RefreshCw,
  ArrowLeft,
  CheckCircle2,
  AlertTriangle,
  X,
} from 'lucide-react';
import {
  ComunicacaoTarefasKanban,
  TarefaAvulsaItem,
  ChecklistItem,
} from '@/components/dashboard/comunicacao/ComunicacaoTarefasKanban';
import { ConteudoItem } from '@/components/dashboard/comunicacao/ComunicacaoCalendario';
import { SolicitacaoComunicacaoItem } from '@/components/dashboard/comunicacao/ComunicacaoTickets';
import { Voluntario } from '@/components/dashboard/voluntarios/VoluntariosEquipe';

const TAREFA_SELECT =
  'id, titulo, descricao, status, prioridade, data_limite, etiquetas, checklist, projeto_id, responsavel_id, motivo_cancelamento, created_at, updated_at, projetos_sociais(nome, cor_identificacao), voluntarios(nome_completo)';

const safeSetItem = (key: string, value: any) => {
  try {
    localStorage.setItem(key, typeof value === 'string' ? value : JSON.stringify(value));
  } catch (e) {
    console.warn(`[localStorage] Falha ao salvar chave ${key}:`, e);
  }
};

async function safeFetch<T>(
  promise: PromiseLike<{ data: T | null; error: any }>,
  timeoutMs = 12000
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

function TarefasContent() {
  const router = useRouter();
  const supabase = createClient();

  const {
    canManageComunicacao,
    isComunicacao,
    voluntarioId,
    loading: roleLoading,
  } = useUserRole();

  const [tarefas, setTarefas] = useState<TarefaAvulsaItem[]>([]);
  const [conteudos, setConteudos] = useState<ConteudoItem[]>([]);
  const [tickets, setTickets] = useState<SolicitacaoComunicacaoItem[]>([]);
  const [projetos, setProjetos] = useState<{ id: string; nome: string; cor_identificacao?: string }[]>([]);
  const [voluntarios, setVoluntarios] = useState<Voluntario[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ type: 'success' | 'danger' | 'warning'; message: string } | null>(null);

  const notify = useCallback((type: 'success' | 'danger' | 'warning', message: string) => {
    setToast({ type, message });
    setTimeout(() => {
      setToast((curr) => (curr?.message === message ? null : curr));
    }, 5500);
  }, []);

  const loadNetworkData = useCallback(async () => {
    setLoading(true);
    try {
      const [respProj, respVol, respTar, respCont, respTick] = await Promise.all([
        safeFetch(supabase.from('projetos_sociais').select('id, nome, cor_identificacao').order('nome')),
        safeFetch(
          supabase
            .from('voluntarios')
            .select('id, nome_completo, area_atuacao, funcao, status')
            .order('nome_completo')
        ),
        safeFetch(
          supabase
            .from('tarefas_comunicacao')
            .select(TAREFA_SELECT)
            .order('created_at', { ascending: false })
        ),
        safeFetch(
          supabase
            .from('conteudos_comunicacao')
            .select(
              'id, titulo, descricao, observacoes, roteiro_legenda, status, tipo_conteudo, categoria, data_publicacao, link_producao, link_publicacao, checklist, projeto_id, responsavel_id, motivo_cancelamento, created_at, projetos_sociais(nome, cor_identificacao), campanhas_comunicacao(titulo), voluntarios(nome_completo)'
            )
            .order('data_publicacao', { ascending: true })
        ),
        safeFetch(
          supabase
            .from('solicitacoes_comunicacao')
            .select(
              'id, titulo, descricao_detalhes, status, urgencia, tipo_material, prazo_desejado, publico_alvo, objetivo, links_referencia, observacoes_referencia, resposta_comunicacao, checklist, solicitante_nome, projeto_id, solicitante_id, responsavel_comunicacao_id, conteudo_criado_id, motivo_cancelamento, created_at, projetos_sociais(nome, cor_identificacao), responsavel:voluntarios!responsavel_comunicacao_id(nome_completo), solicitante:voluntarios!solicitante_id(nome_completo)'
            )
            .order('created_at', { ascending: false })
        ),
      ]);

      const hasError =
        Boolean(respTar?.error) || Boolean(respCont?.error) || Boolean(respTick?.error);

      if (respProj?.error) console.warn('[Kanban] Erro ao carregar projetos:', respProj.error);
      if (respVol?.error) console.warn('[Kanban] Erro ao carregar voluntários:', respVol.error);
      if (respTar?.error) console.warn('[Kanban] Erro ao carregar tarefas:', respTar.error);
      if (respCont?.error) console.warn('[Kanban] Erro ao carregar conteúdos:', respCont.error);
      if (respTick?.error) console.warn('[Kanban] Erro ao carregar tickets:', respTick.error);

      if (hasError) {
        notify('warning', 'Alguns itens do quadro não puderam ser atualizados. Exibindo dados em cache.');
      }

      if (respProj?.data) {
        setProjetos(respProj.data as any);
        safeSetItem('elo_comunicacao_projetos', respProj.data);
      }
      if (respVol?.data) {
        setVoluntarios(respVol.data as Voluntario[]);
        safeSetItem('elo_comunicacao_voluntarios', respVol.data);
      }
      if (respTar?.data) {
        setTarefas(respTar.data as TarefaAvulsaItem[]);
        safeSetItem('elo_comunicacao_tarefas', respTar.data);
      }
      if (respCont?.data) {
        setConteudos(respCont.data as ConteudoItem[]);
        safeSetItem('elo_comunicacao_conteudos', respCont.data);
      }
      if (respTick?.data) {
        setTickets(respTick.data as SolicitacaoComunicacaoItem[]);
        safeSetItem('elo_comunicacao_tickets', respTick.data);
      }
    } catch (err) {
      console.error('Erro na sincronização de dados do Kanban:', err);
      notify('danger', 'Falha de conexão ao sincronizar o Quadro de Tarefas.');
    } finally {
      setLoading(false);
    }
  }, [supabase, notify]);

  // Carregamento inicial em cache (0ms)
  useEffect(() => {
    try {
      const cachedProj = localStorage.getItem('elo_comunicacao_projetos');
      const cachedVol = localStorage.getItem('elo_comunicacao_voluntarios');
      const cachedTar = localStorage.getItem('elo_comunicacao_tarefas');
      const cachedCont = localStorage.getItem('elo_comunicacao_conteudos');
      const cachedTick = localStorage.getItem('elo_comunicacao_tickets');

      if (cachedProj) setProjetos(JSON.parse(cachedProj));
      if (cachedVol) setVoluntarios(JSON.parse(cachedVol));
      if (cachedTar) setTarefas(JSON.parse(cachedTar));
      if (cachedCont) setConteudos(JSON.parse(cachedCont));
      if (cachedTick) setTickets(JSON.parse(cachedTick));

      if (cachedProj || cachedTar || cachedCont || cachedTick) {
        setLoading(false);
      }
    } catch (e) {
      console.warn('Erro ao restaurar cache inicial de tarefas:', e);
    }

    loadNetworkData();
  }, [loadNetworkData]);

  const assertCanEdit = () => {
    if (!canManageComunicacao) {
      const msg = 'Apenas membros da equipe de Comunicação ou Administração podem alterar o Quadro de Tarefas.';
      notify('danger', msg);
      throw new Error(msg);
    }
  };

  const handleSaveTarefa = async (tarefa: Partial<TarefaAvulsaItem>) => {
    assertCanEdit();

    try {
      if (tarefa.id && !tarefa.id.startsWith('local-')) {
        const updatePayload: Record<string, any> = {
          updated_at: new Date().toISOString(),
        };
        if (tarefa.titulo !== undefined) updatePayload.titulo = tarefa.titulo;
        if (tarefa.descricao !== undefined) updatePayload.descricao = tarefa.descricao;
        if (tarefa.status !== undefined) updatePayload.status = tarefa.status;
        if (tarefa.prioridade !== undefined) updatePayload.prioridade = tarefa.prioridade;
        if (tarefa.projeto_id !== undefined) updatePayload.projeto_id = tarefa.projeto_id;
        if (tarefa.responsavel_id !== undefined) updatePayload.responsavel_id = tarefa.responsavel_id;
        if (tarefa.data_limite !== undefined) updatePayload.data_limite = tarefa.data_limite;
        if (tarefa.etiquetas !== undefined) updatePayload.etiquetas = tarefa.etiquetas;
        if (tarefa.checklist !== undefined) updatePayload.checklist = tarefa.checklist;
        if (tarefa.motivo_cancelamento !== undefined) {
          updatePayload.motivo_cancelamento = tarefa.motivo_cancelamento;
        }

        const { data, error } = await supabase
          .from('tarefas_comunicacao')
          .update(updatePayload)
          .eq('id', tarefa.id)
          .select(TAREFA_SELECT)
          .single();

        if (error) throw error;

        if (data) {
          setTarefas((prev) => {
            const next = prev.map((t) => (t.id === tarefa.id ? (data as TarefaAvulsaItem) : t));
            safeSetItem('elo_comunicacao_tarefas', next);
            return next;
          });
        }
        notify('success', 'Tarefa atualizada com sucesso.');
      } else {
        const payload: Record<string, any> = {
          titulo: tarefa.titulo || 'Nova Tarefa',
          descricao: tarefa.descricao || null,
          status: tarefa.status || 'a_fazer',
          prioridade: tarefa.prioridade || 'normal',
          projeto_id: tarefa.projeto_id || null,
          responsavel_id: tarefa.responsavel_id || null,
          data_limite: tarefa.data_limite || null,
          etiquetas: tarefa.etiquetas || [],
          checklist: tarefa.checklist || [],
          motivo_cancelamento: tarefa.motivo_cancelamento || null,
          updated_at: new Date().toISOString(),
        };

        const { data, error } = await supabase
          .from('tarefas_comunicacao')
          .insert([payload])
          .select(TAREFA_SELECT)
          .single();

        if (error) throw error;

        if (data) {
          setTarefas((prev) => {
            const next = [data as TarefaAvulsaItem, ...prev];
            safeSetItem('elo_comunicacao_tarefas', next);
            return next;
          });
        }
        notify('success', 'Nova tarefa adicionada ao quadro.');
      }
    } catch (err: any) {
      console.error('Erro ao salvar tarefa:', err);
      notify('danger', 'Erro ao salvar tarefa: ' + (err?.message || 'falha inesperada.'));
      throw err;
    }
  };

  const handleDeleteTarefa = async (id: string) => {
    assertCanEdit();

    try {
      const { error } = await supabase.from('tarefas_comunicacao').delete().eq('id', id);
      if (error) throw error;

      setTarefas((prev) => {
        const next = prev.filter((t) => t.id !== id);
        safeSetItem('elo_comunicacao_tarefas', next);
        return next;
      });
      notify('success', 'Tarefa excluída do quadro.');
    } catch (err: any) {
      console.error('Erro ao excluir tarefa:', err);
      notify('danger', 'Erro ao excluir tarefa: ' + (err?.message || 'falha inesperada.'));
      await loadNetworkData();
      throw err;
    }
  };

  const handleUpdateConteudoStatus = async (
    id: string,
    status: ConteudoItem['status'],
    motivoCancelamento?: string | null
  ) => {
    assertCanEdit();

    const prevSnapshot = conteudos;
    const patch: Record<string, any> = {
      status,
      updated_at: new Date().toISOString(),
    };
    if (motivoCancelamento !== undefined) {
      patch.motivo_cancelamento = motivoCancelamento;
    }

    setConteudos((prev) => {
      const next = prev.map((c) => (c.id === id ? { ...c, ...patch } : c));
      safeSetItem('elo_comunicacao_conteudos', next);
      return next;
    });

    try {
      const { error } = await supabase.from('conteudos_comunicacao').update(patch).eq('id', id);
      if (error) throw error;
      notify('success', status === 'cancelado' ? 'Publicação cancelada.' : 'Etapa da publicação atualizada.');
    } catch (err: any) {
      console.error('Erro ao atualizar status do conteúdo:', err);
      setConteudos(prevSnapshot);
      safeSetItem('elo_comunicacao_conteudos', prevSnapshot);
      notify('danger', 'Erro ao mover publicação: ' + (err?.message || 'falha inesperada.'));
    }
  };

  const handleUpdateTicketStatus = async (
    id: string,
    status: SolicitacaoComunicacaoItem['status'],
    motivoCancelamento?: string | null
  ) => {
    assertCanEdit();

    const prevSnapshot = tickets;
    const patch: Record<string, any> = {
      status,
      updated_at: new Date().toISOString(),
    };
    if (motivoCancelamento !== undefined) {
      patch.motivo_cancelamento = motivoCancelamento;
    }

    setTickets((prev) => {
      const next = prev.map((t) => (t.id === id ? { ...t, ...patch } : t));
      safeSetItem('elo_comunicacao_tickets', next);
      return next;
    });

    try {
      const { error } = await supabase.from('solicitacoes_comunicacao').update(patch).eq('id', id);
      if (error) throw error;
      notify('success', status === 'cancelado' ? 'Demanda cancelada.' : 'Etapa da demanda atualizada.');
    } catch (err: any) {
      console.error('Erro ao atualizar status do ticket:', err);
      setTickets(prevSnapshot);
      safeSetItem('elo_comunicacao_tickets', prevSnapshot);
      notify('danger', 'Erro ao mover demanda: ' + (err?.message || 'falha inesperada.'));
    }
  };

  // Atualização em tempo real de Checklist para qualquer item
  const handleUpdateChecklist = async (
    id: string,
    origem: 'conteudo' | 'ticket' | 'tarefa',
    checklist: ChecklistItem[]
  ) => {
    assertCanEdit();

    try {
      const updatedAt = new Date().toISOString();
      if (origem === 'tarefa') {
        const prev = tarefas;
        setTarefas((curr) => {
          const next = curr.map((t) => (t.id === id ? { ...t, checklist } : t));
          safeSetItem('elo_comunicacao_tarefas', next);
          return next;
        });
        const { error } = await supabase
          .from('tarefas_comunicacao')
          .update({ checklist, updated_at: updatedAt })
          .eq('id', id);
        if (error) {
          setTarefas(prev);
          safeSetItem('elo_comunicacao_tarefas', prev);
          throw error;
        }
      } else if (origem === 'conteudo') {
        const prev = conteudos;
        setConteudos((curr) => {
          const next = curr.map((c) => (c.id === id ? ({ ...c, checklist } as any) : c));
          safeSetItem('elo_comunicacao_conteudos', next);
          return next;
        });
        const { error } = await supabase
          .from('conteudos_comunicacao')
          .update({ checklist, updated_at: updatedAt })
          .eq('id', id);
        if (error) {
          setConteudos(prev);
          safeSetItem('elo_comunicacao_conteudos', prev);
          throw error;
        }
      } else if (origem === 'ticket') {
        const prev = tickets;
        setTickets((curr) => {
          const next = curr.map((t) => (t.id === id ? ({ ...t, checklist } as any) : t));
          safeSetItem('elo_comunicacao_tickets', next);
          return next;
        });
        const { error } = await supabase
          .from('solicitacoes_comunicacao')
          .update({ checklist, updated_at: updatedAt })
          .eq('id', id);
        if (error) {
          setTickets(prev);
          safeSetItem('elo_comunicacao_tickets', prev);
          throw error;
        }
      }
    } catch (err: any) {
      console.error('Erro ao atualizar checklist:', err);
      notify('danger', 'Erro ao salvar item do checklist: ' + (err?.message || 'falha inesperada.'));
      throw err;
    }
  };

  return (
    <div className="flex-1 flex flex-col min-w-0">
      <Topbar />

      <div className="p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto space-y-6 flex-1 overflow-y-auto">
        <PageHeader
          title="Quadro de Tarefas"
          description="Fluxo unificado de produção da Comunicação: Redes Sociais, Tickets aprovados e Tarefas Operacionais"
          icon={<Layers className="w-6 h-6" />}
          badge={<Badge variant="primary">Fluxo Kanban</Badge>}
          action={
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={loadNetworkData}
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
                ? 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/20'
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

        <ComunicacaoTarefasKanban
          tarefas={tarefas}
          conteudos={conteudos}
          tickets={tickets}
          projetos={projetos}
          voluntarios={voluntarios}
          loading={(loading || roleLoading) && tarefas.length === 0 && conteudos.length === 0}
          canEdit={canManageComunicacao}
          isComunicacao={isComunicacao}
          currentVoluntarioId={voluntarioId}
          onRefresh={loadNetworkData}
          onNotify={notify}
          onSaveTarefa={handleSaveTarefa}
          onDeleteTarefa={handleDeleteTarefa}
          onUpdateConteudoStatus={handleUpdateConteudoStatus}
          onUpdateTicketStatus={handleUpdateTicketStatus}
          onUpdateChecklist={handleUpdateChecklist}
          onNavigateToTab={(tab) => {
            if (tab === 'tickets') {
              router.push('/dashboard/comunicacao/tickets');
            } else {
              router.push(`/dashboard/comunicacao/gestao?tab=${tab}`);
            }
          }}
        />
      </div>
    </div>
  );
}

export default function TarefasPage() {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-center text-sm text-[var(--text-muted)]">
          Carregando Quadro de Tarefas...
        </div>
      }
    >
      <TarefasContent />
    </Suspense>
  );
}
