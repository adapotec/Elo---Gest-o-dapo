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
  Gift,
  ArrowLeft,
  Save,
  DollarSign,
  Package,
  Calendar,
  User,
  CheckCircle2,
  AlertTriangle,
  X,
  Loader2,
  Target,
} from 'lucide-react';

interface SelectOption {
  id: string;
  nome: string;
}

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

function formatCpfCnpj(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 14);
  if (digits.length <= 11) {
    return digits
      .replace(/(\d{3})(\d)/, '$1.$2')
      .replace(/(\d{3})(\d)/, '$1.$2')
      .replace(/(\d{3})(\d{1,2})$/, '$1-$2');
  }
  return digits
    .replace(/(\d{2})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d)/, '$1/$2')
    .replace(/(\d{4})(\d{1,2})$/, '$1-$2');
}

function formatPhone(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 11);
  if (digits.length <= 10) {
    return digits
      .replace(/(\d{2})(\d)/, '($1) $2')
      .replace(/(\d{4})(\d{1,4})$/, '$1-$2');
  }
  return digits
    .replace(/(\d{2})(\d)/, '($1) $2')
    .replace(/(\d{5})(\d{1,4})$/, '$1-$2');
}

function formatDateBR(dateStr?: string | null): string {
  if (!dateStr) return '—';
  const normalized = dateStr.length === 10 ? `${dateStr}T12:00:00` : dateStr;
  const parsed = new Date(normalized);
  if (isNaN(parsed.getTime())) return '—';
  return parsed.toLocaleDateString('pt-BR');
}

