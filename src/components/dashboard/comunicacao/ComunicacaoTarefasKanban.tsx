'use client';

import React, { useState, useMemo } from 'react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { useUserRole } from '@/lib/hooks/useUserRole';
import {
  Search,
  Plus,
  Clock,
  AlertTriangle,
  Flame,
  User,
  Share2,
  Ticket,
  CheckSquare,
  ArrowRight,
  ArrowLeft,
  ExternalLink,
  Edit2,
  Trash2,
  Layers,
  GripVertical,
  Bookmark,
  ArrowUpDown,
  Ban,
  RotateCcw,
  AlertOctagon,
  ShieldCheck,
  Lock,
} from 'lucide-react';
import { ConteudoItem } from './ComunicacaoCalendario';
import { SolicitacaoComunicacaoItem } from './ComunicacaoTickets';
import { Voluntario } from '@/components/dashboard/voluntarios/VoluntariosEquipe';
import {
  isConteudoEmAtraso,
  formatDisplayDate,
  getComparableTimestamp,
  isPrazoVencido,
} from '@/lib/utils/dateTimeUtils';

export interface ChecklistItem {
  id: string;
  texto: string;
  concluido: boolean;
}

export interface TarefaAvulsaItem {
  id: string;
  titulo: string;
  descricao?: string | null;
  status: 'a_fazer' | 'em_andamento' | 'revisao' | 'concluido' | 'cancelado';
  prioridade: 'baixa' | 'normal' | 'alta' | 'urgente';
  projeto_id?: string | null;
  responsavel_id?: string | null;
  data_limite?: string | null;
  etiquetas?: string[];
  checklist?: ChecklistItem[] | null;
  motivo_cancelamento?: string | null;
  created_at?: string;
  updated_at?: string;
  projetos_sociais?: { nome: string; cor_identificacao?: string } | null;
  voluntarios?: { nome_completo: string; avatar_url?: string } | null;
}

export interface KanbanCard {
  id: string;
  origem: 'conteudo' | 'ticket' | 'tarefa';
  titulo: string;
  descricao?: string | null;
  coluna: 'a_fazer' | 'em_producao' | 'em_revisao' | 'concluido' | 'cancelado';
  prioridade: 'baixa' | 'normal' | 'alta' | 'urgente';
  projetoNome?: string;
  projetoCor?: string;
  responsavelNome?: string;
  solicitanteNome?: string;
  dataLimite?: string | null;
  tipoRotulo: string;
  checklist?: ChecklistItem[] | null;
  motivoCancelamento?: string | null;
  rawItem: any;
  createdAt?: string;
}

interface ProjetoSimples {
  id: string;
  nome: string;
  cor_identificacao?: string;
}

interface ComunicacaoTarefasKanbanProps {
  tarefas: TarefaAvulsaItem[];
  conteudos: ConteudoItem[];
  tickets: SolicitacaoComunicacaoItem[];
  projetos: ProjetoSimples[];
  voluntarios: Voluntario[];
  loading: boolean;
  canEdit?: boolean;
  isComunicacao?: boolean;
  currentVoluntarioId?: string | null;
  onRefresh: () => void;
  onNotify?: (type: 'success' | 'danger' | 'warning', message: string) => void;
  onSaveTarefa: (tarefa: Partial<TarefaAvulsaItem>) => Promise<void>;
  onDeleteTarefa: (id: string) => Promise<void>;
  onUpdateConteudoStatus: (id: string, status: ConteudoItem['status'], motivoCancelamento?: string | null) => Promise<void>;
  onUpdateTicketStatus: (id: string, status: SolicitacaoComunicacaoItem['status'], motivoCancelamento?: string | null) => Promise<void>;
  onUpdateChecklist?: (id: string, origem: 'conteudo' | 'ticket' | 'tarefa', checklist: ChecklistItem[]) => Promise<void>;
  onNavigateToTab?: (tab: 'calendario' | 'tickets' | 'campanhas' | 'galeria') => void;
}

type ColunaAtivaId = 'a_fazer' | 'em_producao' | 'em_revisao' | 'concluido';

const COLUNAS_ATIVAS: Array<{
  id: ColunaAtivaId;
  titulo: string;
  corBarra: string;
  badgeBg: string;
}> = [
  {
    id: 'a_fazer',
    titulo: 'A Fazer',
    corBarra: 'border-t-slate-600 dark:border-t-slate-400',
    badgeBg: 'bg-slate-500/15 text-slate-800 dark:text-slate-200 border-slate-500/30',
  },
  {
    id: 'em_producao',
    titulo: 'Em Produção',
    corBarra: 'border-t-blue-600 dark:border-t-blue-500',
    badgeBg: 'bg-blue-500/15 text-blue-800 dark:text-blue-200 border-blue-500/30',
  },
  {
    id: 'em_revisao',
    titulo: 'Em Revisão',
    corBarra: 'border-t-amber-500 dark:border-t-amber-400',
    badgeBg: 'bg-amber-500/15 text-amber-800 dark:text-amber-200 border-amber-500/30',
  },
  {
    id: 'concluido',
    titulo: 'Concluído',
    corBarra: 'border-t-emerald-600 dark:border-t-emerald-500',
    badgeBg: 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 border-emerald-500/30',
  },
];

