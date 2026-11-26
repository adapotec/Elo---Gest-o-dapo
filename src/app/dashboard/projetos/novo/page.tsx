'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Topbar } from '@/components/layout/Topbar';
import { PageHeader } from '@/components/ui/PageHeader';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Badge } from '@/components/ui/Badge';
import { FieldInfo } from '@/components/ui/FieldInfo';
import { createClient } from '@/lib/supabase/client';
import {
  ArrowLeft,
  Save,
  FolderKanban,
  Building2,
  User,
  ChevronDown,
  ChevronUp,
  Users,
  CheckCircle2,
  BookOpen,
  GraduationCap,
  Heart,
  Sparkles,
  Target,
  Trophy,
  Sun,
  Music,
  Globe,
  Award,
  Shield,
  Smile,
  Briefcase,
  Compass,
  Feather,
  Camera,
  Cpu,
  Calendar,
  Layers,
  AlertTriangle,
  Loader2,
  X,
  Palette,
} from 'lucide-react';

const STATUS_PROJETO_OPTIONS = [
  { value: 'em_planejamento', label: 'Em Planejamento' },
  { value: 'planejado', label: 'Planejado' },
  { value: 'ativo', label: 'Ativo' },
  { value: 'concluido', label: 'Concluído' },
  { value: 'cancelado', label: 'Cancelado' },
];

const CORES_ARCO_IRIS = [
  { hex: '#F2632D', name: 'Laranja Ádapo' },
  { hex: '#93368F', name: 'Roxo Ádapo' },
  { hex: '#1C9C82', name: 'Verde Ádapo' },
  { hex: '#8B4A2E', name: 'Marrom Terroso' },
  { hex: '#F9C859', name: 'Amarelo Destaque' },
  { hex: '#EF4444', name: 'Vermelho' },
  { hex: '#F97316', name: 'Laranja Vibrante' },
  { hex: '#10B981', name: 'Verde Esmeralda' },
  { hex: '#3B82F6', name: 'Azul Vivo' },
  { hex: '#6366F1', name: 'Índigo' },
  { hex: '#0284C7', name: 'Azul Céu' },
  { hex: '#EC4899', name: 'Rosa' },
];

const ICONES_PROJETO = [
  { key: 'FolderKanban', icon: FolderKanban, label: 'Pasta' },
  { key: 'BookOpen', icon: BookOpen, label: 'Livro / Educação' },
  { key: 'GraduationCap', icon: GraduationCap, label: 'Formatura' },
  { key: 'Heart', icon: Heart, label: 'Coração / Saúde' },
  { key: 'Sparkles', icon: Sparkles, label: 'Brilho / Especial' },
  { key: 'Palette', icon: Palette, label: 'Arte / Cultura' },
  { key: 'Users', icon: Users, label: 'Comunidade' },
  { key: 'Target', icon: Target, label: 'Alvo / Metas' },
  { key: 'Trophy', icon: Trophy, label: 'Troféu / Esporte' },
  { key: 'Sun', icon: Sun, label: 'Sol / Verão' },
  { key: 'Music', icon: Music, label: 'Música' },
  { key: 'Globe', icon: Globe, label: 'Global / Meio Ambiente' },
  { key: 'Award', icon: Award, label: 'Prêmio' },
  { key: 'Shield', icon: Shield, label: 'Proteção' },
  { key: 'Smile', icon: Smile, label: 'Recreação' },
  { key: 'Briefcase', icon: Briefcase, label: 'Capacitação' },
  { key: 'Compass', icon: Compass, label: 'Orientação' },
  { key: 'Feather', icon: Feather, label: 'Literatura' },
  { key: 'Camera', icon: Camera, label: 'Fotografia' },
  { key: 'Cpu', icon: Cpu, label: 'Tecnologia' },
];

const ICONES_MAP: { [key: string]: any } = {
  FolderKanban,
  BookOpen,
  GraduationCap,
  Heart,
  Sparkles,
  Palette,
  Users,
  Target,
  Trophy,
  Sun,
  Music,
  Globe,
  Award,
  Shield,
  Smile,
  Briefcase,
  Compass,
  Feather,
  Camera,
  Cpu,
};

