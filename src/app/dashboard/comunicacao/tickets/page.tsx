'use client';

import React, { useState, useEffect, Suspense, useCallback } from 'react';
import Link from 'next/link';
import { useSearchParams, useRouter } from 'next/navigation';
import { Topbar } from '@/components/layout/Topbar';
import { PageHeader } from '@/components/ui/PageHeader';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { createClient } from '@/lib/supabase/client';
import { useUserRole } from '@/lib/hooks/useUserRole';
import { parseDateTimeLocalToISO } from '@/lib/utils/dateTimeUtils';
import {
  Ticket,
  RefreshCw,
  ArrowLeft,
  CheckCircle2,
  AlertTriangle,
  X,
} from 'lucide-react';
import {
  ComunicacaoTickets,
  SolicitacaoComunicacaoItem,
} from '@/components/dashboard/comunicacao/ComunicacaoTickets';
import { Voluntario } from '@/components/dashboard/voluntarios/VoluntariosEquipe';

const TICKET_SELECT =
  'id, titulo, descricao_detalhes, status, urgencia, tipo_material, prazo_desejado, publico_alvo, objetivo, links_referencia, observacoes_referencia, motivo_cancelamento, resposta_comunicacao, checklist, solicitante_nome, projeto_id, solicitante_id, responsavel_comunicacao_id, conteudo_criado_id, created_at, updated_at, projetos_sociais(nome, cor_identificacao), responsavel:voluntarios!responsavel_comunicacao_id(nome_completo), solicitante:voluntarios!solicitante_id(nome_completo)';

const safeSetItem = (key: string, value: any) => {
  try {
    localStorage.setItem(key, typeof value === 'string' ? value : JSON.stringify(value));
  } catch (e) {
    console.warn(`[localStorage] Falha ao salvar chave ${key}:`, e);
  }
};