function normalizeText(value?: string | null): string {
  return (value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function isComunicacaoVolunteer(vol: Voluntario): boolean {
  const area = normalizeText(vol.area_atuacao);
  const funcao = normalizeText(vol.funcao);
  const keywords = [
    'comunicac',
    'relacoes publicas',
    'story maker',
    'social media',
    'marketing',
    'audiovisual',
    'imprensa',
  ];
  return keywords.some((kw) => area.includes(kw) || funcao.includes(kw));
}

function normalizeExternalUrl(raw?: string | null): string | null {
  const trimmed = (raw || '').trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^[a-z0-9.-]+\.[a-z]{2,}(\/.*)?$/i.test(trimmed)) {
    return `https://${trimmed}`;
  }
  return trimmed;
}

export function ComunicacaoTarefasKanban({
  tarefas,
  conteudos,
  tickets,
  projetos,
  voluntarios,
  loading,
  canEdit: canEditProp,
  isComunicacao: isComProp,
  currentVoluntarioId: volIdProp,
  onNotify,
  onSaveTarefa,
  onDeleteTarefa,
  onUpdateConteudoStatus,
  onUpdateTicketStatus,
  onUpdateChecklist,
  onNavigateToTab,
}: ComunicacaoTarefasKanbanProps) {
  const fallbackRole = useUserRole();
  const canEdit = canEditProp !== undefined ? canEditProp : fallbackRole.canManageComunicacao;
  const isComunicacao = isComProp !== undefined ? isComProp : fallbackRole.isComunicacao;
  const currentVoluntarioId = volIdProp !== undefined ? volIdProp : fallbackRole.voluntarioId;

  const [searchTerm, setSearchTerm] = useState('');
  const [origemFilter, setOrigemFilter] = useState<'todos' | 'tarefa' | 'conteudo' | 'ticket'>('todos');
  const [projetoFilter, setProjetoFilter] = useState<string>('todos');
  const [prioridadeFilter, setPrioridadeFilter] = useState<string>('todos');
  const [ordenacao, setOrdenacao] = useState<'prazo_asc' | 'prazo_desc' | 'prioridade' | 'recentes' | 'alfabetica'>('prazo_asc');

  // Coluna selecionada no seletor tátil mobile (< xl)
  const [mobileColumn, setMobileColumn] = useState<ColunaAtivaId>('a_fazer');

  // Estados para Drag and Drop
  const [draggedCardId, setDraggedCardId] = useState<string | null>(null);
  const [dragOverColumn, setDragOverColumn] = useState<string | null>(null);

  // Estados de Modal para Criar / Editar Tarefa Operacional Avulsa
  const [showModalTarefa, setShowModalTarefa] = useState(false);
  const [editingTarefa, setEditingTarefa] = useState<TarefaAvulsaItem | null>(null);
  const [formTitulo, setFormTitulo] = useState('');
  const [formDescricao, setFormDescricao] = useState('');
  const [formColuna, setFormColuna] = useState<TarefaAvulsaItem['status']>('a_fazer');
  const [formPrioridade, setFormPrioridade] = useState<TarefaAvulsaItem['prioridade']>('normal');
  const [formProjetoId, setFormProjetoId] = useState('');
  const [formResponsavelId, setFormResponsavelId] = useState('');
  const [formDataLimite, setFormDataLimite] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Modal de Exclusão Segura de Tarefa
  const [deletingTarefa, setDeletingTarefa] = useState<TarefaAvulsaItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Modal de Detalhes do Card Selecionado (com visualização e Checklist)
  const [selectedCardDetail, setSelectedCardDetail] = useState<KanbanCard | null>(null);
  const [newChecklistText, setNewChecklistText] = useState('');

  // Alternador de Visões: 'quadro' vs 'cancelados'
  const [visaoAtiva, setVisaoAtiva] = useState<'quadro' | 'cancelados'>('quadro');

  // Modal para confirmação e registro do motivo ao cancelar item
  const [cardPendenteCancelamento, setCardPendenteCancelamento] = useState<{
    id: string;
    origem: KanbanCard['origem'];
    titulo: string;
  } | null>(null);
  const [motivoCancelamentoInput, setMotivoCancelamentoInput] = useState('');
  const [isCanceling, setIsCanceling] = useState(false);

  const notifyLocal = (type: 'success' | 'danger' | 'warning', message: string) => {
    if (onNotify) {
      onNotify(type, message);
    }
  };

  const { comVoluntarios, outrosVoluntarios } = useMemo(() => {
    const allowed = voluntarios.filter((v) => v.status === 'ativo' || v.id === formResponsavelId);
    return {
      comVoluntarios: allowed.filter(isComunicacaoVolunteer),
      outrosVoluntarios: allowed.filter((v) => !isComunicacaoVolunteer(v)),
    };
  }, [voluntarios, formResponsavelId]);

  // 1. Unificação dos 3 tipos de dados em cards para o Kanban
  const kanbanCards: KanbanCard[] = useMemo(() => {
    const cards: KanbanCard[] = [];

    // A. Produções do Calendário Editorial
    conteudos.forEach((c) => {
      let coluna: KanbanCard['coluna'] = 'a_fazer';
      if (c.status === 'cancelado') coluna = 'cancelado';
      else if (c.status === 'producao') coluna = 'em_producao';
      else if (c.status === 'analise' || c.status === 'em_atraso') coluna = 'em_revisao';
      else if (c.status === 'publicado') coluna = 'concluido';

      cards.push({
        id: c.id,
        origem: 'conteudo',
        titulo: c.titulo || 'Sem título',
        descricao: c.descricao || c.observacoes || null,
        coluna,
        prioridade: c.status === 'em_atraso' || isConteudoEmAtraso(c) ? 'urgente' : 'normal',
        projetoNome: c.projetos_sociais?.nome,
        projetoCor: c.projetos_sociais?.cor_identificacao || '#F2632D',
        responsavelNome: c.voluntarios?.nome_completo,
        dataLimite: c.data_publicacao,
        tipoRotulo: `Rede Social (${c.tipo_conteudo?.toUpperCase() || 'POST'})`,
        checklist: Array.isArray(c.checklist) ? (c.checklist as ChecklistItem[]) : [],
        motivoCancelamento: (c as any).motivo_cancelamento || null,
        rawItem: c,
        createdAt: c.created_at,
      });
    });

    // B. Demandas e Solicitações de Materiais
    tickets.forEach((t) => {
      if (t.status === 'pendente' || t.status === 'em_analise') {
        return;
      }

      let coluna: KanbanCard['coluna'] = 'a_fazer';
      if (t.status === 'recusado' || t.status === 'cancelado') coluna = 'cancelado';
      else if (t.status === 'aprovado') coluna = 'a_fazer';
      else if (t.status === 'em_producao') coluna = 'em_producao';
      else if (t.status === 'concluido') coluna = 'concluido';

      cards.push({
        id: t.id,
        origem: 'ticket',
        titulo: t.titulo || 'Sem título',
        descricao: t.descricao_detalhes || null,
        coluna,
        prioridade: t.urgencia || 'normal',
        projetoNome: t.projetos_sociais?.nome,
        projetoCor: t.projetos_sociais?.cor_identificacao || '#2563EB',
        responsavelNome: t.responsavel?.nome_completo,
        solicitanteNome: t.solicitante_nome || t.solicitante?.nome_completo,
        dataLimite: t.prazo_desejado,
        tipoRotulo: `Demanda (${(t.tipo_material || 'material').replace('_', ' ').toUpperCase()})`,
        checklist: Array.isArray(t.checklist) ? (t.checklist as ChecklistItem[]) : [],
        motivoCancelamento: t.motivo_cancelamento || t.resposta_comunicacao || null,
        rawItem: t,
        createdAt: t.created_at,
      });
    });

    // C. Tarefas Avulsas & Rotina Operacional
    tarefas.forEach((ta) => {
      let coluna: KanbanCard['coluna'] = 'a_fazer';
      if (ta.status === 'cancelado') coluna = 'cancelado';
      else if (ta.status === 'em_andamento') coluna = 'em_producao';
      else if (ta.status === 'revisao') coluna = 'em_revisao';
      else if (ta.status === 'concluido') coluna = 'concluido';

      cards.push({
        id: ta.id,
        origem: 'tarefa',
        titulo: ta.titulo || 'Sem título',
        descricao: ta.descricao || null,
        coluna,
        prioridade: ta.prioridade || 'normal',
        projetoNome: ta.projetos_sociais?.nome,
        projetoCor: ta.projetos_sociais?.cor_identificacao || '#0D9488',
        responsavelNome: ta.voluntarios?.nome_completo,
        dataLimite: ta.data_limite,
        tipoRotulo: 'Tarefa Operacional',
        checklist: Array.isArray(ta.checklist) ? ta.checklist : [],
        motivoCancelamento: ta.motivo_cancelamento || null,
        rawItem: ta,
        createdAt: ta.created_at,
      });
    });

    return cards;
  }, [conteudos, tickets, tarefas]);

  // 2. Filtros
  const filteredCards = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return kanbanCards.filter((card) => {
      const matchSearch =
        !q ||
        (card.titulo || '').toLowerCase().includes(q) ||
        (card.descricao || '').toLowerCase().includes(q) ||
        (card.responsavelNome || '').toLowerCase().includes(q) ||
        (card.solicitanteNome || '').toLowerCase().includes(q) ||
        (card.projetoNome || '').toLowerCase().includes(q);

      const matchOrigem = origemFilter === 'todos' || card.origem === origemFilter;
      const matchProj =
        projetoFilter === 'todos' ||
        card.rawItem?.projeto_id === projetoFilter ||
        card.projetoNome === projetoFilter;
      const matchPrio = prioridadeFilter === 'todos' || card.prioridade === prioridadeFilter;

      return matchSearch && matchOrigem && matchProj && matchPrio;
    });
  }, [kanbanCards, searchTerm, origemFilter, projetoFilter, prioridadeFilter]);

  // 3. Ordenação dos Cards
  const sortedFilteredCards = useMemo(() => {
    const list = [...filteredCards];

    list.sort((a, b) => {
      if (ordenacao === 'prazo_asc') {
        const timeA = getComparableTimestamp(a.dataLimite);
        const timeB = getComparableTimestamp(b.dataLimite);
        if (timeA !== timeB) return timeA - timeB;
        const prioWeight: Record<string, number> = { urgente: 4, alta: 3, normal: 2, baixa: 1 };
        const diffPrio = (prioWeight[b.prioridade] || 0) - (prioWeight[a.prioridade] || 0);
        if (diffPrio !== 0) return diffPrio;
        return (a.titulo || '').localeCompare(b.titulo || '');
      }

      if (ordenacao === 'prazo_desc') {
        const timeA = getComparableTimestamp(a.dataLimite);
        const timeB = getComparableTimestamp(b.dataLimite);
        if (timeA === Infinity && timeB !== Infinity) return 1;
        if (timeB === Infinity && timeA !== Infinity) return -1;
        if (timeA !== timeB) return timeB - timeA;
        return (a.titulo || '').localeCompare(b.titulo || '');
      }

      if (ordenacao === 'prioridade') {
        const prioWeight: Record<string, number> = { urgente: 4, alta: 3, normal: 2, baixa: 1 };
        const diffPrio = (prioWeight[b.prioridade] || 0) - (prioWeight[a.prioridade] || 0);
        if (diffPrio !== 0) return diffPrio;
        const timeA = getComparableTimestamp(a.dataLimite);
        const timeB = getComparableTimestamp(b.dataLimite);
        return timeA - timeB;
      }

      if (ordenacao === 'recentes') {
        const createdA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const createdB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        return createdB - createdA;
      }

      if (ordenacao === 'alfabetica') {
        return (a.titulo || '').localeCompare(b.titulo || '');
      }

      return 0;
    });

    return list;
  }, [filteredCards, ordenacao]);

  const totalCancelados = useMemo(() => {
    return kanbanCards.filter((c) => c.coluna === 'cancelado').length;
  }, [kanbanCards]);

  const totalAtivos = useMemo(() => {
    return kanbanCards.filter((c) => c.coluna !== 'cancelado').length;
  }, [kanbanCards]);

  // 4. Mover Card entre Colunas (Drag & Drop ou Botões)
  const handleMoverCardToCol = async (
    cardId: string,
    origem: KanbanCard['origem'],
    novaColuna: KanbanCard['coluna'],
    motivoCancelamento?: string | null
  ) => {
    if (!canEdit) {
      notifyLocal('danger', 'Apenas membros da equipe de Comunicação podem mover cartões no quadro.');
      return;
    }

    if (novaColuna === 'cancelado' && motivoCancelamento === undefined) {
      const card = kanbanCards.find((c) => c.id === cardId && c.origem === origem);
      setCardPendenteCancelamento({
        id: cardId,
        origem,
        titulo: card?.titulo || 'Cartão',
      });
      setMotivoCancelamentoInput('');
      return;
    }

    if (origem === 'conteudo') {
      const statusMap: Record<KanbanCard['coluna'], ConteudoItem['status']> = {
        a_fazer: 'nao_iniciado',
        em_producao: 'producao',
        em_revisao: 'analise',
        concluido: 'publicado',
        cancelado: 'cancelado',
      };
      await onUpdateConteudoStatus(cardId, statusMap[novaColuna], motivoCancelamento);
    } else if (origem === 'ticket') {
      const statusMap: Record<KanbanCard['coluna'], SolicitacaoComunicacaoItem['status']> = {
        a_fazer: 'aprovado',
        em_producao: 'em_producao',
        em_revisao: 'em_producao',
        concluido: 'concluido',
        cancelado: 'cancelado',
      };
      await onUpdateTicketStatus(cardId, statusMap[novaColuna], motivoCancelamento);
    } else {
      const statusMap: Record<KanbanCard['coluna'], TarefaAvulsaItem['status']> = {
        a_fazer: 'a_fazer',
        em_producao: 'em_andamento',
        em_revisao: 'revisao',
        concluido: 'concluido',
        cancelado: 'cancelado',
      };
      try {
        await onSaveTarefa({
          id: cardId,
          status: statusMap[novaColuna],
          motivo_cancelamento: motivoCancelamento ?? (novaColuna === 'cancelado' ? undefined : null),
        });
      } catch {
        // Erro já notificado via Toast
      }
    }
  };

  const handleMoverCard = async (card: KanbanCard, direcao: 'avancar' | 'recuar') => {
    if (!canEdit) return;

    if (card.coluna === 'cancelado') {
      if (direcao === 'recuar') {
        await handleMoverCardToCol(card.id, card.origem, 'a_fazer', null);
      }
      return;
    }

    const ordemColunas: ColunaAtivaId[] = ['a_fazer', 'em_producao', 'em_revisao', 'concluido'];
    const currentIndex = ordemColunas.indexOf(card.coluna);
    const targetIndex = direcao === 'avancar' ? currentIndex + 1 : currentIndex - 1;

    if (targetIndex < 0 || targetIndex >= ordemColunas.length) return;
    const novaColuna = ordemColunas[targetIndex];
    await handleMoverCardToCol(card.id, card.origem, novaColuna);
  };

  // 5. Checklist Handlers com rollback se falhar no Supabase
  const handleToggleChecklistItem = async (itemId: string) => {
    if (!selectedCardDetail || !onUpdateChecklist || !canEdit) return;
    const prevList = selectedCardDetail.checklist || [];
    const updated = prevList.map((i) => (i.id === itemId ? { ...i, concluido: !i.concluido } : i));

    setSelectedCardDetail((prev) => (prev ? { ...prev, checklist: updated } : null));
    try {
      await onUpdateChecklist(selectedCardDetail.id, selectedCardDetail.origem, updated);
    } catch {
      setSelectedCardDetail((prev) => (prev ? { ...prev, checklist: prevList } : null));
    }
  };

  const handleAddChecklistItem = async () => {
    if (!selectedCardDetail || !newChecklistText.trim() || !onUpdateChecklist || !canEdit) return;
    const prevList = selectedCardDetail.checklist || [];
    const draftText = newChecklistText.trim();
    const newItem: ChecklistItem = {
      id: `chk-${Date.now()}`,
      texto: draftText,
      concluido: false,
    };
    const updated = [...prevList, newItem];
    setNewChecklistText('');
    setSelectedCardDetail((prev) => (prev ? { ...prev, checklist: updated } : null));

    try {
      await onUpdateChecklist(selectedCardDetail.id, selectedCardDetail.origem, updated);
    } catch {
      setSelectedCardDetail((prev) => (prev ? { ...prev, checklist: prevList } : null));
      setNewChecklistText(draftText);
    }
  };

  const handleRemoveChecklistItem = async (itemId: string) => {
    if (!selectedCardDetail || !onUpdateChecklist || !canEdit) return;
    const prevList = selectedCardDetail.checklist || [];
    const updated = prevList.filter((i) => i.id !== itemId);

    setSelectedCardDetail((prev) => (prev ? { ...prev, checklist: updated } : null));
    try {
      await onUpdateChecklist(selectedCardDetail.id, selectedCardDetail.origem, updated);
    } catch {
      setSelectedCardDetail((prev) => (prev ? { ...prev, checklist: prevList } : null));
    }
  };

  // 6. Modal Criar / Editar Tarefa
  const handleOpenNovaTarefa = (colunaStatus: TarefaAvulsaItem['status'] = 'a_fazer') => {
    if (!canEdit) {
      notifyLocal('danger', 'Apenas membros da equipe de Comunicação podem criar tarefas no quadro.');
      return;
    }
    setEditingTarefa(null);
    setFormError(null);
    setFormTitulo('');
    setFormDescricao('');
    setFormColuna(colunaStatus);
    setFormPrioridade('normal');
    setFormProjetoId('');
    setFormResponsavelId(currentVoluntarioId || '');
    setFormDataLimite('');
    setShowModalTarefa(true);
  };

  const handleEditTarefa = (tarefa: TarefaAvulsaItem) => {
    if (!canEdit) return;
    setEditingTarefa(tarefa);
    setFormError(null);
    setFormTitulo(tarefa.titulo || '');
    setFormDescricao(tarefa.descricao || '');
    setFormColuna(tarefa.status || 'a_fazer');
    setFormPrioridade(tarefa.prioridade || 'normal');
    setFormProjetoId(tarefa.projeto_id || '');
    setFormResponsavelId(tarefa.responsavel_id || '');
    setFormDataLimite(tarefa.data_limite ? tarefa.data_limite.split('T')[0] : '');
    setShowModalTarefa(true);
  };

  const handleCloseModalTarefa = () => {
    setShowModalTarefa(false);
    setEditingTarefa(null);
    setFormError(null);
  };

  const handleSubmitTarefa = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit) return;
    setFormError(null);

    if (!formTitulo.trim()) {
      const msg = 'Informe o título da tarefa operacional.';
      setFormError(msg);
      notifyLocal('warning', msg);
      return;
    }

    setSaving(true);
    try {
      await onSaveTarefa({
        ...(editingTarefa ? { id: editingTarefa.id } : {}),
        titulo: formTitulo.trim(),
        descricao: formDescricao.trim() || null,
        status: formColuna,
        prioridade: formPrioridade,
        projeto_id: formProjetoId || null,
        responsavel_id: formResponsavelId || null,
        data_limite: formDataLimite || null,
        ...(formColuna !== 'cancelado' ? { motivo_cancelamento: null } : {}),
      });
      handleCloseModalTarefa();
    } catch (err: any) {
      setFormError(err?.message || 'Não foi possível salvar a tarefa.');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDeleteTarefa = async () => {
    if (!deletingTarefa || isDeleting || !canEdit) return;
    setIsDeleting(true);
    try {
      await onDeleteTarefa(deletingTarefa.id);
      setDeletingTarefa(null);
      setShowModalTarefa(false);
      setEditingTarefa(null);
    } catch {
      // Toast já disparado em onDeleteTarefa
    } finally {
      setIsDeleting(false);
    }
  };

  const renderPrioridadeBadge = (prio: string) => {
    switch (prio) {
      case 'urgente':
        return (
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/25">
            <Flame className="w-3 h-3 text-rose-600 shrink-0" />
            <span>Urgente</span>
          </span>
        );
      case 'alta':
        return (
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/25">
            <AlertTriangle className="w-3 h-3 text-amber-600 shrink-0" />
            <span>Alta</span>
          </span>
        );
      case 'baixa':
        return (
          <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-slate-500/10 text-slate-600 dark:text-slate-400 border border-slate-500/20">
            Baixa
          </span>
        );
      default:
        return (
          <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-blue-500/10 text-blue-700 dark:text-blue-300 border border-blue-500/20">
            Normal
          </span>
        );
    }
  };

  return (
    <div className="space-y-4">
      {/* Banner de Permissão */}
      <div className="p-3.5 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-elevated)] shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start sm:items-center gap-3">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
              canEdit
                ? 'bg-[var(--color-primary-soft)] text-[var(--color-primary)]'
                : 'bg-[var(--bg-secondary)] text-[var(--text-secondary)]'
            }`}
          >
            {canEdit ? <ShieldCheck className="w-5 h-5" /> : <Lock className="w-5 h-5" />}
          </div>
          <div className="text-xs sm:text-sm">
            {canEdit ? (
              <>
                <p className="font-bold text-[var(--text-primary)]">
                  {isComunicacao
                    ? 'Modo Operacional da Comunicação ativo'
                    : 'Modo Administrativo ativo para gestão do quadro'}
                </p>
                <p className="text-xs text-[var(--text-muted)]">
                  Arraste cartões ou use os botões de etapa para gerenciar produções, tickets aprovados e tarefas internas.
                </p>
              </>
            ) : (
              <>
                <p className="font-bold text-[var(--text-primary)]">
                  Visualização em Somente Leitura
                </p>
                <p className="text-xs text-[var(--text-muted)]">
                  Você pode acompanhar o progresso e detalhes das produções. Criação e movimentação de cartões são exclusivas da equipe de Comunicação.
                </p>
              </>
            )}
          </div>
        </div>

        {canEdit && (
          <Button
            size="sm"
            variant="primary"
            icon={<Plus className="w-4 h-4" />}
            onClick={() => handleOpenNovaTarefa('a_fazer')}
            className="w-full sm:w-auto justify-center shrink-0 font-bold min-h-[44px]"
          >
            Nova Tarefa
          </Button>
        )}
      </div>

      {/* Barra Superior Unificada: Alternador de Visões + Filtros */}
      <div className="p-3.5 sm:p-4 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-elevated)] shadow-[var(--shadow-card)] space-y-3 card-contrast">
        {/* Linha 1: Alternador de Visão (Carrossel tátil) */}
        <div className="flex items-center gap-2 overflow-x-auto touch-pan-x pb-0.5 custom-scrollbar">
          <button
            type="button"
            onClick={() => setVisaoAtiva('quadro')}
            className={`flex items-center gap-2 px-4 py-2 min-h-[44px] rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 border ${
              visaoAtiva === 'quadro'
                ? 'bg-[var(--color-primary)] text-white border-[var(--color-primary)] shadow-xs'
                : 'bg-[var(--bg-secondary)] text-[var(--text-secondary)] border-[var(--border-default)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Layers className="w-4 h-4 shrink-0" />
            <span>Quadro de Produção</span>
            <span
              className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                visaoAtiva === 'quadro'
                  ? 'bg-white/20 text-white'
                  : 'bg-[var(--bg-elevated)] text-[var(--text-muted)]'
              }`}
            >
              {totalAtivos}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setVisaoAtiva('cancelados')}
            className={`flex items-center gap-2 px-4 py-2 min-h-[44px] rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 border ${
              visaoAtiva === 'cancelados'
                ? 'bg-rose-600 text-white border-rose-600 shadow-xs'
                : 'bg-[var(--bg-secondary)] text-[var(--text-secondary)] border-[var(--border-default)] hover:text-rose-600 dark:hover:text-rose-400'
            }`}
          >
            <Ban className="w-4 h-4 shrink-0" />
            <span>Cancelados &amp; Não Realizados</span>
            <span
              className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                visaoAtiva === 'cancelados'
                  ? 'bg-white/20 text-white'
                  : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
              }`}
            >
              {totalCancelados}
            </span>
          </button>
        </div>

        {/* Linha 2: Busca e Filtros (Anti-Zoom iOS & Touch 44px) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 pt-2 border-t border-[var(--border-default)]">
          <div className="sm:col-span-2 lg:col-span-1">
            <Input
              type="text"
              placeholder="Buscar tarefa, voluntário..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              icon={<Search className="w-4 h-4" />}
              className="bg-[var(--bg-secondary)]"
            />
          </div>

          <select
            value={origemFilter}
            onChange={(e) => setOrigemFilter(e.target.value as any)}
            aria-label="Filtrar por origem"
            className="px-3 py-2.5 min-h-[44px] rounded-xl text-base sm:text-sm bg-[var(--bg-secondary)] border border-[var(--border-default)] text-[var(--text-primary)] font-semibold cursor-pointer focus:outline-none focus:border-[var(--color-primary)]"
          >
            <option value="todos">Todas as Origens</option>
            <option value="tarefa">Tarefas Avulsas</option>
            <option value="conteudo">Redes Sociais</option>
            <option value="ticket">Demandas &amp; Tickets</option>
          </select>

          <select
            value={projetoFilter}
            onChange={(e) => setProjetoFilter(e.target.value)}
            aria-label="Filtrar por projeto"
            className="px-3 py-2.5 min-h-[44px] rounded-xl text-base sm:text-sm bg-[var(--bg-secondary)] border border-[var(--border-default)] text-[var(--text-primary)] font-semibold cursor-pointer focus:outline-none focus:border-[var(--color-primary)]"
          >
            <option value="todos">Todos os Projetos</option>
            {projetos.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nome}
              </option>
            ))}
          </select>

          <select
            value={prioridadeFilter}
            onChange={(e) => setPrioridadeFilter(e.target.value)}
            aria-label="Filtrar por prioridade"
            className="px-3 py-2.5 min-h-[44px] rounded-xl text-base sm:text-sm bg-[var(--bg-secondary)] border border-[var(--border-default)] text-[var(--text-primary)] font-semibold cursor-pointer focus:outline-none focus:border-[var(--color-primary)]"
          >
            <option value="todos">Todas Prioridades</option>
            <option value="urgente">Urgente</option>
            <option value="alta">Alta</option>
            <option value="normal">Normal</option>
            <option value="baixa">Baixa</option>
          </select>

          <div className="flex items-center gap-2 px-3 min-h-[44px] rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)]">
            <ArrowUpDown className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
            <select
              value={ordenacao}
              onChange={(e) => setOrdenacao(e.target.value as any)}
              aria-label="Ordenar cartões"
              className="w-full py-2 bg-transparent text-base sm:text-sm text-[var(--text-primary)] font-semibold cursor-pointer focus:outline-none"
            >
              <option value="prazo_asc">Prazo: Mais próximo</option>
              <option value="prazo_desc">Prazo: Mais distante</option>
              <option value="prioridade">Prioridade: Urgentes</option>
              <option value="recentes">Mais recentes</option>
              <option value="alfabetica">Título (A-Z)</option>
            </select>
          </div>
        </div>
      </div>

      {/* Zona de Drop Rápido para Cancelar ao Arrastar (Desktop) */}
      {canEdit && draggedCardId && (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            e.dataTransfer.dropEffect = 'move';
            if (dragOverColumn !== 'cancelado') setDragOverColumn('cancelado');
          }}
          onDragLeave={(e) => {
            if (e.currentTarget.contains(e.relatedTarget as Node)) return;
            if (dragOverColumn === 'cancelado') setDragOverColumn(null);
          }}
          onDrop={async (e) => {
            e.preventDefault();
            setDragOverColumn(null);
            setDraggedCardId(null);
            try {
              const rawData = e.dataTransfer.getData('text/plain');
              if (!rawData) return;
              const { id, origem } = JSON.parse(rawData);
              await handleMoverCardToCol(id, origem, 'cancelado');
            } catch (err) {
              console.error('Erro no drag and drop:', err);
            }
          }}
          className={`p-3.5 rounded-2xl border-2 border-dashed transition-all flex items-center justify-center gap-2 text-xs font-bold animate-in fade-in duration-150 ${
            dragOverColumn === 'cancelado'
              ? 'border-rose-600 bg-rose-500/20 text-rose-900 dark:text-rose-100 ring-4 ring-rose-500/20 scale-[1.01]'
              : 'border-rose-400 dark:border-rose-800 bg-rose-500/10 text-rose-700 dark:text-rose-300'
          }`}
        >
          <Ban className="w-4 h-4 shrink-0 text-rose-600" />
          <span>Solte o cartão aqui para Cancelar ou registrar como Não Realizado</span>
        </div>
      )}

      {loading && kanbanCards.length === 0 ? (
        <div className="p-10 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-elevated)] text-center text-sm text-[var(--text-muted)]">
          Carregando cartões do Quadro de Tarefas...
        </div>
      ) : null}

      {/* ========================================================================= */}
      {/* VISÃO 1: QUADRO ATIVO (TABS NO MOBILE/TABLET + 4 COLUNAS EM DESKTOP) */}
      {/* ========================================================================= */}
      {visaoAtiva === 'quadro' && (
        <div className="space-y-3">
          {/* Seletor tátil de colunas em telas menores que xl */}
          <div className="flex xl:hidden items-center gap-2 overflow-x-auto touch-pan-x pb-1 custom-scrollbar">
            {COLUNAS_ATIVAS.map((col) => {
              const count = sortedFilteredCards.filter((c) => c.coluna === col.id).length;
              const isSelected = mobileColumn === col.id;
              return (
                <button
                  key={col.id}
                  type="button"
                  onClick={() => setMobileColumn(col.id)}
                  className={`px-3.5 py-2 min-h-[44px] rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap flex items-center gap-2 border shrink-0 ${
                    isSelected
                      ? 'bg-[var(--color-primary)] text-white border-[var(--color-primary)] shadow-xs'
                      : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] border-[var(--border-default)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <span>{col.titulo}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                      isSelected
                        ? 'bg-white/20 text-white'
                        : 'bg-[var(--bg-secondary)] text-[var(--text-muted)]'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-4 gap-4 w-full xl:h-[calc(100vh-310px)] xl:min-h-[540px] xl:max-h-[820px]">
            {COLUNAS_ATIVAS.map((coluna) => {
              const cardsDaColuna = sortedFilteredCards.filter((c) => c.coluna === coluna.id);
              const isOver = dragOverColumn === coluna.id;
              const isVisibleOnMobile = mobileColumn === coluna.id;

              return (
                <div
                  key={coluna.id}
                  onDragOver={(e) => {
                    if (!canEdit) return;
                    e.preventDefault();
                    e.dataTransfer.dropEffect = 'move';
                    if (dragOverColumn !== coluna.id) {
                      setDragOverColumn(coluna.id);
                    }
                  }}
                  onDragLeave={(e) => {
                    if (e.currentTarget.contains(e.relatedTarget as Node)) return;
                    if (dragOverColumn === coluna.id) {
                      setDragOverColumn(null);
                    }
                  }}
                  onDrop={async (e) => {
                    if (!canEdit) return;
                    e.preventDefault();
                    setDragOverColumn(null);
                    setDraggedCardId(null);
                    try {
                      const rawData = e.dataTransfer.getData('text/plain');
                      if (!rawData) return;
                      const { id, origem, coluna: fromCol } = JSON.parse(rawData);
                      if (fromCol === coluna.id) return;
                      await handleMoverCardToCol(id, origem, coluna.id);
                    } catch (err) {
                      console.error('Erro no drag and drop:', err);
                    }
                  }}
                  className={`${
                    isVisibleOnMobile ? 'flex' : 'hidden xl:flex'
                  } flex-col xl:h-full rounded-2xl border transition-all duration-200 overflow-hidden shadow-xs border-t-4 ${
                    coluna.corBarra
                  } ${
                    isOver
                      ? 'border-dashed border-[var(--color-primary)] bg-[var(--color-primary-soft)]/20 ring-4 ring-[var(--color-primary)]/15'
                      : 'border-[var(--border-default)] bg-[var(--bg-secondary)]/70'
                  }`}
                >
                  {/* Cabeçalho da Coluna */}
                  <div className="shrink-0 flex items-center justify-between p-3.5 pb-2.5 border-b border-[var(--border-default)] bg-[var(--bg-elevated)]">
                    <div className="flex items-center gap-2 min-w-0">
                      <h3 className="text-xs sm:text-sm font-bold text-[var(--text-primary)] uppercase tracking-wider truncate">
                        {coluna.titulo}
                      </h3>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold border shrink-0 ${coluna.badgeBg}`}
                      >
                        {cardsDaColuna.length}
                      </span>
                    </div>

                    {canEdit && (
                      <button
                        type="button"
                        title="Adicionar tarefa nesta coluna"
                        aria-label={`Adicionar tarefa em ${coluna.titulo}`}
                        onClick={() => {
                          const statusMap: Record<ColunaAtivaId, TarefaAvulsaItem['status']> = {
                            a_fazer: 'a_fazer',
                            em_producao: 'em_andamento',
                            em_revisao: 'revisao',
                            concluido: 'concluido',
                          };
                          handleOpenNovaTarefa(statusMap[coluna.id]);
                        }}
                        className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-secondary)] transition-all cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  {/* Lista de Cartões */}
                  <div className="flex-1 xl:overflow-y-auto custom-scrollbar p-3 space-y-2.5">
                    {cardsDaColuna.length === 0 ? (
                      <div className="min-h-[150px] flex flex-col items-center justify-center text-center p-4 border-2 border-dashed border-[var(--border-default)] rounded-xl bg-[var(--bg-elevated)]/60">
                        <Layers className="w-5 h-5 text-[var(--text-muted)] mb-1 opacity-60" />
                        <span className="text-xs font-bold text-[var(--text-secondary)]">
                          Nenhum item nesta etapa
                        </span>
                        <span className="text-[11px] text-[var(--text-muted)] mt-0.5">
                          {canEdit
                            ? 'Arraste um cartão ou crie abaixo'
                            : 'Sem demandas registradas nesta coluna'}
                        </span>
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => {
                              const statusMap: Record<ColunaAtivaId, TarefaAvulsaItem['status']> = {
                                a_fazer: 'a_fazer',
                                em_producao: 'em_andamento',
                                em_revisao: 'revisao',
                                concluido: 'concluido',
                              };
                              handleOpenNovaTarefa(statusMap[coluna.id]);
                            }}
                            className="mt-2 min-h-[40px] px-3 text-xs font-bold text-[var(--color-primary)] hover:underline cursor-pointer"
                          >
                            + Criar cartão
                          </button>
                        )}
                      </div>
                    ) : (
                      cardsDaColuna.map((card) => {
                        const isTask = card.origem === 'tarefa';
                        const isContent = card.origem === 'conteudo';
                        const isTicket = card.origem === 'ticket';
                        const isDragging = draggedCardId === card.id;

                        const chkTotal = card.checklist?.length || 0;
                        const chkDone = card.checklist?.filter((i) => i.concluido).length || 0;
                        const chkAllDone = chkTotal > 0 && chkDone === chkTotal;

                        return (
                          <div
                            key={`${card.origem}-${card.id}`}
                            draggable={canEdit}
                            onDragStart={(e) => {
                              if (!canEdit) return;
                              setDraggedCardId(card.id);
                              e.dataTransfer.setData(
                                'text/plain',
                                JSON.stringify({ id: card.id, origem: card.origem, coluna: card.coluna })
                              );
                              e.dataTransfer.effectAllowed = 'move';
                            }}
                            onDragEnd={() => {
                              setDraggedCardId(null);
                              setDragOverColumn(null);
                            }}
                            className={`p-3.5 space-y-2.5 rounded-xl border transition-all shadow-xs group bg-[var(--bg-elevated)] border-[var(--border-default)] hover:border-[var(--color-primary)]/50 hover:shadow-md ${
                              canEdit ? 'xl:cursor-grab xl:active:cursor-grabbing' : ''
                            } ${
                              isDragging ? 'opacity-40 scale-95 border-blue-500 ring-2 ring-blue-500/20' : ''
                            }`}
                          >
                            {/* Topo do Card: Origem, Prioridade e Handle */}
                            <div className="flex items-center justify-between gap-1.5 flex-wrap">
                              <span
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold border ${
                                  isContent
                                    ? 'bg-orange-500/15 text-orange-800 dark:text-orange-200 border-orange-500/30'
                                    : isTicket
                                    ? 'bg-blue-500/15 text-blue-800 dark:text-blue-200 border-blue-500/30'
                                    : 'bg-teal-500/15 text-teal-800 dark:text-teal-200 border-teal-500/30'
                                }`}
                              >
                                {isContent && <Share2 className="w-2.5 h-2.5 shrink-0" />}
                                {isTicket && <Ticket className="w-2.5 h-2.5 shrink-0" />}
                                {isTask && <CheckSquare className="w-2.5 h-2.5 shrink-0" />}
                                <span className="truncate max-w-[125px]">{card.tipoRotulo}</span>
                              </span>

                              <div className="flex items-center gap-1">
                                {renderPrioridadeBadge(card.prioridade)}
                                {canEdit && (
                                  <GripVertical className="hidden xl:block w-3.5 h-3.5 text-[var(--text-muted)]" />
                                )}
                              </div>
                            </div>

                            {/* Título do Cartão */}
                            <button
                              type="button"
                              onClick={() => setSelectedCardDetail(card)}
                              className="w-full text-left font-bold text-sm text-[var(--text-primary)] hover:text-[var(--color-primary)] cursor-pointer line-clamp-2 leading-snug transition-colors"
                            >
                              {card.titulo}
                            </button>

                            {/* Progresso de Checklist */}
                            {chkTotal > 0 && (
                              <div className="pt-0.5">
                                <div className="flex items-center justify-between text-[10px] font-bold text-[var(--text-secondary)] mb-1">
                                  <span className="flex items-center gap-1">
                                    <CheckSquare
                                      className={`w-3 h-3 ${chkAllDone ? 'text-emerald-600' : 'text-[var(--text-muted)]'}`}
                                    />
                                    <span>
                                      {chkDone}/{chkTotal} checklist
                                    </span>
                                  </span>
                                  <span className={chkAllDone ? 'text-emerald-700 dark:text-emerald-300 font-extrabold' : ''}>
                                    {Math.round((chkDone / chkTotal) * 100)}%
                                  </span>
                                </div>
                                <div className="w-full h-1.5 rounded-full bg-[var(--bg-secondary)] overflow-hidden">
                                  <div
                                    className={`h-full rounded-full transition-all duration-300 ${
                                      chkAllDone ? 'bg-emerald-600' : 'bg-[var(--color-primary)]'
                                    }`}
                                    style={{ width: `${Math.round((chkDone / chkTotal) * 100)}%` }}
                                  />
                                </div>
                              </div>
                            )}

                            {/* Projeto e Responsável */}
                            <div className="flex items-center justify-between text-[11px] gap-2 pt-1.5 border-t border-[var(--border-default)]">
                              {card.projetoNome ? (
                                <div className="flex items-center gap-1.5 truncate">
                                  <span
                                    className="w-2.5 h-2.5 rounded-full shrink-0 border border-black/10"
                                    style={{ backgroundColor: card.projetoCor || '#F2632D' }}
                                  />
                                  <span className="text-[var(--text-primary)] font-semibold truncate max-w-[115px]">
                                    {card.projetoNome}
                                  </span>
                                </div>
                              ) : (
                                <span className="text-[var(--text-muted)] text-[10px] font-medium">
                                  Institucional
                                </span>
                              )}

                              {card.responsavelNome ? (
                                <div className="flex items-center gap-1 text-[var(--text-secondary)] truncate font-medium">
                                  <User className="w-3 h-3 text-[var(--text-muted)] shrink-0" />
                                  <span className="truncate max-w-[95px]">{card.responsavelNome}</span>
                                </div>
                              ) : card.solicitanteNome ? (
                                <div className="flex items-center gap-1 text-[var(--text-secondary)] truncate font-medium">
                                  <span className="text-[var(--text-muted)] text-[10px]">Por:</span>
                                  <span className="truncate max-w-[95px]">{card.solicitanteNome}</span>
                                </div>
                              ) : null}
                            </div>

                            {/* Rodapé: Prazo e Ações Táteis */}
                            <div className="flex items-center justify-between gap-2 pt-1 border-t border-[var(--border-default)]/70">
                              {card.dataLimite ? (
                                <div
                                  className={`flex items-center gap-1 font-mono-data text-[10px] ${
                                    isPrazoVencido(card.dataLimite, card.coluna)
                                      ? 'text-rose-700 dark:text-rose-300 font-bold bg-rose-500/15 px-1.5 py-0.5 rounded border border-rose-500/30'
                                      : 'text-[var(--text-muted)] font-medium'
                                  }`}
                                >
                                  {isPrazoVencido(card.dataLimite, card.coluna) ? (
                                    <AlertTriangle className="w-3 h-3 text-rose-600 shrink-0" />
                                  ) : (
                                    <Clock className="w-3 h-3 text-[var(--text-muted)] shrink-0" />
                                  )}
                                  <span>{formatDisplayDate(card.dataLimite)}</span>
                                  {isPrazoVencido(card.dataLimite, card.coluna) && (
                                    <span className="uppercase text-[8px] font-extrabold">Vencido</span>
                                  )}
                                </div>
                              ) : (
                                <span />
                              )}

                              {canEdit && (
                                <div className="flex items-center gap-1">
                                  {coluna.id !== 'a_fazer' && (
                                    <button
                                      type="button"
                                      title="Mover para etapa anterior"
                                      aria-label={`Recuar etapa de ${card.titulo}`}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleMoverCard(card, 'recuar');
                                      }}
                                      className="min-w-[40px] min-h-[40px] xl:min-w-[34px] xl:min-h-[34px] flex items-center justify-center rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-secondary)] transition-all cursor-pointer"
                                    >
                                      <ArrowLeft className="w-3.5 h-3.5" />
                                    </button>
                                  )}

                                  <button
                                    type="button"
                                    title="Cancelar ou registrar como não realizado"
                                    aria-label={`Cancelar ${card.titulo}`}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setCardPendenteCancelamento({
                                        id: card.id,
                                        origem: card.origem,
                                        titulo: card.titulo,
                                      });
                                      setMotivoCancelamentoInput('');
                                    }}
                                    className="min-w-[40px] min-h-[40px] xl:min-w-[34px] xl:min-h-[34px] flex items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-rose-600 hover:bg-rose-500/10 transition-all cursor-pointer"
                                  >
                                    <Ban className="w-3.5 h-3.5" />
                                  </button>

                                  {coluna.id !== 'concluido' && (
                                    <button
                                      type="button"
                                      title="Avançar para próxima etapa"
                                      aria-label={`Avançar etapa de ${card.titulo}`}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleMoverCard(card, 'avancar');
                                      }}
                                      className="min-w-[40px] min-h-[40px] xl:min-w-[34px] xl:min-h-[34px] flex items-center justify-center rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-secondary)] transition-all cursor-pointer"
                                    >
                                      <ArrowRight className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* VISÃO 2: CANCELADOS & NÃO REALIZADOS */}
      {/* ========================================================================= */}
      {visaoAtiva === 'cancelados' && (
        <div className="space-y-4">
          <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-rose-500/15 text-rose-600 dark:text-rose-400 shrink-0">
                <Ban className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-sm sm:text-base font-bold text-rose-950 dark:text-rose-100">
                    Cancelados &amp; Não Realizados
                  </h3>
                  <span className="px-2 py-0.5 rounded-full text-xs font-extrabold bg-rose-500/20 text-rose-800 dark:text-rose-200 border border-rose-500/30">
                    {totalCancelados} itens
                  </span>
                </div>
                <p className="text-xs text-rose-800/80 dark:text-rose-200/80 mt-0.5 font-medium">
                  Demandas, publicações e tarefas suspensas, com justificativa arquivada para histórico.
                </p>
              </div>
            </div>

            <Button
              size="sm"
              variant="secondary"
              onClick={() => setVisaoAtiva('quadro')}
              icon={<ArrowLeft className="w-4 h-4" />}
              className="min-h-[44px] w-full sm:w-auto justify-center shrink-0"
            >
              Voltar ao Quadro
            </Button>
          </div>

          {(() => {
            const cardsCancelados = sortedFilteredCards.filter((c) => c.coluna === 'cancelado');

            if (cardsCancelados.length === 0) {
              return (
                <div className="h-60 flex flex-col items-center justify-center text-center p-6 border-2 border-dashed border-[var(--border-default)] rounded-2xl bg-[var(--bg-elevated)]">
                  <Ban className="w-8 h-8 text-[var(--text-muted)] mb-2 opacity-60" />
                  <h4 className="text-sm font-bold text-[var(--text-primary)]">
                    Nenhum item cancelado ou não realizado
                  </h4>
                  <p className="text-xs text-[var(--text-muted)] mt-1 max-w-sm">
                    {searchTerm || origemFilter !== 'todos' || projetoFilter !== 'todos' || prioridadeFilter !== 'todos'
                      ? 'Nenhum item cancelado corresponde aos filtros selecionados.'
                      : 'Todas as tarefas, produções e demandas estão ativas no fluxo de produção.'}
                  </p>
                </div>
              );
            }

            return (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {cardsCancelados.map((card) => (
                  <div
                    key={`${card.origem}-${card.id}`}
                    className="border border-rose-500/30 bg-[var(--bg-elevated)] rounded-2xl p-4 shadow-sm space-y-3 border-t-4 border-t-rose-600 transition-all flex flex-col justify-between"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-1.5 flex-wrap">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-rose-500/10 text-rose-800 dark:text-rose-200 border border-rose-500/20">
                          <Ban className="w-3 h-3 shrink-0" />
                          <span>{card.tipoRotulo}</span>
                        </span>
                        {renderPrioridadeBadge(card.prioridade)}
                      </div>

                      <button
                        type="button"
                        onClick={() => setSelectedCardDetail(card)}
                        className="w-full text-left font-bold text-sm text-[var(--text-primary)] hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer line-clamp-2 leading-snug"
                      >
                        {card.titulo}
                      </button>

                      <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/25 text-xs text-rose-900 dark:text-rose-100 space-y-1">
                        <div className="flex items-center gap-1.5 font-bold text-[11px] uppercase tracking-wider text-rose-700 dark:text-rose-300">
                          <AlertOctagon className="w-3.5 h-3.5 shrink-0" />
                          <span>Motivo Registrado</span>
                        </div>
                        <p className="italic font-medium leading-relaxed">
                          {card.motivoCancelamento
                            ? `"${card.motivoCancelamento}"`
                            : 'Nenhum motivo detalhado informado no cancelamento.'}
                        </p>
                      </div>

                      <div className="flex items-center justify-between text-[11px] gap-2 pt-1.5 border-t border-[var(--border-default)]">
                        {card.projetoNome ? (
                          <div className="flex items-center gap-1.5 truncate">
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0 border border-black/10"
                              style={{ backgroundColor: card.projetoCor || '#F2632D' }}
                            />
                            <span className="text-[var(--text-primary)] font-semibold truncate max-w-[120px]">
                              {card.projetoNome}
                            </span>
                          </div>
                        ) : (
                          <span className="text-[var(--text-muted)] text-[10px] font-medium">
                            Institucional
                          </span>
                        )}

                        {card.responsavelNome ? (
                          <div className="flex items-center gap-1 text-[var(--text-secondary)] truncate font-medium">
                            <User className="w-3 h-3 text-[var(--text-muted)] shrink-0" />
                            <span className="truncate max-w-[100px]">{card.responsavelNome}</span>
                          </div>
                        ) : card.solicitanteNome ? (
                          <div className="flex items-center gap-1 text-[var(--text-secondary)] truncate font-medium">
                            <span className="text-[var(--text-muted)] text-[10px]">Por:</span>
                            <span className="truncate max-w-[100px]">{card.solicitanteNome}</span>
                          </div>
                        ) : null}
                      </div>
                    </div>

                    <div className="pt-2 border-t border-[var(--border-default)] space-y-2">
                      {canEdit && (
                        <Button
                          size="sm"
                          variant="secondary"
                          className="w-full min-h-[44px] text-emerald-800 dark:text-emerald-200 bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 font-bold"
                          icon={<RotateCcw className="w-4 h-4 text-emerald-700 dark:text-emerald-300" />}
                          onClick={() => handleMoverCardToCol(card.id, card.origem, 'a_fazer', null)}
                        >
                          Reativar para A Fazer
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="ghost"
                        className="w-full min-h-[44px] text-xs font-semibold"
                        onClick={() => setSelectedCardDetail(card)}
                      >
                        Ver Detalhes do Card
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            );
          })()}
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: CRIAR / EDITAR TAREFA OPERACIONAL AVULSA */}
      {/* ========================================================================= */}
      <Modal
        isOpen={showModalTarefa}
        onClose={handleCloseModalTarefa}
        title={editingTarefa ? 'Editar Tarefa Operacional' : 'Nova Tarefa Operacional'}
        subtitle="Organize atividades internas e fluxos operacionais da Comunicação"
        icon={<CheckSquare className="w-5 h-5" />}
        maxWidth="lg"
        footer={
          <div className="flex flex-wrap items-center justify-between gap-2 w-full">
            {editingTarefa ? (
              <Button
                type="button"
                variant="danger"
                size="sm"
                icon={<Trash2 className="w-4 h-4" />}
                onClick={() => setDeletingTarefa(editingTarefa)}
                className="min-h-[44px]"
              >
                Excluir
              </Button>
            ) : (
              <div />
            )}

            <div className="flex items-center gap-2 ml-auto">
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={handleCloseModalTarefa}
                className="min-h-[44px]"
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                form="kanban-tarefa-form"
                size="sm"
                variant="primary"
                disabled={saving}
                className="min-h-[44px]"
              >
                {saving ? 'Salvando...' : editingTarefa ? 'Atualizar Tarefa' : 'Criar Tarefa'}
              </Button>
            </div>
          </div>
        }
      >
        {formError && (
          <div className="p-3 rounded-xl bg-[var(--color-danger-soft)] border border-[var(--color-danger)]/25 text-xs text-[var(--color-danger)] font-medium flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{formError}</span>
          </div>
        )}

        <form id="kanban-tarefa-form" onSubmit={handleSubmitTarefa} className="space-y-4">
          <div>
            <label className="text-xs font-semibold text-[var(--text-secondary)] block mb-1.5">
              Título da Tarefa *
            </label>
            <input
              type="text"
              required
              placeholder="Ex: Enviar briefing para gráfica / Revisar roteiro do evento"
              value={formTitulo}
              onChange={(e) => setFormTitulo(e.target.value)}
              className="w-full px-3.5 py-2.5 min-h-[44px] rounded-xl text-base sm:text-sm bg-[var(--bg-secondary)] border border-[var(--border-default)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--color-primary)] font-medium"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-[var(--text-secondary)] block mb-1.5">
                Coluna / Etapa
              </label>
              <select
                value={formColuna}
                onChange={(e) => setFormColuna(e.target.value as TarefaAvulsaItem['status'])}
                className="w-full px-3.5 py-2.5 min-h-[44px] rounded-xl text-base sm:text-sm bg-[var(--bg-secondary)] border border-[var(--border-default)] text-[var(--text-primary)] font-medium cursor-pointer focus:outline-none focus:border-[var(--color-primary)]"
              >
                <option value="a_fazer">A Fazer</option>
                <option value="em_andamento">Em Produção</option>
                <option value="revisao">Em Revisão</option>
                <option value="concluido">Concluído</option>
                <option value="cancelado">Cancelado / Não Realizado</option>
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-[var(--text-secondary)] block mb-1.5">
                Prioridade
              </label>
              <select
                value={formPrioridade}
                onChange={(e) => setFormPrioridade(e.target.value as TarefaAvulsaItem['prioridade'])}
                className="w-full px-3.5 py-2.5 min-h-[44px] rounded-xl text-base sm:text-sm bg-[var(--bg-secondary)] border border-[var(--border-default)] text-[var(--text-primary)] font-medium cursor-pointer focus:outline-none focus:border-[var(--color-primary)]"
              >
                <option value="baixa">Baixa</option>
                <option value="normal">Normal</option>
                <option value="alta">Alta</option>
                <option value="urgente">Urgente</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-[var(--text-secondary)] block mb-1.5">
                Projeto Social (Opcional)
              </label>
              <select
                value={formProjetoId}
                onChange={(e) => setFormProjetoId(e.target.value)}
                className="w-full px-3.5 py-2.5 min-h-[44px] rounded-xl text-base sm:text-sm bg-[var(--bg-secondary)] border border-[var(--border-default)] text-[var(--text-primary)] font-medium cursor-pointer focus:outline-none focus:border-[var(--color-primary)]"
              >
                <option value="">Institucional Geral</option>
                {projetos.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nome}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-[var(--text-secondary)] block mb-1.5">
                Responsável na Equipe
              </label>
              <select
                value={formResponsavelId}
                onChange={(e) => setFormResponsavelId(e.target.value)}
                className="w-full px-3.5 py-2.5 min-h-[44px] rounded-xl text-base sm:text-sm bg-[var(--bg-secondary)] border border-[var(--border-default)] text-[var(--text-primary)] font-medium cursor-pointer focus:outline-none focus:border-[var(--color-primary)]"
              >
                <option value="">Não atribuído</option>
                {comVoluntarios.length > 0 && (
                  <optgroup label="Equipe de Comunicação">
                    {comVoluntarios.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.nome_completo}
                        {v.funcao ? ` — ${v.funcao}` : ''}
                        {v.status !== 'ativo' ? ' [Inativo]' : ''}
                      </option>
                    ))}
                  </optgroup>
                )}
                {outrosVoluntarios.length > 0 && (
                  <optgroup label="Outros Voluntários">
                    {outrosVoluntarios.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.nome_completo}
                        {v.area_atuacao ? ` (${v.area_atuacao})` : ''}
                        {v.status !== 'ativo' ? ' [Inativo]' : ''}
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-[var(--text-secondary)] block mb-1.5">
              Data Limite
            </label>
            <input
              type="date"
              value={formDataLimite}
              onChange={(e) => setFormDataLimite(e.target.value)}
              className="w-full px-3.5 py-2.5 min-h-[44px] rounded-xl text-base sm:text-sm bg-[var(--bg-secondary)] border border-[var(--border-default)] text-[var(--text-primary)] font-medium focus:outline-none focus:border-[var(--color-primary)]"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-[var(--text-secondary)] block mb-1.5">
              Descrição e Anotações
            </label>
            <textarea
              rows={3}
              placeholder="Informações adicionais, contatos de fornecedores, especificações..."
              value={formDescricao}
              onChange={(e) => setFormDescricao(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl text-base sm:text-sm bg-[var(--bg-secondary)] border border-[var(--border-default)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] font-medium resize-y focus:outline-none focus:border-[var(--color-primary)]"
            />
          </div>
        </form>
      </Modal>

      {/* ========================================================================= */}
      {/* MODAL: DETALHES DO CARD & CHECKLIST INTERATIVO */}
      {/* ========================================================================= */}
      <Modal
        isOpen={Boolean(selectedCardDetail)}
        onClose={() => setSelectedCardDetail(null)}
        title={selectedCardDetail?.titulo || 'Detalhes do Cartão'}
        subtitle={selectedCardDetail?.tipoRotulo}
        icon={<Layers className="w-5 h-5" />}
        maxWidth="lg"
        footer={
          selectedCardDetail ? (
            <div className="flex flex-wrap items-center justify-between gap-2 w-full">
              <div className="flex flex-wrap items-center gap-2">
                {selectedCardDetail.origem === 'tarefa' && canEdit && (
                  <Button
                    size="sm"
                    variant="secondary"
                    icon={<Edit2 className="w-4 h-4" />}
                    className="min-h-[44px]"
                    onClick={() => {
                      const t = selectedCardDetail.rawItem as TarefaAvulsaItem;
                      setSelectedCardDetail(null);
                      handleEditTarefa(t);
                    }}
                  >
                    Editar Dados
                  </Button>
                )}

                {selectedCardDetail.origem === 'conteudo' && onNavigateToTab && (
                  <Button
                    size="sm"
                    variant="secondary"
                    icon={<ExternalLink className="w-4 h-4" />}
                    className="min-h-[44px]"
                    onClick={() => {
                      setSelectedCardDetail(null);
                      onNavigateToTab('calendario');
                    }}
                  >
                    Ver no Calendário
                  </Button>
                )}

                {selectedCardDetail.origem === 'ticket' && onNavigateToTab && (
                  <Button
                    size="sm"
                    variant="secondary"
                    icon={<ExternalLink className="w-4 h-4" />}
                    className="min-h-[44px]"
                    onClick={() => {
                      setSelectedCardDetail(null);
                      onNavigateToTab('tickets');
                    }}
                  >
                    Ver Solicitação
                  </Button>
                )}

                {selectedCardDetail.coluna === 'cancelado' && canEdit && (
                  <Button
                    size="sm"
                    variant="secondary"
                    icon={<RotateCcw className="w-4 h-4 text-emerald-600" />}
                    className="min-h-[44px]"
                    onClick={async () => {
                      const id = selectedCardDetail.id;
                      const origem = selectedCardDetail.origem;
                      setSelectedCardDetail(null);
                      await handleMoverCardToCol(id, origem, 'a_fazer', null);
                    }}
                  >
                    Reativar
                  </Button>
                )}

                {selectedCardDetail.coluna !== 'cancelado' && canEdit && (
                  <Button
                    size="sm"
                    variant="danger"
                    icon={<Ban className="w-4 h-4" />}
                    className="min-h-[44px]"
                    onClick={() => {
                      const id = selectedCardDetail.id;
                      const origem = selectedCardDetail.origem;
                      const titulo = selectedCardDetail.titulo;
                      setSelectedCardDetail(null);
                      setCardPendenteCancelamento({ id, origem, titulo });
                      setMotivoCancelamentoInput('');
                    }}
                  >
                    Cancelar
                  </Button>
                )}
              </div>

              <Button
                size="sm"
                variant="ghost"
                onClick={() => setSelectedCardDetail(null)}
                className="min-h-[44px] ml-auto"
              >
                Fechar
              </Button>
            </div>
          ) : null
        }
      >
        {selectedCardDetail && (
          <div className="space-y-4 text-xs">
            <div className="p-3.5 rounded-xl bg-[var(--bg-secondary)]/70 border border-[var(--border-default)] space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[var(--text-muted)]">Etapa Atual:</span>
                <span className="font-bold text-[var(--text-primary)] capitalize">
                  {selectedCardDetail.coluna.replace('_', ' ')}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[var(--text-muted)]">Prioridade:</span>
                <div>{renderPrioridadeBadge(selectedCardDetail.prioridade)}</div>
              </div>
              {selectedCardDetail.projetoNome && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[var(--text-muted)]">Projeto:</span>
                  <span className="font-semibold text-[var(--text-primary)]">
                    {selectedCardDetail.projetoNome}
                  </span>
                </div>
              )}
              {selectedCardDetail.responsavelNome && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[var(--text-muted)]">Responsável:</span>
                  <span className="font-semibold text-[var(--text-primary)]">
                    {selectedCardDetail.responsavelNome}
                  </span>
                </div>
              )}
              {selectedCardDetail.solicitanteNome && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[var(--text-muted)]">Solicitante:</span>
                  <span className="font-semibold text-[var(--text-primary)]">
                    {selectedCardDetail.solicitanteNome}
                  </span>
                </div>
              )}
              {selectedCardDetail.dataLimite && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[var(--text-muted)]">Data Limite:</span>
                  <span className="font-bold font-mono-data text-[var(--text-primary)]">
                    {formatDisplayDate(selectedCardDetail.dataLimite)}
                  </span>
                </div>
              )}
            </div>

            {selectedCardDetail.coluna === 'cancelado' && (
              <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/25 space-y-1.5 text-xs text-rose-800 dark:text-rose-200">
                <div className="flex items-center gap-1.5 font-bold text-rose-700 dark:text-rose-300">
                  <Ban className="w-4 h-4 shrink-0" />
                  <span>Item Cancelado / Não Realizado</span>
                </div>
                {selectedCardDetail.motivoCancelamento ? (
                  <p className="italic font-medium leading-relaxed pl-5">
                    &ldquo;{selectedCardDetail.motivoCancelamento}&rdquo;
                  </p>
                ) : (
                  <p className="text-[11px] opacity-80 pl-5">
                    Nenhum motivo específico registrado no momento do cancelamento.
                  </p>
                )}
              </div>
            )}

            {selectedCardDetail.descricao && (
              <div>
                <span className="font-semibold text-[var(--text-secondary)] block mb-1.5">
                  Descrição / Detalhes:
                </span>
                <p className="p-3 rounded-xl bg-[var(--bg-secondary)] text-[var(--text-primary)] leading-relaxed whitespace-pre-wrap">
                  {selectedCardDetail.descricao}
                </p>
              </div>
            )}

            {selectedCardDetail.origem === 'ticket' &&
              (selectedCardDetail.rawItem?.links_referencia ||
                selectedCardDetail.rawItem?.observacoes_referencia) && (
                <div className="p-3 rounded-xl bg-[var(--bg-secondary)]/80 border border-[var(--border-default)] space-y-2">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="font-bold text-xs text-[var(--color-primary)] flex items-center gap-1.5">
                      <Bookmark className="w-3.5 h-3.5" />
                      <span>Referência &amp; Inspiração Visual</span>
                    </span>
                    {selectedCardDetail.rawItem?.links_referencia && (
                      <a
                        href={normalizeExternalUrl(selectedCardDetail.rawItem.links_referencia) || '#'}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-bold text-[var(--color-primary)] hover:underline py-1"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Abrir Link</span>
                      </a>
                    )}
                  </div>
                  {selectedCardDetail.rawItem?.observacoes_referencia && (
                    <div className="p-2.5 rounded-lg bg-[var(--bg-elevated)] border-l-3 border-[var(--color-primary)] text-xs text-[var(--text-secondary)]">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--color-primary)] block mb-0.5">
                        O que o solicitante destacou:
                      </span>
                      <p className="italic leading-relaxed whitespace-pre-wrap text-[var(--text-primary)] font-medium">
                        &ldquo;{selectedCardDetail.rawItem.observacoes_referencia}&rdquo;
                      </p>
                    </div>
                  )}
                </div>
              )}

            {/* CHECKLIST DE ATIVIDADES DO ITEM */}
            <div className="space-y-2.5 pt-2 border-t border-[var(--border-default)]">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 font-bold text-[var(--text-primary)]">
                  <CheckSquare className="w-4 h-4 text-[var(--color-primary)]" />
                  <span>Checklist de Atividades</span>
                  {!canEdit && <Lock className="w-3.5 h-3.5 text-[var(--text-muted)]" />}
                </div>
                {(selectedCardDetail.checklist?.length || 0) > 0 && (
                  <span className="text-[11px] font-semibold text-[var(--text-secondary)]">
                    {selectedCardDetail.checklist?.filter((i) => i.concluido).length} de{' '}
                    {selectedCardDetail.checklist?.length} concluídos
                  </span>
                )}
              </div>

              {(selectedCardDetail.checklist?.length || 0) > 0 && (
                <div className="w-full h-2 rounded-full bg-[var(--bg-secondary)] overflow-hidden">
                  <div
                    className="h-full bg-emerald-500 rounded-full transition-all duration-300"
                    style={{
                      width: `${Math.round(
                        ((selectedCardDetail.checklist?.filter((i) => i.concluido).length || 0) /
                          (selectedCardDetail.checklist?.length || 1)) *
                          100
                      )}%`,
                    }}
                  />
                </div>
              )}

              <div className="space-y-1.5 max-h-48 overflow-y-auto custom-scrollbar pr-1">
                {(selectedCardDetail.checklist || []).length === 0 ? (
                  <p className="text-[11px] text-[var(--text-muted)] italic py-1">
                    Nenhum item no checklist ainda.
                  </p>
                ) : (
                  (selectedCardDetail.checklist || []).map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between px-3 py-2 min-h-[44px] rounded-xl bg-[var(--bg-secondary)]/70 hover:bg-[var(--bg-secondary)] border border-[var(--border-default)]/60 text-xs transition-colors"
                    >
                      <label className="flex items-center gap-2.5 cursor-pointer flex-1 min-w-0">
                        <input
                          type="checkbox"
                          checked={item.concluido}
                          disabled={!canEdit}
                          onChange={() => handleToggleChecklistItem(item.id)}
                          className="w-4 h-4 rounded text-[var(--color-primary)] focus:ring-[var(--color-primary)] cursor-pointer shrink-0"
                        />
                        <span
                          className={`truncate ${
                            item.concluido
                              ? 'line-through text-[var(--text-muted)]'
                              : 'text-[var(--text-primary)] font-medium'
                          }`}
                        >
                          {item.texto}
                        </span>
                      </label>

                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => handleRemoveChecklistItem(item.id)}
                          className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-rose-500 transition-colors ml-2 cursor-pointer"
                          title="Remover item"
                          aria-label={`Remover ${item.texto}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>

              {canEdit && (
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1">
                  <input
                    type="text"
                    placeholder="Adicionar item ao checklist (ex: Revisar arte)..."
                    value={newChecklistText}
                    onChange={(e) => setNewChecklistText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddChecklistItem();
                      }
                    }}
                    className="flex-1 px-3.5 py-2.5 min-h-[44px] rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] text-base sm:text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--color-primary)]"
                  />
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={handleAddChecklistItem}
                    disabled={!newChecklistText.trim()}
                    className="shrink-0 min-h-[44px]"
                  >
                    + Adicionar
                  </Button>
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* ========================================================================= */}
      {/* MODAL: CONFIRMAR CANCELAMENTO / REGISTRAR MOTIVO */}
      {/* ========================================================================= */}
      <Modal
        isOpen={Boolean(cardPendenteCancelamento)}
        onClose={() => !isCanceling && setCardPendenteCancelamento(null)}
        title="Cancelar Tarefa / Demanda"
        subtitle="O motivo registrado ficará arquivado na aba Cancelados & Não Realizados."
        icon={<Ban className="w-5 h-5" />}
        maxWidth="md"
        footer={
          <div className="flex items-center justify-end gap-2 w-full">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={isCanceling}
              onClick={() => setCardPendenteCancelamento(null)}
              className="min-h-[44px]"
            >
              Voltar
            </Button>
            <Button
              type="button"
              variant="danger"
              size="sm"
              disabled={isCanceling}
              onClick={async () => {
                if (!cardPendenteCancelamento || isCanceling) return;
                setIsCanceling(true);
                try {
                  const card = cardPendenteCancelamento;
                  const motivo = motivoCancelamentoInput.trim() || null;
                  await handleMoverCardToCol(card.id, card.origem, 'cancelado', motivo);
                  setCardPendenteCancelamento(null);
                } finally {
                  setIsCanceling(false);
                }
              }}
              className="min-h-[44px]"
            >
              {isCanceling ? 'Cancelando...' : 'Confirmar Cancelamento'}
            </Button>
          </div>
        }
      >
        {cardPendenteCancelamento && (
          <div className="space-y-3 text-xs">
            <p className="text-[var(--text-secondary)]">
              Você está movendo este item para <strong>Cancelado / Não Realizado</strong>:
            </p>
            <p className="p-3 rounded-xl bg-[var(--bg-secondary)] text-xs sm:text-sm font-semibold text-[var(--text-primary)] border border-[var(--border-default)] truncate">
              {cardPendenteCancelamento.titulo}
            </p>

            <div className="space-y-1.5">
              <label className="font-semibold text-[var(--text-primary)] block">
                Motivo ou Justificativa (Opcional):
              </label>
              <textarea
                rows={3}
                value={motivoCancelamentoInput}
                onChange={(e) => setMotivoCancelamentoInput(e.target.value)}
                placeholder="Ex: Cancelado por mudança de cronograma, falta de material..."
                className="w-full p-3 rounded-xl text-base sm:text-sm bg-[var(--bg-secondary)] border border-[var(--border-default)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-rose-500 font-medium resize-y"
              />
            </div>
          </div>
        )}
      </Modal>

      {/* ========================================================================= */}
      {/* MODAL IN-APP DE EXCLUSÃO SEGURA DE TAREFA */}
      {/* ========================================================================= */}
      <Modal
        isOpen={Boolean(deletingTarefa)}
        onClose={() => !isDeleting && setDeletingTarefa(null)}
        title="Excluir Tarefa Operacional"
        subtitle="Esta ação removerá permanentemente o cartão do Quadro de Tarefas."
        icon={<Trash2 className="w-5 h-5" />}
        maxWidth="sm"
        footer={
          <div className="flex items-center justify-end gap-2 w-full">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={isDeleting}
              onClick={() => setDeletingTarefa(null)}
              className="min-h-[44px]"
            >
              Cancelar
            </Button>
            <Button
              type="button"
              variant="danger"
              size="sm"
              disabled={isDeleting}
              onClick={handleConfirmDeleteTarefa}
              className="min-h-[44px]"
            >
              {isDeleting ? 'Excluindo...' : 'Confirmar Exclusão'}
            </Button>
          </div>
        }
      >
        {deletingTarefa && (
          <div className="space-y-2 text-sm text-[var(--text-secondary)]">
            <p>
              Tem certeza que deseja excluir a tarefa{' '}
              <strong className="text-[var(--text-primary)]">&ldquo;{deletingTarefa.titulo}&rdquo;</strong>?
            </p>
            <p className="text-xs text-[var(--text-muted)]">
              Se preferir manter o histórico, altere a etapa para Cancelado em vez de excluir.
            </p>
          </div>
        )}
      </Modal>
    </div>
  );
}
