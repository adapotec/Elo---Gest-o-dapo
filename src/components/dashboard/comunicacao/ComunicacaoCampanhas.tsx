'use client';

import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { PapelTimbradoModal } from '@/components/ui/PapelTimbradoModal';
import { Modal } from '@/components/ui/Modal';
import {
  Megaphone,
  Plus,
  Search,
  FileText,
  Printer,
  Calendar,
  Users,
  Target,
  Sparkles,
  Heart,
  HelpCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Clock,
  Layers,
  Edit,
  Trash2,
  FolderKanban,
  X,
  Save,
  Share2,
  TrendingUp,
  ExternalLink,
  Check,
  Compass,
  AlertTriangle,
  Loader2,
} from 'lucide-react';
import { Voluntario } from '@/components/dashboard/voluntarios/VoluntariosEquipe';
import { ConteudoItem } from './ComunicacaoCalendario';
import { TarefaAvulsaItem } from './ComunicacaoTarefasKanban';
import { SolicitacaoComunicacaoItem, getTipoMaterialLabel } from './ComunicacaoTickets';

export interface ParsedTopic {
  number?: string;
  title: string;
  content?: string;
}

export function parseStructuredTopics(rawText?: string | null): { isTags: boolean; topics: ParsedTopic[] } {
  if (!rawText || !rawText.trim()) return { isTags: false, topics: [] };
  const text = rawText.trim();

  // Se o texto for curto, separado por vírgulas e sem quebras de linha (ex: "Prova Social, Pertencimento Comunitário, Reciprocidade")
  if (!text.includes('\n') && text.includes(',') && !text.match(/\d+[\.\)]/)) {
    const tags = text.split(',').map((t) => t.trim()).filter(Boolean);
    return {
      isTags: true,
      topics: tags.map((t) => ({ title: t })),
    };
  }

  // Verifica se o texto possui tópicos numerados: "1. Título: Descrição" ou "1. Título\nDescrição"
  const numberedPattern = /(?:^|\n)\s*(\d+)[\.\)]\s*([^\n:]+)(?::\s*|\n)([\s\S]*?)(?=(?:\n\s*\d+[\.\)]|$))/g;
  const matches = Array.from(text.matchAll(numberedPattern));

  if (matches.length > 0) {
    const topics: ParsedTopic[] = matches.map((m) => ({
      number: m[1],
      title: m[2].trim(),
      content: m[3] ? m[3].trim() : undefined,
    }));
    return { isTags: false, topics };
  }

  // Verifica se o texto é estruturado em parágrafos temáticos (ex: "Área: Descrição...\n\nOutra Área: ...")
  const rawParagraphs = text.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  const paragraphs: string[] = [];
  for (let i = 0; i < rawParagraphs.length; i++) {
    if (rawParagraphs[i].endsWith(':') && i + 1 < rawParagraphs.length) {
      paragraphs.push(rawParagraphs[i] + ' ' + rawParagraphs[i + 1]);
      i++;
    } else {
      paragraphs.push(rawParagraphs[i]);
    }
  }

  if (paragraphs.length > 1) {
    const topics: ParsedTopic[] = paragraphs.map((p, idx) => {
      const colonIdx = p.indexOf(':');
      if (colonIdx > 0 && colonIdx < 60 && !p.substring(0, colonIdx).includes('\n')) {
        return {
          number: String(idx + 1),
          title: p.substring(0, colonIdx).trim(),
          content: p.substring(colonIdx + 1).trim(),
        };
      }
      return {
        number: String(idx + 1),
        title: `Tópico ${idx + 1}`,
        content: p,
      };
    });
    return { isTags: false, topics };
  }

  return {
    isTags: false,
    topics: [
      {
        title: 'Descrição',
        content: text,
      },
    ],
  };
}

export const CANAIS_PREDEFINIDOS = [
  'Instagram Feed',
  'Instagram Stories',
  'Reels',
  'WhatsApp',
  'Site Oficial',
  'Ação Presencial / Rua',
  'E-mail / Newsletter',
  'Imprensa / Mídia',
];

export interface CampanhaItem {
  id: string;
  titulo: string;
  projeto_id?: string | null;
  responsavel_id?: string | null;
  status: 'planejamento' | 'em_andamento' | 'concluida' | 'pausada';
  data_inicio?: string | null;
  data_fim?: string | null;
  resumo?: string | null;
  diagnostico_contexto?: string | null;
  personas_publico?: {
    perfil_idade?: string;
    habitos_valores?: string;
    dores_medos?: string;
    desejos?: string;
    tom_marca?: string;
  };
  objetivos?: {
    meta_principal?: string;
    metas_secundarias?: string;
  };
  estrategia_narrativa?: {
    transformacao?: string;
    protagonista?: string;
    antagonista?: string;
    mensagens_chave?: string;
    cta_principal?: string;
    cta_secundario?: string;
  };
  gatilhos_persuasao?: string | null;
  canais_ferramentas?: string[];
  recursos_equipe?: string[];
  indicadores_esperados?: {
    alcance_esperado?: string;
    engajamento_esperado?: string;
    conversoes_doacoes?: string;
  };
  projetos_sociais?: { nome: string; cor_identificacao?: string } | null;
  voluntarios?: { nome_completo: string } | null;
  created_at?: string;
}

interface ProjetoSimples {
  id: string;
  nome: string;
  cor_identificacao?: string;
}

interface ComunicacaoCampanhasProps {
  campanhas: CampanhaItem[];
  conteudos: ConteudoItem[];
  tarefas?: TarefaAvulsaItem[];
  tickets?: SolicitacaoComunicacaoItem[];
  projetos: ProjetoSimples[];
  voluntarios: Voluntario[];
  loading: boolean;
  onRefresh: () => void;
  onSaveCampanha: (campanha: Partial<CampanhaItem>) => Promise<void>;
  onDeleteCampanha: (id: string) => Promise<void>;
  onNotify?: (type: 'success' | 'danger' | 'warning', message: string) => void;
}

// Componente de Textarea com Redimensionamento Automático Conforme Conteúdo Digitado
interface AutoResizeTextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  value: string;
  onChangeValue: (value: string) => void;
  minRows?: number;
}

function AutoResizeTextarea({
  value,
  onChangeValue,
  minRows = 2,
  placeholder,
  className = '',
  required = false,
  ...props
}: AutoResizeTextareaProps) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const adjustHeight = useCallback(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      const minHeight = minRows * 24 + 16;
      textareaRef.current.style.height = `${Math.max(textareaRef.current.scrollHeight, minHeight)}px`;
    }
  }, [minRows]);

  useEffect(() => {
    adjustHeight();
  }, [value, adjustHeight]);

  return (
    <textarea
      ref={textareaRef}
      rows={minRows}
      required={required}
      value={value}
      onChange={(e) => {
        onChangeValue(e.target.value);
        adjustHeight();
      }}
      placeholder={placeholder}
      className={`w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--color-primary)] transition-all resize-y overflow-hidden leading-relaxed font-medium ${className}`}
      {...props}
    />
  );
}