async function safeFetch<T>(
  promise: PromiseLike<{ data: T | null; error: any }>,
  timeoutMs = 8000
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

function normalizeName(name?: string | null): string {
  return (name || '').trim().toLowerCase();
}

function TicketsContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const novoParam = searchParams.get('novo') === 'true';

  const {
    canManageComunicacao,
    isComunicacao,
    isAdmin,
    voluntarioId,
    nomeCompleto,
    areaAtuacao,
    loading: roleLoading,
  } = useUserRole();

  const [tickets, setTickets] = useState<SolicitacaoComunicacaoItem[]>([]);
  const [projetos, setProjetos] = useState<{ id: string; nome: string; cor_identificacao?: string }[]>([]);
  const [voluntarios, setVoluntarios] = useState<Voluntario[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ type: 'success' | 'danger' | 'warning'; message: string } | null>(null);

  const supabase = createClient();

  const notify = useCallback((type: 'success' | 'danger' | 'warning', message: string) => {
    setToast({ type, message });
    setTimeout(() => {
      setToast((curr) => (curr?.message === message ? null : curr));
    }, 5500);
  }, []);

  const isTicketOwner = useCallback(
    (ticket?: Partial<SolicitacaoComunicacaoItem> | null) => {
      if (!ticket) return false;
      if (voluntarioId && ticket.solicitante_id === voluntarioId) return true;
      if (!ticket.solicitante_id && nomeCompleto && ticket.solicitante_nome) {
        return normalizeName(ticket.solicitante_nome) === normalizeName(nomeCompleto);
      }
      return false;
    },
    [voluntarioId, nomeCompleto]
  );

  const loadInitialData = useCallback(async () => {
    setLoading(true);
    try {
      const [respTick, respProj, respVol] = await Promise.all([
        safeFetch(
          supabase
            .from('solicitacoes_comunicacao')
            .select(TICKET_SELECT)
            .order('created_at', { ascending: false })
        ),
        safeFetch(
          supabase
            .from('projetos_sociais')
            .select('id, nome, cor_identificacao')
            .order('nome')
        ),
        safeFetch(
          supabase
            .from('voluntarios')
            .select('id, nome_completo, area_atuacao, funcao, status')
            .order('nome_completo')
        ),
      ]);

      if (respTick?.error) {
        console.error('Erro ao carregar solicitações:', respTick.error);
        notify('warning', 'Não foi possível atualizar todas as solicitações. Exibindo dados em cache.');
      } else if (respTick?.data) {
        const list = respTick.data as SolicitacaoComunicacaoItem[];
        setTickets(list);
        safeSetItem('elo_comunicacao_tickets', list);
      }

      if (respProj?.data) {
        setProjetos(respProj.data as any);
        safeSetItem('elo_comunicacao_projetos', respProj.data);
      }

      if (respVol?.data) {
        setVoluntarios(respVol.data as Voluntario[]);
        safeSetItem('elo_comunicacao_voluntarios', respVol.data);
      }
    } catch (err) {
      console.error('Erro ao carregar solicitações e tickets:', err);
      notify('danger', 'Falha de conexão ao carregar tickets.');
    } finally {
      setLoading(false);
    }
  }, [supabase, notify]);

  useEffect(() => {
    try {
      const cachedTick = localStorage.getItem('elo_comunicacao_tickets');
      const cachedProj = localStorage.getItem('elo_comunicacao_projetos');
      const cachedVol = localStorage.getItem('elo_comunicacao_voluntarios');

      if (cachedTick) setTickets(JSON.parse(cachedTick));
      if (cachedProj) setProjetos(JSON.parse(cachedProj));
      if (cachedVol) setVoluntarios(JSON.parse(cachedVol));

      if (cachedTick || cachedProj) {
        setLoading(false);
      }
    } catch (e) {
      console.warn('Erro ao restaurar cache inicial de tickets:', e);
    }

    loadInitialData();
  }, [loadInitialData]);

  const handleSaveTicket = async (ticket: Partial<SolicitacaoComunicacaoItem>) => {
    try {
      const proj = ticket.projeto_id !== undefined ? projetos.find((p) => p.id === ticket.projeto_id) : undefined;
      const volResp =
        ticket.responsavel_comunicacao_id !== undefined
          ? voluntarios.find((v) => v.id === ticket.responsavel_comunicacao_id)
          : undefined;

      if (ticket.id && !ticket.id.startsWith('local-')) {
        const existing = tickets.find((t) => t.id === ticket.id);

        if (!canManageComunicacao) {
          const canEditOwn =
            existing &&
            isTicketOwner(existing) &&
            (existing.status === 'pendente' || existing.status === 'em_analise');

          if (!canEditOwn) {
            const msg =
              'Apenas membros da equipe de Comunicação podem gerenciar, responder ou editar solicitações em andamento ou de outros voluntários.';
            notify('danger', msg);
            throw new Error(msg);
          }
        }

        const updatePayload: Record<string, any> = {
          updated_at: new Date().toISOString(),
        };
        if (ticket.titulo !== undefined) updatePayload.titulo = ticket.titulo;
        if (ticket.projeto_id !== undefined) updatePayload.projeto_id = ticket.projeto_id;
        if (ticket.solicitante_id !== undefined) updatePayload.solicitante_id = ticket.solicitante_id;
        if (ticket.solicitante_nome !== undefined) updatePayload.solicitante_nome = ticket.solicitante_nome;
        if (ticket.tipo_material !== undefined) updatePayload.tipo_material = ticket.tipo_material;
        if (ticket.publico_alvo !== undefined) updatePayload.publico_alvo = ticket.publico_alvo;
        if (ticket.objetivo !== undefined) updatePayload.objetivo = ticket.objetivo;
        if (ticket.descricao_detalhes !== undefined) updatePayload.descricao_detalhes = ticket.descricao_detalhes;
        if (ticket.prazo_desejado !== undefined) updatePayload.prazo_desejado = ticket.prazo_desejado;
        if (ticket.urgencia !== undefined) updatePayload.urgencia = ticket.urgencia;
        if (ticket.links_referencia !== undefined) updatePayload.links_referencia = ticket.links_referencia;
        if (ticket.observacoes_referencia !== undefined) updatePayload.observacoes_referencia = ticket.observacoes_referencia;

        if (canManageComunicacao) {
          if (ticket.status !== undefined) updatePayload.status = ticket.status;
          if (ticket.motivo_cancelamento !== undefined) updatePayload.motivo_cancelamento = ticket.motivo_cancelamento;
          if (ticket.resposta_comunicacao !== undefined) updatePayload.resposta_comunicacao = ticket.resposta_comunicacao;
          if (ticket.responsavel_comunicacao_id !== undefined) {
            updatePayload.responsavel_comunicacao_id = ticket.responsavel_comunicacao_id;
          }
          if (ticket.conteudo_criado_id !== undefined) updatePayload.conteudo_criado_id = ticket.conteudo_criado_id;
        }

        const { data, error } = await supabase
          .from('solicitacoes_comunicacao')
          .update(updatePayload)
          .eq('id', ticket.id)
          .select(TICKET_SELECT)
          .single();

        if (error) throw error;

        if (data) {
          setTickets((prev) => {
            const next = prev.map((t) => (t.id === ticket.id ? (data as SolicitacaoComunicacaoItem) : t));
            safeSetItem('elo_comunicacao_tickets', next);
            return next;
          });
        } else {
          setTickets((prev) => {
            const next = prev.map((t) =>
              t.id === ticket.id
                ? ({
                    ...t,
                    ...updatePayload,
                    ...(proj !== undefined
                      ? { projetos_sociais: proj ? { nome: proj.nome, cor_identificacao: proj.cor_identificacao } : null }
                      : {}),
                    ...(volResp !== undefined
                      ? { responsavel: volResp ? { nome_completo: volResp.nome_completo } : null }
                      : {}),
                  } as SolicitacaoComunicacaoItem)
                : t
            );
            safeSetItem('elo_comunicacao_tickets', next);
            return next;
          });
        }

        notify('success', 'Solicitação atualizada com sucesso.');
      } else {
        const resolvedSolicitanteId =
          ticket.solicitante_id !== undefined ? ticket.solicitante_id : voluntarioId || null;
        const resolvedSolicitanteNome =
          ticket.solicitante_nome !== undefined
            ? ticket.solicitante_nome
            : nomeCompleto || null;

        const payload: Record<string, any> = {
          titulo: ticket.titulo || 'Nova Solicitação',
          projeto_id: ticket.projeto_id || null,
          solicitante_id: resolvedSolicitanteId,
          solicitante_nome: resolvedSolicitanteNome,
          tipo_material: ticket.tipo_material || 'carrossel',
          publico_alvo: ticket.publico_alvo || null,
          objetivo: ticket.objetivo || null,
          descricao_detalhes: ticket.descricao_detalhes || null,
          prazo_desejado: ticket.prazo_desejado || null,
          urgencia: ticket.urgencia || 'normal',
          links_referencia: ticket.links_referencia || null,
          observacoes_referencia: ticket.observacoes_referencia || null,
          status: canManageComunicacao && ticket.status ? ticket.status : 'pendente',
          motivo_cancelamento: canManageComunicacao ? ticket.motivo_cancelamento || null : null,
          resposta_comunicacao: canManageComunicacao ? ticket.resposta_comunicacao || null : null,
          responsavel_comunicacao_id: canManageComunicacao ? ticket.responsavel_comunicacao_id || null : null,
          conteudo_criado_id: canManageComunicacao ? ticket.conteudo_criado_id || null : null,
          updated_at: new Date().toISOString(),
        };

        const { data, error } = await supabase
          .from('solicitacoes_comunicacao')
          .insert([payload])
          .select(TICKET_SELECT)
          .single();

        if (error) throw error;

        if (data) {
          setTickets((prev) => {
            const next = [data as SolicitacaoComunicacaoItem, ...prev];
            safeSetItem('elo_comunicacao_tickets', next);
            return next;
          });
        }

        notify('success', 'Solicitação enviada para a equipe de Comunicação!');
      }
    } catch (err: any) {
      console.error('Erro ao salvar ticket:', err);
      const message = err?.message || 'falha inesperada ao gravar no banco.';
      notify('danger', `Erro ao salvar solicitação: ${message}`);
      throw err;
    }
  };

  const handleDeleteTicket = async (id: string) => {
    const existing = tickets.find((t) => t.id === id);
    if (!canManageComunicacao) {
      const canDeleteOwn =
        existing &&
        isTicketOwner(existing) &&
        (existing.status === 'pendente' || existing.status === 'em_analise');
      if (!canDeleteOwn) {
        const msg = 'Apenas a equipe de Comunicação ou o solicitante (enquanto pendente) pode excluir esta solicitação.';
        notify('danger', msg);
        throw new Error(msg);
      }
    }

    try {
      const { error } = await supabase.from('solicitacoes_comunicacao').delete().eq('id', id);
      if (error) throw error;

      setTickets((prev) => {
        const next = prev.filter((t) => t.id !== id);
        safeSetItem('elo_comunicacao_tickets', next);
        return next;
      });
      notify('success', 'Solicitação excluída com sucesso.');
    } catch (err: any) {
      console.error('Erro ao excluir ticket:', err);
      notify('danger', `Erro ao excluir solicitação: ${err?.message || 'falha inesperada.'}`);
      await loadInitialData();
      throw err;
    }
  };

  const handleConvertToConteudo = async (ticket: SolicitacaoComunicacaoItem) => {
    if (!canManageComunicacao) {
      notify('danger', 'Apenas membros da equipe de Comunicação podem agendar demandas no Calendário Editorial.');
      return;
    }

    const tipoMap: Record<string, string> = {
      carrossel: 'carrossel',
      reels: 'reels',
      stories: 'stories',
      estatico: 'estatico',
      video_longo: 'video_longo',
      artigo: 'artigo',
    };

    let dataPublicacaoISO = new Date().toISOString();
    if (ticket.prazo_desejado) {
      const dateOnlyMatch = ticket.prazo_desejado.match(/^(\d{4}-\d{2}-\d{2})$/);
      dataPublicacaoISO = dateOnlyMatch
        ? parseDateTimeLocalToISO(`${dateOnlyMatch[1]}T12:00`)
        : parseDateTimeLocalToISO(ticket.prazo_desejado);
    }

    const roteiroParts = [
      ticket.objetivo ? `Objetivo: ${ticket.objetivo}` : null,
      ticket.publico_alvo ? `Público: ${ticket.publico_alvo}` : null,
    ].filter(Boolean);

    const prefill = {
      titulo: ticket.titulo,
      projeto_id: ticket.projeto_id || undefined,
      tipo_conteudo: tipoMap[ticket.tipo_material] || 'carrossel',
      observacoes:
        [
          ticket.descricao_detalhes,
          ticket.observacoes_referencia
            ? `[Destaques da Referência / Inspiração]:\n${ticket.observacoes_referencia}`
            : null,
        ]
          .filter(Boolean)
          .join('\n\n') || undefined,
      roteiro_legenda: roteiroParts.length > 0 ? roteiroParts.join('\n') : undefined,
      data_publicacao: dataPublicacaoISO,
      categoria: 'avulso',
      link_producao: ticket.links_referencia || undefined,
      status: 'producao',
    };

    try {
      sessionStorage.setItem('elo_prefill_conteudo', JSON.stringify(prefill));
    } catch (e) {
      console.warn('Erro ao salvar prefill no sessionStorage:', e);
    }

    try {
      await handleSaveTicket({ id: ticket.id, status: 'em_producao' });
      router.push('/dashboard/comunicacao/gestao?tab=calendario');
    } catch {
      // Erro já notificado via Toast em handleSaveTicket
    }
  };

  return (
    <div className="flex-1 flex flex-col min-w-0">
      <Topbar />

      <div className="p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto space-y-6 flex-1 overflow-y-auto">
        <PageHeader
          title="Solicitações & Tickets"
          description="Central de pedidos de materiais, peças gráficas, brindes e coberturas para voluntários e projetos"
          icon={<Ticket className="w-6 h-6" />}
          badge={<Badge variant="primary">Tickets &amp; Demandas</Badge>}
          action={
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={loadInitialData}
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

        <ComunicacaoTickets
          tickets={tickets}
          projetos={projetos}
          voluntarios={voluntarios}
          loading={loading || roleLoading}
          onRefresh={loadInitialData}
          onSaveTicket={handleSaveTicket}
          onDeleteTicket={handleDeleteTicket}
          onConvertToConteudo={handleConvertToConteudo}
          onNotify={notify}
          canManageComunicacao={canManageComunicacao}
          isComunicacao={isComunicacao}
          isAdmin={isAdmin}
          currentVoluntarioId={voluntarioId}
          currentUserName={nomeCompleto}
          currentUserArea={areaAtuacao}
          initialOpenNew={novoParam}
        />
      </div>
    </div>
  );
}

export default function TicketsPage() {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-center text-sm text-[var(--text-muted)]">
          Carregando Solicitações &amp; Tickets...
        </div>
      }
    >
      <TicketsContent />
    </Suspense>
  );
}
