'use client';

import React, { useState, useEffect, use } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Topbar } from '@/components/layout/Topbar';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Modal } from '@/components/ui/Modal';
import { DetailPanel } from '@/components/ui/DetailPanel';
import { DataTable, Column } from '@/components/ui/DataTable';
import { createClient } from '@/lib/supabase/client';
import {
  Target,
  ArrowLeft,
  Users,
  CreditCard,
  Edit3,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  X,
  Loader2,
  RefreshCw,
  MessageCircle,
  Mail,
  Phone,
  Save,
} from 'lucide-react';

interface ProgramaDetails {
  id: string;
  nome: string;
  descricao: string | null;
  tipo: string;
  gateway?: string;
  status: string;
  meta_mensal: number;
  projeto_id: string | null;
  created_at: string;
  projetos_sociais?: {
    id: string;
    nome: string;
    icone: string;
    cor_identificacao: string;
  } | null;
}

interface ProjetoOption {
  id: string;
  nome: string;
}

interface PlanoAsaas {
  id: string;
  name: string;
  amount: number;
  cycle: string;
  description: string;
  active: boolean;
  programa_captacao_id?: string | null;
}

interface Assinante {
  id: string;
  name: string;
  email: string;
  cpf: string;
  phone: string;
  status: string;
  created_at: string;
  plano_nome?: string;
  plano_valor?: number;
  status_assinatura?: string;
}

function openWhatsApp(telefone: string | null | undefined, nome: string) {
  if (!telefone || telefone === '-') return;
  let cleanPhone = telefone.replace(/\D/g, '');
  if (!cleanPhone) return;
  if (cleanPhone.length >= 10 && cleanPhone.length <= 11) {
    cleanPhone = `55${cleanPhone}`;
  }
  const message = `Olá *${nome || 'apoiador(a)'}*, aqui é da equipe do Instituto Ádapo, tudo bem?\n\nGostaríamos de agradecer pelo seu apoio recorrente!`;
  window.open(`https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`, '_blank', 'noopener,noreferrer');
}