export function ComunicacaoCampanhas({
  campanhas,
  conteudos,
  tarefas = [],
  tickets = [],
  projetos,
  voluntarios,
  loading,
  onRefresh,
  onSaveCampanha,
  onDeleteCampanha,
  onNotify,
}: ComunicacaoCampanhasProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'todos' | CampanhaItem['status']>('todos');
  const [projetoFilter, setProjetoFilter] = useState<string>('todos');
  const [selectedCampanha, setSelectedCampanha] = useState<CampanhaItem | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [showPdfModal, setShowPdfModal] = useState(false);
  const [campanhaParaPdf, setCampanhaParaPdf] = useState<CampanhaItem | null>(null);
  const [secao8Tab, setSecao8Tab] = useState<'posts' | 'tarefas' | 'tickets'>('posts');

  // Estados do Formulário de 10 Blocos
  const [formStep, setFormStep] = useState<number>(1);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formTitulo, setFormTitulo] = useState('');
  const [formProjetoId, setFormProjetoId] = useState('');
  const [formResponsavelId, setFormResponsavelId] = useState('');
  const [formStatus, setFormStatus] = useState<CampanhaItem['status']>('planejamento');
  const [formDataInicio, setFormDataInicio] = useState('');
  const [formDataFim, setFormDataFim] = useState('');
  const [formResumo, setFormResumo] = useState('');

  // Bloco 2: Diagnóstico
  const [formDiagnostico, setFormDiagnostico] = useState('');

  // Bloco 3: Personas
  const [formPersonaIdade, setFormPersonaIdade] = useState('');
  const [formPersonaHabitos, setFormPersonaHabitos] = useState('');
  const [formPersonaDores, setFormPersonaDores] = useState('');
  const [formPersonaDesejos, setFormPersonaDesejos] = useState('');
  const [formPersonaTom, setFormPersonaTom] = useState('');

  // Bloco 4: Objetivos
  const [formMetaPrincipal, setFormMetaPrincipal] = useState('');
  const [formMetasSecundarias, setFormMetasSecundarias] = useState('');

  // Bloco 5: Estratégia Narrativa
  const [formNarrativaTransf, setFormNarrativaTransf] = useState('');
  const [formNarrativaProtagonista, setFormNarrativaProtagonista] = useState('');
  const [formNarrativaAntagonista, setFormNarrativaAntagonista] = useState('');
  const [formNarrativaMensagens, setFormNarrativaMensagens] = useState('');
  const [formNarrativaCtaPri, setFormNarrativaCtaPri] = useState('');
  const [formNarrativaCtaSec, setFormNarrativaCtaSec] = useState('');

  // Bloco 6-10: Tático, Recursos & Métricas
  const [formGatilhos, setFormGatilhos] = useState('');
  const [formCanais, setFormCanais] = useState<string[]>(['Instagram Feed', 'Instagram Stories', 'Reels']);
  const [customCanalInput, setCustomCanalInput] = useState('');
  const [formRecursos, setFormRecursos] = useState<string[]>([]);
  const [formIndAlcance, setFormIndAlcance] = useState('');
  const [formIndEngajamento, setFormIndEngajamento] = useState('');
  const [formIndConversoes, setFormIndConversoes] = useState('');

  const [saving, setSaving] = useState(false);
  const [campanhaToDelete, setCampanhaToDelete] = useState<CampanhaItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const handleConfirmDelete = async () => {
    if (!campanhaToDelete) return;
    setIsDeleting(true);
    try {
      await onDeleteCampanha(campanhaToDelete.id);
      if (selectedCampanha?.id === campanhaToDelete.id) {
        setSelectedCampanha(null);
      }
      setCampanhaToDelete(null);
    } finally {
      setIsDeleting(false);
    }
  };

  const handleToggleCanal = (canal: string) => {
    setFormCanais((prev) =>
      prev.includes(canal) ? prev.filter((c) => c !== canal) : [...prev, canal]
    );
  };

  const handleAddCustomCanal = () => {
    const trimmed = customCanalInput.trim();
    if (trimmed && !formCanais.includes(trimmed)) {
      setFormCanais((prev) => [...prev, trimmed]);
      setCustomCanalInput('');
    }
  };

  // Atualizar dados da campanha selecionada se a lista mudar
  React.useEffect(() => {
    if (selectedCampanha) {
      const updated = campanhas.find((c) => c.id === selectedCampanha.id);
      if (updated) {
        setSelectedCampanha(updated);
      } else {
        setSelectedCampanha(null);
      }
    }
  }, [campanhas]);

  // Micro-KPIs das Campanhas
  const stats = useMemo(() => {
    const total = campanhas.length;
    const emAndamento = campanhas.filter((c) => c.status === 'em_andamento').length;
    const planejamento = campanhas.filter((c) => c.status === 'planejamento').length;
    const concluidas = campanhas.filter((c) => c.status === 'concluida').length;
    return { total, emAndamento, planejamento, concluidas };
  }, [campanhas]);

  // Filtragem de Campanhas
  const filteredCampanhas = useMemo(() => {
    return campanhas.filter((c) => {
      const matchSearch =
        searchTerm === '' ||
        c.titulo.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (c.resumo && c.resumo.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (c.projetos_sociais?.nome && c.projetos_sociais.nome.toLowerCase().includes(searchTerm.toLowerCase()));

      const matchStatus = statusFilter === 'todos' || c.status === statusFilter;
      const matchProjeto =
        projetoFilter === 'todos' ||
        (projetoFilter === 'institucional' ? !c.projeto_id : c.projeto_id === projetoFilter);

      return matchSearch && matchStatus && matchProjeto;
    });
  }, [campanhas, searchTerm, statusFilter, projetoFilter]);

  // Peças de Conteúdo vinculadas à campanha selecionada (Bloco 8 - vinculação direta ou por projeto associado)
  const postsDaCampanha = useMemo(() => {
    if (!selectedCampanha) return [];
    return conteudos.filter((cnt) =>
      (cnt.campanha_id && cnt.campanha_id === selectedCampanha.id) ||
      (selectedCampanha.projeto_id && cnt.projeto_id === selectedCampanha.projeto_id)
    );
  }, [conteudos, selectedCampanha]);

  // Tarefas do Quadro de Produção vinculadas ao projeto da campanha
  const tarefasDaCampanha = useMemo(() => {
    if (!selectedCampanha || !selectedCampanha.projeto_id) return [];
    return tarefas.filter((t) => t.projeto_id === selectedCampanha.projeto_id);
  }, [tarefas, selectedCampanha]);

  // Demandas e Tickets de Comunicação vinculados ao projeto da campanha
  const ticketsDaCampanha = useMemo(() => {
    if (!selectedCampanha || !selectedCampanha.projeto_id) return [];
    return tickets.filter((t) => t.projeto_id === selectedCampanha.projeto_id);
  }, [tickets, selectedCampanha]);

  // Parsers de tópicos formatados para visualização no modal e no PDF
  const parsedGatilhosModal = useMemo(() => {
    return parseStructuredTopics(selectedCampanha?.gatilhos_persuasao);
  }, [selectedCampanha?.gatilhos_persuasao]);

  const parsedMetasSecundariasModal = useMemo(() => {
    return parseStructuredTopics(selectedCampanha?.objetivos?.metas_secundarias);
  }, [selectedCampanha?.objetivos?.metas_secundarias]);

  const parsedGatilhosPdf = useMemo(() => {
    return parseStructuredTopics(campanhaParaPdf?.gatilhos_persuasao);
  }, [campanhaParaPdf?.gatilhos_persuasao]);

  const parsedMetasSecundariasPdf = useMemo(() => {
    return parseStructuredTopics(campanhaParaPdf?.objetivos?.metas_secundarias);
  }, [campanhaParaPdf?.objetivos?.metas_secundarias]);

  const handleOpenNewModal = () => {
    setEditingId(null);
    setFormStep(1);
    setFormTitulo('');
    setFormProjetoId('');
    setFormResponsavelId('');
    setFormStatus('planejamento');
    setFormDataInicio('');
    setFormDataFim('');
    setFormResumo('');
    setFormDiagnostico('');
    setFormPersonaIdade('');
    setFormPersonaHabitos('Engajados com causas sociais locais');
    setFormPersonaDores('');
    setFormPersonaDesejos('');
    setFormPersonaTom('Acolhedor, Inspirador, Educativo');
    setFormMetaPrincipal('');
    setFormMetasSecundarias('');
    setFormNarrativaTransf('');
    setFormNarrativaProtagonista('');
    setFormNarrativaAntagonista('');
    setFormNarrativaMensagens('');
    setFormNarrativaCtaPri('');
    setFormNarrativaCtaSec('');
    setFormGatilhos('Prova Social, Pertencimento Comunitário, Reciprocidade');
    setFormCanais(['Instagram Feed', 'Instagram Stories', 'Reels', 'WhatsApp Comunitário']);
    setFormRecursos([]);
    setFormIndAlcance('');
    setFormIndEngajamento('');
    setFormIndConversoes('');
    setShowModal(true);
  };

  const handleOpenEditModal = (c: CampanhaItem) => {
    setEditingId(c.id);
    setFormStep(1);
    setFormTitulo(c.titulo);
    setFormProjetoId(c.projeto_id || '');
    setFormResponsavelId(c.responsavel_id || '');
    setFormStatus(c.status);
    setFormDataInicio(c.data_inicio || '');
    setFormDataFim(c.data_fim || '');
    setFormResumo(c.resumo || '');
    setFormDiagnostico(c.diagnostico_contexto || '');

    setFormPersonaIdade(c.personas_publico?.perfil_idade || '');
    setFormPersonaHabitos(c.personas_publico?.habitos_valores || '');
    setFormPersonaDores(c.personas_publico?.dores_medos || '');
    setFormPersonaDesejos(c.personas_publico?.desejos || '');
    setFormPersonaTom(c.personas_publico?.tom_marca || '');

    setFormMetaPrincipal(c.objetivos?.meta_principal || '');
    setFormMetasSecundarias(c.objetivos?.metas_secundarias || '');

    setFormNarrativaTransf(c.estrategia_narrativa?.transformacao || '');
    setFormNarrativaProtagonista(c.estrategia_narrativa?.protagonista || '');
    setFormNarrativaAntagonista(c.estrategia_narrativa?.antagonista || '');
    setFormNarrativaMensagens(c.estrategia_narrativa?.mensagens_chave || '');
    setFormNarrativaCtaPri(c.estrategia_narrativa?.cta_principal || '');
    setFormNarrativaCtaSec(c.estrategia_narrativa?.cta_secundario || '');

    setFormGatilhos(c.gatilhos_persuasao || '');
    setFormCanais(c.canais_ferramentas || []);
    setFormRecursos(c.recursos_equipe || []);

    setFormIndAlcance(c.indicadores_esperados?.alcance_esperado || '');
    setFormIndEngajamento(c.indicadores_esperados?.engajamento_esperado || '');
    setFormIndConversoes(c.indicadores_esperados?.conversoes_doacoes || '');

    setShowModal(true);
  };

  const handleSave = async () => {
    if (!formTitulo.trim()) {
      onNotify?.('warning', 'Informe o título da campanha.');
      return;
    }

    setSaving(true);
    try {
      const payload: Partial<CampanhaItem> = {
        id: editingId || undefined,
        titulo: formTitulo.trim(),
        projeto_id: formProjetoId || null,
        responsavel_id: formResponsavelId || null,
        status: formStatus,
        data_inicio: formDataInicio || null,
        data_fim: formDataFim || null,
        resumo: formResumo.trim() || null,
        diagnostico_contexto: formDiagnostico.trim() || null,
        personas_publico: {
          perfil_idade: formPersonaIdade.trim(),
          habitos_valores: formPersonaHabitos.trim(),
          dores_medos: formPersonaDores.trim(),
          desejos: formPersonaDesejos.trim(),
          tom_marca: formPersonaTom.trim(),
        },
        objetivos: {
          meta_principal: formMetaPrincipal.trim(),
          metas_secundarias: formMetasSecundarias.trim(),
        },
        estrategia_narrativa: {
          transformacao: formNarrativaTransf.trim(),
          protagonista: formNarrativaProtagonista.trim(),
          antagonista: formNarrativaAntagonista.trim(),
          mensagens_chave: formNarrativaMensagens.trim(),
          cta_principal: formNarrativaCtaPri.trim(),
          cta_secundario: formNarrativaCtaSec.trim(),
        },
        gatilhos_persuasao: formGatilhos.trim() || null,
        canais_ferramentas: formCanais,
        recursos_equipe: formRecursos,
        indicadores_esperados: {
          alcance_esperado: formIndAlcance.trim(),
          engajamento_esperado: formIndEngajamento.trim(),
          conversoes_doacoes: formIndConversoes.trim(),
        },
      };

      // Fechamento instantâneo do modal
      setShowModal(false);

      await onSaveCampanha(payload);
    } catch (err: any) {
      onNotify?.('danger', 'Erro ao salvar campanha: ' + (err?.message || 'falha inesperada.'));
    } finally {
      setSaving(false);
    }
  };

  const handleOpenPdf = (c: CampanhaItem) => {
    setCampanhaParaPdf(c);
    setShowPdfModal(true);
  };

  const renderStatusBadge = (status: CampanhaItem['status']) => {
    switch (status) {
      case 'em_andamento':
        return <Badge variant="success">EM ANDAMENTO</Badge>;
      case 'concluida':
        return <Badge variant="neutral">CONCLUÍDA</Badge>;
      case 'pausada':
        return <Badge variant="warning">PAUSADA</Badge>;
      default:
        return <Badge variant="primary">PLANEJAMENTO</Badge>;
    }
  };

  return (
    <div className="space-y-5">
      {/* ── 1. TOPO DA ABA COM MICRO-KPIS DAS CAMPANHAS (VISÍVEL NO CATÁLOGO) ── */}
      {!selectedCampanha && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <button
            type="button"
            onClick={() => setStatusFilter('todos')}
            className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer flex items-center gap-3 bg-[var(--bg-elevated)] ${
              statusFilter === 'todos'
                ? 'border-2 border-[var(--color-primary)] shadow-md ring-2 ring-offset-1 ring-[var(--color-primary)]/25'
                : 'border-[var(--border-default)] shadow-[var(--shadow-card)] hover:border-[var(--color-primary)]/50'
            }`}
          >
            <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
              statusFilter === 'todos'
                ? 'bg-[var(--color-primary)] text-white shadow-xs'
                : 'bg-[var(--color-primary-soft)] text-[var(--color-primary)]'
            }`}>
              <Megaphone className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)] truncate">
                  Total de Campanhas
                </p>
                {statusFilter === 'todos' && (
                  <span className="px-1.5 py-0.2 rounded-full text-[9px] font-extrabold bg-[var(--color-primary-soft)] text-[var(--color-primary)]">
                    Ativo
                  </span>
                )}
              </div>
              <p className="text-lg sm:text-xl font-display font-extrabold text-[var(--text-primary)]">
                {stats.total}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter(statusFilter === 'em_andamento' ? 'todos' : 'em_andamento')}
            className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer flex items-center gap-3 bg-[var(--bg-elevated)] ${
              statusFilter === 'em_andamento'
                ? 'border-2 border-emerald-500 shadow-md ring-2 ring-offset-1 ring-emerald-500/25'
                : 'border-[var(--border-default)] shadow-[var(--shadow-card)] hover:border-emerald-500/50'
            }`}
          >
            <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
              statusFilter === 'em_andamento'
                ? 'bg-emerald-500 text-white shadow-xs'
                : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
            }`}>
              <CheckCircle2 className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)] truncate">
                  Em Andamento
                </p>
                {statusFilter === 'em_andamento' && (
                  <span className="px-1.5 py-0.2 rounded-full text-[9px] font-extrabold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                    Ativo
                  </span>
                )}
              </div>
              <p className="text-lg sm:text-xl font-display font-extrabold text-emerald-600 dark:text-emerald-400">
                {stats.emAndamento}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter(statusFilter === 'planejamento' ? 'todos' : 'planejamento')}
            className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer flex items-center gap-3 bg-[var(--bg-elevated)] ${
              statusFilter === 'planejamento'
                ? 'border-2 border-amber-500 shadow-md ring-2 ring-offset-1 ring-amber-500/25'
                : 'border-[var(--border-default)] shadow-[var(--shadow-card)] hover:border-amber-500/50'
            }`}
          >
            <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
              statusFilter === 'planejamento'
                ? 'bg-amber-500 text-white shadow-xs'
                : 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
            }`}>
              <Clock className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)] truncate">
                  Em Planejamento
                </p>
                {statusFilter === 'planejamento' && (
                  <span className="px-1.5 py-0.2 rounded-full text-[9px] font-extrabold bg-amber-500/15 text-amber-800 dark:text-amber-200">
                    Ativo
                  </span>
                )}
              </div>
              <p className="text-lg sm:text-xl font-display font-extrabold text-amber-600 dark:text-amber-400">
                {stats.planejamento}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter(statusFilter === 'concluida' ? 'todos' : 'concluida')}
            className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer flex items-center gap-3 bg-[var(--bg-elevated)] ${
              statusFilter === 'concluida'
                ? 'border-2 border-blue-500 shadow-md ring-2 ring-offset-1 ring-blue-500/25'
                : 'border-[var(--border-default)] shadow-[var(--shadow-card)] hover:border-blue-500/50'
            }`}
          >
            <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
              statusFilter === 'concluida'
                ? 'bg-blue-500 text-white shadow-xs'
                : 'bg-blue-500/10 text-blue-600 dark:text-blue-400'
            }`}>
              <Sparkles className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)] truncate">
                  Concluídas
                </p>
                {statusFilter === 'concluida' && (
                  <span className="px-1.5 py-0.2 rounded-full text-[9px] font-extrabold bg-blue-500/15 text-blue-800 dark:text-blue-200">
                    Ativo
                  </span>
                )}
              </div>
              <p className="text-lg sm:text-xl font-display font-extrabold text-blue-600 dark:text-blue-400">
                {stats.concluidas}
              </p>
            </div>
          </button>
        </div>
      )}

      {/* ── 2. BARRA DE PESQUISA, FILTROS & AÇÃO DE CRIAR (VISÍVEL NO CATÁLOGO) ── */}
      {!selectedCampanha && (
        <div className="p-4 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-elevated)] shadow-[var(--shadow-card)] space-y-3">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="relative flex-1 w-full">
              <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                type="text"
                placeholder="Buscar campanha por título, resumo ou projeto social..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2 rounded-xl text-xs bg-[var(--bg-secondary)] border border-[var(--border-default)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--color-primary)] font-medium"
              />
            </div>

            <Button
              onClick={handleOpenNewModal}
              size="sm"
              icon={<Plus className="w-4 h-4" />}
              className="w-full sm:w-auto justify-center"
            >
              Nova Campanha Estratégica
            </Button>
          </div>

          {/* Barra de Filtro Rápido por Projeto com Contadores Integrados */}
          <div className="pt-2.5 border-t border-[var(--border-default)] flex items-center gap-2 overflow-x-auto custom-scrollbar pb-0.5">
            <span className="text-[11px] font-bold text-[var(--text-secondary)] uppercase tracking-wider flex items-center gap-1.5 mr-1 shrink-0">
              <FolderKanban className="w-3.5 h-3.5 text-[var(--color-primary)]" />
              <span>Projetos:</span>
            </span>

            <button
              type="button"
              onClick={() => setProjetoFilter('todos')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap flex items-center gap-2 border shrink-0 shadow-2xs ${
                projetoFilter === 'todos'
                  ? 'bg-[var(--color-primary)] text-white border-[var(--color-primary)] shadow-xs'
                  : 'bg-[var(--bg-secondary)] text-[var(--text-primary)] border-[var(--border-default)] hover:bg-[var(--bg-secondary)]/80 hover:border-[var(--text-muted)]'
              }`}
            >
              <span>Todos os Projetos</span>
              <span
                className={`px-1.5 py-0.5 text-[10px] rounded-md font-extrabold ${
                  projetoFilter === 'todos'
                    ? 'bg-white/25 text-white'
                    : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] border border-[var(--border-default)]'
                }`}
              >
                {campanhas.length}
              </span>
            </button>

            {projetos.map((proj) => {
              const cor = proj.cor_identificacao || '#F2632D';
              const count = campanhas.filter((c) => c.projeto_id === proj.id).length;
              const isSelected = projetoFilter === proj.id;

              return (
                <button
                  key={proj.id}
                  type="button"
                  onClick={() => setProjetoFilter(isSelected ? 'todos' : proj.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap flex items-center gap-2 border shrink-0 shadow-2xs ${
                    isSelected
                      ? 'text-white shadow-xs ring-2 ring-offset-1 ring-[var(--bg-elevated)]'
                      : 'bg-[var(--bg-secondary)] text-[var(--text-primary)] border-[var(--border-default)] hover:border-[var(--text-muted)] hover:bg-[var(--bg-secondary)]/80'
                  }`}
                  style={
                    isSelected
                      ? {
                          backgroundColor: cor,
                          borderColor: cor,
                          // @ts-ignore
                          '--tw-ring-color': cor,
                        }
                      : undefined
                  }
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0 shadow-xs"
                    style={{ backgroundColor: isSelected ? '#ffffff' : cor }}
                  />
                  <span>{proj.nome}</span>
                  <span
                    className={`px-1.5 py-0.5 text-[10px] rounded-md font-extrabold ${
                      isSelected
                        ? 'bg-white/25 text-white'
                        : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] border border-[var(--border-default)]'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}

            {/* Institucional Geral */}
            {(() => {
              const countInst = campanhas.filter((c) => !c.projeto_id).length;
              if (countInst === 0) return null;
              const isSelected = projetoFilter === 'institucional';
              const cor = '#F2632D';

              return (
                <button
                  type="button"
                  onClick={() => setProjetoFilter(isSelected ? 'todos' : 'institucional')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap flex items-center gap-2 border shrink-0 shadow-2xs ${
                    isSelected
                      ? 'text-white shadow-xs ring-2 ring-offset-1 ring-[var(--bg-elevated)]'
                      : 'bg-[var(--bg-secondary)] text-[var(--text-primary)] border-[var(--border-default)] hover:border-[var(--text-muted)] hover:bg-[var(--bg-secondary)]/80'
                  }`}
                  style={
                    isSelected
                      ? {
                          backgroundColor: cor,
                          borderColor: cor,
                          // @ts-ignore
                          '--tw-ring-color': cor,
                        }
                      : undefined
                  }
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0 shadow-xs"
                    style={{ backgroundColor: isSelected ? '#ffffff' : cor }}
                  />
                  <span>Institucional Geral</span>
                  <span
                    className={`px-1.5 py-0.5 text-[10px] rounded-md font-extrabold ${
                      isSelected
                        ? 'bg-white/25 text-white'
                        : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] border border-[var(--border-default)]'
                    }`}
                  >
                    {countInst}
                  </span>
                </button>
              );
            })()}
          </div>
        </div>
      )}

      {/* ── 3. VISÃO DO CATÁLOGO DE CAMPANHAS (GRID RESPONSIVO ESPAÇOSO) ── */}
      {!selectedCampanha && (
        <div className="space-y-4">
          <div className="flex items-center justify-between px-1">
            <h3 className="font-display font-extrabold text-base sm:text-lg text-[var(--text-primary)] flex items-center gap-2">
              <span>Campanhas Estratégicas Cadastradas</span>
              <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-[var(--color-primary-soft)] text-[var(--color-primary)]">
                {filteredCampanhas.length}
              </span>
            </h3>
          </div>

          {filteredCampanhas.length === 0 ? (
            <Card className="p-12 text-center text-xs text-[var(--text-muted)] space-y-3">
              <Megaphone className="w-12 h-12 text-[var(--text-muted)] mx-auto opacity-40" />
              <h4 className="font-bold text-base text-[var(--text-primary)]">
                Nenhuma campanha encontrada
              </h4>
              <p className="max-w-md mx-auto">
                {campanhas.length === 0
                  ? 'Você ainda não possui campanhas cadastradas. Crie uma nova campanha para estruturar sua narrativa e objetivos nos 10 Blocos Estratégicos.'
                  : 'Nenhuma campanha corresponde aos filtros selecionados. Tente limpar os termos de busca ou filtros de status e projeto.'}
              </p>
              <Button size="sm" onClick={handleOpenNewModal} className="mx-auto mt-2">
                Criar Nova Campanha
              </Button>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredCampanhas.map((camp) => {
                const cor = camp.projetos_sociais?.cor_identificacao || '#F2632D';
                const postsVinculados = conteudos.filter(
                  (cnt) => (cnt.campanha_id && cnt.campanha_id === camp.id) || (camp.projeto_id && cnt.projeto_id === camp.projeto_id)
                ).length;
                const tarefasVinculadas = (tarefas || []).filter((t) => camp.projeto_id && t.projeto_id === camp.projeto_id).length;
                const ticketsVinculados = (tickets || []).filter((t) => camp.projeto_id && t.projeto_id === camp.projeto_id).length;

                return (
                  <div
                    key={camp.id}
                    onClick={() => setSelectedCampanha(camp)}
                    className="p-5 sm:p-6 rounded-3xl border border-[var(--border-default)] bg-[var(--bg-elevated)] shadow-[var(--shadow-card)] hover:shadow-xl hover:border-[var(--color-primary)]/50 transition-all cursor-pointer flex flex-col justify-between space-y-4 group relative overflow-hidden"
                    style={{
                      borderTop: `5px solid ${cor}`,
                    }}
                  >
                    {/* Topo do Card: Projeto + Status */}
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-bold border shadow-2xs max-w-[70%]"
                          style={{
                            backgroundColor: `${cor}15`,
                            borderColor: `${cor}35`,
                            color: cor,
                          }}
                        >
                          <span className="w-2 h-2 rounded-full shrink-0 shadow-xs" style={{ backgroundColor: cor }} />
                          <span className="truncate">{camp.projetos_sociais?.nome || 'Institucional Ádapo'}</span>
                        </div>
                        <div className="shrink-0">
                          {renderStatusBadge(camp.status)}
                        </div>
                      </div>

                      {/* Título */}
                      <h4 className="font-display font-extrabold text-base sm:text-lg text-[var(--text-primary)] leading-snug group-hover:text-[var(--color-primary)] transition-colors line-clamp-2">
                        {camp.titulo}
                      </h4>

                      {/* Resumo */}
                      {camp.resumo && (
                        <p className="text-xs text-[var(--text-secondary)] leading-relaxed line-clamp-3">
                          {camp.resumo}
                        </p>
                      )}
                    </div>

                    {/* Metadados: Meta Principal, Responsável & Produções Vinculadas */}
                    <div className="space-y-3 pt-3 border-t border-[var(--border-default)] text-xs">
                      {camp.objetivos?.meta_principal && (
                        <div className="p-2.5 rounded-xl bg-[var(--bg-secondary)]/60 border border-[var(--border-default)] text-[11px] space-y-0.5">
                          <span className="font-bold text-[var(--text-muted)] uppercase tracking-wider text-[9px] block">
                            Meta Principal:
                          </span>
                          <p className="font-semibold text-[var(--text-primary)] line-clamp-1 flex items-center gap-1.5">
                            <Target className="w-3.5 h-3.5 text-[var(--color-primary)] shrink-0" />
                            <span>{camp.objetivos.meta_principal}</span>
                          </p>
                        </div>
                      )}

                      <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)] flex-wrap gap-2">
                        <div className="flex items-center gap-1.5 font-medium">
                          <Users className="w-3.5 h-3.5 text-[var(--color-primary)]" />
                          <span>{camp.voluntarios?.nome_completo?.split(' ')[0] || 'Equipe Geral'}</span>
                        </div>

                        <div className="flex items-center gap-1.5 font-medium">
                          <Calendar className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                          <span>
                            {camp.data_inicio
                              ? new Date(camp.data_inicio).toLocaleDateString('pt-BR')
                              : 'Sem data'}
                          </span>
                        </div>

                        <div className="flex items-center gap-1 flex-wrap">
                          <span className="px-2 py-0.5 rounded-md font-bold text-[10px] bg-pink-500/10 text-pink-700 dark:text-pink-300 border border-pink-500/20">
                            {postsVinculados} {postsVinculados === 1 ? 'post' : 'posts'}
                          </span>
                          {tarefasVinculadas > 0 && (
                            <span className="px-2 py-0.5 rounded-md font-bold text-[10px] bg-blue-500/10 text-blue-700 dark:text-blue-300 border border-blue-500/20">
                              {tarefasVinculadas} {tarefasVinculadas === 1 ? 'tarefa' : 'tarefas'}
                            </span>
                          )}
                          {ticketsVinculados > 0 && (
                            <span className="px-2 py-0.5 rounded-md font-bold text-[10px] bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/20">
                              {ticketsVinculados} {ticketsVinculados === 1 ? 'demanda' : 'demandas'}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Botões de Ação do Card */}
                      <div className="flex items-center justify-between gap-2 pt-1">
                        <Button
                          size="sm"
                          icon={<ChevronRight className="w-4 h-4" />}
                          className="flex-1 justify-center font-bold text-xs"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedCampanha(camp);
                          }}
                        >
                          Acessar 10 Blocos
                        </Button>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleOpenPdf(camp);
                            }}
                            title="Exportar PDF Timbrado"
                            className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-secondary)] transition-colors"
                          >
                            <Printer className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleOpenEditModal(camp);
                            }}
                            title="Editar campanha"
                            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-secondary)] transition-colors cursor-pointer"
                          >
                            <Edit className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setCampanhaToDelete(camp);
                            }}
                            title="Excluir campanha"
                            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-rose-500 hover:text-rose-700 hover:bg-rose-500/10 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ── 4. VISÃO DEDICADA DOS 10 BLOCOS ESTRATÉGICOS (LARGURA TOTAL / FULL WIDTH) ── */}
      {selectedCampanha && (
        <div className="space-y-4 animate-in fade-in duration-150">
          {/* Barra de Navegação Superior (Voltar + Seletor de Campanhas + Ações) */}
          <div className="p-4 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-elevated)] shadow-[var(--shadow-card)] flex flex-col md:flex-row items-center justify-between gap-3">
            <div className="flex items-center gap-3 w-full md:w-auto">
              <Button
                variant="secondary"
                size="sm"
                icon={<ChevronLeft className="w-4 h-4" />}
                onClick={() => setSelectedCampanha(null)}
                className="font-bold cursor-pointer"
              >
                Voltar às Campanhas
              </Button>

              {/* Dropdown Rápido para Alternar Entre Campanhas */}
              <div className="flex items-center gap-1.5 flex-1 sm:flex-none">
                <span className="text-[11px] font-bold text-[var(--text-muted)] hidden sm:inline-block">
                  Alternar:
                </span>
                <select
                  value={selectedCampanha.id}
                  onChange={(e) => {
                    const c = campanhas.find((x) => x.id === e.target.value);
                    if (c) setSelectedCampanha(c);
                  }}
                  className="px-3 py-1.5 rounded-xl text-xs bg-[var(--bg-secondary)] border border-[var(--border-default)] text-[var(--text-primary)] font-bold focus:outline-none focus:border-[var(--color-primary)] cursor-pointer max-w-[220px] sm:max-w-[320px] truncate"
                >
                  {campanhas.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.titulo}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Ações no Topo da Campanha Aberta */}
            <div className="flex items-center gap-2 w-full md:w-auto justify-end">
              <Button
                variant="secondary"
                size="sm"
                icon={<Printer className="w-4 h-4 text-[var(--color-primary)]" />}
                onClick={() => handleOpenPdf(selectedCampanha)}
                title="Gerar PDF Timbrado do Plano Completo com Calendário"
              >
                Exportar PDF
              </Button>
              <Button
                variant="secondary"
                size="sm"
                icon={<Edit className="w-4 h-4" />}
                onClick={() => handleOpenEditModal(selectedCampanha)}
                className="min-h-[44px]"
              >
                Editar
              </Button>
              <Button
                variant="ghost"
                size="sm"
                icon={<Trash2 className="w-4 h-4 text-rose-600" />}
                onClick={() => setCampanhaToDelete(selectedCampanha)}
                className="text-rose-600 hover:bg-rose-500/10 min-h-[44px]"
              >
                Excluir
              </Button>
            </div>
          </div>

          {/* Card dos 10 Blocos em Largura Total (Full Width) */}
          <Card className="p-6 sm:p-7 space-y-6">
            {/* Cabeçalho do Plano */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[var(--border-default)]">
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  {renderStatusBadge(selectedCampanha.status)}
                  <span className="text-xs font-bold text-[var(--color-primary)]">
                    {selectedCampanha.projetos_sociais?.nome || 'Projeto Institucional'}
                  </span>
                </div>
                <h2 className="font-display font-extrabold text-xl sm:text-2xl text-[var(--text-primary)]">
                  {selectedCampanha.titulo}
                </h2>
                <p className="text-xs text-[var(--text-muted)]">
                  Responsável: <strong>{selectedCampanha.voluntarios?.nome_completo || 'Equipe Geral'}</strong> | Período: {selectedCampanha.data_inicio || 'N/D'} até {selectedCampanha.data_fim || 'N/D'}
                </p>
              </div>
            </div>

            {/* Grid dos 10 Blocos Estruturados com Hierarquia Editorial */}
            <div className="space-y-4 text-xs">
              {/* 1. Resumo & Diagnóstico */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-2xl bg-[var(--bg-secondary)]/50 border border-[var(--border-default)] space-y-2">
                  <p className="text-[10px] font-black uppercase tracking-wider text-[var(--color-primary)] flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5" />
                    1. Resumo da Campanha
                  </p>
                  <p className="text-xs text-[var(--text-primary)] font-normal leading-relaxed whitespace-pre-line">
                    {selectedCampanha.resumo || 'Nenhum resumo informado.'}
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-[var(--bg-secondary)]/50 border border-[var(--border-default)] space-y-2">
                  <p className="text-[10px] font-black uppercase tracking-wider text-[var(--color-primary)] flex items-center gap-1.5">
                    <Compass className="w-3.5 h-3.5 text-[var(--color-primary)]" />
                    2. Diagnóstico &amp; Contexto
                  </p>
                  <p className="text-xs text-[var(--text-primary)] font-normal leading-relaxed whitespace-pre-line">
                    {selectedCampanha.diagnostico_contexto || 'Nenhum contexto registrado.'}
                  </p>
                </div>
              </div>

              {/* 3. Personas e Público-Alvo */}
              <div className="p-4 rounded-2xl bg-[var(--bg-secondary)]/50 border border-[var(--border-default)] space-y-3">
                <p className="text-[10px] font-black uppercase tracking-wider text-[var(--color-primary)] flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5" />
                  3. Personas &amp; Público-Alvo
                </p>

                {/* Dados Rápidos de Perfil */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-default)]">
                  <div>
                    <span className="text-[10px] font-bold text-[var(--text-muted)] block mb-0.5">Perfil &amp; Faixa Etária:</span>
                    <span className="font-bold text-xs text-[var(--text-primary)]">
                      {selectedCampanha.personas_publico?.perfil_idade || 'Geral'}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-[var(--text-muted)] block mb-0.5">Tom de Voz da Marca:</span>
                    <span className="font-bold text-xs text-[#93368F] px-2 py-0.5 rounded-md bg-[#93368F]/10 inline-block">
                      {selectedCampanha.personas_publico?.tom_marca || 'Acolhedor e Educativo'}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-[var(--text-muted)] block mb-0.5">Hábitos &amp; Valores:</span>
                    <span className="font-semibold text-xs text-[var(--text-primary)]">
                      {selectedCampanha.personas_publico?.habitos_valores || 'Comunitário e Solidário'}
                    </span>
                  </div>
                </div>

                {/* Análise Aprofundada: Dores vs Desejos */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                  <div className="p-3.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-default)] space-y-1.5">
                    <span className="text-[10px] font-black uppercase text-amber-700 dark:text-amber-400 block tracking-wide">
                      Dores, Medos &amp; Inseguranças
                    </span>
                    <p className="text-[11px] text-[var(--text-secondary)] font-normal leading-relaxed whitespace-pre-line">
                      {selectedCampanha.personas_publico?.dores_medos || 'Não informado.'}
                    </p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-default)] space-y-1.5">
                    <span className="text-[10px] font-black uppercase text-emerald-700 dark:text-emerald-400 block tracking-wide">
                      Desejos, Sonhos &amp; Aspirações
                    </span>
                    <p className="text-[11px] text-[var(--text-secondary)] font-normal leading-relaxed whitespace-pre-line">
                      {selectedCampanha.personas_publico?.desejos || 'Não informado.'}
                    </p>
                  </div>
                </div>
              </div>

              {/* 4. Objetivos & 5. Estratégia Narrativa */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* 4. Objetivos & Metas */}
                <div className="p-4 rounded-2xl bg-[var(--bg-secondary)]/50 border border-[var(--border-default)] space-y-3">
                  <p className="text-[10px] font-black uppercase tracking-wider text-[var(--color-primary)] flex items-center gap-1.5">
                    <Target className="w-3.5 h-3.5" />
                    4. Objetivos &amp; Metas
                  </p>
                  <div className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-default)]">
                    <span className="text-[10px] font-bold text-[var(--text-muted)] block mb-0.5">Meta Principal:</span>
                    <p className="font-bold text-[var(--text-primary)] text-sm leading-snug">
                      {selectedCampanha.objetivos?.meta_principal || 'Aumentar engajamento e captação'}
                    </p>
                  </div>
                  {selectedCampanha.objetivos?.metas_secundarias && (
                    <div className="space-y-1.5">
                      <span className="text-[10px] font-bold text-[var(--text-muted)] block">Metas Secundárias &amp; Desdobramentos:</span>
                      <div className="space-y-2">
                        {parsedMetasSecundariasModal.topics.map((top, idx) => (
                          <div key={idx} className="p-2.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-default)] text-xs">
                            <span className="font-bold text-[var(--color-primary)] block mb-0.5">
                              {top.title}
                            </span>
                            {top.content && (
                              <p className="text-[11px] text-[var(--text-secondary)] font-normal leading-relaxed whitespace-pre-line">
                                {top.content}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* 5. Estratégia Narrativa */}
                <div className="p-4 rounded-2xl bg-[var(--bg-secondary)]/50 border border-[var(--border-default)] space-y-3">
                  <p className="text-[10px] font-black uppercase tracking-wider text-[var(--color-primary)] flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" />
                    5. Estratégia Narrativa &amp; Storytelling
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div className="p-2.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-default)]">
                      <span className="text-[10px] font-bold text-[#1C9C82] block mb-0.5">Protagonista (Quem apoiamos):</span>
                      <p className="text-xs font-semibold text-[var(--text-primary)]">
                        {selectedCampanha.estrategia_narrativa?.protagonista || 'Crianças e Famílias'}
                      </p>
                    </div>
                    <div className="p-2.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-default)]">
                      <span className="text-[10px] font-bold text-[#EF4444] block mb-0.5">Antagonista (O Desafio/Obstáculo):</span>
                      <p className="text-xs font-semibold text-[var(--text-primary)]">
                        {selectedCampanha.estrategia_narrativa?.antagonista || 'Vulnerabilidade Social'}
                      </p>
                    </div>
                  </div>
                  {selectedCampanha.estrategia_narrativa?.transformacao && (
                    <div className="p-2.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-default)]">
                      <span className="text-[10px] font-bold text-[var(--text-muted)] block mb-0.5">A Transformação Almejada:</span>
                      <p className="text-[11px] text-[var(--text-secondary)] font-medium leading-relaxed whitespace-pre-line">
                        {selectedCampanha.estrategia_narrativa.transformacao}
                      </p>
                    </div>
                  )}
                  <div className="space-y-1.5">
                    <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
                      <span className="text-[9px] font-black uppercase tracking-wider text-emerald-700 dark:text-emerald-400 block mb-0.5">
                        CTA Principal (Ação Primária)
                      </span>
                      <p className="text-xs font-bold text-emerald-800 dark:text-emerald-300">
                        {selectedCampanha.estrategia_narrativa?.cta_principal || 'Apoie o Instituto Ádapo'}
                      </p>
                    </div>
                    {selectedCampanha.estrategia_narrativa?.cta_secundario && (
                      <div className="p-2.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-default)]">
                        <span className="text-[9px] font-black uppercase tracking-wider text-[var(--text-muted)] block mb-0.5">
                          CTA Secundário (Engajamento)
                        </span>
                        <p className="text-[11px] font-semibold text-[var(--text-primary)]">
                          {selectedCampanha.estrategia_narrativa.cta_secundario}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* 6. Estratégia de Persuasão & Gatilhos Mentais (LARGURA TOTAL EM TÓPICOS) */}
              <div className="p-4 rounded-2xl bg-[var(--bg-secondary)]/50 border border-[var(--border-default)] space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-[10px] font-black uppercase tracking-wider text-[var(--color-primary)] flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" />
                    6. Estratégia de Persuasão &amp; Gatilhos Mentais
                  </p>
                  <span className="text-[10px] font-bold text-[var(--text-muted)] bg-[var(--bg-elevated)] px-2.5 py-0.5 rounded-full border border-[var(--border-default)]">
                    {parsedGatilhosModal.isTags
                      ? `${parsedGatilhosModal.topics.length} Gatilhos Chave`
                      : `${parsedGatilhosModal.topics.length} Tópicos Estratégicos`}
                  </span>
                </div>

                {parsedGatilhosModal.isTags ? (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {parsedGatilhosModal.topics.map((t, idx) => (
                      <span
                        key={idx}
                        className="px-3 py-1.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-default)] text-xs font-bold text-[var(--text-primary)] shadow-2xs flex items-center gap-1.5"
                      >
                        <span className="w-1.5 h-1.5 rounded-full bg-[var(--color-primary)]" />
                        {t.title}
                      </span>
                    ))}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                    {parsedGatilhosModal.topics.map((topic, idx) => (
                      <div
                        key={idx}
                        className="p-3.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-default)] shadow-2xs space-y-1.5 transition-all hover:border-[var(--color-primary)]/40"
                      >
                        <div className="flex items-start gap-2">
                          {topic.number && (
                            <span className="w-5 h-5 shrink-0 rounded-lg bg-[var(--color-primary-soft)] text-[var(--color-primary)] text-[10px] font-black flex items-center justify-center mt-0.5">
                              {topic.number}
                            </span>
                          )}
                          <h4 className="font-bold text-xs text-[var(--text-primary)] leading-snug">
                            {topic.title}
                          </h4>
                        </div>
                        {topic.content && (
                          <p className="text-[11px] text-[var(--text-secondary)] font-normal leading-relaxed whitespace-pre-line pl-7">
                            {topic.content}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* 7. Canais & 10. Indicadores Esperados (2 Colunas Equilibradas) */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* 7. Canais Utilizados */}
                <div className="p-4 rounded-2xl bg-[var(--bg-secondary)]/50 border border-[var(--border-default)] space-y-2.5">
                  <p className="text-[10px] font-black uppercase tracking-wider text-[var(--color-primary)] flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5" />
                    7. Canais &amp; Ferramentas de Distribuição
                  </p>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {(selectedCampanha.canais_ferramentas && selectedCampanha.canais_ferramentas.length > 0
                      ? selectedCampanha.canais_ferramentas
                      : ['Instagram Feed', 'WhatsApp']
                    ).map((canal, idx) => (
                      <span
                        key={idx}
                        className="px-2.5 py-1 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-default)] text-xs font-semibold text-[var(--text-primary)] shadow-2xs"
                      >
                        {canal}
                      </span>
                    ))}
                  </div>
                </div>

                {/* 10. Indicadores e Metas Numéricas */}
                <div className="p-4 rounded-2xl bg-[var(--bg-secondary)]/50 border border-[var(--border-default)] space-y-2.5">
                  <p className="text-[10px] font-black uppercase tracking-wider text-[var(--color-primary)] flex items-center gap-1.5">
                    <Target className="w-3.5 h-3.5" />
                    10. Indicadores Esperados
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1">
                    <div className="p-2.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-default)]">
                      <span className="text-[9px] font-bold text-[var(--text-muted)] block uppercase">Alcance Estimado</span>
                      <span className="text-xs font-bold text-[var(--text-primary)]">
                        {selectedCampanha.indicadores_esperados?.alcance_esperado || 'N/D'}
                      </span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-default)]">
                      <span className="text-[9px] font-bold text-[var(--text-muted)] block uppercase">Doações / Metas</span>
                      <span className="text-xs font-bold text-[#1C9C82]">
                        {selectedCampanha.indicadores_esperados?.conversoes_doacoes || 'N/D'}
                      </span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-default)] col-span-2 sm:col-span-1">
                      <span className="text-[9px] font-bold text-[var(--text-muted)] block uppercase">Engajamento</span>
                      <span className="text-xs font-bold text-[var(--text-primary)]">
                        {selectedCampanha.indicadores_esperados?.engajamento_esperado || 'Orgânico'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* 8. Produções & Calendário Integrado da Campanha */}
              <div className="p-4 sm:p-5 rounded-2xl bg-[var(--bg-secondary)]/50 border border-[var(--border-default)] space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[var(--border-default)]">
                  <div>
                    <p className="text-[11px] font-black uppercase tracking-wider text-[var(--color-primary)] flex items-center gap-1.5">
                      <FolderKanban className="w-4 h-4" />
                      8. Produções &amp; Calendário Integrado ({postsDaCampanha.length + tarefasDaCampanha.length + ticketsDaCampanha.length} Itens)
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                      Peças de comunicação, tarefas operacionais e demandas vinculadas a este projeto
                    </p>
                  </div>

                  {/* Seletor de Sub-Abas */}
                  <div className="flex items-center gap-1 p-1 bg-[var(--bg-elevated)] border border-[var(--border-default)] rounded-xl self-start sm:self-auto overflow-x-auto">
                    <button
                      type="button"
                      onClick={() => setSecao8Tab('posts')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 shrink-0 ${
                        secao8Tab === 'posts'
                          ? 'bg-[var(--color-primary)] text-white shadow-xs'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-secondary)]'
                      }`}
                    >
                      <Calendar className="w-3.5 h-3.5" />
                      <span>Calendário</span>
                      <span className={`px-1.5 py-0.2 rounded text-[10px] font-extrabold ${secao8Tab === 'posts' ? 'bg-white/25 text-white' : 'bg-[var(--bg-secondary)] text-[var(--text-muted)]'}`}>
                        {postsDaCampanha.length}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setSecao8Tab('tarefas')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 shrink-0 ${
                        secao8Tab === 'tarefas'
                          ? 'bg-[var(--color-primary)] text-white shadow-xs'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-secondary)]'
                      }`}
                    >
                      <Layers className="w-3.5 h-3.5" />
                      <span>Tarefas Operacionais</span>
                      <span className={`px-1.5 py-0.2 rounded text-[10px] font-extrabold ${secao8Tab === 'tarefas' ? 'bg-white/25 text-white' : 'bg-[var(--bg-secondary)] text-[var(--text-muted)]'}`}>
                        {tarefasDaCampanha.length}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setSecao8Tab('tickets')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 shrink-0 ${
                        secao8Tab === 'tickets'
                          ? 'bg-[var(--color-primary)] text-white shadow-xs'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-secondary)]'
                      }`}
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>Demandas &amp; Tickets</span>
                      <span className={`px-1.5 py-0.2 rounded text-[10px] font-extrabold ${secao8Tab === 'tickets' ? 'bg-white/25 text-white' : 'bg-[var(--bg-secondary)] text-[var(--text-muted)]'}`}>
                        {ticketsDaCampanha.length}
                      </span>
                    </button>
                  </div>
                </div>

                {/* Sub-Aba 1: Peças do Calendário Editorial */}
                {secao8Tab === 'posts' && (
                  <div>
                    {postsDaCampanha.length === 0 ? (
                      <div className="p-6 text-center text-xs text-[var(--text-muted)] bg-[var(--bg-elevated)] rounded-xl border border-[var(--border-default)] italic">
                        Nenhuma postagem vinculada a esta campanha no calendário editorial até o momento.
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                        {postsDaCampanha.map((p) => {
                          const d = new Date(p.data_publicacao);
                          const dtStr = `${d.toLocaleDateString('pt-BR')} ${d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}h`;

                          return (
                            <div
                              key={p.id}
                              className="p-3.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-default)] shadow-2xs space-y-2 flex flex-col justify-between"
                            >
                              <div className="space-y-1.5">
                                <div className="flex items-center justify-between gap-1.5 flex-wrap">
                                  <span className="px-2 py-0.5 rounded-md font-extrabold text-[9px] uppercase tracking-wider bg-[var(--color-primary-soft)] text-[var(--color-primary)] border border-[var(--color-primary)]/20">
                                    {p.tipo_conteudo}
                                  </span>
                                  <span className="text-[10px] font-bold text-[var(--text-muted)] font-mono">
                                    {dtStr}
                                  </span>
                                </div>
                                <h5 className="font-bold text-xs text-[var(--text-primary)] line-clamp-2">
                                  {p.titulo}
                                </h5>
                                {p.descricao && (
                                  <p className="text-[11px] text-[var(--text-secondary)] line-clamp-2 italic">
                                    &quot;{p.descricao}&quot;
                                  </p>
                                )}
                              </div>

                              <div className="pt-2 border-t border-[var(--border-default)] flex items-center justify-between text-[10px] text-[var(--text-muted)]">
                                <span>{p.voluntarios?.nome_completo?.split(' ')[0] || 'Equipe Geral'}</span>
                                <div className="flex items-center gap-1.5">
                                  {p.link_publicacao && (
                                    <a
                                      href={p.link_publicacao}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="p-1 rounded bg-blue-500/10 text-blue-600 hover:bg-blue-500/20 transition-colors"
                                      title="Abrir postagem publicada"
                                    >
                                      <ExternalLink className="w-3 h-3" />
                                    </a>
                                  )}
                                  <span className="px-2 py-0.5 rounded-md font-bold text-[9px] uppercase bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700">
                                    {p.status}
                                  </span>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {/* Sub-Aba 2: Tarefas Operacionais do Quadro Kanban */}
                {secao8Tab === 'tarefas' && (
                  <div>
                    {tarefasDaCampanha.length === 0 ? (
                      <div className="p-6 text-center text-xs text-[var(--text-muted)] bg-[var(--bg-elevated)] rounded-xl border border-[var(--border-default)] italic">
                        Nenhuma tarefa operacional vinculada a este projeto no quadro Kanban.
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                        {tarefasDaCampanha.map((t) => (
                          <div
                            key={t.id}
                            className="p-3.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-default)] shadow-2xs space-y-2 flex flex-col justify-between"
                          >
                            <div className="space-y-1.5">
                              <div className="flex items-center justify-between gap-1.5 flex-wrap">
                                <span className={`px-2 py-0.5 rounded-md font-extrabold text-[9px] uppercase tracking-wider border ${
                                  t.prioridade === 'urgente'
                                    ? 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/20'
                                    : t.prioridade === 'alta'
                                    ? 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/20'
                                    : 'bg-slate-500/10 text-slate-700 dark:text-slate-300 border-slate-500/20'
                                }`}>
                                  {t.prioridade}
                                </span>
                                {t.data_limite && (
                                  <span className="text-[10px] font-bold text-[var(--text-muted)] font-mono flex items-center gap-1">
                                    <Clock className="w-3 h-3 text-[var(--text-muted)]" />
                                    {new Date(t.data_limite).toLocaleDateString('pt-BR')}
                                  </span>
                                )}
                              </div>
                              <h5 className="font-bold text-xs text-[var(--text-primary)] line-clamp-2">
                                {t.titulo}
                              </h5>
                              {t.descricao && (
                                <p className="text-[11px] text-[var(--text-secondary)] line-clamp-2 italic">
                                  {t.descricao}
                                </p>
                              )}
                            </div>

                            <div className="pt-2 border-t border-[var(--border-default)] flex items-center justify-between text-[10px] text-[var(--text-muted)]">
                              <span>{t.voluntarios?.nome_completo?.split(' ')[0] || 'Sem responsável'}</span>
                              <span className="px-2 py-0.5 rounded-md font-bold text-[9px] uppercase bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700">
                                {t.status === 'a_fazer'
                                  ? 'A Fazer'
                                  : t.status === 'em_andamento'
                                  ? 'Em Produção'
                                  : t.status === 'revisao'
                                  ? 'Revisão'
                                  : 'Concluído'}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Sub-Aba 3: Demandas e Tickets de Comunicação */}
                {secao8Tab === 'tickets' && (
                  <div>
                    {ticketsDaCampanha.length === 0 ? (
                      <div className="p-6 text-center text-xs text-[var(--text-muted)] bg-[var(--bg-elevated)] rounded-xl border border-[var(--border-default)] italic">
                        Nenhuma demanda ou ticket de comunicação solicitado para este projeto.
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                        {ticketsDaCampanha.map((tick) => (
                          <div
                            key={tick.id}
                            className="p-3.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-default)] shadow-2xs space-y-2 flex flex-col justify-between"
                          >
                            <div className="space-y-1.5">
                              <div className="flex items-center justify-between gap-1.5 flex-wrap">
                                <span className="px-2 py-0.5 rounded-md font-bold text-[9px] bg-blue-500/10 text-blue-700 dark:text-blue-300 border border-blue-500/20">
                                  {getTipoMaterialLabel(tick.tipo_material)}
                                </span>
                                {tick.prazo_desejado && (
                                  <span className="text-[10px] font-bold text-[var(--text-muted)] font-mono flex items-center gap-1">
                                    <Clock className="w-3 h-3 text-[var(--text-muted)]" />
                                    {new Date(tick.prazo_desejado).toLocaleDateString('pt-BR')}
                                  </span>
                                )}
                              </div>
                              <h5 className="font-bold text-xs text-[var(--text-primary)] line-clamp-2">
                                {tick.titulo}
                              </h5>
                              {tick.descricao_detalhes && (
                                <p className="text-[11px] text-[var(--text-secondary)] line-clamp-2 italic">
                                  {tick.descricao_detalhes}
                                </p>
                              )}
                            </div>

                            <div className="pt-2 border-t border-[var(--border-default)] flex items-center justify-between text-[10px] text-[var(--text-muted)]">
                              <span className="truncate max-w-[120px]">
                                Solicitante: {tick.solicitante_nome?.split(' ')[0] || tick.solicitante?.nome_completo?.split(' ')[0] || 'Equipe'}
                              </span>
                              <span className="px-2 py-0.5 rounded-md font-bold text-[9px] uppercase bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700">
                                {tick.status === 'pendente'
                                  ? 'Pendente'
                                  : tick.status === 'em_analise'
                                  ? 'Em Análise'
                                  : tick.status === 'aprovado'
                                  ? 'Aprovado'
                                  : tick.status === 'em_producao'
                                  ? 'Em Produção'
                                  : tick.status === 'concluido'
                                  ? 'Concluído'
                                  : 'Recusado'}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </Card>
        </div>
      )}

      {/* ── 3. MODAL DE CRIAÇÃO / EDIÇÃO DE CAMPANHA (WIZARD 10 BLOCOS COM TEXTAREAS AUTOEXPANSÍVEIS) ── */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="w-full max-w-3xl bg-[var(--bg-elevated)] border border-[var(--border-default)] rounded-3xl shadow-2xl p-6 space-y-5 animate-in zoom-in-95 duration-150 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[var(--border-default)] pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-[var(--color-primary-soft)] text-[var(--color-primary)] flex items-center justify-center">
                  <Megaphone className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-display font-bold text-lg text-[var(--text-primary)]">
                    {editingId ? 'Editar Campanha Estratégica' : 'Nova Campanha Estratégica (10 Blocos)'}
                  </h3>
                  <p className="text-xs text-[var(--text-muted)]">
                    Planejamento completo de comunicação e storytelling institucional
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="p-1.5 rounded-xl hover:bg-[var(--bg-secondary)] text-[var(--text-muted)] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Abas do Wizard */}
            <div className="flex items-center gap-2 overflow-x-auto pb-2 border-b border-[var(--border-default)]">
              {[
                { step: 1, label: '1-3. Contexto & Personas' },
                { step: 2, label: '4-5. Objetivos & Narrativa' },
                { step: 3, label: '6-10. Canais, Equipe & Metas' },
              ].map((tab) => (
                <button
                  key={tab.step}
                  type="button"
                  onClick={() => setFormStep(tab.step)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer ${
                    formStep === tab.step
                      ? 'bg-[var(--color-primary)] text-white shadow-xs'
                      : 'bg-[var(--bg-secondary)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="space-y-4 text-xs">
              {/* PASSO 1: DADOS BÁSICOS, DIAGNÓSTICO E PERSONAS */}
              {formStep === 1 && (
                <div className="space-y-4 animate-in fade-in duration-150">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2">
                      <label className="font-semibold text-[var(--text-secondary)] block mb-1">
                        Título da Campanha *
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="Ex: Campanha de Apadrinhamento - Natal Brincante 2026"
                        value={formTitulo}
                        onChange={(e) => setFormTitulo(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] text-[var(--text-primary)] font-bold focus:outline-none focus:border-[var(--color-primary)]"
                      />
                    </div>

                    <div>
                      <label className="font-semibold text-[var(--text-secondary)] block mb-1">
                        Status
                      </label>
                      <select
                        value={formStatus}
                        onChange={(e: any) => setFormStatus(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] text-[var(--text-primary)] font-medium"
                      >
                        <option value="planejamento">Em Planejamento</option>
                        <option value="em_andamento">Em Andamento</option>
                        <option value="concluida">Concluída</option>
                        <option value="pausada">Pausada</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="font-semibold text-[var(--text-secondary)] block mb-1">
                        Vínculo a Projeto Social
                      </label>
                      <select
                        value={formProjetoId}
                        onChange={(e) => setFormProjetoId(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] text-[var(--text-primary)]"
                      >
                        <option value="">Institucional Geral</option>
                        {projetos.map((p) => (
                          <option key={p.id} value={p.id}>{p.nome}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="font-semibold text-[var(--text-secondary)] block mb-1">
                        Responsável da Comunicação
                      </label>
                      <select
                        value={formResponsavelId}
                        onChange={(e) => setFormResponsavelId(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] text-[var(--text-primary)]"
                      >
                        <option value="">Não definido</option>
                        {voluntarios.map((v) => (
                          <option key={v.id} value={v.id}>{v.nome_completo}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="font-semibold text-[var(--text-secondary)] block mb-1">Data Início</label>
                      <input
                        type="date"
                        value={formDataInicio}
                        onChange={(e) => setFormDataInicio(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] text-[var(--text-primary)]"
                      />
                    </div>
                    <div>
                      <label className="font-semibold text-[var(--text-secondary)] block mb-1">Data Término</label>
                      <input
                        type="date"
                        value={formDataFim}
                        onChange={(e) => setFormDataFim(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] text-[var(--text-primary)]"
                      />
                    </div>
                  </div>

                  {/* 1. Resumo Executivo (Textarea Autoexpansível) */}
                  <div>
                    <label className="font-semibold text-[var(--text-secondary)] block mb-1">
                      1. Resumo Executivo da Campanha (Expansível)
                    </label>
                    <AutoResizeTextarea
                      minRows={2}
                      placeholder="Breve descrição da campanha, seu propósito e a transformação almejada..."
                      value={formResumo}
                      onChangeValue={setFormResumo}
                    />
                  </div>

                  {/* 2. Diagnóstico & Contexto (Textarea Autoexpansível) */}
                  <div>
                    <label className="font-semibold text-[var(--text-secondary)] block mb-1">
                      2. Diagnóstico &amp; Contexto Atual (Expansível)
                    </label>
                    <AutoResizeTextarea
                      minRows={2}
                      placeholder="O que está acontecendo atualmente que justifica esta campanha? Qual o cenário social e institucional..."
                      value={formDiagnostico}
                      onChangeValue={setFormDiagnostico}
                    />
                  </div>

                  {/* 3. Personas */}
                  <div className="p-3.5 rounded-2xl bg-[var(--bg-secondary)]/50 border border-[var(--border-default)] space-y-3">
                    <p className="font-bold text-xs text-[var(--color-primary)]">3. Personas e Público-Alvo</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="text-[11px] font-semibold text-[var(--text-secondary)] block mb-1">Perfil e Faixa Etária</label>
                        <input
                          type="text"
                          placeholder="Ex: Famílias de 25 a 45 anos, doadores locais"
                          value={formPersonaIdade}
                          onChange={(e) => setFormPersonaIdade(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-default)] text-[var(--text-primary)]"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-semibold text-[var(--text-secondary)] block mb-1">Tom de Voz da Marca</label>
                        <input
                          type="text"
                          placeholder="Ex: Acolhedor, Inspirador, Educativo"
                          value={formPersonaTom}
                          onChange={(e) => setFormPersonaTom(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-default)] text-[var(--text-primary)]"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-semibold text-[var(--text-secondary)] block mb-1">Dores &amp; Medos (Expansível)</label>
                        <AutoResizeTextarea
                          minRows={2}
                          placeholder="Ex: Desejo de ajudar mas sem saber onde confiar ou falta de tempo..."
                          value={formPersonaDores}
                          onChangeValue={setFormPersonaDores}
                          className="bg-[var(--bg-elevated)]"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-semibold text-[var(--text-secondary)] block mb-1">Desejos &amp; Aspirações (Expansível)</label>
                        <AutoResizeTextarea
                          minRows={2}
                          placeholder="Ex: Ver o impacto real na vida das crianças e pertencer a uma comunidade ativa..."
                          value={formPersonaDesejos}
                          onChangeValue={setFormPersonaDesejos}
                          className="bg-[var(--bg-elevated)]"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* PASSO 2: OBJETIVOS E ESTRATÉGIA NARRATIVA */}
              {formStep === 2 && (
                <div className="space-y-4 animate-in fade-in duration-150">
                  <div className="p-3.5 rounded-2xl bg-[var(--bg-secondary)]/50 border border-[var(--border-default)] space-y-3">
                    <p className="font-bold text-xs text-[var(--color-primary)]">4. Objetivos &amp; Metas</p>
                    <div>
                      <label className="font-semibold text-[var(--text-secondary)] block mb-1">Meta Principal *</label>
                      <input
                        type="text"
                        placeholder="Ex: Conquistar 30 novos padrinhos recorrentes e alcançar 15.000 visualizações no Instagram"
                        value={formMetaPrincipal}
                        onChange={(e) => setFormMetaPrincipal(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-default)] text-[var(--text-primary)] font-semibold"
                      />
                    </div>
                    <div>
                      <label className="font-semibold text-[var(--text-secondary)] block mb-1">Metas Secundárias (Expansível)</label>
                      <AutoResizeTextarea
                        minRows={2}
                        placeholder="Ex: 5 matérias na imprensa local, 100 compartilhamentos orgânicos, captação de 10 novos voluntários..."
                        value={formMetasSecundarias}
                        onChangeValue={setFormMetasSecundarias}
                        className="bg-[var(--bg-elevated)]"
                      />
                    </div>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-[var(--bg-secondary)]/50 border border-[var(--border-default)] space-y-3">
                    <p className="font-bold text-xs text-[var(--color-primary)]">5. Estratégia Narrativa &amp; Storytelling</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="font-semibold text-[var(--text-secondary)] block mb-1">Protagonista</label>
                        <input
                          type="text"
                          placeholder="Ex: As crianças atendidas e suas famílias"
                          value={formNarrativaProtagonista}
                          onChange={(e) => setFormNarrativaProtagonista(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-default)] text-[var(--text-primary)]"
                        />
                      </div>
                      <div>
                        <label className="font-semibold text-[var(--text-secondary)] block mb-1">Antagonista (O Obstáculo)</label>
                        <input
                          type="text"
                          placeholder="Ex: A vulnerabilidade social e falta de acesso a arte"
                          value={formNarrativaAntagonista}
                          onChange={(e) => setFormNarrativaAntagonista(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-default)] text-[var(--text-primary)]"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="font-semibold text-[var(--text-secondary)] block mb-1">Transformação Esperada (Expansível)</label>
                      <AutoResizeTextarea
                        minRows={2}
                        placeholder="De onde saem e onde chegam através da ação acolhedora do Instituto Ádapo..."
                        value={formNarrativaTransf}
                        onChangeValue={setFormNarrativaTransf}
                        className="bg-[var(--bg-elevated)]"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="font-semibold text-[var(--text-secondary)] block mb-1">CTA Principal</label>
                        <input
                          type="text"
                          placeholder="Ex: Apadrinhe uma criança clicando no link da bio"
                          value={formNarrativaCtaPri}
                          onChange={(e) => setFormNarrativaCtaPri(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-default)] text-[var(--text-primary)] font-bold text-[#1C9C82]"
                        />
                      </div>
                      <div>
                        <label className="font-semibold text-[var(--text-secondary)] block mb-1">CTA Secundário</label>
                        <input
                          type="text"
                          placeholder="Ex: Compartilhe este post com amigos"
                          value={formNarrativaCtaSec}
                          onChange={(e) => setFormNarrativaCtaSec(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-default)] text-[var(--text-primary)]"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* PASSO 3: GATILHOS, CANAIS, EQUIPE E INDICADORES */}
              {formStep === 3 && (
                <div className="space-y-4 animate-in fade-in duration-150">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="font-semibold text-[var(--text-secondary)] block text-xs">
                        6. Estratégia de Persuasão &amp; Gatilhos Mentais (Expansível)
                      </label>
                      <span className="text-[10px] text-[var(--text-muted)] font-medium">
                        Dica: use tópicos numerados (ex: 1. Nome: Explicação...)
                      </span>
                    </div>
                    <AutoResizeTextarea
                      minRows={4}
                      placeholder={`1. Afinidade e Nostalgia:\nConecta o pedido de doação à memória afetiva do doador sobre suas brincadeiras de infância...\n\n2. Pertencimento Comunitário:\nO doador recebe o título de Guardião do Brincar, valorizando o território...\n\n3. Urgência:\nA arrecadação encerra antes do evento comunitário...`}
                      value={formGatilhos}
                      onChangeValue={setFormGatilhos}
                    />
                  </div>

                  {/* 7. Canais e Ferramentas com Botões de Seleção Rápida */}
                  <div className="p-3.5 rounded-2xl bg-[var(--bg-secondary)]/50 border border-[var(--border-default)] space-y-2.5">
                    <div className="flex items-center justify-between">
                      <label className="font-bold text-xs text-[var(--color-primary)] block">
                        7. Canais &amp; Ferramentas de Divulgação
                      </label>
                      <span className="text-[10px] text-[var(--text-muted)]">
                        Clique para selecionar ou adicione outros
                      </span>
                    </div>

                    {/* Botões de Seleção Pré-definidos */}
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {CANAIS_PREDEFINIDOS.map((canal) => {
                        const isSelected = formCanais.includes(canal);
                        return (
                          <button
                            key={canal}
                            type="button"
                            onClick={() => handleToggleCanal(canal)}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                              isSelected
                                ? 'bg-[var(--color-primary)] text-white shadow-xs'
                                : 'bg-[var(--bg-elevated)] border border-[var(--border-default)] text-[var(--text-secondary)] hover:border-[var(--color-primary)] hover:text-[var(--text-primary)]'
                            }`}
                          >
                            {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                            {canal}
                          </button>
                        );
                      })}
                    </div>

                    {/* Input para canal customizado */}
                    <div className="flex items-center gap-2 pt-2">
                      <input
                        type="text"
                        placeholder="Adicionar outro canal (ex: Podcast, Cartaz, Rádio Comunitária)..."
                        value={customCanalInput}
                        onChange={(e) => setCustomCanalInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddCustomCanal();
                          }
                        }}
                        className="flex-1 px-3 py-1.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-default)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--color-primary)]"
                      />
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={handleAddCustomCanal}
                        disabled={!customCanalInput.trim()}
                      >
                        Adicionar
                      </Button>
                    </div>

                    {/* Resumo dos canais atualmente selecionados */}
                    {formCanais.length > 0 && (
                      <div className="pt-2 border-t border-[var(--border-default)] flex flex-wrap items-center gap-1.5">
                        <span className="text-[10px] font-bold text-[var(--text-muted)] mr-1">
                          Selecionados ({formCanais.length}):
                        </span>
                        {formCanais.map((c) => (
                          <span
                            key={c}
                            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-default)] text-[11px] font-medium text-[var(--text-primary)]"
                          >
                            {c}
                            <button
                              type="button"
                              onClick={() => handleToggleCanal(c)}
                              className="text-[var(--text-muted)] hover:text-rose-500 cursor-pointer p-0.5"
                              title={`Remover ${c}`}
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="p-3.5 rounded-2xl bg-[var(--bg-secondary)]/50 border border-[var(--border-default)] space-y-3">
                    <p className="font-bold text-xs text-[var(--color-primary)]">10. Indicadores e Metas Numéricas</p>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="text-[11px] font-semibold text-[var(--text-secondary)] block mb-1">Alcance Estimado</label>
                        <input
                          type="text"
                          placeholder="Ex: 10.000 contas"
                          value={formIndAlcance}
                          onChange={(e) => setFormIndAlcance(e.target.value)}
                          className="w-full px-3 py-1.5 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-default)] text-[var(--text-primary)] text-xs"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-semibold text-[var(--text-secondary)] block mb-1">Taxa Engajamento</label>
                        <input
                          type="text"
                          placeholder="Ex: > 5.5%"
                          value={formIndEngajamento}
                          onChange={(e) => setFormIndEngajamento(e.target.value)}
                          className="w-full px-3 py-1.5 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-default)] text-[var(--text-primary)] text-xs"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-semibold text-[var(--text-secondary)] block mb-1">Conversões / Doações</label>
                        <input
                          type="text"
                          placeholder="Ex: 50 doações ou R$ 6.700"
                          value={formIndConversoes}
                          onChange={(e) => setFormIndConversoes(e.target.value)}
                          className="w-full px-3 py-1.5 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-default)] text-[var(--text-primary)] text-xs"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Rodapé do Modal com Navegação entre Passos e Salvar */}
            <div className="flex items-center justify-between pt-4 border-t border-[var(--border-default)]">
              <div className="flex items-center gap-2">
                {formStep > 1 && (
                  <Button variant="secondary" size="sm" onClick={() => setFormStep(formStep - 1)}>
                    Voltar
                  </Button>
                )}
                {formStep < 3 && (
                  <Button variant="secondary" size="sm" onClick={() => setFormStep(formStep + 1)}>
                    Próximo Passo
                  </Button>
                )}
              </div>

              <div className="flex items-center gap-2">
                <Button variant="ghost" size="sm" onClick={() => setShowModal(false)}>
                  Cancelar
                </Button>
                <Button size="sm" icon={<Save className="w-4 h-4" />} disabled={saving} onClick={handleSave}>
                  {saving ? 'Salvando...' : 'Salvar Campanha Completa'}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── 4. MODAL: EXPORTAR PLANO ESTRATÉGICO EM PAPEL TIMBRADO (PDF COM CALENDÁRIO EDITORIAL INCLUSO) ── */}
      {showPdfModal && campanhaParaPdf && (
        <PapelTimbradoModal
          isOpen={showPdfModal}
          onClose={() => setShowPdfModal(false)}
          tituloDocumento="Plano Estratégico de Comunicação & Storytelling"
          subtituloDocumento={`Campanha: ${campanhaParaPdf.titulo} | Instituto Ádapo`}
        >
          <div className="space-y-6 text-slate-800 text-xs leading-relaxed">
            {/* Cabeçalho Executivo */}
            <div className="border-b-2 border-[#F2632D] pb-3 space-y-1">
              <div className="flex items-center justify-between">
                <h1 className="text-base font-bold uppercase tracking-wide text-[#F2632D]">
                  {campanhaParaPdf.titulo}
                </h1>
                <span className="px-2 py-0.5 rounded font-bold text-[10px] bg-slate-100 border text-slate-700">
                  Status: {campanhaParaPdf.status.toUpperCase()}
                </span>
              </div>
              <p className="text-[11px] text-slate-600">
                <strong>Projeto Vinculado:</strong> {campanhaParaPdf.projetos_sociais?.nome || 'Institucional Geral'} | <strong>Responsável:</strong> {campanhaParaPdf.voluntarios?.nome_completo || 'Equipe Geral'} | <strong>Vigência:</strong> {campanhaParaPdf.data_inicio || 'N/D'} a {campanhaParaPdf.data_fim || 'N/D'}
              </p>
            </div>

            {/* 1 e 2. Resumo & Diagnóstico */}
            <div className="grid grid-cols-2 gap-4" style={{ pageBreakInside: 'avoid' }}>
              <div className="p-3 bg-slate-50 rounded border border-slate-200">
                <h3 className="font-bold text-[11px] uppercase text-[#F2632D] mb-1">1. Resumo da Campanha</h3>
                <p className="whitespace-pre-line text-[10px] text-slate-700 leading-relaxed">
                  {campanhaParaPdf.resumo || 'Sem resumo cadastrado.'}
                </p>
              </div>
              <div className="p-3 bg-slate-50 rounded border border-slate-200">
                <h3 className="font-bold text-[11px] uppercase text-[#F2632D] mb-1">2. Diagnóstico &amp; Contexto</h3>
                <p className="whitespace-pre-line text-[10px] text-slate-700 leading-relaxed">
                  {campanhaParaPdf.diagnostico_contexto || 'Sem diagnóstico registrado.'}
                </p>
              </div>
            </div>

            {/* 3. Personas */}
            <div className="p-3 bg-slate-50 rounded border border-slate-200 space-y-2" style={{ pageBreakInside: 'avoid' }}>
              <h3 className="font-bold text-[11px] uppercase text-[#F2632D]">3. Personas &amp; Público-Alvo</h3>
              <div className="grid grid-cols-3 gap-2 text-[10px] pb-1 border-b border-slate-200">
                <div><strong>Faixa Etária:</strong> {campanhaParaPdf.personas_publico?.perfil_idade || 'Geral'}</div>
                <div><strong>Tom de Voz:</strong> {campanhaParaPdf.personas_publico?.tom_marca || 'Acolhedor'}</div>
                <div><strong>Valores:</strong> {campanhaParaPdf.personas_publico?.habitos_valores || 'Comunidade'}</div>
              </div>
              <div className="grid grid-cols-2 gap-3 text-[10px] pt-1">
                <div>
                  <strong className="text-amber-800 block mb-0.5">Dores, Medos &amp; Inseguranças:</strong>
                  <p className="whitespace-pre-line text-slate-700 leading-relaxed">
                    {campanhaParaPdf.personas_publico?.dores_medos || 'Não informado.'}
                  </p>
                </div>
                <div>
                  <strong className="text-emerald-800 block mb-0.5">Desejos &amp; Aspirações:</strong>
                  <p className="whitespace-pre-line text-slate-700 leading-relaxed">
                    {campanhaParaPdf.personas_publico?.desejos || 'Não informado.'}
                  </p>
                </div>
              </div>
            </div>

            {/* 4 e 5. Objetivos e Narrativa */}
            <div className="grid grid-cols-2 gap-4" style={{ pageBreakInside: 'avoid' }}>
              <div className="p-3 bg-slate-50 rounded border border-slate-200 space-y-1.5">
                <h3 className="font-bold text-[11px] uppercase text-[#F2632D]">4. Objetivos &amp; Metas</h3>
                <div className="p-2 bg-white rounded border border-slate-200">
                  <strong className="text-[10px] text-slate-600 block">Meta Principal:</strong>
                  <p className="font-bold text-[11px] text-slate-900">{campanhaParaPdf.objetivos?.meta_principal || 'N/D'}</p>
                </div>
                {campanhaParaPdf.objetivos?.metas_secundarias && (
                  <div className="space-y-1 pt-1">
                    <strong className="text-[10px] text-slate-600 block">Metas Secundárias:</strong>
                    {parsedMetasSecundariasPdf.topics.map((top, idx) => (
                      <div key={idx} className="p-1.5 bg-white rounded border border-slate-100 text-[10px]">
                        <span className="font-bold text-[#F2632D] block">{top.title}</span>
                        {top.content && <p className="whitespace-pre-line text-slate-700">{top.content}</p>}
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <div className="p-3 bg-slate-50 rounded border border-slate-200 space-y-1.5">
                <h3 className="font-bold text-[11px] uppercase text-[#F2632D]">5. Estratégia Narrativa</h3>
                <p className="text-[10px]"><strong>Protagonista:</strong> {campanhaParaPdf.estrategia_narrativa?.protagonista || 'Crianças'}</p>
                <p className="text-[10px]"><strong>Antagonista:</strong> {campanhaParaPdf.estrategia_narrativa?.antagonista || 'Vulnerabilidade Social'}</p>
                {campanhaParaPdf.estrategia_narrativa?.transformacao && (
                  <div className="p-1.5 bg-white rounded border border-slate-100 text-[10px]">
                    <strong>Transformação:</strong>
                    <p className="whitespace-pre-line text-slate-700">{campanhaParaPdf.estrategia_narrativa.transformacao}</p>
                  </div>
                )}
                <div className="p-2 bg-emerald-50 rounded border border-emerald-200 text-[10px]">
                  <strong className="text-emerald-800 block">CTA Principal:</strong>
                  <p className="font-bold text-emerald-900">{campanhaParaPdf.estrategia_narrativa?.cta_principal || 'Apoie o projeto'}</p>
                </div>
                {campanhaParaPdf.estrategia_narrativa?.cta_secundario && (
                  <p className="text-[10px] text-slate-600"><strong>CTA Secundário:</strong> {campanhaParaPdf.estrategia_narrativa.cta_secundario}</p>
                )}
              </div>
            </div>

            {/* 6. Estratégia de Persuasão & Gatilhos Mentais (LARGURA TOTAL FORMATADA) */}
            <div className="p-3 bg-slate-50 rounded border border-slate-200 space-y-2" style={{ pageBreakInside: 'avoid' }}>
              <div className="flex items-center justify-between border-b border-slate-200 pb-1">
                <h3 className="font-bold text-[11px] uppercase text-[#F2632D]">6. Estratégia de Persuasão &amp; Gatilhos Mentais</h3>
                <span className="text-[9px] font-bold text-slate-500">
                  {parsedGatilhosPdf.isTags ? `${parsedGatilhosPdf.topics.length} Gatilhos` : `${parsedGatilhosPdf.topics.length} Tópicos Estratégicos`}
                </span>
              </div>

              {parsedGatilhosPdf.isTags ? (
                <div className="flex flex-wrap gap-1.5 text-[10px]">
                  {parsedGatilhosPdf.topics.map((t, idx) => (
                    <span key={idx} className="px-2 py-0.5 rounded bg-white border border-slate-200 font-bold text-slate-800">
                      • {t.title}
                    </span>
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2 text-[10px]">
                  {parsedGatilhosPdf.topics.map((top, idx) => (
                    <div key={idx} className="p-2 bg-white rounded border border-slate-200 space-y-1">
                      <div className="flex items-center gap-1.5">
                        {top.number && (
                          <span className="w-4 h-4 rounded bg-[#F2632D]/15 text-[#F2632D] text-[9px] font-black flex items-center justify-center shrink-0">
                            {top.number}
                          </span>
                        )}
                        <strong className="font-bold text-slate-900 text-[10.5px]">{top.title}</strong>
                      </div>
                      {top.content && (
                        <p className="whitespace-pre-line text-slate-700 leading-relaxed pl-5 text-[9.5px]">
                          {top.content}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* 7 e 10. Canais e Indicadores Numéricos (2 Colunas Equilibradas) */}
            <div className="grid grid-cols-2 gap-4" style={{ pageBreakInside: 'avoid' }}>
              <div className="p-3 bg-slate-50 rounded border border-slate-200 space-y-1.5">
                <h3 className="font-bold text-[11px] uppercase text-[#F2632D] mb-1">7. Canais &amp; Ferramentas de Distribuição</h3>
                <div className="flex flex-wrap gap-1 text-[10px]">
                  {(campanhaParaPdf.canais_ferramentas || []).map((canal, idx) => (
                    <span key={idx} className="px-2 py-0.5 rounded bg-white border border-slate-200 font-semibold text-slate-800">
                      {canal}
                    </span>
                  ))}
                </div>
              </div>
              <div className="p-3 bg-slate-50 rounded border border-slate-200 space-y-1.5">
                <h3 className="font-bold text-[11px] uppercase text-[#F2632D] mb-1">10. Indicadores e Metas Numéricas</h3>
                <div className="grid grid-cols-3 gap-2 text-[10px]">
                  <div className="p-1.5 bg-white rounded border border-slate-200">
                    <span className="text-[9px] text-slate-500 block uppercase font-bold">Alcance</span>
                    <span className="font-bold text-slate-900">{campanhaParaPdf.indicadores_esperados?.alcance_esperado || 'N/D'}</span>
                  </div>
                  <div className="p-1.5 bg-white rounded border border-slate-200">
                    <span className="text-[9px] text-slate-500 block uppercase font-bold">Metas / Doações</span>
                    <span className="font-bold text-emerald-700">{campanhaParaPdf.indicadores_esperados?.conversoes_doacoes || 'N/D'}</span>
                  </div>
                  <div className="p-1.5 bg-white rounded border border-slate-200">
                    <span className="text-[9px] text-slate-500 block uppercase font-bold">Engajamento</span>
                    <span className="font-bold text-slate-900">{campanhaParaPdf.indicadores_esperados?.engajamento_esperado || 'Orgânico'}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* ── 8. CALENDÁRIO EDITORIAL & PRODUÇÕES DA CAMPANHA ── */}
            {(() => {
              const postsCampanhaPdf = conteudos.filter(
                (c) =>
                  (c.campanha_id && c.campanha_id === campanhaParaPdf.id) ||
                  (campanhaParaPdf.projeto_id && c.projeto_id === campanhaParaPdf.projeto_id)
              );

              const tarefasCampanhaPdf = (tarefas || []).filter(
                (t) => campanhaParaPdf.projeto_id && t.projeto_id === campanhaParaPdf.projeto_id
              );

              const ticketsCampanhaPdf = (tickets || []).filter(
                (t) => campanhaParaPdf.projeto_id && t.projeto_id === campanhaParaPdf.projeto_id
              );

              const totalItens = postsCampanhaPdf.length + tarefasCampanhaPdf.length + ticketsCampanhaPdf.length;

              return (
                <div className="space-y-3 pt-2 border-t border-slate-200">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="font-bold text-[11px] uppercase tracking-wider text-[#F2632D]">
                        8. Calendário Editorial &amp; Produções da Campanha ({totalItens} {totalItens === 1 ? 'Item' : 'Itens'})
                      </h3>
                      <p className="text-[9px] text-slate-500">
                        {postsCampanhaPdf.length} {postsCampanhaPdf.length === 1 ? 'peça no calendário' : 'peças no calendário'} • {tarefasCampanhaPdf.length} {tarefasCampanhaPdf.length === 1 ? 'tarefa operacional' : 'tarefas operacionais'} • {ticketsCampanhaPdf.length} {ticketsCampanhaPdf.length === 1 ? 'demanda solicitada' : 'demandas solicitadas'}
                      </p>
                    </div>
                    <span className="text-[10px] text-slate-500 font-semibold">
                      Publicados: {postsCampanhaPdf.filter((c) => c.status === 'publicado').length} / {postsCampanhaPdf.length}
                    </span>
                  </div>

                  {/* 8.1 Peças do Calendário Editorial */}
                  <div className="space-y-1.5">
                    <h4 className="font-bold text-[10px] uppercase text-slate-700 flex items-center gap-1.5">
                      8.1 Cronograma Editorial de Peças ({postsCampanhaPdf.length})
                    </h4>
                    {postsCampanhaPdf.length === 0 ? (
                      <div className="p-2.5 bg-slate-50 rounded border border-slate-200 text-center text-slate-500 italic text-[10px]">
                        Nenhuma postagem vinculada a esta campanha no calendário editorial até o momento.
                      </div>
                    ) : (
                      <table className="w-full border-collapse border border-slate-300 text-[10px]">
                        <thead>
                          <tr className="bg-slate-100 text-slate-700">
                            <th className="border border-slate-300 p-1.5 text-left w-24">Data / Hora</th>
                            <th className="border border-slate-300 p-1.5 text-left w-16">Formato</th>
                            <th className="border border-slate-300 p-1.5 text-left">Título da Peça &amp; Roteiro</th>
                            <th className="border border-slate-300 p-1.5 text-left w-24">Responsável</th>
                            <th className="border border-slate-300 p-1.5 text-center w-20">Status</th>
                            <th className="border border-slate-300 p-1.5 text-left w-28">Link da Publicação</th>
                          </tr>
                        </thead>
                        <tbody>
                          {postsCampanhaPdf.map((p) => {
                            const d = new Date(p.data_publicacao);
                            const dtStr = `${d.toLocaleDateString('pt-BR')} ${d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}h`;

                            return (
                              <tr key={p.id} className="hover:bg-slate-50">
                                <td className="border border-slate-300 p-1.5 font-bold font-mono">
                                  {dtStr}
                                </td>
                                <td className="border border-slate-300 p-1.5 uppercase font-semibold">
                                  {p.tipo_conteudo}
                                </td>
                                <td className="border border-slate-300 p-1.5">
                                  <p className="font-bold text-slate-900">{p.titulo}</p>
                                  {p.descricao && (
                                    <p className="text-[9px] text-slate-600 line-clamp-2 italic">
                                      &quot;{p.descricao}&quot;
                                    </p>
                                  )}
                                </td>
                                <td className="border border-slate-300 p-1.5">
                                  {p.voluntarios?.nome_completo || 'Equipe Geral'}
                                </td>
                                <td className="border border-slate-300 p-1.5 text-center font-bold">
                                  {p.status.toUpperCase()}
                                </td>
                                <td className="border border-slate-300 p-1.5 truncate text-[9px]">
                                  {p.link_publicacao ? (
                                    <a
                                      href={p.link_publicacao}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="text-blue-600 underline truncate block"
                                    >
                                      {p.link_publicacao}
                                    </a>
                                  ) : (
                                    <span className="text-slate-400">Pendente</span>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    )}
                  </div>

                  {/* 8.2 Tarefas Operacionais do Quadro de Produção */}
                  {tarefasCampanhaPdf.length > 0 && (
                    <div className="space-y-1.5 pt-1">
                      <h4 className="font-bold text-[10px] uppercase text-slate-700 flex items-center gap-1.5">
                        8.2 Tarefas Operacionais do Quadro Kanban ({tarefasCampanhaPdf.length})
                      </h4>
                      <table className="w-full border-collapse border border-slate-300 text-[10px]">
                        <thead>
                          <tr className="bg-slate-100 text-slate-700">
                            <th className="border border-slate-300 p-1.5 text-left">Tarefa / Entregável</th>
                            <th className="border border-slate-300 p-1.5 text-left w-28">Responsável</th>
                            <th className="border border-slate-300 p-1.5 text-left w-24">Prazo Limite</th>
                            <th className="border border-slate-300 p-1.5 text-center w-20">Prioridade</th>
                            <th className="border border-slate-300 p-1.5 text-center w-24">Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {tarefasCampanhaPdf.map((t) => (
                            <tr key={t.id} className="hover:bg-slate-50">
                              <td className="border border-slate-300 p-1.5">
                                <p className="font-bold text-slate-900">{t.titulo}</p>
                                {t.descricao && (
                                  <p className="text-[9px] text-slate-600 line-clamp-1 italic">
                                    {t.descricao}
                                  </p>
                                )}
                              </td>
                              <td className="border border-slate-300 p-1.5">
                                {t.voluntarios?.nome_completo || 'Sem responsável'}
                              </td>
                              <td className="border border-slate-300 p-1.5 font-mono">
                                {t.data_limite ? new Date(t.data_limite).toLocaleDateString('pt-BR') : 'Sem prazo'}
                              </td>
                              <td className="border border-slate-300 p-1.5 text-center font-bold uppercase">
                                {t.prioridade}
                              </td>
                              <td className="border border-slate-300 p-1.5 text-center font-bold uppercase">
                                {t.status === 'a_fazer'
                                  ? 'A Fazer'
                                  : t.status === 'em_andamento'
                                  ? 'Em Produção'
                                  : t.status === 'revisao'
                                  ? 'Revisão'
                                  : 'Concluído'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {/* 8.3 Demandas & Solicitações (Tickets) */}
                  {ticketsCampanhaPdf.length > 0 && (
                    <div className="space-y-1.5 pt-1">
                      <h4 className="font-bold text-[10px] uppercase text-slate-700 flex items-center gap-1.5">
                        8.3 Demandas &amp; Solicitações de Comunicação (Tickets) ({ticketsCampanhaPdf.length})
                      </h4>
                      <table className="w-full border-collapse border border-slate-300 text-[10px]">
                        <thead>
                          <tr className="bg-slate-100 text-slate-700">
                            <th className="border border-slate-300 p-1.5 text-left">Demanda Solicitada</th>
                            <th className="border border-slate-300 p-1.5 text-left w-28">Tipo Material</th>
                            <th className="border border-slate-300 p-1.5 text-left w-28">Solicitante</th>
                            <th className="border border-slate-300 p-1.5 text-center w-20">Urgência</th>
                            <th className="border border-slate-300 p-1.5 text-center w-24">Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {ticketsCampanhaPdf.map((tick) => (
                            <tr key={tick.id} className="hover:bg-slate-50">
                              <td className="border border-slate-300 p-1.5">
                                <p className="font-bold text-slate-900">{tick.titulo}</p>
                                {tick.descricao_detalhes && (
                                  <p className="text-[9px] text-slate-600 line-clamp-1 italic">
                                    {tick.descricao_detalhes}
                                  </p>
                                )}
                              </td>
                              <td className="border border-slate-300 p-1.5">
                                {getTipoMaterialLabel(tick.tipo_material)}
                              </td>
                              <td className="border border-slate-300 p-1.5">
                                {tick.solicitante_nome || tick.solicitante?.nome_completo || 'Solicitante'}
                              </td>
                              <td className="border border-slate-300 p-1.5 text-center font-bold uppercase">
                                {tick.urgencia || 'normal'}
                              </td>
                              <td className="border border-slate-300 p-1.5 text-center font-bold uppercase">
                                {tick.status === 'pendente'
                                  ? 'Pendente'
                                  : tick.status === 'em_analise'
                                  ? 'Em Análise'
                                  : tick.status === 'aprovado'
                                  ? 'Aprovado'
                                  : tick.status === 'em_producao'
                                  ? 'Em Produção'
                                  : tick.status === 'concluido'
                                  ? 'Concluído'
                                  : 'Recusado'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              );
            })()}

            {/* Assinaturas */}
            <div className="pt-8 grid grid-cols-2 gap-8 text-center text-[10px]">
              <div>
                <div className="border-t border-slate-400 w-48 mx-auto mb-1" />
                <p className="font-bold">{campanhaParaPdf.voluntarios?.nome_completo || 'Responsável pela Comunicação'}</p>
                <p className="text-slate-500">Gestão de Comunicação &amp; Mídia</p>
              </div>
              <div>
                <div className="border-t border-slate-400 w-48 mx-auto mb-1" />
                <p className="font-bold">Diretoria Executiva</p>
                <p className="text-slate-500">Instituto Ádapo</p>
              </div>
            </div>
          </div>
        </PapelTimbradoModal>
      )}

      {/* Modal In-App: Confirmar Exclusão de Campanha */}
      <Modal
        isOpen={!!campanhaToDelete}
        onClose={() => !isDeleting && setCampanhaToDelete(null)}
        title="Excluir Campanha Estratégica"
        subtitle="Esta ação removerá permanentemente o plano estratégico da campanha."
        icon={<Trash2 className="w-5 h-5 text-[var(--color-danger)]" />}
        maxWidth="sm"
        footer={
          <div className="flex items-center justify-end gap-3 w-full">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setCampanhaToDelete(null)}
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
        {campanhaToDelete && (
          <div className="space-y-3">
            <div className="p-3.5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] space-y-1">
              <p className="font-semibold text-sm text-[var(--text-primary)]">{campanhaToDelete.titulo}</p>
              <p className="text-xs text-[var(--text-muted)]">
                {campanhaToDelete.projetos_sociais?.nome || 'Campanha Institucional'}
              </p>
            </div>
            <p className="text-xs text-[var(--text-secondary)] flex items-start gap-1.5 leading-relaxed">
              <AlertTriangle className="w-4 h-4 text-[var(--color-danger)] shrink-0 mt-0.5" />
              <span>Os conteúdos vinculados a esta campanha perderão a associação estratégica.</span>
            </p>
          </div>
        )}
      </Modal>
    </div>
  );
}
