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
  Package,
  ArrowLeft,
  Save,
  MapPin,
  AlertTriangle,
  CheckCircle2,
  X,
  Loader2,
} from 'lucide-react';

const CATEGORIAS_PADRAO = [
  { label: 'Geral Institucional', value: 'Geral Institucional' },
  { label: 'Alimentação e Nutrição', value: 'Alimentação e Nutrição' },
  { label: 'Material de Consumo e Didático', value: 'Material de Consumo e Didático' },
  { label: 'Equipamentos e Tecnologia', value: 'Equipamentos e Tecnologia' },
  { label: 'Recursos Humanos e Serviços', value: 'Recursos Humanos e Serviços' },
  { label: 'Logística e Transporte', value: 'Logística e Transporte' },
  { label: 'Infraestrutura e Reformas', value: 'Infraestrutura e Reformas' },
  { label: 'Eventos e Capacitações', value: 'Eventos e Capacitações' },
  { label: 'Emergencial e Apadrinhamento', value: 'Emergencial e Apadrinhamento' },
  { label: 'Outros', value: 'Outros' },
];

export default function NovoItemEstoquePage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<{ type: 'success' | 'danger' | 'warning'; message: string } | null>(null);

  const [form, setForm] = useState({
    nome: '',
    categoria: 'Material de Consumo e Didático',
    quantidade: '0',
    quantidade_minima: '10',
    unidade_medida: 'un',
    localizacao: 'Prateleira A1 - Almoxarifado Principal',
    descricao: '',
  });

  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => setToast(null), 4500);
      return () => clearTimeout(timer);
    }
  }, [toast]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!form.nome.trim()) {
      setToast({
        type: 'warning',
        message: 'Por favor, informe o nome do material ou produto.',
      });
      return;
    }

    setLoading(true);
    const supabase = createClient();

    try {
      const { error } = await supabase.from('estoque_itens').insert({
        nome: form.nome.trim(),
        categoria: form.categoria,
        quantidade: parseInt(form.quantidade || '0', 10) || 0,
        quantidade_minima: parseInt(form.quantidade_minima || '10', 10) || 0,
        unidade_medida: form.unidade_medida,
        localizacao: form.localizacao.trim() || 'Depósito Principal',
        descricao: form.descricao.trim() || null,
        updated_at: new Date().toISOString(),
      });

      if (error) throw error;

      setToast({
        type: 'success',
        message: 'Produto cadastrado com sucesso no catálogo! Redirecionando...',
      });
      setTimeout(() => {
        router.push('/dashboard/estoque');
      }, 600);
    } catch (err: any) {
      console.error('Erro ao cadastrar item de estoque:', err);
      setToast({
        type: 'danger',
        message: 'Erro ao salvar produto: ' + (err?.message || 'falha inesperada.'),
      });
      setLoading(false);
    }
  };

  const qtdNum = parseInt(form.quantidade || '0', 10) || 0;
  const minNum = parseInt(form.quantidade_minima || '10', 10) || 0;
  const isEstoqueBaixo = qtdNum <= minNum;

  return (
    <div className="flex-1 flex flex-col min-w-0">
      <Topbar />

      <main className="p-4 sm:p-6 lg:p-8 w-full max-w-7xl mx-auto space-y-6 flex-1 overflow-y-auto">
        <PageHeader
          title="Cadastrar Novo Produto no Estoque"
          description="Adicione um novo material, mantimento ou insumo ao almoxarifado do Instituto Ádapo"
          icon={<Package className="w-6 h-6" />}
          badge={<Badge variant="primary">Catálogo de Estoque</Badge>}
          action={
            <Link href="/dashboard/estoque">
              <Button variant="secondary" size="sm" icon={<ArrowLeft className="w-4 h-4" />} className="min-h-[44px]">
                Voltar para Estoque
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
          {/* COLUNA LATERAL (1/3): Prévia Dinâmica do Item */}
          <div className="space-y-4 lg:sticky lg:top-6">
            <Card className="p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] uppercase font-bold text-[var(--text-muted)] tracking-wider">
                  Prévia do Cartão do Item
                </span>
                <Badge variant={isEstoqueBaixo ? 'warning' : 'success'}>
                  {isEstoqueBaixo ? 'Estoque Baixo' : 'Saldo Normal'}
                </Badge>
              </div>

              <div className="p-4 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] space-y-3">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-xl bg-[var(--color-primary-soft)] text-[var(--color-primary)] flex items-center justify-center shrink-0">
                    <Package className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-display font-bold text-sm text-[var(--text-primary)] truncate">
                      {form.nome.trim() || 'Nome do Material'}
                    </h3>
                    <p className="text-[11px] text-[var(--text-muted)] truncate">{form.categoria}</p>
                  </div>
                </div>

                {form.descricao && (
                  <p className="text-xs text-[var(--text-secondary)] line-clamp-2 leading-relaxed">
                    {form.descricao}
                  </p>
                )}

                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[var(--border-default)] text-xs">
                  <div>
                    <span className="text-[10px] uppercase font-bold text-[var(--text-muted)] block">
                      Saldo Inicial
                    </span>
                    <span className="font-bold text-base text-[var(--color-primary)]">
                      {qtdNum} {form.unidade_medida}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-bold text-[var(--text-muted)] block">
                      Alerta Mínimo
                    </span>
                    <span className="font-semibold text-sm text-[var(--text-primary)]">
                      {minNum} {form.unidade_medida}
                    </span>
                  </div>
                </div>

                <div className="pt-2 border-t border-[var(--border-default)] flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
                  <MapPin className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                  <span className="truncate">{form.localizacao.trim() || 'Depósito Principal'}</span>
                </div>
              </div>

              {isEstoqueBaixo && (
                <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-700 dark:text-amber-300 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    A quantidade inicial está igual ou abaixo do mínimo configurado ({minNum} {form.unidade_medida}). O item entrará com alerta de reposição.
                  </span>
                </div>
              )}
            </Card>
          </div>

          {/* COLUNA PRINCIPAL (2/3): Formulário */}
          <div className="lg:col-span-2">
            <form onSubmit={handleSubmit} className="space-y-6">
              <Card className="p-5 sm:p-6 space-y-5">
                <div className="flex items-center gap-3 border-b border-[var(--border-default)] pb-4">
                  <div className="w-10 h-10 rounded-xl bg-[var(--color-primary-soft)] text-[var(--color-primary)] flex items-center justify-center shrink-0">
                    <Package className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="font-display font-bold text-base sm:text-lg text-[var(--text-primary)]">
                      Dados do Produto / Material
                    </h2>
                    <p className="text-xs text-[var(--text-muted)]">
                      Ex: &quot;Resma de Papel A4&quot;, &quot;Arroz Tipo 1 - 5kg&quot;, &quot;Kit Lápis de Cor&quot;
                    </p>
                  </div>
                </div>

                <div className="space-y-4">
                  <div>
                    <div className="flex items-center gap-1 mb-1.5">
                      <label className="text-xs font-semibold text-[var(--text-primary)]">
                        Nome do Material / Produto *
                      </label>
                      <FieldInfo text="Nome de identificação do item no almoxarifado." />
                    </div>
                    <Input
                      placeholder="Ex: Resma de Papel A4 75g (500 folhas)"
                      value={form.nome}
                      onChange={(e) => setForm({ ...form, nome: e.target.value })}
                      required
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs font-semibold text-[var(--text-primary)] block mb-1.5">
                        Categoria Institucional
                      </label>
                      <Select
                        value={form.categoria}
                        onChange={(e) => setForm({ ...form, categoria: e.target.value })}
                        options={CATEGORIAS_PADRAO}
                      />
                    </div>

                    <div>
                      <label className="text-xs font-semibold text-[var(--text-primary)] block mb-1.5">
                        Unidade de Medida
                      </label>
                      <Select
                        value={form.unidade_medida}
                        onChange={(e) => setForm({ ...form, unidade_medida: e.target.value })}
                        options={[
                          { label: 'Unidades (un)', value: 'un' },
                          { label: 'Quilos (kg)', value: 'kg' },
                          { label: 'Caixas (cx)', value: 'cx' },
                          { label: 'Fardos (fd)', value: 'fd' },
                          { label: 'Kits (kt)', value: 'kt' },
                          { label: 'Litros (L)', value: 'L' },
                        ]}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <div className="flex items-center gap-1 mb-1.5">
                        <label className="text-xs font-semibold text-[var(--text-primary)]">
                          Quantidade Inicial no Estoque
                        </label>
                        <FieldInfo text="Saldo em estoque no momento do cadastro (0 se for apenas catalogar)." />
                      </div>
                      <Input
                        type="number"
                        min="0"
                        value={form.quantidade}
                        onChange={(e) => setForm({ ...form, quantidade: e.target.value })}
                      />
                    </div>

                    <div>
                      <div className="flex items-center gap-1 mb-1.5">
                        <label className="text-xs font-semibold text-[var(--text-primary)]">
                          Estoque Mínimo (Alerta de Reposição)
                        </label>
                        <FieldInfo text="Quando o saldo for menor ou igual a este valor, o sistema emitirá um alerta de Estoque Baixo." />
                      </div>
                      <Input
                        type="number"
                        min="0"
                        value={form.quantidade_minima}
                        onChange={(e) => setForm({ ...form, quantidade_minima: e.target.value })}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-[var(--text-primary)] block mb-1.5">
                      Localização no Almoxarifado / Prateleira
                    </label>
                    <Input
                      placeholder="Ex: Prateleira B2 - Depósito Geral"
                      value={form.localizacao}
                      onChange={(e) => setForm({ ...form, localizacao: e.target.value })}
                    />
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-[var(--text-primary)] block mb-1.5">
                      Descrição Detalhada / Especificações Técnicas
                    </label>
                    <textarea
                      className="w-full rounded-xl border border-[var(--border-default)] bg-[var(--bg-secondary)] p-3.5 text-base sm:text-sm focus:border-[var(--color-primary)] focus:outline-none min-h-[96px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] transition-colors"
                      placeholder="Marca, especificações técnicas ou observações de manuseio..."
                      value={form.descricao}
                      onChange={(e) => setForm({ ...form, descricao: e.target.value })}
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-3 pt-4 border-t border-[var(--border-default)]">
                  <Link href="/dashboard/estoque">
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
                    {loading ? 'Salvando...' : 'Cadastrar Produto'}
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