export default function DetalheProgramaPage({ params }: { params: Promise<{ id: string }> }) {
  const { id: programaId } = use(params);
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [programa, setPrograma] = useState<ProgramaDetails | null>(null);
  const [projetos, setProjetos] = useState<ProjetoOption[]>([]);
  const [planos, setPlanos] = useState<PlanoAsaas[]>([]);
  const [assinantes, setAssinantes] = useState<Assinante[]>([]);
  const [mrrAtual, setMrrAtual] = useState(0);

  // DetailPanel do Assinante
  const [selectedAssinante, setSelectedAssinante] = useState<Assinante | null>(null);

  // Modal de Edição do Programa
  const [showEditModal, setShowEditModal] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editForm, setEditForm] = useState({
    nome: '',
    projeto_id: '',
    meta_mensal: '',
    tipo: 'recorrente',
    gateway: 'asaas',
    status: 'ativo',
    descricao: '',
  });

  // Modal de Exclusão do Programa
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  // Notificação Toast
  const [toast, setToast] = useState<{ type: 'success' | 'danger'; message: string } | null>(null);

  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => setToast(null), 4000);
      return () => clearTimeout(timer);
    }
  }, [toast]);

  const fetchDetails = async () => {
    setLoading(true);
    setFetchError(null);
    const supabase = createClient();

    try {
      const [
        { data: progData, error: progErr },
        { data: projetosData },
        { data: plansData },
        { data: subData },
      ] = await Promise.all([
        supabase
          .from('programas_captacao')
          .select('*, projetos_sociais (id, nome, icone, cor_identificacao)')
          .eq('id', programaId)
          .single(),
        supabase.from('projetos_sociais').select('id, nome').order('nome'),
        supabase.from('plans').select('*').order('amount', { ascending: true }),
        supabase
          .from('subscribers')
          .select(
            'id, name, email, cpf, phone, status, created_at, plans (name, amount, programa_captacao_id), subscriptions (status, payment_method)'
          ),
      ]);

      if (progErr) throw progErr;

      if (progData) {
        const p = progData as ProgramaDetails;
        setPrograma(p);
        setEditForm({
          nome: p.nome || '',
          projeto_id: p.projeto_id || '',
          meta_mensal: String(p.meta_mensal || ''),
          tipo: p.tipo || 'recorrente',
          gateway: p.gateway || 'asaas',
          status: p.status || 'ativo',
          descricao: p.descricao || '',
        });

        const isProgramaPrincipal = p.nome?.includes('Aliança dos Ventos');

        if (plansData) {
          const planosFiltrados = (plansData as PlanoAsaas[]).filter(
            (pl) =>
              pl.programa_captacao_id === programaId ||
              (!pl.programa_captacao_id && isProgramaPrincipal)
          );
          setPlanos(planosFiltrados);
        }

        if (subData) {
          let calcMrr = 0;
          const listFormatted: Assinante[] = [];

          subData.forEach((s: any) => {
            const subProgId = s.plans?.programa_captacao_id;
            const belongsToProgram =
              subProgId === programaId || (!subProgId && isProgramaPrincipal);

            if (!belongsToProgram) return;

            const subStatus = s.subscriptions?.[0]?.status || s.status || 'ACTIVE';
            const pAmount = Number(s.plans?.amount || 0);

            if (subStatus === 'ACTIVE') {
              calcMrr += pAmount;
            }

            listFormatted.push({
              id: s.id,
              name: s.name || 'Doador sem nome',
              email: s.email || '-',
              cpf: s.cpf || '-',
              phone: s.phone || '-',
              status: s.status,
              created_at: s.created_at,
              plano_nome: s.plans?.name || 'Recorrente',
              plano_valor: pAmount,
              status_assinatura: subStatus,
            });
          });

          setAssinantes(listFormatted);
          setMrrAtual(calcMrr);
        }
      }

      if (projetosData) {
        setProjetos(projetosData as ProjetoOption[]);
      }
    } catch (err: any) {
      console.error('Erro ao carregar detalhes do programa:', err);
      setFetchError(err?.message || 'Não foi possível carregar os dados do programa.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDetails();
  }, [programaId]);

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editForm.nome.trim()) {
      setToast({ type: 'danger', message: 'Informe o nome do programa.' });
      return;
    }
    setSavingEdit(true);

    try {
      const supabase = createClient();
      const { error } = await supabase
        .from('programas_captacao')
        .update({
          nome: editForm.nome.trim(),
          projeto_id: editForm.projeto_id || null,
          meta_mensal: editForm.meta_mensal ? parseFloat(editForm.meta_mensal) : 0,
          tipo: editForm.tipo,
          gateway: editForm.gateway,
          status: editForm.status,
          descricao: editForm.descricao,
        })
        .eq('id', programaId);

      if (error) throw error;

      setShowEditModal(false);
      setToast({ type: 'success', message: 'Programa atualizado com sucesso!' });
      await fetchDetails();
    } catch (err: any) {
      console.error('Erro ao atualizar programa:', err);
      setToast({ type: 'danger', message: 'Erro ao atualizar programa: ' + err.message });
    } finally {
      setSavingEdit(false);
    }
  };

  const handleConfirmDelete = async () => {
    setIsDeleting(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.from('programas_captacao').delete().eq('id', programaId);
      if (error) throw error;
      router.push('/dashboard/doacoes');
    } catch (err: any) {
      console.error('Erro ao excluir programa:', err);
      setToast({ type: 'danger', message: 'Erro ao excluir programa: ' + err.message });
      setIsDeleting(false);
    }
  };

  const columnsAssinantes: Column<Assinante>[] = [
    {
      key: 'name',
      header: 'Assinante / Doador',
      render: (item) => (
        <div>
          <p className="font-semibold text-[var(--text-primary)]">{item.name}</p>
          <p className="text-[11px] font-mono text-[var(--text-muted)]">CPF: {item.cpf}</p>
        </div>
      ),
    },
    {
      key: 'email',
      header: 'Contato',
      render: (item) => (
        <div className="text-xs">
          <p className="text-[var(--text-primary)]">{item.email}</p>
          <p className="text-[11px] text-[var(--text-muted)] font-mono">{item.phone}</p>
        </div>
      ),
    },
    {
      key: 'plano_nome',
      header: 'Plano Assinado',
      render: (item) => (
        <div>
          <span className="text-xs font-semibold text-[var(--text-primary)]">{item.plano_nome}</span>
          <p className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400 font-bold">
            R$ {item.plano_valor?.toLocaleString('pt-BR', { minimumFractionDigits: 2 })} / mês
          </p>
        </div>
      ),
    },
    {
      key: 'status_assinatura',
      header: 'Status Asaas',
      render: (item) => {
        let variant: 'success' | 'warning' | 'danger' | 'neutral' = 'neutral';
        if (item.status_assinatura === 'ACTIVE') variant = 'success';
        if (item.status_assinatura === 'OVERDUE') variant = 'warning';
        if (item.status_assinatura === 'CANCELLED') variant = 'danger';

        return <Badge variant={variant}>{item.status_assinatura}</Badge>;
      },
    },
  ];

  if (loading) {
    return (
      <div className="flex-1 flex flex-col min-w-0">
        <Topbar />
        <div className="flex-1 flex flex-col items-center justify-center p-12 text-sm text-[var(--text-muted)] gap-2">
          <Loader2 className="w-6 h-6 animate-spin text-[var(--color-primary)]" />
          <span>Carregando informações do programa...</span>
        </div>
      </div>
    );
  }

  if (fetchError || !programa) {
    return (
      <div className="flex-1 flex flex-col min-w-0">
        <Topbar />
        <div className="p-6 max-w-2xl mx-auto w-full text-center space-y-4 py-16">
          <div className="w-12 h-12 rounded-xl bg-[var(--color-danger-soft)] text-[var(--color-danger)] flex items-center justify-center mx-auto">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <h2 className="font-display font-bold text-lg text-[var(--text-primary)]">
            {fetchError ? 'Erro ao carregar programa' : 'Programa de Captação não encontrado'}
          </h2>
          <p className="text-xs text-[var(--text-muted)]">
            {fetchError || 'O programa solicitado não existe ou foi removido.'}
          </p>
          <div className="flex items-center justify-center gap-3 pt-2">
            {fetchError && (
              <Button
                variant="secondary"
                onClick={fetchDetails}
                icon={<RefreshCw className="w-4 h-4" />}
                className="min-h-[44px]"
              >
                Tentar novamente
              </Button>
            )}
            <Link href="/dashboard/doacoes">
              <Button variant="primary" className="min-h-[44px]">
                Voltar para Doações
              </Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const percentMeta =
    programa.meta_mensal > 0
      ? Math.min(Math.round((mrrAtual / programa.meta_mensal) * 100), 100)
      : 0;

  return (
    <div className="flex-1 flex flex-col min-w-0">
      <Topbar />

      <main className="p-4 sm:p-6 lg:p-8 w-full max-w-7xl mx-auto space-y-6 flex-1 overflow-y-auto">
        <PageHeader
          title={programa.nome}
          description="Gestão de arrecadação recorrente, metas mensais e doadores associados ao programa"
          icon={<Target className="w-6 h-6" />}
          badge={
            <Badge
              variant={
                programa.status === 'ativo'
                  ? 'success'
                  : programa.status === 'pausado'
                  ? 'warning'
                  : 'neutral'
              }
            >
              {programa.status.toUpperCase()}
            </Badge>
          }
          action={
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                icon={<Edit3 className="w-4 h-4" />}
                onClick={() => setShowEditModal(true)}
                className="min-h-[44px]"
              >
                Editar Programa
              </Button>
              <Button
                variant="danger"
                size="sm"
                icon={<Trash2 className="w-4 h-4" />}
                onClick={() => setShowDeleteModal(true)}
                className="min-h-[44px]"
              >
                Excluir
              </Button>
              <Link href="/dashboard/doacoes">
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<ArrowLeft className="w-4 h-4" />}
                  className="min-h-[44px]"
                >
                  Voltar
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

        {/* Banner de Meta & Resumo do Programa */}
        <Card className="p-5 sm:p-6 border-[var(--border-default)]">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-[var(--color-primary-soft)] text-[var(--color-primary)] flex items-center justify-center shrink-0 shadow-xs">
                <Target className="w-6 h-6 sm:w-7 sm:h-7" />
              </div>
              <div className="space-y-1">
                <p className="text-xs font-semibold text-[var(--color-primary)]">
                  Projeto Vinculado: {programa.projetos_sociais?.nome || 'Institucional Ádapo'}
                </p>
                <p className="text-xs sm:text-sm text-[var(--text-secondary)] max-w-xl leading-relaxed">
                  {programa.descricao || 'Sem descrição registrada para este programa.'}
                </p>
              </div>
            </div>

            <div className="bg-[var(--bg-secondary)] p-4 rounded-xl border border-[var(--border-default)] w-full md:min-w-[260px] md:w-auto space-y-2">
              <div className="flex justify-between text-xs">
                <span className="text-[var(--text-muted)] font-medium">Progresso da Meta</span>
                <span className="font-bold text-emerald-600 dark:text-emerald-400">{percentMeta}%</span>
              </div>
              <div className="w-full h-2.5 rounded-full bg-[var(--bg-elevated)] overflow-hidden border border-[var(--border-default)]">
                <div
                  className="h-full bg-[var(--color-success)] rounded-full transition-all duration-500"
                  style={{ width: `${percentMeta}%` }}
                />
              </div>
              <div className="flex justify-between text-[11px] font-bold">
                <span className="text-emerald-600 dark:text-emerald-400">
                  {mrrAtual.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                </span>
                <span className="text-[var(--text-muted)]">
                  Meta: {Number(programa.meta_mensal || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                </span>
              </div>
            </div>
          </div>
        </Card>

        {/* Planos Cadastrados */}
        <div className="space-y-3">
          <h2 className="font-display font-bold text-sm sm:text-base text-[var(--text-primary)] flex items-center gap-2">
            <CreditCard className="w-4 h-4 text-[var(--color-primary)]" />
            Planos de Contribuição ({planos.length})
          </h2>

          {planos.length === 0 ? (
            <Card className="p-6 text-center text-xs text-[var(--text-muted)]">
              Nenhum plano de contribuição vinculado a este programa no momento.
            </Card>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {planos.map((plano) => (
                <div
                  key={plano.id}
                  className="p-4 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-default)] shadow-[var(--shadow-card)] space-y-2 hover:border-[var(--color-primary)]/40 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-bold text-sm text-[var(--text-primary)] truncate">{plano.name}</h3>
                    <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 shrink-0">
                      R$ {Number(plano.amount).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                    </span>
                  </div>
                  <p className="text-[11px] text-[var(--text-muted)] leading-relaxed line-clamp-2">
                    {plano.description || 'Contribuição recorrente'}
                  </p>
                  <div className="pt-2 border-t border-[var(--border-default)] flex justify-between text-[10px] text-[var(--text-muted)]">
                    <span>Cobrança: {plano.cycle}</span>
                    <span className="text-emerald-600 dark:text-emerald-400 font-bold">Ativo no Asaas</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Lista de Assinantes do Programa */}
        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
            <h2 className="font-display font-bold text-sm sm:text-base text-[var(--text-primary)] flex items-center gap-2">
              <Users className="w-4 h-4 text-[var(--color-primary)]" />
              Doadores & Assinantes ({assinantes.length})
            </h2>
            <span className="text-[11px] text-[var(--text-muted)]">
              Sincronizado com webhooks Asaas
            </span>
          </div>

          {/* Desktop / Tablet: DataTable */}
          <div className="hidden md:block">
            <DataTable
              columns={columnsAssinantes}
              data={assinantes}
              keyExtractor={(item) => item.id}
              onRowClick={(item) => setSelectedAssinante(item)}
              selectedRowId={selectedAssinante?.id}
              loading={loading}
              emptyMessage="Nenhum assinante cadastrado neste programa."
            />
          </div>

          {/* Mobile: Cartões Bento Móveis Táteis */}
          <div className="md:hidden space-y-3">
            {assinantes.length === 0 ? (
              <Card className="p-8 text-center text-xs text-[var(--text-muted)]">
                Nenhum assinante cadastrado neste programa.
              </Card>
            ) : (
              assinantes.map((item) => {
                let variant: 'success' | 'warning' | 'danger' | 'neutral' = 'neutral';
                if (item.status_assinatura === 'ACTIVE') variant = 'success';
                if (item.status_assinatura === 'OVERDUE') variant = 'warning';
                if (item.status_assinatura === 'CANCELLED') variant = 'danger';

                return (
                  <div
                    key={item.id}
                    onClick={() => setSelectedAssinante(item)}
                    className="p-4 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-default)] shadow-[var(--shadow-card)] space-y-3 active:scale-[0.99] transition-all cursor-pointer"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-semibold text-sm text-[var(--text-primary)] truncate">
                          {item.name}
                        </p>
                        <p className="text-xs font-mono text-[var(--text-muted)]">CPF: {item.cpf}</p>
                      </div>
                      <Badge variant={variant}>{item.status_assinatura}</Badge>
                    </div>

                    <div className="flex items-center justify-between text-xs pt-1 border-t border-[var(--border-default)]">
                      <span className="text-[var(--text-secondary)] font-medium">{item.plano_nome}</span>
                      <span className="font-bold text-emerald-600 dark:text-emerald-400">
                        R$ {item.plano_valor?.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}/mês
                      </span>
                    </div>

                    {item.phone && item.phone !== '-' && (
                      <div onClick={(e) => e.stopPropagation()}>
                        <Button
                          size="sm"
                          variant="secondary"
                          className="w-full min-h-[44px]"
                          icon={<MessageCircle className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />}
                          onClick={() => openWhatsApp(item.phone, item.name)}
                        >
                          Contatar via WhatsApp
                        </Button>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </main>

      {/* DetailPanel: Detalhes do Assinante */}
      <DetailPanel
        isOpen={!!selectedAssinante}
        onClose={() => setSelectedAssinante(null)}
        title={selectedAssinante?.name || 'Assinante'}
        subtitle={selectedAssinante ? `CPF: ${selectedAssinante.cpf}` : ''}
      >
        {selectedAssinante && (
          <div className="space-y-5">
            <div className="flex items-center gap-2">
              <Badge
                variant={
                  selectedAssinante.status_assinatura === 'ACTIVE'
                    ? 'success'
                    : selectedAssinante.status_assinatura === 'OVERDUE'
                    ? 'warning'
                    : selectedAssinante.status_assinatura === 'CANCELLED'
                    ? 'danger'
                    : 'neutral'
                }
              >
                {selectedAssinante.status_assinatura}
              </Badge>
            </div>

            <div className="p-4 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] space-y-1">
              <span className="text-[10px] uppercase font-bold text-[var(--text-muted)] block">
                Plano Contratado
              </span>
              <p className="font-semibold text-sm text-[var(--text-primary)]">
                {selectedAssinante.plano_nome}
              </p>
              <p className="font-bold text-lg text-emerald-600 dark:text-emerald-400">
                R$ {selectedAssinante.plano_valor?.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}/mês
              </p>
            </div>

            <div className="p-4 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] space-y-2 text-xs">
              <span className="text-[10px] uppercase font-bold text-[var(--text-muted)] block">
                Canais de Contato
              </span>
              <p className="text-[var(--text-primary)] flex items-center gap-2">
                <Mail className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                <span>{selectedAssinante.email}</span>
              </p>
              <p className="text-[var(--text-primary)] flex items-center gap-2">
                <Phone className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                <span>{selectedAssinante.phone}</span>
              </p>
            </div>

            {selectedAssinante.phone && selectedAssinante.phone !== '-' && (
              <Button
                variant="primary"
                className="w-full min-h-[44px]"
                icon={<MessageCircle className="w-4 h-4" />}
                onClick={() => openWhatsApp(selectedAssinante.phone, selectedAssinante.name)}
              >
                Contatar via WhatsApp
              </Button>
            )}
          </div>
        )}
      </DetailPanel>

      {/* Modal In-App: Editar Programa */}
      <Modal
        isOpen={showEditModal}
        onClose={() => !savingEdit && setShowEditModal(false)}
        title="Editar Programa de Captação"
        subtitle="Atualize metas, vínculo de projeto ou status do programa."
        icon={<Edit3 className="w-5 h-5 text-[var(--color-primary)]" />}
        maxWidth="lg"
        footer={
          <div className="flex items-center justify-end gap-3 w-full">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setShowEditModal(false)}
              disabled={savingEdit}
              className="min-h-[44px]"
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              form="edit-programa-form"
              variant="primary"
              disabled={savingEdit}
              icon={savingEdit ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              className="min-h-[44px]"
            >
              {savingEdit ? 'Salvando...' : 'Salvar Alterações'}
            </Button>
          </div>
        }
      >
        <form id="edit-programa-form" onSubmit={handleSaveEdit} className="space-y-4">
          <Input
            label="Nome do Programa *"
            value={editForm.nome}
            onChange={(e) => setEditForm({ ...editForm, nome: e.target.value })}
            required
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label="Projeto Social Beneficiado"
              value={editForm.projeto_id}
              onChange={(e) => setEditForm({ ...editForm, projeto_id: e.target.value })}
              options={[
                { label: 'Institucional Geral (Sem vínculo exclusivo)', value: '' },
                ...projetos.map((p) => ({ label: p.nome, value: p.id })),
              ]}
            />

            <Input
              label="Meta Mensal (R$)"
              type="number"
              step="0.01"
              min="0"
              value={editForm.meta_mensal}
              onChange={(e) => setEditForm({ ...editForm, meta_mensal: e.target.value })}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Select
              label="Modalidade"
              value={editForm.tipo}
              onChange={(e) => setEditForm({ ...editForm, tipo: e.target.value })}
              options={[
                { label: 'Recorrente', value: 'recorrente' },
                { label: 'Campanha Pontual', value: 'campanha_pontual' },
              ]}
            />

            <Select
              label="Gateway"
              value={editForm.gateway}
              onChange={(e) => setEditForm({ ...editForm, gateway: e.target.value })}
              options={[
                { label: 'Asaas', value: 'asaas' },
                { label: 'Manual', value: 'manual' },
              ]}
            />

            <Select
              label="Status"
              value={editForm.status}
              onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}
              options={[
                { label: 'Ativo', value: 'ativo' },
                { label: 'Em Planejamento', value: 'planejamento' },
                { label: 'Pausado', value: 'pausado' },
                { label: 'Encerrado', value: 'encerrado' },
              ]}
            />
          </div>

          <div>
            <label className="text-sm font-medium text-[var(--text-secondary)] block mb-1.5">
              Descrição & Objetivo
            </label>
            <textarea
              className="w-full rounded-xl border border-[var(--border-default)] bg-[var(--bg-secondary)] p-3.5 text-base sm:text-sm focus:border-[var(--color-primary)] focus:outline-none min-h-[100px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
              value={editForm.descricao}
              onChange={(e) => setEditForm({ ...editForm, descricao: e.target.value })}
            />
          </div>
        </form>
      </Modal>

      {/* Modal In-App: Excluir Programa */}
      <Modal
        isOpen={showDeleteModal}
        onClose={() => !isDeleting && setShowDeleteModal(false)}
        title="Excluir Programa de Captação"
        subtitle="Esta ação removerá o programa do sistema."
        icon={<Trash2 className="w-5 h-5 text-[var(--color-danger)]" />}
        maxWidth="md"
        footer={
          <div className="flex items-center justify-end gap-3 w-full">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setShowDeleteModal(false)}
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
              icon={isDeleting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
              className="min-h-[44px]"
            >
              {isDeleting ? 'Excluindo...' : 'Confirmar Exclusão'}
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] space-y-1">
            <h4 className="font-semibold text-sm text-[var(--text-primary)]">{programa.nome}</h4>
            <p className="text-xs text-[var(--text-muted)]">
              Meta Mensal: {Number(programa.meta_mensal || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-[var(--color-danger-soft)] text-[var(--color-danger)] text-xs space-y-1 border border-[var(--color-danger)]/20">
            <p className="font-semibold flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              Atenção: Ação Irreversível
            </p>
            <p className="opacity-90 leading-relaxed">
              Tem certeza de que deseja remover este programa? Caso queira apenas interromper novas captações sem perder o vínculo histórico, prefira alterar o status para &quot;Pausado&quot; ou &quot;Encerrado&quot; em Editar Programa.
            </p>
          </div>
        </div>
      </Modal>
    </div>
  );
}
