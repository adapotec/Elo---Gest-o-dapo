'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { Topbar } from '@/components/layout/Topbar';
import { PageHeader } from '@/components/ui/PageHeader';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { DetailPanel } from '@/components/ui/DetailPanel';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Modal } from '@/components/ui/Modal';
import { createClient } from '@/lib/supabase/client';
import { DoacoesStats } from '@/components/dashboard/doacoes/DoacoesStats';
import { DoacoesTable, type Doacao } from '@/components/dashboard/doacoes/DoacoesTable';
import {
  Gift,
  Plus,
  Search,
  HeartHandshake,
  UserCheck,
  Target,
  ExternalLink,
  CheckCircle2,
  AlertTriangle,
  X,
  Trash2,
  Loader2,
  MessageCircle,
  Mail,
  Phone,
  RefreshCw,
  Users,
  ArrowRight,
} from 'lucide-react';

interface ProgramaCaptacao {
  id: string;
  nome: string;
  descricao: string;
  tipo: string;
  status: string;
  meta_mensal: number;
  created_at: string;
  projeto_id: string | null;
  projetos_sociais?: {
    nome: string;
    icone: string;
    cor_identificacao: string;
  } | null;
  total_assinantes_ativos?: number;
  mrr_atual?: number;
}

interface DoadorUnificado {
  idKey: string;
  cpf: string;
  nome: string;
  email: string | null;
  telefone: string | null;
  origem: 'asaas' | 'avulso' | 'ambos';
  plano_nome?: string;
  valor_mensal?: number;
  total_avulso: number;
  qtd_doacoes_avulsas: number;
  status_assinatura?: string;
  is_voluntario?: boolean;
  voluntario_nome?: string;
  is_beneficiario?: boolean;
  beneficiario_nome?: string;
}

function formatDateBR(dateStr?: string | null): string {
  if (!dateStr) return '—';
  const normalized = dateStr.length === 10 ? `${dateStr}T12:00:00` : dateStr;
  const parsed = new Date(normalized);
  if (isNaN(parsed.getTime())) return '—';
  return parsed.toLocaleDateString('pt-BR');
}

function openWhatsApp(telefone: string | null | undefined, nome: string) {
  if (!telefone) return;
  let cleanPhone = telefone.replace(/\D/g, '');
  if (!cleanPhone) return;
  if (cleanPhone.length >= 10 && cleanPhone.length <= 11) {
    cleanPhone = `55${cleanPhone}`;
  }
  const message = `Olá *${nome || 'apoiador(a)'}*, aqui é da equipe do Instituto Ádapo, tudo bem?\n\nGostaríamos de agradecer e conversar sobre o seu apoio aos nossos projetos.`;
  window.open(`https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`, '_blank', 'noopener,noreferrer');
}