export default function NovaDoacaoPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [programasOptions, setProgramasOptions] = useState<SelectOption[]>([]);
  const [beneficiariosOptions, setBeneficiariosOptions] = useState<SelectOption[]>([]);
  const [toast, setToast] = useState<{ type: 'success' | 'danger' | 'warning'; message: string } | null>(null);

  const [isAnonimo, setIsAnonimo] = useState(false);
  const [form, setForm] = useState({
    tipo: 'financeira' as 'financeira' | 'item',
    nome_doador: '',
    cpf_cnpj_doador: '',
    telefone_doador: '',
    email_doador: '',
    valor: '',
    categoria: 'Geral Institucional',
    forma_pagamento: 'Pix',
    data_doacao: new Date().toISOString().split('T')[0],
    descricao: '',
    comprovante_url: '',
    observacoes: '',
    item_quantidade: '1',
    item_unidade: 'un',
    programa_captacao_id: '',
    beneficiario_id: '',
  });

  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => setToast(null), 4500);
      return () => clearTimeout(timer);
    }
  }, [toast]);

  useEffect(() => {
    const fetchAuxiliares = async () => {
      const supabase = createClient();
      const [{ data: progData }, { data: benData }] = await Promise.all([
        supabase.from('programas_captacao').select('id, nome').order('nome'),
        supabase.from('beneficiarios').select('id, nome_completo').order('nome_completo'),
      ]);

      if (progData) setProgramasOptions(progData);
      if (benData) {
        setBeneficiariosOptions(benData.map((b: any) => ({ id: b.id, nome: b.nome_completo })));
      }
    };

    fetchAuxiliares();
  }, []);

  const handleSelectTipo = (tipo: 'financeira' | 'item') => {
    setForm((prev) => ({
      ...prev,
      tipo,
      forma_pagamento:
        tipo === 'item'
          ? 'Entrega Direta'
          : prev.forma_pagamento === 'Entrega Direta'
          ? 'Pix'
          : prev.forma_pagamento,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const doadorFinal = isAnonimo ? 'Doador Anônimo' : form.nome_doador.trim();
    if (!isAnonimo && !doadorFinal) {
      setToast({
        type: 'warning',
        message: 'Informe o nome do doador ou marque a opção "Doador Anônimo".',
      });
      return;
    }

    setLoading(true);
    const supabase = createClient();

    try {
      const { error } = await supabase.from('doacoes').insert({
        tipo: form.tipo,
        nome_doador: doadorFinal,
        cpf_cnpj_doador: isAnonimo ? null : form.cpf_cnpj_doador || null,
        telefone_doador: isAnonimo ? null : form.telefone_doador || null,
        email_doador: isAnonimo ? null : form.email_doador || null,
        valor: form.valor ? parseFloat(form.valor) : 0,
        categoria: form.categoria,
        forma_pagamento: form.forma_pagamento,
        data_doacao: form.data_doacao,
        descricao: form.descricao,
        comprovante_url: form.comprovante_url || null,
        observacoes: form.observacoes,
        item_quantidade: form.tipo === 'item' ? parseInt(form.item_quantidade || '1', 10) : 1,
        item_unidade: form.item_unidade,
        programa_captacao_id: form.programa_captacao_id || null,
        beneficiario_id: form.beneficiario_id || null,
      });

      if (error) throw error;

      setToast({ type: 'success', message: 'Doação registrada com sucesso! Redirecionando...' });
      setTimeout(() => {
        router.push('/dashboard/doacoes');
      }, 600);
    } catch (err: any) {
      console.error('Erro ao registrar doação:', err);
      setToast({
        type: 'danger',
        message: 'Erro ao registrar doação: ' + (err?.message || 'falha inesperada.'),
      });
      setLoading(false);
    }
  };

  const programaSelecionado = programasOptions.find((p) => p.id === form.programa_captacao_id);
  const beneficiarioSelecionado = beneficiariosOptions.find((b) => b.id === form.beneficiario_id);
  const valorNumerico = form.valor ? parseFloat(form.valor) : 0;

  return (
    <div className="flex-1 flex flex-col min-w-0">
      <Topbar />

      <main className="p-4 sm:p-6 lg:p-8 w-full max-w-7xl mx-auto space-y-6 flex-1 overflow-y-auto">
        <PageHeader
          title="Registrar Nova Doação"
          description="Registre entradas financeiras pontuais ou doações de mantimentos, móveis e insumos no Instituto Ádapo"
          icon={<Gift className="w-6 h-6" />}
          badge={<Badge variant="primary">Lançamento Avulso</Badge>}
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

        {/* Master-Detail Bento Grid: 1/3 Resumo Lateral + 2/3 Formulário */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          {/* COLUNA LATERAL (1/3): Resumo Dinâmico do Lançamento */}
          <div className="space-y-4 lg:sticky lg:top-6">
            <Card className="p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] uppercase font-bold text-[var(--text-muted)] tracking-wider">
                  Prévia do Lançamento
                </span>
                <Badge variant={form.tipo === 'financeira' ? 'primary' : 'warning'}>
                  {form.tipo === 'financeira' ? 'Financeira' : 'Item Físico'}
                </Badge>
              </div>

              <div className="p-4 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] space-y-3">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-xl bg-[var(--color-primary-soft)] text-[var(--color-primary)] flex items-center justify-center shrink-0">
                    {form.tipo === 'financeira' ? (
                      <DollarSign className="w-5 h-5" />
                    ) : (
                      <Package className="w-5 h-5" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-[10px] uppercase font-bold text-[var(--text-muted)]">
                      {form.tipo === 'financeira' ? 'Valor a Registrar' : 'Volume / Item'}
                    </p>
                    <p className="font-display font-bold text-lg text-emerald-600 dark:text-emerald-400 truncate">
                      {form.tipo === 'financeira'
                        ? valorNumerico.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
                        : `${form.item_quantidade || 1} ${form.item_unidade}`}
                    </p>
                  </div>
                </div>

                {form.tipo === 'item' && form.descricao && (
                  <p className="text-xs text-[var(--text-secondary)] line-clamp-2">
                    {form.descricao}
                  </p>
                )}

                <div className="pt-2 border-t border-[var(--border-default)] space-y-1.5 text-xs">
                  <div className="flex items-center gap-2 text-[var(--text-primary)]">
                    <User className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                    <span className="font-semibold truncate">
                      {isAnonimo ? 'Doador Anônimo' : form.nome_doador.trim() || 'Doador não informado'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-[var(--text-secondary)]">
                    <Calendar className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                    <span>
                      {formatDateBR(form.data_doacao)} • {form.forma_pagamento}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-[var(--text-secondary)]">
                    <Target className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                    <span className="truncate">
                      {programaSelecionado ? programaSelecionado.nome : 'Doação Institucional Geral'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] space-y-1 text-xs">
                <span className="text-[10px] uppercase font-bold text-[var(--text-muted)] block">
                  Classificação & Destino
                </span>
                <p className="text-[var(--text-primary)] font-medium">{form.categoria}</p>
                <p className="text-[11px] text-[var(--text-muted)]">
                  Destino: {beneficiarioSelecionado ? beneficiarioSelecionado.nome : 'Uso Institucional Geral'}
                </p>
              </div>
            </Card>
          </div>

          {/* COLUNA PRINCIPAL (2/3): Formulário */}
          <div className="lg:col-span-2">
            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Card 1: Alternador de Modalidade */}
              <Card className="p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[var(--color-primary-soft)] text-[var(--color-primary)] flex items-center justify-center shrink-0">
                    <Gift className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-display font-bold text-base text-[var(--text-primary)]">
                      Modalidade da Doação
                    </h3>
                    <p className="text-xs text-[var(--text-muted)] mt-0.5">
                      Escolha entre recurso financeiro ou item físico
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 bg-[var(--bg-secondary)] p-1.5 rounded-xl border border-[var(--border-default)] w-full sm:w-auto">
                  <Button
                    type="button"
                    size="sm"
                    variant={form.tipo === 'financeira' ? 'primary' : 'ghost'}
                    icon={<DollarSign className="w-4 h-4" />}
                    onClick={() => handleSelectTipo('financeira')}
                    className="flex-1 sm:flex-initial min-h-[44px]"
                  >
                    Financeira (R$)
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={form.tipo === 'item' ? 'primary' : 'ghost'}
                    icon={<Package className="w-4 h-4" />}
                    onClick={() => handleSelectTipo('item')}
                    className="flex-1 sm:flex-initial min-h-[44px]"
                  >
                    Item Físico
                  </Button>
                </div>
              </Card>

              {/* Card 2: Dados do Doador */}
              <Card className="p-5 sm:p-6 space-y-5">
                <div className="flex items-center justify-between border-b border-[var(--border-default)] pb-3 gap-2 flex-wrap">
                  <h3 className="font-display font-bold text-base text-[var(--text-primary)]">
                    Identificação do Doador
                  </h3>
                  <label className="flex items-center gap-2.5 text-xs font-semibold cursor-pointer text-[var(--text-secondary)] hover:text-[var(--text-primary)] min-h-[44px] px-2 rounded-lg hover:bg-[var(--bg-secondary)] transition-colors">
                    <input
                      type="checkbox"
                      checked={isAnonimo}
                      onChange={(e) => setIsAnonimo(e.target.checked)}
                      className="w-5 h-5 rounded border-[var(--border-default)] text-[var(--color-primary)] focus:ring-[var(--color-primary)] cursor-pointer"
                    />
                    <span>Doador Anônimo</span>
                  </label>
                </div>

                {!isAnonimo ? (
                  <div className="space-y-4 animate-in fade-in duration-200">
                    <div>
                      <div className="flex items-center gap-1 mb-1.5">
                        <label className="text-xs font-semibold text-[var(--text-primary)]">
                          Nome / Razão Social do Doador *
                        </label>
                        <FieldInfo text="Nome completo da pessoa física ou nome da empresa doadora." />
                      </div>
                      <Input
                        placeholder="Ex: Maria das Dores ou Empresa X Ltda"
                        value={form.nome_doador}
                        onChange={(e) => setForm({ ...form, nome_doador: e.target.value })}
                      />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div>
                        <label className="text-xs font-semibold text-[var(--text-primary)] block mb-1.5">
                          CPF / CNPJ
                        </label>
                        <Input
                          placeholder="000.000.000-00"
                          value={form.cpf_cnpj_doador}
                          onChange={(e) =>
                            setForm({ ...form, cpf_cnpj_doador: formatCpfCnpj(e.target.value) })
                          }
                        />
                      </div>
                      <div>
                        <label className="text-xs font-semibold text-[var(--text-primary)] block mb-1.5">
                          Telefone / WhatsApp
                        </label>
                        <Input
                          placeholder="(98) 90000-0000"
                          value={form.telefone_doador}
                          onChange={(e) =>
                            setForm({ ...form, telefone_doador: formatPhone(e.target.value) })
                          }
                        />
                      </div>
                      <div>
                        <label className="text-xs font-semibold text-[var(--text-primary)] block mb-1.5">
                          E-mail
                        </label>
                        <Input
                          type="email"
                          placeholder="doador@email.com"
                          value={form.email_doador}
                          onChange={(e) => setForm({ ...form, email_doador: e.target.value })}
                        />
                      </div>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-[var(--text-muted)] p-3.5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)]">
                    A doação será registrada institucionalmente como <strong>Doador Anônimo</strong>, sem armazenamento de dados pessoais identificáveis.
                  </p>
                )}
              </Card>

              {/* Card 3: Especificação da Doação e Categoria */}
              <Card className="p-5 sm:p-6 space-y-5">
                <h3 className="font-display font-bold text-base text-[var(--text-primary)] border-b border-[var(--border-default)] pb-3">
                  {form.tipo === 'financeira' ? 'Valores e Categoria Financeira' : 'Detalhes do Item Físico'}
                </h3>

                {form.tipo === 'financeira' ? (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <div className="flex items-center gap-1 mb-1.5">
                        <label className="text-xs font-semibold text-[var(--text-primary)]">
                          Valor Doado (R$) *
                        </label>
                        <FieldInfo text="Valor em dinheiro depositado, transferido ou entregue em espécie." />
                      </div>
                      <Input
                        type="number"
                        step="0.01"
                        min="0"
                        placeholder="Ex: 250.00"
                        value={form.valor}
                        onChange={(e) => setForm({ ...form, valor: e.target.value })}
                        required
                      />
                    </div>

                    <div>
                      <label className="text-xs font-semibold text-[var(--text-primary)] block mb-1.5">
                        Forma de Pagamento
                      </label>
                      <Select
                        value={form.forma_pagamento}
                        onChange={(e) => setForm({ ...form, forma_pagamento: e.target.value })}
                        options={[
                          { label: 'Pix', value: 'Pix' },
                          { label: 'Transferência Bancária', value: 'Transferência' },
                          { label: 'Espécie (Dinheiro Vivo)', value: 'Espécie' },
                          { label: 'Cartão de Crédito/Débito', value: 'Cartão' },
                        ]}
                      />
                    </div>

                    <div>
                      <label className="text-xs font-semibold text-[var(--text-primary)] block mb-1.5">
                        Categoria da Doação
                      </label>
                      <Select
                        value={form.categoria}
                        onChange={(e) => setForm({ ...form, categoria: e.target.value })}
                        options={CATEGORIAS_PADRAO}
                      />
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div>
                        <label className="text-xs font-semibold text-[var(--text-primary)] block mb-1.5">
                          Categoria do Item *
                        </label>
                        <Select
                          value={form.categoria}
                          onChange={(e) => setForm({ ...form, categoria: e.target.value })}
                          options={CATEGORIAS_PADRAO}
                        />
                      </div>

                      <div>
                        <label className="text-xs font-semibold text-[var(--text-primary)] block mb-1.5">
                          Quantidade
                        </label>
                        <Input
                          type="number"
                          min="1"
                          value={form.item_quantidade}
                          onChange={(e) => setForm({ ...form, item_quantidade: e.target.value })}
                        />
                      </div>

                      <div>
                        <label className="text-xs font-semibold text-[var(--text-primary)] block mb-1.5">
                          Unidade de Medida
                        </label>
                        <Select
                          value={form.item_unidade}
                          onChange={(e) => setForm({ ...form, item_unidade: e.target.value })}
                          options={[
                            { label: 'Unidades (un)', value: 'un' },
                            { label: 'Quilos (kg)', value: 'kg' },
                            { label: 'Caixas (cx)', value: 'cx' },
                            { label: 'Fardos (fd)', value: 'fd' },
                            { label: 'Kits (kt)', value: 'kt' },
                          ]}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="text-xs font-semibold text-[var(--text-primary)] block mb-1.5">
                          Especificação do Item
                        </label>
                        <Input
                          placeholder="Ex: Cestas básicas completas com 15kg cada..."
                          value={form.descricao}
                          onChange={(e) => setForm({ ...form, descricao: e.target.value })}
                        />
                      </div>

                      <div>
                        <label className="text-xs font-semibold text-[var(--text-primary)] block mb-1.5">
                          Estimativa de Valor Financeiro (R$)
                        </label>
                        <Input
                          type="number"
                          step="0.01"
                          min="0"
                          placeholder="Ex: 80.00 (valor estimado)"
                          value={form.valor}
                          onChange={(e) => setForm({ ...form, valor: e.target.value })}
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* Linha de Vínculos e Data */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-3 border-t border-[var(--border-default)]">
                  <div>
                    <label className="text-xs font-semibold text-[var(--text-primary)] block mb-1.5">
                      Data da Doação
                    </label>
                    <Input
                      type="date"
                      value={form.data_doacao}
                      onChange={(e) => setForm({ ...form, data_doacao: e.target.value })}
                    />
                  </div>

                  <div>
                    <div className="flex items-center gap-1 mb-1.5">
                      <label className="text-xs font-semibold text-[var(--text-primary)]">
                        Vincular a Programa
                      </label>
                      <FieldInfo text="Associe esta doação a um Programa de Captação específico (ex: Aliança dos Ventos)." />
                    </div>
                    <Select
                      value={form.programa_captacao_id}
                      onChange={(e) => setForm({ ...form, programa_captacao_id: e.target.value })}
                      options={[
                        { label: 'Sem vínculo (Doação Geral)', value: '' },
                        ...programasOptions.map((p) => ({ label: p.nome, value: p.id })),
                      ]}
                    />
                  </div>

                  <div>
                    <div className="flex items-center gap-1 mb-1.5">
                      <label className="text-xs font-semibold text-[var(--text-primary)]">
                        Destinar a Beneficiário
                      </label>
                      <FieldInfo text="Opcional: se este item/recurso foi entregue diretamente a uma família específica." />
                    </div>
                    <Select
                      value={form.beneficiario_id}
                      onChange={(e) => setForm({ ...form, beneficiario_id: e.target.value })}
                      options={[
                        { label: 'Uso Institucional Geral', value: '' },
                        ...beneficiariosOptions.map((b) => ({ label: b.nome, value: b.id })),
                      ]}
                    />
                  </div>
                </div>

                {/* Comprovante e Observações */}
                <div className="space-y-4 pt-2">
                  <div>
                    <label className="text-xs font-semibold text-[var(--text-primary)] block mb-1.5">
                      Link do Comprovante / Recibo (URL)
                    </label>
                    <Input
                      placeholder="https://drive.google.com/comprovante.pdf ou link do recibo..."
                      value={form.comprovante_url}
                      onChange={(e) => setForm({ ...form, comprovante_url: e.target.value })}
                    />
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-[var(--text-primary)] block mb-1.5">
                      Observações Finais
                    </label>
                    <textarea
                      className="w-full rounded-xl border border-[var(--border-default)] bg-[var(--bg-secondary)] p-3.5 text-base sm:text-sm focus:border-[var(--color-primary)] focus:outline-none min-h-[88px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] transition-colors"
                      placeholder="Qualquer detalhe relevante sobre a entrega ou doador..."
                      value={form.observacoes}
                      onChange={(e) => setForm({ ...form, observacoes: e.target.value })}
                    />
                  </div>
                </div>
              </Card>

              {/* Botões de Ação Inferiores */}
              <div className="flex items-center justify-end gap-3 pt-2">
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
                  {loading ? 'Registrando...' : 'Confirmar Lançamento'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      </main>
    </div>
  );
}
