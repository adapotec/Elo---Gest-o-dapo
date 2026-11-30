'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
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
  Target,
  ArrowLeft,
  Save,
  Building2,
  CheckCircle2,
  AlertTriangle,
  X,
  Loader2,
  CreditCard,
} from 'lucide-react';

interface ProjetoOption {
  id: string;
  nome: string;
}

export default function NovoProgramaPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [projetos, setProjetos] = useState<ProjetoOption[]>([]);
  const [toast, setToast] = useState<{ type: 'success' | 'danger' | 'warning'; message: string } | null>(null);

  const [form, setForm] = useState({
    nome: '',
    projeto_id: '',
    meta_mensal: '',
    tipo: 'recorrente',
    gateway: 'asaas',
    status: 'ativo',
    descricao: '',
  });

  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => setToast(null), 4500);
      return () => clearTimeout(timer);
    }
  }, [toast]);

  useEffect(() => {
    const fetchProjetos = async () => {
      const supabase = createClient();
      const { data } = await supabase
        .from('projetos_sociais')
        .select('id, nome')
        .order('nome');

      if (data) setProjetos(data);
    };
    fetchProjetos();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.nome.trim()) {
      setToast({
        type: 'warning',
        message: 'Por favor, informe o nome do Programa de Captação.',
      });
      return;
    }

    setLoading(true);
    const supabase = createClient();

    try {
      const { data: inserted, error } = await supabase
        .from('programas_captacao')
        .insert({
          nome: form.nome.trim(),
          projeto_id: form.projeto_id || null,
          meta_mensal: form.meta_mensal ? parseFloat(form.meta_mensal) : 0,
          tipo: form.tipo,
          gateway: form.gateway,
          status: form.status,
          descricao: form.descricao,
        })
        .select('id')
        .single();

      if (error) throw error;

      setToast({
        type: 'success',
        message: 'Programa de Captação criado com sucesso! Redirecionando...',
      });
      setTimeout(() => {
        router.push(inserted?.id ? `/dashboard/doacoes/programa/${inserted.id}` : '/dashboard/doacoes');
      }, 600);
    } catch (err: any) {
      console.error('Erro ao criar programa:', err);
      setToast({
        type: 'danger',
        message: 'Erro ao salvar programa de captação: ' + (err?.message || 'falha inesperada.'),
      });
      setLoading(false);
    }
  };

  const projetoSelecionado = projetos.find((p) => p.id === form.projeto_id);
  const metaNumerica = form.meta_mensal ? parseFloat(form.meta_mensal) : 0;

  return (
    <div className="flex-1 flex flex-col min-w-0">
      <Topbar />

      <main className="p-4 sm:p-6 lg:p-8 w-full max-w-7xl mx-auto space-y-6 flex-1 overflow-y-auto">
        <PageHeader
          title="Novo Programa de Captação"
          description="Cadastre uma campanha ou programa de doações recorrentes associado a um projeto social do Instituto Ádapo"
          icon={<Target className="w-6 h-6" />}
          badge={<Badge variant="primary">Captação de Recursos</Badge>}
          action={
            <Link href="/dashboard/doacoes">
              <Button variant="secondary" size="sm" icon={<ArrowLeft className="w-4 h-4" />} className="min-h-[44px]">
                Voltar para Doações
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

        {/* Master-Detail Bento Grid: 1/3 Prévia Lateral + 2/3 Formulário */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          {/* COLUNA LATERAL (1/3): Prévia Dinâmica do Programa */}
          <div className="space-y-4 lg:sticky lg:top-6">
            <Card className="p-5 space-y-4">
              <span className="text-[10px] uppercase font-bold text-[var(--text-muted)] tracking-wider block">
                Prévia do Cartão do Programa
              </span>

              <div className="p-4 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[var(--color-primary-soft)] text-[var(--color-primary)]">
                    {form.tipo === 'recorrente' ? 'Recorrente' : 'Campanha Pontual'}
                  </span>
                  <Badge variant={form.status === 'ativo' ? 'success' : form.status === 'pausado' ? 'warning' : 'neutral'}>
                    {form.status.toUpperCase()}
                  </Badge>
                </div>

                <div>
                  <h3 className="font-display font-bold text-base text-[var(--text-primary)] truncate">
                    {form.nome.trim() || 'Nome do Programa'}
                  </h3>
                  <p className="text-xs text-[var(--text-secondary)] mt-1 line-clamp-3 leading-relaxed">
                    {form.descricao.trim() || 'Descreva como os recursos arrecadados serão aplicados.'}
                  </p>
                </div>

                <div className="pt-2 border-t border-[var(--border-default)] space-y-1.5 text-xs">
                  <div className="flex items-center gap-2 text-[var(--text-secondary)]">
                    <Building2 className="w-3.5 h-3.5 text-[var(--color-primary)] shrink-0" />
                    <span className="truncate">
                      {projetoSelecionado ? projetoSelecionado.nome : 'Institucional Geral'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-[var(--text-secondary)]">
                    <CreditCard className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                    <span>
                      {form.gateway === 'asaas' ? 'Integração Asaas Automática' : 'Controle Manual Interno'}
                    </span>
                  </div>
                </div>

                <div className="pt-2 border-t border-[var(--border-default)] flex justify-between items-center text-xs">
                  <span className="text-[var(--text-muted)]">Meta Mensal:</span>
                  <span className="font-bold text-emerald-600 dark:text-emerald-400">
                    {metaNumerica.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                  </span>
                </div>
              </div>
            </Card>
          </div>

          {/* COLUNA PRINCIPAL (2/3): Formulário */}
          <div className="lg:col-span-2">
            <form onSubmit={handleSubmit} className="space-y-6">
              <Card className="p-5 sm:p-6 space-y-6">
                <div className="flex items-center gap-3 border-b border-[var(--border-default)] pb-4">
                  <div className="w-10 h-10 rounded-xl bg-[var(--color-primary-soft)] text-[var(--color-primary)] flex items-center justify-center shrink-0">
                    <Target className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="font-display font-bold text-base sm:text-lg text-[var(--text-primary)]">
                      Configurações do Programa
                    </h2>
                    <p className="text-xs text-[var(--text-muted)]">
                      Ex: &quot;Aliança dos Ventos&quot; para o Clube das Pipas ou &quot;Adote uma Oficina&quot;
                    </p>
                  </div>
                </div>

                <div className="space-y-4">
                  <div>
                    <div className="flex items-center gap-1 mb-1.5">
                      <label className="text-xs font-semibold text-[var(--text-primary)]">
                        Nome do Programa de Captação *
                      </label>
                      <FieldInfo text="Nome público do programa de contribuição ou campanha de financiamento." />
                    </div>
                    <Input
                      placeholder="Ex: Aliança dos Ventos, Padrinhos da Leitura..."
                      value={form.nome}
                      onChange={(e) => setForm({ ...form, nome: e.target.value })}
                      required
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <div className="flex items-center gap-1 mb-1.5">
                        <label className="text-xs font-semibold text-[var(--text-primary)]">
                          Projeto Social Beneficiado
                        </label>
                        <FieldInfo text="Selecione o projeto social do Instituto que receberá a verba arrecadada." />
                      </div>
                      <Select
                        value={form.projeto_id}
                        onChange={(e) => setForm({ ...form, projeto_id: e.target.value })}
                        options={[
                          { label: 'Projetos Institucionais Gerais (Sem vínculo exclusivo)', value: '' },
                          ...projetos.map((p) => ({ label: p.nome, value: p.id })),
                        ]}
                      />
                    </div>

                    <div>
                      <div className="flex items-center gap-1 mb-1.5">
                        <label className="text-xs font-semibold text-[var(--text-primary)]">
                          Meta Mensal de Arrecadação (R$)
                        </label>
                        <FieldInfo text="Meta financeira estimada de arrecadação mensal para manter o projeto." />
                      </div>
                      <Input
                        type="number"
                        step="0.01"
                        min="0"
                        placeholder="Ex: 5000.00"
                        value={form.meta_mensal}
                        onChange={(e) => setForm({ ...form, meta_mensal: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <div className="flex items-center gap-1 mb-1.5">
                        <label className="text-xs font-semibold text-[var(--text-primary)]">
                          Modalidade
                        </label>
                        <FieldInfo text="Doações recorrentes mensais ou campanha pontual." />
                      </div>
                      <Select
                        value={form.tipo}
                        onChange={(e) => setForm({ ...form, tipo: e.target.value })}
                        options={[
                          { label: 'Assinatura Recorrente Mensal', value: 'recorrente' },
                          { label: 'Campanha Pontual', value: 'campanha_pontual' },
                        ]}
                      />
                    </div>

                    <div>
                      <div className="flex items-center gap-1 mb-1.5">
                        <label className="text-xs font-semibold text-[var(--text-primary)]">
                          Gateway Integrado
                        </label>
                        <FieldInfo text="Selecione Asaas para ler cobranças e webhooks recorrentes automaticamente." />
                      </div>
                      <Select
                        value={form.gateway}
                        onChange={(e) => setForm({ ...form, gateway: e.target.value })}
                        options={[
                          { label: 'Gateway Asaas (Automático)', value: 'asaas' },
                          { label: 'Controle Manual Interno', value: 'manual' },
                        ]}
                      />
                    </div>

                    <div>
                      <div className="flex items-center gap-1 mb-1.5">
                        <label className="text-xs font-semibold text-[var(--text-primary)]">
                          Status Inicial
                        </label>
                        <FieldInfo text="Define se o programa já está aberto para captação." />
                      </div>
                      <Select
                        value={form.status}
                        onChange={(e) => setForm({ ...form, status: e.target.value })}
                        options={[
                          { label: 'Ativo', value: 'ativo' },
                          { label: 'Em Planejamento', value: 'planejamento' },
                          { label: 'Pausado', value: 'pausado' },
                        ]}
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center gap-1 mb-1.5">
                      <label className="text-xs font-semibold text-[var(--text-primary)]">
                        Descrição & Objetivo do Programa
                      </label>
                      <FieldInfo text="Explicação sobre o propósito do programa para transparência com financiadores." />
                    </div>
                    <textarea
                      className="w-full rounded-xl border border-[var(--border-default)] bg-[var(--bg-secondary)] p-3.5 text-base sm:text-sm focus:border-[var(--color-primary)] focus:outline-none min-h-[110px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] transition-colors"
                      placeholder="Descreva onde o recurso arrecadado será aplicado (ex: compra de insumos, custeio de lanches, monitores)..."
                      value={form.descricao}
                      onChange={(e) => setForm({ ...form, descricao: e.target.value })}
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-3 pt-4 border-t border-[var(--border-default)]">
                  <Link href="/dashboard/doacoes">
                    <Button type="button" variant="secondary" className="min-h-[44px]">
                      Cancelar
                    </Button>
                  </Link>
                  <Button
                    type="submit"
                    variant="primary"
                    disabled={loading}
                    icon={loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                    className="min-h-[44px]"
                  >
                    {loading ? 'Salvando...' : 'Salvar Programa'}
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