interface VoluntarioOperacional {
  id: string;
  nome_completo: string;
  cpf: string;
  email: string;
  telefone: string;
  area_atuacao: string | null;
  funcao: string | null;
}

export default function NovoProjetoPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [savingInstituto, setSavingInstituto] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: 'success' | 'danger'; message: string } | null>(null);

  // Controle da seção "Dados do Instituto"
  const [showDadosInstituto, setShowDadosInstituto] = useState(false);
  const [dadosInstituto, setDadosInstituto] = useState({
    id: '',
    razao_social: 'Instituto Ádapo',
    cnpj: '00.000.000/0001-00',
    endereco: 'Rua do Instituto, 100 - São Paulo, SP',
    telefone: '(11) 99999-9999',
    email: 'contato@institutoadapo.org.br',
    presidente: 'Diretoria Executiva',
  });

  // Lista de Voluntários Operacionais
  const [voluntariosOperacionais, setVoluntariosOperacionais] = useState<VoluntarioOperacional[]>([]);
  const [selectedResponsavel, setSelectedResponsavel] = useState<VoluntarioOperacional | null>(null);

  const [formData, setFormData] = useState({
    nome: '',
    descricao: '',
    data_inicio: new Date().toISOString().split('T')[0],
    data_fim: '',
    status: 'planejado',
    cor_identificacao: '#F2632D',
    icone: 'FolderKanban',
    num_beneficiarios_diretos: 0,
    num_beneficiarios_indiretos: 0,
    aceita_vinculo_beneficiarios: true,
    responsavel_escrita_id: '',
  });

  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => setToast(null), 4000);
      return () => clearTimeout(timer);
    }
  }, [toast]);

  useEffect(() => {
    async function loadInitialData() {
      const supabase = createClient();

      // Carregar dados institucionais
      const { data: instData } = await supabase
        .from('dados_instituto')
        .select('*')
        .limit(1)
        .maybeSingle();

      if (instData) {
        setDadosInstituto({
          id: instData.id,
          razao_social: instData.razao_social || 'Instituto Ádapo',
          cnpj: instData.cnpj || '00.000.000/0001-00',
          endereco: instData.endereco || '',
          telefone: instData.telefone || '',
          email: instData.email || '',
          presidente: instData.presidente || '',
        });
      }

      // Carregar voluntários da Equipe Operacional e Brincantes
      const { data: volData } = await supabase
        .from('voluntarios')
        .select('id, nome_completo, cpf, email, telefone, area_atuacao, funcao')
        .in('tipo', ['operacional', 'brincante'])
        .eq('status', 'ativo');

      if (volData) {
        setVoluntariosOperacionais(volData as VoluntarioOperacional[]);
      }
    }

    loadInitialData();
  }, []);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value, type } = e.target;
    if (type === 'number') {
      setFormData({ ...formData, [name]: parseInt(value) || 0 });
    } else {
      setFormData({ ...formData, [name]: value });
    }
  };

  const handleInstitutoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setDadosInstituto({ ...dadosInstituto, [e.target.name]: e.target.value });
  };

  const handleSaveDadosInstituto = async () => {
    setSavingInstituto(true);
    try {
      const supabase = createClient();
      if (dadosInstituto.id) {
        await supabase.from('dados_instituto').update(dadosInstituto).eq('id', dadosInstituto.id);
      } else {
        await supabase.from('dados_instituto').insert([dadosInstituto]);
      }
      setToast({ type: 'success', message: 'Dados institucionais da ONG atualizados com sucesso!' });
    } catch (err: any) {
      console.error('Erro ao salvar dados do instituto:', err);
      setToast({ type: 'danger', message: 'Falha ao atualizar dados institucionais.' });
    } finally {
      setSavingInstituto(false);
    }
  };

  const handleResponsavelSelect = (voluntarioId: string) => {
    setFormData({ ...formData, responsavel_escrita_id: voluntarioId });
    const found = voluntariosOperacionais.find((v) => v.id === voluntarioId);
    setSelectedResponsavel(found || null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const supabase = createClient();
    const { data: inserted, error: insertError } = await supabase
      .from('projetos_sociais')
      .insert([
        {
          ...formData,
          data_fim: formData.data_fim || null,
          responsavel_escrita_id: formData.responsavel_escrita_id || null,
        },
      ])
      .select('id')
      .single();

    if (insertError) {
      setError(insertError.message);
      setLoading(false);
    } else if (inserted) {
      router.push(`/dashboard/projetos/${inserted.id}`);
    }
  };

  const SelectedIconComp = ICONES_MAP[formData.icone] || FolderKanban;

  return (
    <div className="flex-1 flex flex-col min-w-0">
      <Topbar />

      <div className="p-4 sm:p-6 lg:p-8 w-full max-w-7xl mx-auto space-y-6 flex-1 overflow-y-auto">
        {/* PageHeader Oficial */}
        <PageHeader
          title="Criar Projeto Social"
          description="Etapa 1: Definição do escopo, modelo de atendimento e responsável pelo Plano de Trabalho do Instituto Ádapo"
          icon={<FolderKanban className="w-6 h-6" />}
          badge={
            <Badge variant="primary">
              Passo 1 de 4
            </Badge>
          }
          action={
            <Link href="/dashboard/projetos">
              <Button variant="secondary" size="sm" icon={<ArrowLeft className="w-4 h-4" />} className="min-h-[44px]">
                Voltar para Lista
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
              className="p-1 rounded-lg hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer"
              title="Fechar notificação"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {error && (
          <div className="p-4 rounded-xl bg-[var(--color-danger-soft)] text-[var(--color-danger)] text-sm font-medium border border-[var(--color-danger)]/20 flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Master-Detail Bento Grid: 1/3 Prévia Lateral + 2/3 Formulário Principal */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          {/* COLUNA LATERAL ESQUERDA (1/3): Prévia Dinâmica do Projeto */}
          <div className="space-y-4 lg:sticky lg:top-6">
            <div className="p-5 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-elevated)] shadow-[var(--shadow-card)] space-y-4">
              <span className="text-[10px] uppercase font-bold text-[var(--text-muted)] tracking-wider">
                Prévia do Cartão Temático
              </span>

              {/* Cartão de Visualização */}
              <div className="p-4 rounded-xl border border-[var(--border-default)] bg-[var(--bg-secondary)] space-y-3.5">
                <div className="flex items-center gap-3">
                  <div
                    className="w-12 h-12 rounded-xl flex items-center justify-center text-white font-bold shrink-0 shadow-sm transition-transform"
                    style={{ backgroundColor: formData.cor_identificacao }}
                  >
                    <SelectedIconComp className="w-6 h-6" />
                  </div>
                  <div className="min-w-0">
                    <h4 className="font-semibold text-sm text-[var(--text-primary)] truncate">
                      {formData.nome.trim() || 'Nome do Projeto Social'}
                    </h4>
                    <p className="text-[11px] text-[var(--text-muted)] capitalize">
                      Status: {formData.status.replace('_', ' ')}
                    </p>
                  </div>
                </div>

                <p className="text-xs text-[var(--text-secondary)] line-clamp-2 leading-relaxed">
                  {formData.descricao.trim() || 'Resumo do propósito e metas do projeto social.'}
                </p>

                <div className="grid grid-cols-2 gap-2 text-xs pt-1 border-t border-[var(--border-default)]">
                  <div>
                    <span className="text-[10px] text-[var(--text-muted)] block">Modelo</span>
                    <Badge variant={formData.aceita_vinculo_beneficiarios ? 'primary' : 'neutral'}>
                      {formData.aceita_vinculo_beneficiarios ? 'Matrícula Nominal' : 'Público Aberto'}
                    </Badge>
                  </div>
                  <div>
                    <span className="text-[10px] text-[var(--text-muted)] block">Impacto Direto</span>
                    <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                      {formData.num_beneficiarios_diretos} beneficiários
                    </span>
                  </div>
                </div>

                <div className="text-[11px] text-[var(--text-muted)] flex items-center gap-1.5 pt-1">
                  <Calendar className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    Início: {formData.data_inicio ? new Date(formData.data_inicio + 'T12:00:00').toLocaleDateString('pt-BR') : '—'}
                    {formData.data_fim && ` | Fim: ${new Date(formData.data_fim + 'T12:00:00').toLocaleDateString('pt-BR')}`}
                  </span>
                </div>
              </div>

              {/* Informações do Responsável Selecionado */}
              {selectedResponsavel && (
                <div className="p-3.5 rounded-xl bg-[var(--color-primary-soft)] border border-[var(--color-primary)]/30 space-y-1">
                  <span className="text-[10px] uppercase font-bold text-[var(--color-primary)] block">
                    Responsável pela Elaboração
                  </span>
                  <p className="font-bold text-xs text-[var(--text-primary)]">
                    {selectedResponsavel.nome_completo}
                  </p>
                  <p className="text-[11px] text-[var(--text-secondary)]">
                    {selectedResponsavel.area_atuacao || 'Operacional'} • {selectedResponsavel.telefone}
                  </p>
                </div>
              )}

              {/* Guia do Ciclo em 4 Etapas */}
              <div className="p-3.5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] space-y-2 text-xs">
                <span className="text-[10px] uppercase font-bold text-[var(--text-muted)] block">
                  Metodologia Ádapo em 4 Etapas
                </span>
                <ul className="space-y-1.5 text-[11px] text-[var(--text-secondary)]">
                  <li className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-[var(--color-primary-soft)] text-[var(--color-primary)] font-bold text-[10px] flex items-center justify-center shrink-0">1</span>
                    <span>Diagnóstico da Comunidade & Contexto</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-[var(--bg-elevated)] border border-[var(--border-default)] font-bold text-[10px] flex items-center justify-center shrink-0">2</span>
                    <span>Planejamento, Objetivos e ODS</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-[var(--bg-elevated)] border border-[var(--border-default)] font-bold text-[10px] flex items-center justify-center shrink-0">3</span>
                    <span>Execução, Ações e Monitoramento</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-[var(--bg-elevated)] border border-[var(--border-default)] font-bold text-[10px] flex items-center justify-center shrink-0">4</span>
                    <span>Encerramento e Prestação de Contas</span>
                  </li>
                </ul>
              </div>
            </div>
          </div>

          {/* COLUNA PRINCIPAL DIREITA (2/3): Formulário Estruturado */}
          <div className="lg:col-span-2 space-y-6">
            <form onSubmit={handleSubmit} className="space-y-6">
              {/* SEÇÃO A: Dados Institucionais do Instituto Ádapo (Colapsável) */}
              <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-elevated)] overflow-hidden shadow-[var(--shadow-card)] transition-all">
                <button
                  type="button"
                  onClick={() => setShowDadosInstituto(!showDadosInstituto)}
                  className="w-full p-4 sm:p-5 flex items-center justify-between bg-[var(--bg-secondary)]/50 hover:bg-[var(--bg-secondary)] transition-colors text-left cursor-pointer min-h-[44px]"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-[var(--color-primary-soft)] text-[var(--color-primary)] flex items-center justify-center shrink-0">
                      <Building2 className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-display font-bold text-sm text-[var(--text-primary)]">
                        Dados Institucionais do Instituto Ádapo
                      </h3>
                      <p className="text-xs text-[var(--text-muted)]">
                        Informações oficiais da ONG para emissão do Plano de Trabalho ({showDadosInstituto ? 'Clique para recolher' : 'Clique para visualizar/editar'})
                      </p>
                    </div>
                  </div>
                  {showDadosInstituto ? (
                    <ChevronUp className="w-5 h-5 text-[var(--text-muted)] shrink-0" />
                  ) : (
                    <ChevronDown className="w-5 h-5 text-[var(--text-muted)] shrink-0" />
                  )}
                </button>

                {showDadosInstituto && (
                  <div className="p-5 sm:p-6 border-t border-[var(--border-default)] space-y-4 bg-[var(--bg-elevated)] animate-in fade-in slide-in-from-top-1 duration-150">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <Input
                        label="Razão Social da ONG"
                        name="razao_social"
                        value={dadosInstituto.razao_social}
                        onChange={handleInstitutoChange}
                        className="text-base sm:text-sm"
                        required
                      />
                      <Input
                        label="CNPJ"
                        name="cnpj"
                        value={dadosInstituto.cnpj}
                        onChange={handleInstitutoChange}
                        className="text-base sm:text-sm"
                        required
                      />
                      <Input
                        label="Endereço Institucional"
                        name="endereco"
                        value={dadosInstituto.endereco}
                        onChange={handleInstitutoChange}
                        className="text-base sm:text-sm"
                        required
                      />
                      <Input
                        label="Telefone de Contato"
                        name="telefone"
                        value={dadosInstituto.telefone}
                        onChange={handleInstitutoChange}
                        className="text-base sm:text-sm"
                        required
                      />
                      <Input
                        label="E-mail Institucional"
                        name="email"
                        value={dadosInstituto.email}
                        onChange={handleInstitutoChange}
                        className="text-base sm:text-sm"
                        required
                      />
                      <Input
                        label="Representante / Presidente"
                        name="presidente"
                        value={dadosInstituto.presidente}
                        onChange={handleInstitutoChange}
                        className="text-base sm:text-sm"
                        required
                      />
                    </div>
                    <div className="flex justify-end pt-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={handleSaveDadosInstituto}
                        disabled={savingInstituto}
                        className="min-h-[44px]"
                      >
                        {savingInstituto ? 'Salvando...' : 'Salvar Dados da ONG'}
                      </Button>
                    </div>
                  </div>
                )}
              </div>

              {/* SEÇÃO B: Informações Principais do Projeto */}
              <div className="p-5 sm:p-6 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-elevated)] shadow-[var(--shadow-card)] space-y-4">
                <div className="flex items-center gap-2 border-b border-[var(--border-default)] pb-3">
                  <FolderKanban className="w-5 h-5 text-[var(--color-primary)]" />
                  <h3 className="font-display font-bold text-base text-[var(--text-primary)]">
                    Identificação do Projeto
                  </h3>
                </div>

                <div className="space-y-4">
                  <Input
                    label="Nome do Projeto Social *"
                    name="nome"
                    value={formData.nome}
                    onChange={handleChange}
                    placeholder="Ex: Clube das Pipas - Arte de Cria"
                    className="text-base sm:text-sm"
                    required
                  />

                  <div>
                    <label className="text-xs font-semibold text-[var(--text-secondary)] block mb-1.5">
                      Descrição e Objetivos Gerais (Resumo)
                    </label>
                    <textarea
                      name="descricao"
                      value={formData.descricao}
                      onChange={handleChange}
                      rows={3}
                      placeholder="Resumo sobre o propósito comunitário e impacto que o projeto visa alcançar..."
                      className="w-full p-3.5 rounded-xl text-base sm:text-sm bg-[var(--bg-secondary)] text-[var(--text-primary)] border border-[var(--border-default)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--color-primary)] transition-colors"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <Select
                      label="Status Inicial"
                      name="status"
                      options={STATUS_PROJETO_OPTIONS}
                      value={formData.status}
                      onChange={handleChange}
                    />

                    <Input
                      label="Data de Início *"
                      type="date"
                      name="data_inicio"
                      value={formData.data_inicio}
                      onChange={handleChange}
                      className="text-base sm:text-sm"
                      required
                    />

                    <Input
                      label="Data de Término (Previsão)"
                      type="date"
                      name="data_fim"
                      value={formData.data_fim}
                      onChange={handleChange}
                      className="text-base sm:text-sm"
                    />
                  </div>

                  {/* Identidade Visual: Cor e Ícone */}
                  <div className="pt-4 border-t border-[var(--border-default)] space-y-4">
                    {/* Seletor de Ícone */}
                    <div className="space-y-2">
                      <div className="flex items-center gap-1.5">
                        <label className="text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]">
                          Ícone Representativo do Projeto
                        </label>
                        <FieldInfo text="Escolha um ícone temático para identificar o projeto nos painéis e relatórios." />
                      </div>
                      <div className="grid grid-cols-5 sm:grid-cols-10 gap-2">
                        {ICONES_PROJETO.map((item) => {
                          const IconComp = item.icon;
                          const isSelected = formData.icone === item.key;
                          return (
                            <button
                              key={item.key}
                              type="button"
                              onClick={() => setFormData({ ...formData, icone: item.key })}
                              title={item.label}
                              className={`p-2.5 rounded-xl border flex flex-col items-center justify-center transition-all cursor-pointer min-h-[44px] min-w-[44px] ${
                                isSelected
                                  ? 'border-[var(--color-primary)] bg-[var(--color-primary-soft)] text-[var(--color-primary)] ring-2 ring-[var(--color-primary)]/20 font-bold scale-105 shadow-xs'
                                  : 'border-[var(--border-default)] bg-[var(--bg-secondary)] text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:border-[var(--color-primary)]/40'
                              }`}
                            >
                              <IconComp className="w-5 h-5" />
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Seletor de Cor */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5">
                          <label className="text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]">
                            Cor de Identificação Visual
                          </label>
                          <FieldInfo text="Cor temática utilizada nos cartões, timbrados e cabeçalho do projeto." />
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-[var(--text-muted)]">Personalizada:</span>
                          <input
                            type="color"
                            value={formData.cor_identificacao}
                            onChange={(e) => setFormData({ ...formData, cor_identificacao: e.target.value })}
                            className="w-8 h-8 rounded-lg border-0 cursor-pointer bg-transparent"
                          />
                          <span className="font-mono-data text-xs uppercase font-bold text-[var(--text-primary)]">
                            {formData.cor_identificacao}
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        {CORES_ARCO_IRIS.map((c) => (
                          <button
                            key={c.hex}
                            type="button"
                            onClick={() => setFormData({ ...formData, cor_identificacao: c.hex })}
                            title={c.name}
                            className={`w-8 h-8 rounded-full border-2 transition-all cursor-pointer min-h-[32px] min-w-[32px] ${
                              formData.cor_identificacao.toLowerCase() === c.hex.toLowerCase()
                                ? 'border-[var(--text-primary)] scale-110 shadow-md ring-2 ring-offset-2 ring-[var(--color-primary)]'
                                : 'border-transparent opacity-90 hover:opacity-100 hover:scale-105'
                            }`}
                            style={{ backgroundColor: c.hex }}
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* SEÇÃO C: Modelo de Atendimento & Metas de Impacto */}
              <div className="p-5 sm:p-6 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-elevated)] shadow-[var(--shadow-card)] space-y-4">
                <div className="flex items-center gap-2 border-b border-[var(--border-default)] pb-3">
                  <Users className="w-5 h-5 text-[var(--color-primary)]" />
                  <h3 className="font-display font-bold text-base text-[var(--text-primary)]">
                    Modelo de Atendimento & Beneficiários
                  </h3>
                </div>

                <div className="space-y-4">
                  {/* Checkbox de Matrícula Nominal vs Público Aberto */}
                  <div className="p-4 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)]">
                    <label htmlFor="aceita_vinculo_beneficiarios" className="flex items-start gap-3 cursor-pointer min-h-[44px]">
                      <input
                        type="checkbox"
                        id="aceita_vinculo_beneficiarios"
                        checked={formData.aceita_vinculo_beneficiarios}
                        onChange={(e) =>
                          setFormData({ ...formData, aceita_vinculo_beneficiarios: e.target.checked })
                        }
                        className="mt-1 w-5 h-5 rounded text-[var(--color-primary)] border-[var(--border-strong)] focus:ring-[var(--color-primary)] cursor-pointer"
                      />
                      <div>
                        <span className="text-sm font-semibold text-[var(--text-primary)] flex items-center gap-1">
                          Aceita matrícula/vínculo individual de beneficiários?
                          <FieldInfo text="Marque para projetos que exigem lista de chamada e presença nominal. Desmarque para ações abertas à comunidade." />
                        </span>
                        <p className="text-xs text-[var(--text-muted)] mt-1">
                          {formData.aceita_vinculo_beneficiarios
                            ? 'SIM — Projeto com matrícula e chamada nominal de crianças (ex: Clube das Pipas).'
                            : 'NÃO — Ação comunitária livre sem necessidade de inscrição nominal (ex: Rua Brincante).'}
                        </p>
                      </div>
                    </label>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <div className="flex items-center mb-1">
                        <label className="text-xs font-semibold text-[var(--text-secondary)]">
                          Número de Beneficiários Diretos
                        </label>
                        <FieldInfo text="Quantidade de crianças/jovens atendidos diretamente nas atividades." />
                      </div>
                      <Input
                        type="number"
                        name="num_beneficiarios_diretos"
                        value={formData.num_beneficiarios_diretos}
                        onChange={handleChange}
                        className="text-base sm:text-sm"
                        min={0}
                      />
                    </div>

                    <div>
                      <div className="flex items-center mb-1">
                        <label className="text-xs font-semibold text-[var(--text-secondary)]">
                          Número de Beneficiários Indiretos
                        </label>
                        <FieldInfo text="Estimativa de familiares e membros da comunidade impactados." />
                      </div>
                      <Input
                        type="number"
                        name="num_beneficiarios_indiretos"
                        value={formData.num_beneficiarios_indiretos}
                        onChange={handleChange}
                        className="text-base sm:text-sm"
                        min={0}
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* SEÇÃO D: Responsável pela Escrita do Projeto */}
              <div className="p-5 sm:p-6 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-elevated)] shadow-[var(--shadow-card)] space-y-4">
                <div className="flex items-center gap-2 border-b border-[var(--border-default)] pb-3">
                  <User className="w-5 h-5 text-[var(--color-primary)]" />
                  <h3 className="font-display font-bold text-base text-[var(--text-primary)]">
                    Responsável pela Elaboração do Plano de Trabalho
                  </h3>
                </div>

                <div className="space-y-4">
                  <Select
                    label="Selecione o Voluntário da Equipe Operacional"
                    options={[
                      { value: '', label: 'Selecione o responsável pela escrita...' },
                      ...voluntariosOperacionais.map((v) => ({
                        value: v.id,
                        label: `${v.nome_completo} (${v.area_atuacao || 'Operacional'} - ${v.funcao || 'Voluntário'})`,
                      })),
                    ]}
                    value={formData.responsavel_escrita_id}
                    onChange={(e) => handleResponsavelSelect(e.target.value)}
                  />

                  {selectedResponsavel && (
                    <div className="p-4 rounded-xl bg-[var(--color-primary-soft)] border border-[var(--color-primary)]/30 flex items-center justify-between text-xs flex-wrap gap-2">
                      <div className="space-y-0.5">
                        <p className="font-bold text-[var(--text-primary)]">
                          {selectedResponsavel.nome_completo}
                        </p>
                        <p className="text-[var(--text-muted)] font-mono-data">
                          CPF: {selectedResponsavel.cpf}
                        </p>
                        <p className="text-[var(--text-secondary)]">
                          {selectedResponsavel.email} • {selectedResponsavel.telefone}
                        </p>
                      </div>
                      <Badge variant="primary">EQUIPE OPERACIONAL</Badge>
                    </div>
                  )}
                </div>
              </div>

              {/* Botões Finais de Ação */}
              <div className="flex items-center justify-end gap-3 pt-2">
                <Link href="/dashboard/projetos">
                  <Button type="button" variant="secondary" className="min-h-[44px]">
                    Cancelar
                  </Button>
                </Link>
                <Button
                  type="submit"
                  disabled={loading}
                  icon={loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  className="min-h-[44px]"
                >
                  {loading ? 'Salvando...' : 'Criar Projeto & Iniciar Plano de Trabalho'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