export default function DoacoesPage() {
  const [activeTab, setActiveTab] = useState<'programas' | 'avulsas' | 'doadores'>('programas');
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);

  // Estados dos Dados
  const [programas, setProgramas] = useState<ProgramaCaptacao[]>([]);
  const [doacoes, setDoacoes] = useState<Doacao[]>([]);
  const [doadores, setDoadores] = useState<DoadorUnificado[]>([]);

  // Filtros de Doações Avulsas
  const [searchAvulsas, setSearchAvulsas] = useState('');
  const [filterTipoAvulsa, setFilterTipoAvulsa] = useState('todos');
  const [selectedDoacao, setSelectedDoacao] = useState<Doacao | null>(null);

  // Filtros de Doadores
  const [searchDoadores, setSearchDoadores] = useState('');
  const [filterVinculoDoador, setFilterVinculoDoador] = useState('todos');
  const [selectedDoador, setSelectedDoador] = useState<DoadorUnificado | null>(null);

  // Modal In-App de Exclusão
  const [doacaoToDelete, setDoacaoToDelete] = useState<Doacao | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Notificações Toast
  const [toast, setToast] = useState<{ type: 'success' | 'danger'; message: string } | null>(null);

  // KPIs globais
  const [mrrTotal, setMrrTotal] = useState(0);

  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => setToast(null), 4000);
      return () => clearTimeout(timer);
    }
  }, [toast]);

  useEffect(() => {
    fetchDados();
  }, []);

  const fetchDados = async () => {
    setLoading(true);
    setFetchError(null);
    const supabase = createClient();

    try {
      // Buscar tudo em paralelo
      const [
        { data: progData, error: progErr },
        { data: subsData },
        { data: doacData, error: doacErr },
        { data: subscribersAsaas },
        { data: voluntariasData },
        { data: beneficiariosData },
      ] = await Promise.all([
        supabase
          .from('programas_captacao')
          .select('*, projetos_sociais (nome, icone, cor_identificacao)')
          .order('created_at', { ascending: false }),
        supabase
          .from('subscriptions')
          .select('status, subscribers (plan_id, plans (amount, programa_captacao_id))')
          .eq('status', 'ACTIVE'),
        supabase
          .from('doacoes')
          .select('*, programas_captacao (nome)')
          .order('data_doacao', { ascending: false }),
        supabase
          .from('subscribers')
          .select('cpf, name, email, phone, status, plans (name, amount), subscriptions (status)'),
        supabase.from('voluntarios').select('cpf, nome_completo'),
        supabase.from('beneficiarios').select('cpf, nome_completo'),
      ]);

      if (progErr) throw progErr;
      if (doacErr) throw doacErr;

      let globalMrr = 0;
      if (subsData) {
        subsData.forEach((sub: any) => {
          globalMrr += Number(sub.subscribers?.plans?.amount || 0);
        });
      }

      const programasFormatados = (progData || []).map((p: any) => {
        let progMrr = 0;
        let progAssinantes = 0;

        if (subsData) {
          subsData.forEach((sub: any) => {
            const progId = sub.subscribers?.plans?.programa_captacao_id;
            if (progId === p.id || (!progId && p.nome.includes('Aliança dos Ventos'))) {
              progMrr += Number(sub.subscribers?.plans?.amount || 0);
              progAssinantes += 1;
            }
          });
        }

        return {
          ...p,
          total_assinantes_ativos: progAssinantes,
          mrr_atual: progMrr,
        };
      });

      setProgramas(programasFormatados);
      setMrrTotal(globalMrr);
      setDoacoes((doacData as Doacao[]) || []);

      // Cruzamento de CPF com Voluntários e Beneficiários
      const mapVoluntarios = new Map<string, string>();
      voluntariasData?.forEach((v: any) => {
        if (v.cpf) mapVoluntarios.set(v.cpf.replace(/\D/g, ''), v.nome_completo);
      });

      const mapBeneficiarios = new Map<string, string>();
      beneficiariosData?.forEach((b: any) => {
        if (b.cpf) mapBeneficiarios.set(b.cpf.replace(/\D/g, ''), b.nome_completo);
      });

      // Consolidação unificada por CPF (ou nome caso não tenha CPF)
      const doadoresMap = new Map<string, DoadorUnificado>();

      if (subscribersAsaas) {
        subscribersAsaas.forEach((sub: any, idx: number) => {
          const cleanCpf = (sub.cpf || '').replace(/\D/g, '');
          const key = cleanCpf ? `cpf:${cleanCpf}` : `asaas:${(sub.name || idx).toString().toLowerCase()}`;
          const subStatus = sub.subscriptions?.[0]?.status || sub.status || 'ACTIVE';
          const volNome = cleanCpf ? mapVoluntarios.get(cleanCpf) : undefined;
          const benNome = cleanCpf ? mapBeneficiarios.get(cleanCpf) : undefined;

          doadoresMap.set(key, {
            idKey: key,
            cpf: sub.cpf || 'Sem CPF',
            nome: sub.name || 'Sem nome',
            email: sub.email,
            telefone: sub.phone,
            origem: 'asaas',
            plano_nome: sub.plans?.name || 'Recorrente',
            valor_mensal: Number(sub.plans?.amount || 0),
            total_avulso: 0,
            qtd_doacoes_avulsas: 0,
            status_assinatura: subStatus,
            is_voluntario: !!volNome,
            voluntario_nome: volNome,
            is_beneficiario: !!benNome,
            beneficiario_nome: benNome,
          });
        });
      }

      if (doacData) {
        doacData.forEach((d: any) => {
          const cleanCpf = (d.cpf_cnpj_doador || '').replace(/\D/g, '');
          const nomeNorm = (d.nome_doador || 'Doador Anônimo').trim();
          const key = cleanCpf ? `cpf:${cleanCpf}` : `avulso:${nomeNorm.toLowerCase()}`;
          const valorFin = d.tipo === 'financeira' ? Number(d.valor) || 0 : 0;

          const existing = doadoresMap.get(key);
          if (existing) {
            existing.total_avulso += valorFin;
            existing.qtd_doacoes_avulsas += 1;
            if (existing.origem === 'asaas') existing.origem = 'ambos';
            if (!existing.email && d.email_doador) existing.email = d.email_doador;
            if (!existing.telefone && d.telefone_doador) existing.telefone = d.telefone_doador;
          } else {
            const volNome = cleanCpf ? mapVoluntarios.get(cleanCpf) : undefined;
            const benNome = cleanCpf ? mapBeneficiarios.get(cleanCpf) : undefined;

            doadoresMap.set(key, {
              idKey: key,
              cpf: d.cpf_cnpj_doador || 'Avulso sem CPF',
              nome: nomeNorm,
              email: d.email_doador,
              telefone: d.telefone_doador,
              origem: 'avulso',
              total_avulso: valorFin,
              qtd_doacoes_avulsas: 1,
              status_assinatura: 'AVULSO',
              is_voluntario: !!volNome,
              voluntario_nome: volNome,
              is_beneficiario: !!benNome,
              beneficiario_nome: benNome,
            });
          }
        });
      }

      setDoadores(Array.from(doadoresMap.values()));
    } catch (err: any) {
      console.error('Erro ao carregar doações:', err);
      const msg = err?.message || 'Não foi possível carregar os dados de captação e doações.';
      setFetchError(msg);
      setToast({ type: 'danger', message: msg });
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!doacaoToDelete) return;
    setIsDeleting(true);

    try {
      const supabase = createClient();
      const { error } = await supabase.from('doacoes').delete().eq('id', doacaoToDelete.id);
      if (error) throw error;

      if (selectedDoacao?.id === doacaoToDelete.id) {
        setSelectedDoacao(null);
      }

      setToast({
        type: 'success',
        message: `Registro de doação de "${doacaoToDelete.nome_doador || 'Doador Anônimo'}" excluído com sucesso.`,
      });
      setDoacaoToDelete(null);
      await fetchDados();
    } catch (err: any) {
      console.error('Erro ao excluir doação:', err);
      setToast({ type: 'danger', message: 'Erro ao excluir registro de doação.' });
    } finally {
      setIsDeleting(false);
    }
  };

  // Filtragem de Doações Avulsas
  const doacoesFiltradas = useMemo(() => {
    const q = searchAvulsas.toLowerCase().trim();
    return doacoes.filter((d) => {
      const matchesSearch =
        !q ||
        d.nome_doador?.toLowerCase().includes(q) ||
        d.descricao?.toLowerCase().includes(q) ||
        d.categoria?.toLowerCase().includes(q) ||
        d.programas_captacao?.nome?.toLowerCase().includes(q);

      const matchesTipo = filterTipoAvulsa === 'todos' || d.tipo === filterTipoAvulsa;
      return matchesSearch && matchesTipo;
    });
  }, [doacoes, searchAvulsas, filterTipoAvulsa]);

  // Filtragem de Doadores
  const doadoresFiltrados = useMemo(() => {
    const q = searchDoadores.toLowerCase().trim();
    return doadores.filter((d) => {
      const matchesSearch =
        !q ||
        d.nome.toLowerCase().includes(q) ||
        d.cpf.toLowerCase().includes(q) ||
        (d.email && d.email.toLowerCase().includes(q));

      let matchesVinculo = true;
      if (filterVinculoDoador === 'voluntario') matchesVinculo = !!d.is_voluntario;
      if (filterVinculoDoador === 'beneficiario') matchesVinculo = !!d.is_beneficiario;
      if (filterVinculoDoador === 'externo') matchesVinculo = !d.is_voluntario && !d.is_beneficiario;

      return matchesSearch && matchesVinculo;
    });
  }, [doadores, searchDoadores, filterVinculoDoador]);

  // Métricas reativas aos filtros
  const { totalDoacoesValor, totalAvulsasMes, programasAtivosCount } = useMemo(() => {
    const agora = new Date();
    const mesAtual = agora.getMonth();
    const anoAtual = agora.getFullYear();

    const valorFiltrado = doacoesFiltradas.reduce(
      (acc, curr) => acc + (curr.tipo === 'financeira' ? Number(curr.valor) || 0 : 0),
      0
    );

    const mesAtualSum = doacoesFiltradas.reduce((acc, curr) => {
      if (!curr.data_doacao || curr.tipo !== 'financeira') return acc;
      const normalized = curr.data_doacao.length === 10 ? `${curr.data_doacao}T12:00:00` : curr.data_doacao;
      const d = new Date(normalized);
      if (d.getMonth() === mesAtual && d.getFullYear() === anoAtual) {
        return acc + (Number(curr.valor) || 0);
      }
      return acc;
    }, 0);

    const ativosCount = programas.filter((p) => p.status === 'ativo').length;

    return {
      totalDoacoesValor: valorFiltrado,
      totalAvulsasMes: mesAtualSum,
      programasAtivosCount: ativosCount,
    };
  }, [doacoesFiltradas, programas]);

  return (
    <div className="flex-1 flex flex-col min-w-0">
      <Topbar />

      <main className="p-4 sm:p-6 lg:p-8 w-full max-w-7xl mx-auto space-y-6 flex-1 overflow-y-auto">
        <PageHeader
          title="Gestão de Doações & Captação"
          description="Gerencie programas de arrecadação recorrente, doações avulsas e a base unificada de doadores do Instituto Ádapo"
          icon={<Gift className="w-6 h-6" />}
          badge={<Badge variant="primary">Captação & Sustentabilidade</Badge>}
          action={
            <div className="flex flex-wrap items-center gap-2">
              <Link href="/dashboard/doacoes/programa/novo">
                <Button variant="secondary" icon={<HeartHandshake className="w-4 h-4" />} className="min-h-[44px]">
                  Novo Programa
                </Button>
              </Link>
              <Link href="/dashboard/doacoes/nova">
                <Button variant="primary" icon={<Plus className="w-4 h-4" />} className="min-h-[44px]">
                  Registrar Doação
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

        {/* Erro de Carregamento com Tentativa de Recuperação */}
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

        {/* Cards Bento de Indicadores */}
        <DoacoesStats
          totalDoacoesValor={totalDoacoesValor}
          totalDoacoesCount={doacoesFiltradas.length}
          totalAvulsasMes={totalAvulsasMes}
          totalProgramasCount={programas.length}
          programasAtivosCount={programasAtivosCount}
          mrrTotal={mrrTotal}
          totalDoadoresCount={doadoresFiltrados.length}
        />

        {/* Abas de Navegação em Carrossel Tátil */}
        <div className="flex items-center gap-2 border-b border-[var(--border-default)] overflow-x-auto scrollbar-none touch-pan-x">
          <button
            type="button"
            onClick={() => setActiveTab('programas')}
            className={`px-4 py-2.5 text-xs sm:text-sm font-semibold border-b-2 transition-all flex items-center gap-2 whitespace-nowrap shrink-0 min-h-[44px] cursor-pointer ${
              activeTab === 'programas'
                ? 'border-[var(--color-primary)] text-[var(--color-primary)]'
                : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            <HeartHandshake className="w-4 h-4 shrink-0" />
            Programas de Captação ({programas.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('avulsas')}
            className={`px-4 py-2.5 text-xs sm:text-sm font-semibold border-b-2 transition-all flex items-center gap-2 whitespace-nowrap shrink-0 min-h-[44px] cursor-pointer ${
              activeTab === 'avulsas'
                ? 'border-[var(--color-primary)] text-[var(--color-primary)]'
                : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Gift className="w-4 h-4 shrink-0" />
            Doações Registradas ({doacoesFiltradas.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('doadores')}
            className={`px-4 py-2.5 text-xs sm:text-sm font-semibold border-b-2 transition-all flex items-center gap-2 whitespace-nowrap shrink-0 min-h-[44px] cursor-pointer ${
              activeTab === 'doadores'
                ? 'border-[var(--color-primary)] text-[var(--color-primary)]'
                : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            <UserCheck className="w-4 h-4 shrink-0" />
            Base Unificada de Doadores ({doadoresFiltrados.length})
          </button>
        </div>

        {/* ABA 1: PROGRAMAS DE CAPTAÇÃO */}
        {activeTab === 'programas' && (
          loading ? (
            <div className="p-12 text-center text-sm text-[var(--text-muted)] flex flex-col items-center justify-center gap-2 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-elevated)]">
              <Loader2 className="w-6 h-6 animate-spin text-[var(--color-primary)]" />
              <span>Carregando programas de captação...</span>
            </div>
          ) : programas.length === 0 ? (
            <div className="p-12 text-center rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-default)] space-y-3">
              <div className="w-12 h-12 rounded-xl bg-[var(--bg-secondary)] text-[var(--text-muted)] flex items-center justify-center mx-auto">
                <HeartHandshake className="w-6 h-6" />
              </div>
              <p className="text-sm font-semibold text-[var(--text-primary)]">
                Nenhum programa de captação cadastrado.
              </p>
              <p className="text-xs text-[var(--text-muted)] max-w-md mx-auto">
                Crie um programa de arrecadação recorrente ou campanha para acompanhar metas mensais e assinantes.
              </p>
              <Link href="/dashboard/doacoes/programa/novo" className="inline-block pt-2">
                <Button icon={<Plus className="w-4 h-4" />} size="sm" className="min-h-[44px]">
                  Criar Primeiro Programa
                </Button>
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {programas.map((prog) => {
                const meta = Number(prog.meta_mensal || 0);
                const mrr = Number(prog.mrr_atual || 0);
                const pct = meta > 0 ? Math.min(100, Math.round((mrr / meta) * 100)) : 0;

                return (
                  <Card
                    key={prog.id}
                    className="p-5 sm:p-6 flex flex-col justify-between space-y-4 hover:border-[var(--color-primary)]/40 transition-colors"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-[var(--color-primary-soft)] text-[var(--color-primary)] capitalize">
                          {prog.tipo}
                        </span>
                        <Badge variant={prog.status === 'ativo' ? 'success' : 'neutral'}>
                          {prog.status.toUpperCase()}
                        </Badge>
                      </div>

                      <div>
                        <h3 className="font-display font-bold text-lg text-[var(--text-primary)]">
                          {prog.nome}
                        </h3>
                        <p className="text-xs text-[var(--text-secondary)] mt-1 line-clamp-2 leading-relaxed">
                          {prog.descricao || 'Sem descrição cadastrada.'}
                        </p>
                      </div>

                      {prog.projetos_sociais && (
                        <div className="pt-3 border-t border-[var(--border-default)] flex items-center gap-2 text-xs text-[var(--text-muted)]">
                          <Target className="w-3.5 h-3.5 text-[var(--color-primary)] shrink-0" />
                          <span className="truncate">Projeto: {prog.projetos_sociais.nome}</span>
                        </div>
                      )}
                    </div>

                    <div className="space-y-3 pt-3 border-t border-[var(--border-default)]">
                      <div className="flex justify-between items-center text-xs">
                        <span className="text-[var(--text-muted)]">MRR Atual:</span>
                        <span className="font-bold text-emerald-600 dark:text-emerald-400">
                          {mrr.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                        </span>
                      </div>

                      {meta > 0 && (
                        <div className="space-y-1.5">
                          <div className="flex justify-between items-center text-[11px]">
                            <span className="text-[var(--text-muted)]">
                              Meta Mensal: {meta.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                            </span>
                            <span className="font-bold text-[var(--text-primary)]">{pct}%</span>
                          </div>
                          <div className="w-full h-2 rounded-full bg-[var(--bg-secondary)] overflow-hidden">
                            <div
                              className="h-full rounded-full bg-[var(--color-primary)] transition-all duration-300"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      )}

                      <div className="flex justify-between items-center text-xs">
                        <span className="text-[var(--text-muted)]">Assinantes Ativos:</span>
                        <span className="font-semibold text-[var(--text-primary)]">
                          {prog.total_assinantes_ativos || 0}
                        </span>
                      </div>

                      <Link href={`/dashboard/doacoes/programa/${prog.id}`} className="block pt-1">
                        <Button
                          variant="secondary"
                          size="sm"
                          className="w-full min-h-[44px]"
                          icon={<ArrowRight className="w-4 h-4" />}
                        >
                          Gerenciar Programa
                        </Button>
                      </Link>
                    </div>
                  </Card>
                );
              })}
            </div>
          )
        )}

        {/* ABA 2: DOAÇÕES REGISTRADAS */}
        {activeTab === 'avulsas' && (
          <div className="space-y-4">
            <Card className="p-4">
              <div className="flex flex-col md:flex-row gap-3 justify-between items-stretch md:items-center">
                <div className="w-full md:w-96">
                  <Input
                    icon={<Search className="w-4 h-4" />}
                    placeholder="Buscar por doador, programa ou descrição..."
                    value={searchAvulsas}
                    onChange={(e) => setSearchAvulsas(e.target.value)}
                  />
                </div>

                <div className="w-full md:w-56">
                  <Select
                    value={filterTipoAvulsa}
                    onChange={(e) => setFilterTipoAvulsa(e.target.value)}
                    options={[
                      { value: 'todos', label: 'Todos os Tipos' },
                      { value: 'financeira', label: 'Financeiras' },
                      { value: 'item', label: 'Em Itens' },
                    ]}
                  />
                </div>
              </div>
            </Card>

            <DoacoesTable
              doacoes={doacoesFiltradas}
              loading={loading}
              onSelectDoacao={(d) => setSelectedDoacao(d)}
              onDeleteDoacao={(d) => setDoacaoToDelete(d)}
            />
          </div>
        )}

        {/* ABA 3: BASE UNIFICADA DE DOADORES */}
        {activeTab === 'doadores' && (
          <div className="space-y-4">
            <Card className="p-4">
              <div className="flex flex-col md:flex-row gap-3 justify-between items-stretch md:items-center">
                <div className="w-full md:w-96">
                  <Input
                    icon={<Search className="w-4 h-4" />}
                    placeholder="Buscar por nome, CPF ou e-mail..."
                    value={searchDoadores}
                    onChange={(e) => setSearchDoadores(e.target.value)}
                  />
                </div>

                <div className="w-full md:w-64">
                  <Select
                    value={filterVinculoDoador}
                    onChange={(e) => setFilterVinculoDoador(e.target.value)}
                    options={[
                      { value: 'todos', label: 'Todos os Vínculos' },
                      { value: 'voluntario', label: 'Voluntário Doador' },
                      { value: 'beneficiario', label: 'Beneficiário Doador' },
                      { value: 'externo', label: 'Doadores Externos' },
                    ]}
                  />
                </div>
              </div>
            </Card>

            {loading ? (
              <div className="p-12 text-center text-sm text-[var(--text-muted)] flex flex-col items-center justify-center gap-2 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-elevated)]">
                <Loader2 className="w-6 h-6 animate-spin text-[var(--color-primary)]" />
                <span>Consolidando base de doadores...</span>
              </div>
            ) : doadoresFiltrados.length === 0 ? (
              <div className="p-12 text-center rounded-2xl border border-[var(--border-default)] bg-[var(--bg-elevated)] space-y-2">
                <div className="w-12 h-12 rounded-xl bg-[var(--bg-secondary)] text-[var(--text-muted)] flex items-center justify-center mx-auto">
                  <Users className="w-6 h-6" />
                </div>
                <p className="text-sm font-semibold text-[var(--text-primary)]">
                  Nenhum doador encontrado
                </p>
                <p className="text-xs text-[var(--text-muted)] max-w-md mx-auto">
                  Ajuste os termos da pesquisa ou filtro de vínculo institucional.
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
                            <th className="p-4">Doador</th>
                            <th className="p-4">CPF / Contato</th>
                            <th className="p-4">Origem</th>
                            <th className="p-4">Contribuições</th>
                            <th className="p-4">Vínculo Institucional</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--border-default)]">
                          {doadoresFiltrados.map((item) => (
                            <tr
                              key={item.idKey}
                              onClick={() => setSelectedDoador(item)}
                              className="hover:bg-[var(--bg-secondary)]/50 transition-colors cursor-pointer"
                            >
                              <td className="p-4 font-semibold text-[var(--text-primary)]">
                                {item.nome}
                              </td>
                              <td className="p-4 text-xs font-mono text-[var(--text-secondary)]">
                                <p>{item.cpf}</p>
                                {item.telefone && (
                                  <p className="text-[11px] text-[var(--text-muted)] font-sans">{item.telefone}</p>
                                )}
                              </td>
                              <td className="p-4">
                                <Badge
                                  variant={
                                    item.origem === 'ambos'
                                      ? 'success'
                                      : item.origem === 'asaas'
                                      ? 'primary'
                                      : 'neutral'
                                  }
                                >
                                  {item.origem === 'ambos'
                                    ? 'Asaas + Avulso'
                                    : item.origem === 'asaas'
                                    ? 'Recorrente Asaas'
                                    : 'Doação Avulsa'}
                                </Badge>
                              </td>
                              <td className="p-4 text-xs">
                                {item.valor_mensal ? (
                                  <p className="font-bold text-emerald-600 dark:text-emerald-400">
                                    {item.valor_mensal.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}/mês
                                  </p>
                                ) : null}
                                {item.qtd_doacoes_avulsas > 0 && (
                                  <p className="text-[var(--text-secondary)]">
                                    {item.total_avulso.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })} ({item.qtd_doacoes_avulsas}x)
                                  </p>
                                )}
                              </td>
                              <td className="p-4 text-xs">
                                {item.is_voluntario ? (
                                  <Badge variant="warning">Voluntário</Badge>
                                ) : item.is_beneficiario ? (
                                  <Badge variant="danger">Beneficiário</Badge>
                                ) : (
                                  <span className="text-[var(--text-muted)]">Doador Externo</span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </Card>
                </div>

                {/* Mobile: Cartões Bento Móveis Táteis */}
                <div className="md:hidden space-y-3">
                  {doadoresFiltrados.map((item) => (
                    <div
                      key={item.idKey}
                      onClick={() => setSelectedDoador(item)}
                      className="p-4 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-default)] shadow-[var(--shadow-card)] space-y-3 active:scale-[0.99] transition-all cursor-pointer"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h4 className="font-semibold text-sm text-[var(--text-primary)] truncate">
                            {item.nome}
                          </h4>
                          <p className="text-xs font-mono text-[var(--text-muted)]">{item.cpf}</p>
                        </div>
                        <Badge
                          variant={
                            item.origem === 'ambos'
                              ? 'success'
                              : item.origem === 'asaas'
                              ? 'primary'
                              : 'neutral'
                          }
                        >
                          {item.origem === 'ambos'
                            ? 'Asaas + Avulso'
                            : item.origem === 'asaas'
                            ? 'Asaas'
                            : 'Avulso'}
                        </Badge>
                      </div>

                      <div className="flex items-center justify-between gap-2 text-xs">
                        <div>
                          {item.is_voluntario ? (
                            <Badge variant="warning">Voluntário</Badge>
                          ) : item.is_beneficiario ? (
                            <Badge variant="danger">Beneficiário</Badge>
                          ) : (
                            <span className="text-[var(--text-muted)]">Doador Externo</span>
                          )}
                        </div>
                        <div className="text-right font-semibold text-emerald-600 dark:text-emerald-400">
                          {item.valor_mensal
                            ? `${item.valor_mensal.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}/mês`
                            : `${item.total_avulso.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })} (${item.qtd_doacoes_avulsas}x)`}
                        </div>
                      </div>

                      {item.telefone && (
                        <div className="pt-1" onClick={(e) => e.stopPropagation()}>
                          <Button
                            size="sm"
                            variant="secondary"
                            className="w-full min-h-[44px]"
                            icon={<MessageCircle className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />}
                            onClick={() => openWhatsApp(item.telefone, item.nome)}
                          >
                            Contatar via WhatsApp
                          </Button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        )}
      </main>

      {/* DetailPanel: Detalhes da Doação */}
      <DetailPanel
        isOpen={!!selectedDoacao}
        onClose={() => setSelectedDoacao(null)}
        title="Detalhes da Doação"
        subtitle={selectedDoacao ? `Registro #${selectedDoacao.id.slice(0, 8)}` : ''}
      >
        {selectedDoacao && (
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <Badge variant={selectedDoacao.tipo === 'financeira' ? 'primary' : 'warning'}>
                {selectedDoacao.tipo === 'financeira' ? 'Doação Financeira' : 'Doação em Itens'}
              </Badge>
              <Button
                size="sm"
                variant="danger"
                icon={<Trash2 className="w-4 h-4" />}
                onClick={() => setDoacaoToDelete(selectedDoacao)}
                className="min-h-[44px]"
              >
                Excluir Registro
              </Button>
            </div>

            <div className="p-4 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] space-y-1">
              <span className="text-[10px] uppercase font-bold text-[var(--text-muted)] block">
                Doador
              </span>
              <p className="font-bold text-[var(--text-primary)] text-base">
                {selectedDoacao.nome_doador || 'Doador Anônimo'}
              </p>
              {selectedDoacao.cpf_cnpj_doador && (
                <p className="text-xs font-mono text-[var(--text-secondary)]">
                  CPF/CNPJ: {selectedDoacao.cpf_cnpj_doador}
                </p>
              )}
              {selectedDoacao.email_doador && (
                <p className="text-xs text-[var(--text-secondary)] flex items-center gap-1.5 pt-0.5">
                  <Mail className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                  {selectedDoacao.email_doador}
                </p>
              )}
              {selectedDoacao.telefone_doador && (
                <p className="text-xs text-[var(--text-secondary)] flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                  {selectedDoacao.telefone_doador}
                </p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3.5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] space-y-1">
                <span className="text-[10px] uppercase font-bold text-[var(--text-muted)] block">
                  {selectedDoacao.tipo === 'financeira' ? 'Valor Recebido' : 'Itens Doados'}
                </span>
                <p className="font-bold text-base text-emerald-600 dark:text-emerald-400">
                  {selectedDoacao.tipo === 'financeira'
                    ? Number(selectedDoacao.valor || 0).toLocaleString('pt-BR', {
                        style: 'currency',
                        currency: 'BRL',
                      })
                    : `${selectedDoacao.item_quantidade || 1} ${selectedDoacao.item_unidade || 'un'}`}
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] space-y-1">
                <span className="text-[10px] uppercase font-bold text-[var(--text-muted)] block">
                  Data & Forma
                </span>
                <p className="font-bold text-sm text-[var(--text-primary)]">
                  {formatDateBR(selectedDoacao.data_doacao)}
                </p>
                <p className="text-[11px] text-[var(--text-muted)]">
                  {selectedDoacao.forma_pagamento || (selectedDoacao.tipo === 'item' ? 'Entrega Direta' : 'Pix')}
                </p>
              </div>
            </div>

            {selectedDoacao.programas_captacao?.nome && (
              <div className="p-3.5 rounded-xl bg-[var(--color-primary-soft)] border border-[var(--color-primary)]/20 space-y-0.5">
                <span className="text-[10px] uppercase font-bold text-[var(--color-primary)] block">
                  Programa de Captação Vinculado
                </span>
                <p className="text-xs font-semibold text-[var(--text-primary)]">
                  {selectedDoacao.programas_captacao.nome}
                </p>
              </div>
            )}

            <div className="space-y-1">
              <span className="text-xs text-[var(--text-muted)] uppercase font-semibold">
                Descrição / Observações
              </span>
              <p className="text-xs p-3.5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] text-[var(--text-primary)] leading-relaxed">
                {selectedDoacao.observacoes || selectedDoacao.descricao || 'Sem observações registradas.'}
              </p>
            </div>

            {selectedDoacao.comprovante_url && (
              <a
                href={selectedDoacao.comprovante_url}
                target="_blank"
                rel="noopener noreferrer"
                className="block"
              >
                <Button
                  variant="secondary"
                  className="w-full min-h-[44px]"
                  icon={<ExternalLink className="w-4 h-4" />}
                >
                  Visualizar Comprovante Anexado
                </Button>
              </a>
            )}

            {selectedDoacao.telefone_doador && (
              <Button
                variant="primary"
                className="w-full min-h-[44px]"
                icon={<MessageCircle className="w-4 h-4" />}
                onClick={() => openWhatsApp(selectedDoacao.telefone_doador, selectedDoacao.nome_doador)}
              >
                Agradecer via WhatsApp
              </Button>
            )}
          </div>
        )}
      </DetailPanel>

      {/* DetailPanel: Detalhes do Doador Unificado */}
      <DetailPanel
        isOpen={!!selectedDoador}
        onClose={() => setSelectedDoador(null)}
        title={selectedDoador?.nome || 'Doador'}
        subtitle={selectedDoador ? `CPF/Doc: ${selectedDoador.cpf}` : ''}
      >
        {selectedDoador && (
          <div className="space-y-5">
            <div className="flex items-center gap-2 flex-wrap">
              <Badge
                variant={
                  selectedDoador.origem === 'ambos'
                    ? 'success'
                    : selectedDoador.origem === 'asaas'
                    ? 'primary'
                    : 'neutral'
                }
              >
                {selectedDoador.origem === 'ambos'
                  ? 'Recorrente Asaas + Avulso'
                  : selectedDoador.origem === 'asaas'
                  ? 'Recorrente Asaas'
                  : 'Doador Avulso'}
              </Badge>
              {selectedDoador.is_voluntario && <Badge variant="warning">Voluntário</Badge>}
              {selectedDoador.is_beneficiario && <Badge variant="danger">Beneficiário</Badge>}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              {selectedDoador.valor_mensal ? (
                <div className="p-3.5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] space-y-1">
                  <span className="text-[10px] uppercase font-bold text-[var(--text-muted)] block">
                    Assinatura Recorrente
                  </span>
                  <p className="font-bold text-base text-emerald-600 dark:text-emerald-400">
                    {selectedDoador.valor_mensal.toLocaleString('pt-BR', {
                      style: 'currency',
                      currency: 'BRL',
                    })}
                    /mês
                  </p>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    {selectedDoador.plano_nome || 'Plano Ativo'} ({selectedDoador.status_assinatura})
                  </p>
                </div>
              ) : null}

              <div className="p-3.5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] space-y-1">
                <span className="text-[10px] uppercase font-bold text-[var(--text-muted)] block">
                  Doações Avulsas
                </span>
                <p className="font-bold text-base text-[var(--color-primary)]">
                  {selectedDoador.total_avulso.toLocaleString('pt-BR', {
                    style: 'currency',
                    currency: 'BRL',
                  })}
                </p>
                <p className="text-[11px] text-[var(--text-muted)]">
                  {selectedDoador.qtd_doacoes_avulsas}{' '}
                  {selectedDoador.qtd_doacoes_avulsas === 1 ? 'contribuição' : 'contribuições'}
                </p>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] space-y-2 text-xs">
              <span className="text-[10px] uppercase font-bold text-[var(--text-muted)] block">
                Canais de Contato
              </span>
              <p className="text-[var(--text-primary)] flex items-center gap-2">
                <Mail className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                <span>{selectedDoador.email || 'E-mail não informado'}</span>
              </p>
              <p className="text-[var(--text-primary)] flex items-center gap-2">
                <Phone className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                <span>{selectedDoador.telefone || 'Telefone não informado'}</span>
              </p>
            </div>

            {(selectedDoador.voluntario_nome || selectedDoador.beneficiario_nome) && (
              <div className="p-4 rounded-xl bg-[var(--color-primary-soft)] border border-[var(--color-primary)]/20 space-y-1 text-xs">
                <span className="text-[10px] uppercase font-bold text-[var(--color-primary)] block">
                  Vínculo Identificado por CPF
                </span>
                {selectedDoador.voluntario_nome && (
                  <p className="text-[var(--text-primary)]">
                    Voluntário(a): <strong>{selectedDoador.voluntario_nome}</strong>
                  </p>
                )}
                {selectedDoador.beneficiario_nome && (
                  <p className="text-[var(--text-primary)]">
                    Beneficiário(a): <strong>{selectedDoador.beneficiario_nome}</strong>
                  </p>
                )}
              </div>
            )}

            {selectedDoador.telefone && (
              <Button
                variant="primary"
                className="w-full min-h-[44px]"
                icon={<MessageCircle className="w-4 h-4" />}
                onClick={() => openWhatsApp(selectedDoador.telefone, selectedDoador.nome)}
              >
                Contatar via WhatsApp
              </Button>
            )}
          </div>
        )}
      </DetailPanel>

      {/* Modal In-App de Confirmação de Exclusão */}
      <Modal
        isOpen={!!doacaoToDelete}
        onClose={() => !isDeleting && setDoacaoToDelete(null)}
        title="Excluir Registro de Doação"
        subtitle="Esta ação removerá permanentemente este lançamento do histórico."
        icon={<Trash2 className="w-5 h-5 text-[var(--color-danger)]" />}
        maxWidth="md"
        footer={
          <div className="flex items-center justify-end gap-3 w-full">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setDoacaoToDelete(null)}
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
        {doacaoToDelete && (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] space-y-1">
              <h4 className="font-semibold text-sm text-[var(--text-primary)]">
                {doacaoToDelete.nome_doador || 'Doador Anônimo'}
              </h4>
              <p className="text-xs text-[var(--text-muted)]">
                {doacaoToDelete.tipo === 'financeira'
                  ? `Valor: ${Number(doacaoToDelete.valor || 0).toLocaleString('pt-BR', {
                      style: 'currency',
                      currency: 'BRL',
                    })}`
                  : `Itens: ${doacaoToDelete.item_quantidade || 1} ${doacaoToDelete.item_unidade || 'un'}`}{' '}
                • Data: {formatDateBR(doacaoToDelete.data_doacao)}
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-[var(--color-danger-soft)] text-[var(--color-danger)] text-xs space-y-1 border border-[var(--color-danger)]/20">
              <p className="font-semibold flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                Atenção: Ação Irreversível
              </p>
              <p className="opacity-90 leading-relaxed">
                Tem certeza de que deseja excluir este registro de doação? Os indicadores financeiros serão recalculados automaticamente.
              </p>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
