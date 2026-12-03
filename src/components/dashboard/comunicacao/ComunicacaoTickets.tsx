'use client';

import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { formatDisplayDate } from '@/lib/utils/dateTimeUtils';
import { useUserRole } from '@/lib/hooks/useUserRole';
import {
  FileText,
  Plus,
  Search,
  Calendar,
  Clock,
  AlertTriangle,
  CheckCircle2,
  Sparkles,
  User,
  ExternalLink,
  Trash2,
  FolderKanban,
  Flame,
  Bookmark,
  Link2,
  Edit3,
  ShieldCheck,
  Lock,
  Check,
  Target,
  Users,
} from 'lucide-react';
import { Voluntario } from '@/components/dashboard/voluntarios/VoluntariosEquipe';

export interface SolicitacaoComunicacaoItem {
  id: string;
  titulo: string;
  projeto_id?: string | null;
  solicitante_id?: string | null;
  solicitante_nome?: string | null;
  tipo_material: string;
  publico_alvo?: string | null;
  objetivo?: string | null;
  descricao_detalhes?: string | null;
  prazo_desejado?: string | null;
  urgencia?: 'baixa' | 'normal' | 'alta' | 'urgente';
  links_referencia?: string | null;
  observacoes_referencia?: string | null;
  status: 'pendente' | 'em_analise' | 'aprovado' | 'em_producao' | 'concluido' | 'recusado' | 'cancelado';
  motivo_cancelamento?: string | null;
  resposta_comunicacao?: string | null;
  responsavel_comunicacao_id?: string | null;
  conteudo_criado_id?: string | null;
  checklist?: any[] | null;
  created_at?: string;
  updated_at?: string;
  projetos_sociais?: { nome: string; cor_identificacao?: string } | null;
  solicitante?: { nome_completo: string; avatar_url?: string } | null;
  responsavel?: { nome_completo: string } | null;
}

interface ProjetoSimples {
  id: string;
  nome: string;
  cor_identificacao?: string;
}

interface ComunicacaoTicketsProps {
  tickets: SolicitacaoComunicacaoItem[];
  projetos: ProjetoSimples[];
  voluntarios: Voluntario[];
  loading: boolean;
  onRefresh: () => void;
  onSaveTicket: (ticket: Partial<SolicitacaoComunicacaoItem>) => Promise<void>;
  onDeleteTicket: (id: string) => Promise<void>;
  onConvertToConteudo: (ticket: SolicitacaoComunicacaoItem) => void;
  onNotify?: (type: 'success' | 'danger' | 'warning', message: string) => void;
  canManageComunicacao?: boolean;
  isComunicacao?: boolean;
  isAdmin?: boolean;
  currentVoluntarioId?: string | null;
  currentUserName?: string | null;
  currentUserArea?: string | null;
  initialOpenNew?: boolean;
}

export interface TipoMaterialOption {
  value: string;
  label: string;
  categoria: 'redes' | 'fisico' | 'institucional';
}

export const TIPOS_MATERIAL: TipoMaterialOption[] = [
  { value: 'carrossel', label: 'Carrossel de Fotos/Artes', categoria: 'redes' },
  { value: 'reels', label: 'Reels / Vídeo Curto', categoria: 'redes' },
  { value: 'stories', label: 'Sequência de Stories', categoria: 'redes' },
  { value: 'estatico', label: 'Post Estático (Foto única)', categoria: 'redes' },
  { value: 'video_longo', label: 'Vídeo Longo / Documentário', categoria: 'redes' },
  { value: 'artigo', label: 'Artigo / Comunicado Digital', categoria: 'redes' },

  { value: 'cracha', label: 'Crachá de Identificação', categoria: 'fisico' },
  { value: 'camiseta', label: 'Arte para Camiseta / Uniforme', categoria: 'fisico' },
  { value: 'banner_impresso', label: 'Banner ou Faixa Impressa', categoria: 'fisico' },
  { value: 'adesivo_brinde', label: 'Adesivo ou Brinde', categoria: 'fisico' },

  { value: 'apresentacao_pdf', label: 'Apresentação em Slides / PDF', categoria: 'institucional' },
  { value: 'cobertura_foto_video', label: 'Cobertura de Foto / Vídeo', categoria: 'institucional' },
  { value: 'outro', label: 'Outro Material / Demanda Específica', categoria: 'institucional' },
];

export const getTipoMaterialLabel = (tipo?: string | null): string => {
  if (!tipo) return 'Material';
  const found = TIPOS_MATERIAL.find((t) => t.value === tipo);
  if (found) return found.label;
  if (tipo === 'feed_carrossel') return 'Carrossel de Fotos/Artes';
  if (tipo === 'reels_video') return 'Reels / Vídeo Curto';
  if (tipo === 'story') return 'Sequência de Stories';
  return tipo.replace('_', ' ');
};

export type TicketTab = 'todas' | 'aguardando' | 'aprovado' | 'em_producao' | 'concluido' | 'recusado';

const REFERENCIA_TAGS = [
  'Paleta de cores',
  'Estilo da tipografia',
  'Diagramação dos cards',
  'Enquadramento das fotos',
  'Tom de voz e texto',
  'Ritmo e transições',
  'Formato antes e depois',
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
  const keywords = ['comunicac', 'relacoes publicas', 'story maker', 'social media', 'marketing', 'audiovisual', 'imprensa'];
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

function toggleHighlightTag(currentText: string, tag: string): string {
  const lowerTag = tag.toLowerCase();
  const hasTag = currentText.toLowerCase().includes(lowerTag);

  if (hasTag) {
    // Separa por quebra de linha preservando anotações manuais
    const lines = currentText
      .split('\n')
      .map((line) => {
        const hasPrefix = /^destaque:\s*/i.test(line);
        const body = line.replace(/^destaque:\s*/i, '');
        const items = body
          .split(',')
          .map((item) => item.trim())
          .filter((item) => item.length > 0 && item.toLowerCase() !== lowerTag);

        if (items.length === 0) return '';
        const rebuilt = items.join(', ');
        return hasPrefix ? `Destaque: ${rebuilt}` : rebuilt;
      })
      .filter((line) => line.length > 0);

    return lines.join('\n').trim();
  }

  const trimmed = currentText.trim();
  if (!trimmed) {
    return `Destaque: ${tag}`;
  }
  if (/^destaque:\s*/i.test(trimmed) && !trimmed.includes('\n')) {
    return `${trimmed}, ${tag.toLowerCase()}`;
  }
  return `${trimmed}\nDestaque: ${tag}`;
}

export function ComunicacaoTickets({
  tickets,
  projetos,
  voluntarios,
  loading,
  onSaveTicket,
  onDeleteTicket,
  onConvertToConteudo,
  onNotify,
  canManageComunicacao: canManageProp,
  isComunicacao: isComProp,
  currentVoluntarioId: volIdProp,
  currentUserName: userNameProp,
  initialOpenNew = false,
}: ComunicacaoTicketsProps) {
  const fallbackRole = useUserRole();
  const canManageComunicacao =
    canManageProp !== undefined ? canManageProp : fallbackRole.canManageComunicacao;
  const isComunicacao = isComProp !== undefined ? isComProp : fallbackRole.isComunicacao;
  const currentVoluntarioId = volIdProp !== undefined ? volIdProp : fallbackRole.voluntarioId;
  const currentUserName = userNameProp !== undefined ? userNameProp : fallbackRole.nomeCompleto;

  const [searchTerm, setSearchTerm] = useState('');
  const [activeTab, setActiveTab] = useState<TicketTab>('todas');
  const [projetoFilter, setProjetoFilter] = useState<string>('todos');
  const [urgenciaFilter, setUrgenciaFilter] = useState<string>('todos');

  // Controle de Modais
  const [showNewModal, setShowNewModal] = useState(initialOpenNew);
  const [editingTicket, setEditingTicket] = useState<SolicitacaoComunicacaoItem | null>(null);
  const [selectedTicketDetail, setSelectedTicketDetail] = useState<SolicitacaoComunicacaoItem | null>(null);
  const [approvingTicket, setApprovingTicket] = useState<SolicitacaoComunicacaoItem | null>(null);
  const [deletingTicket, setDeletingTicket] = useState<SolicitacaoComunicacaoItem | null>(null);

  // Form states para Criação & Edição Completa da Demanda
  const [formTitulo, setFormTitulo] = useState('');
  const [formProjetoId, setFormProjetoId] = useState('');
  const [formSolicitanteNome, setFormSolicitanteNome] = useState('');
  const [formSolicitanteId, setFormSolicitanteId] = useState('');
  const [formTipoMaterial, setFormTipoMaterial] = useState('carrossel');
  const [formPublicoAlvo, setFormPublicoAlvo] = useState('');
  const [formObjetivo, setFormObjetivo] = useState('');
  const [formDescricao, setFormDescricao] = useState('');
  const [formPrazoDesejado, setFormPrazoDesejado] = useState('');
  const [formUrgencia, setFormUrgencia] = useState<'baixa' | 'normal' | 'alta' | 'urgente'>('normal');
  const [formLinksReferencia, setFormLinksReferencia] = useState('');
  const [formObservacoesReferencia, setFormObservacoesReferencia] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Form states para Aprovação Rápida
  const [approvalDestino, setApprovalDestino] = useState<'a_fazer' | 'em_producao'>('a_fazer');
  const [approvalResponsavelId, setApprovalResponsavelId] = useState('');
  const [approvalResposta, setApprovalResposta] = useState('');
  const [approving, setApproving] = useState(false);

  // Form states para Gerenciar Demanda (Triagem Geral - exclusivo Comunicação/Admin)
  const [gestaoStatus, setGestaoStatus] = useState<SolicitacaoComunicacaoItem['status']>('pendente');
  const [gestaoResposta, setGestaoResposta] = useState('');
  const [gestaoResponsavelId, setGestaoResponsavelId] = useState('');
  const [gestaoObservacoesReferencia, setGestaoObservacoesReferencia] = useState('');
  const [gestaoMotivoCancelamento, setGestaoMotivoCancelamento] = useState('');

  // Exclusão Segura
  const [isDeleting, setIsDeleting] = useState(false);

  const didAutoPrefillNewRef = useRef(false);

  const notifyLocal = (type: 'success' | 'danger' | 'warning', message: string) => {
    if (onNotify) {
      onNotify(type, message);
    }
  };

  // Preenche automaticamente o solicitante ao abrir via ?novo=true quando o perfil carregar
  useEffect(() => {
    if (!showNewModal) {
      didAutoPrefillNewRef.current = false;
      return;
    }
    if (editingTicket || didAutoPrefillNewRef.current) return;
    if (formSolicitanteId || formSolicitanteNome) {
      didAutoPrefillNewRef.current = true;
      return;
    }
    if (currentVoluntarioId && voluntarios.some((v) => v.id === currentVoluntarioId)) {
      const vol = voluntarios.find((v) => v.id === currentVoluntarioId);
      if (vol) {
        setFormSolicitanteId(vol.id);
        setFormSolicitanteNome(vol.nome_completo);
        didAutoPrefillNewRef.current = true;
      }
    } else if (currentUserName) {
      setFormSolicitanteId('outro_externo');
      setFormSolicitanteNome(currentUserName);
      didAutoPrefillNewRef.current = true;
    }
  }, [showNewModal, editingTicket, currentVoluntarioId, currentUserName, voluntarios, formSolicitanteId, formSolicitanteNome]);

  const isTicketOwner = (ticket: SolicitacaoComunicacaoItem): boolean => {
    if (currentVoluntarioId && ticket.solicitante_id === currentVoluntarioId) return true;
    if (!ticket.solicitante_id && currentUserName && ticket.solicitante_nome) {
      return normalizeText(ticket.solicitante_nome) === normalizeText(currentUserName);
    }
    return false;
  };

  const canEditTicket = (ticket: SolicitacaoComunicacaoItem): boolean => {
    if (canManageComunicacao) return true;
    return isTicketOwner(ticket) && (ticket.status === 'pendente' || ticket.status === 'em_analise');
  };

  const canDeleteTicket = (ticket: SolicitacaoComunicacaoItem): boolean => {
    if (canManageComunicacao) return true;
    return isTicketOwner(ticket) && (ticket.status === 'pendente' || ticket.status === 'em_analise');
  };

  const selectableSolicitantes = useMemo(() => {
    return voluntarios.filter((v) => v.status === 'ativo' || v.id === formSolicitanteId);
  }, [voluntarios, formSolicitanteId]);

  const { comResponsaveis, outrosResponsaveis } = useMemo(() => {
    const activeOrCurrent = voluntarios.filter(
      (v) => v.status === 'ativo' || v.id === approvalResponsavelId || v.id === gestaoResponsavelId
    );
    return {
      comResponsaveis: activeOrCurrent.filter(isComunicacaoVolunteer),
      outrosResponsaveis: activeOrCurrent.filter((v) => !isComunicacaoVolunteer(v)),
    };
  }, [voluntarios, approvalResponsavelId, gestaoResponsavelId]);

  const tabCounts = useMemo(() => {
    return {
      todas: tickets.length,
      aguardando: tickets.filter((t) => t.status === 'pendente' || t.status === 'em_analise').length,
      aprovado: tickets.filter((t) => t.status === 'aprovado').length,
      em_producao: tickets.filter((t) => t.status === 'em_producao').length,
      concluido: tickets.filter((t) => t.status === 'concluido').length,
      recusado: tickets.filter((t) => t.status === 'recusado' || t.status === 'cancelado').length,
    };
  }, [tickets]);

  const filteredTickets = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return tickets.filter((item) => {
      const solicitanteDisplay = item.solicitante_nome || item.solicitante?.nome_completo || '';
      const matchSearch =
        !q ||
        (item.titulo || '').toLowerCase().includes(q) ||
        solicitanteDisplay.toLowerCase().includes(q) ||
        (item.objetivo && item.objetivo.toLowerCase().includes(q)) ||
        (item.publico_alvo && item.publico_alvo.toLowerCase().includes(q)) ||
        (item.descricao_detalhes && item.descricao_detalhes.toLowerCase().includes(q));

      let matchTab = true;
      if (activeTab === 'aguardando') {
        matchTab = item.status === 'pendente' || item.status === 'em_analise';
      } else if (activeTab === 'aprovado') {
        matchTab = item.status === 'aprovado';
      } else if (activeTab === 'em_producao') {
        matchTab = item.status === 'em_producao';
      } else if (activeTab === 'concluido') {
        matchTab = item.status === 'concluido';
      } else if (activeTab === 'recusado') {
        matchTab = item.status === 'recusado' || item.status === 'cancelado';
      }

      const matchProj = projetoFilter === 'todos' || item.projeto_id === projetoFilter;
      const matchUrgencia = urgenciaFilter === 'todos' || item.urgencia === urgenciaFilter;

      return matchSearch && matchTab && matchProj && matchUrgencia;
    });
  }, [tickets, searchTerm, activeTab, projetoFilter, urgenciaFilter]);

  const resetFormFields = () => {
    setFormTitulo('');
    setFormProjetoId('');
    setFormSolicitanteNome('');
    setFormSolicitanteId('');
    setFormTipoMaterial('carrossel');
    setFormPublicoAlvo('');
    setFormObjetivo('');
    setFormDescricao('');
    setFormPrazoDesejado('');
    setFormUrgencia('normal');
    setFormLinksReferencia('');
    setFormObservacoesReferencia('');
    setFormError(null);
  };

  const handleOpenNewModal = () => {
    setEditingTicket(null);
    resetFormFields();
    didAutoPrefillNewRef.current = false;

    if (currentVoluntarioId && voluntarios.some((v) => v.id === currentVoluntarioId)) {
      const vol = voluntarios.find((v) => v.id === currentVoluntarioId);
      if (vol) {
        setFormSolicitanteId(vol.id);
        setFormSolicitanteNome(vol.nome_completo);
        didAutoPrefillNewRef.current = true;
      }
    } else if (currentUserName) {
      setFormSolicitanteId('outro_externo');
      setFormSolicitanteNome(currentUserName);
      didAutoPrefillNewRef.current = true;
    }

    setShowNewModal(true);
  };

  const handleOpenEditModal = (ticket: SolicitacaoComunicacaoItem) => {
    if (!canEditTicket(ticket)) {
      notifyLocal(
        'warning',
        'Apenas a equipe de Comunicação ou o solicitante (enquanto pendente) pode editar esta demanda.'
      );
      return;
    }

    setEditingTicket(ticket);
    setFormError(null);
    setFormTitulo(ticket.titulo || '');
    setFormProjetoId(ticket.projeto_id || '');
    setFormTipoMaterial(ticket.tipo_material || 'carrossel');
    setFormPublicoAlvo(ticket.publico_alvo || '');
    setFormObjetivo(ticket.objetivo || '');
    setFormDescricao(ticket.descricao_detalhes || '');
    setFormPrazoDesejado(ticket.prazo_desejado ? ticket.prazo_desejado.split('T')[0] : '');
    setFormUrgencia(ticket.urgencia || 'normal');
    setFormLinksReferencia(ticket.links_referencia || '');
    setFormObservacoesReferencia(ticket.observacoes_referencia || '');

    const fallbackSolicName = ticket.solicitante_nome || ticket.solicitante?.nome_completo || '';
    if (ticket.solicitante_id) {
      setFormSolicitanteId(ticket.solicitante_id);
      setFormSolicitanteNome(fallbackSolicName);
    } else if (fallbackSolicName) {
      setFormSolicitanteId('outro_externo');
      setFormSolicitanteNome(fallbackSolicName);
    } else {
      setFormSolicitanteId('');
      setFormSolicitanteNome('');
    }

    if (selectedTicketDetail) {
      setSelectedTicketDetail(null);
    }
    setShowNewModal(true);
  };

  const handleCloseFormModal = () => {
    setShowNewModal(false);
    setEditingTicket(null);
    resetFormFields();
  };

  const handleOpenApprovalModal = (ticket: SolicitacaoComunicacaoItem) => {
    if (!canManageComunicacao) {
      notifyLocal('danger', 'Apenas membros da equipe de Comunicação podem aprovar demandas.');
      return;
    }
    setApprovingTicket(ticket);
    setApprovalDestino('a_fazer');
    setApprovalResponsavelId(ticket.responsavel_comunicacao_id || currentVoluntarioId || '');
    setApprovalResposta(ticket.resposta_comunicacao || 'Demanda aprovada pela equipe de Comunicação.');
  };

  const handleConfirmApproval = async () => {
    if (!approvingTicket || !canManageComunicacao) return;
    setApproving(true);
    try {
      const newStatus = approvalDestino === 'a_fazer' ? 'aprovado' : 'em_producao';
      await onSaveTicket({
        id: approvingTicket.id,
        status: newStatus,
        responsavel_comunicacao_id: approvalResponsavelId || null,
        resposta_comunicacao: approvalResposta.trim() || null,
      });
      setApprovingTicket(null);
    } catch {
      // Toast já disparado por onSaveTicket
    } finally {
      setApproving(false);
    }
  };

  const handleOpenDetailModal = (ticket: SolicitacaoComunicacaoItem) => {
    setSelectedTicketDetail(ticket);
    setGestaoStatus(ticket.status);
    setGestaoResposta(ticket.resposta_comunicacao || '');
    setGestaoResponsavelId(ticket.responsavel_comunicacao_id || '');
    setGestaoObservacoesReferencia(ticket.observacoes_referencia || '');
    setGestaoMotivoCancelamento(ticket.motivo_cancelamento || '');
  };

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!formTitulo.trim()) {
      const msg = 'Por favor, informe o título ou nome da demanda.';
      setFormError(msg);
      notifyLocal('warning', msg);
      return;
    }

    if (!formSolicitanteId) {
      const msg = 'Selecione o voluntário solicitante ou indique uma demanda externa.';
      setFormError(msg);
      notifyLocal('warning', msg);
      return;
    }

    if (formSolicitanteId === 'outro_externo' && !formSolicitanteNome.trim()) {
      const msg = 'Informe o nome do solicitante externo.';
      setFormError(msg);
      notifyLocal('warning', msg);
      return;
    }

    const resolvedSolicitanteId =
      formSolicitanteId === 'outro_externo' ? null : formSolicitanteId || null;
    const selectedVol = resolvedSolicitanteId
      ? voluntarios.find((v) => v.id === resolvedSolicitanteId)
      : undefined;
    const resolvedSolicitanteNome =
      formSolicitanteNome.trim() || selectedVol?.nome_completo || null;

    const normalizedLink = normalizeExternalUrl(formLinksReferencia);

    setSaving(true);
    try {
      if (editingTicket) {
        await onSaveTicket({
          id: editingTicket.id,
          titulo: formTitulo.trim(),
          projeto_id: formProjetoId || null,
          solicitante_nome: resolvedSolicitanteNome,
          solicitante_id: resolvedSolicitanteId,
          tipo_material: formTipoMaterial,
          publico_alvo: formPublicoAlvo.trim() || null,
          objetivo: formObjetivo.trim() || null,
          descricao_detalhes: formDescricao.trim() || null,
          prazo_desejado: formPrazoDesejado || null,
          urgencia: formUrgencia,
          links_referencia: normalizedLink,
          observacoes_referencia: formObservacoesReferencia.trim() || null,
        });
      } else {
        await onSaveTicket({
          titulo: formTitulo.trim(),
          projeto_id: formProjetoId || null,
          solicitante_nome: resolvedSolicitanteNome,
          solicitante_id: resolvedSolicitanteId,
          tipo_material: formTipoMaterial,
          publico_alvo: formPublicoAlvo.trim() || null,
          objetivo: formObjetivo.trim() || null,
          descricao_detalhes: formDescricao.trim() || null,
          prazo_desejado: formPrazoDesejado || null,
          urgencia: formUrgencia,
          links_referencia: normalizedLink,
          observacoes_referencia: formObservacoesReferencia.trim() || null,
          status: 'pendente',
        });
      }
      handleCloseFormModal();
    } catch (err: any) {
      setFormError(err?.message || 'Não foi possível salvar a solicitação.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveGestao = async () => {
    if (!selectedTicketDetail || !canManageComunicacao) return;

    if ((gestaoStatus === 'recusado' || gestaoStatus === 'cancelado') && !gestaoResposta.trim() && !gestaoMotivoCancelamento.trim()) {
      notifyLocal('warning', 'Informe o motivo da recusa/cancelamento ou um parecer para orientar o solicitante.');
      return;
    }

    setSaving(true);
    try {
      await onSaveTicket({
        id: selectedTicketDetail.id,
        status: gestaoStatus,
        resposta_comunicacao: gestaoResposta.trim() || null,
        responsavel_comunicacao_id: gestaoResponsavelId || null,
        observacoes_referencia: gestaoObservacoesReferencia.trim() || null,
        motivo_cancelamento:
          gestaoStatus === 'recusado' || gestaoStatus === 'cancelado'
            ? gestaoMotivoCancelamento.trim() || null
            : null,
      });
      setSelectedTicketDetail(null);
    } catch {
      // Toast já disparado por onSaveTicket
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingTicket || isDeleting) return;
    if (!canDeleteTicket(deletingTicket)) {
      notifyLocal('danger', 'Você não tem permissão para excluir esta solicitação.');
      setDeletingTicket(null);
      return;
    }

    setIsDeleting(true);
    try {
      await onDeleteTicket(deletingTicket.id);
      setDeletingTicket(null);
      if (selectedTicketDetail?.id === deletingTicket.id) {
        setSelectedTicketDetail(null);
      }
    } catch {
      // Erro já notificado via Toast em onDeleteTicket
    } finally {
      setIsDeleting(false);
    }
  };

  const renderUrgenciaBadge = (urgencia?: string) => {
    switch (urgencia) {
      case 'urgente':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/30 shadow-2xs">
            <Flame className="w-3 h-3 text-rose-600" />
            <span>Urgente</span>
          </span>
        );
      case 'alta':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30">
            <AlertTriangle className="w-3 h-3 text-amber-600" />
            <span>Alta</span>
          </span>
        );
      case 'baixa':
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-500/10 text-slate-700 dark:text-slate-300 border border-slate-500/20">
            Baixa
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-500/10 text-blue-700 dark:text-blue-300 border border-blue-500/20">
            Normal
          </span>
        );
    }
  };

  const renderStatusBadge = (status: SolicitacaoComunicacaoItem['status']) => {
    switch (status) {
      case 'pendente':
        return (
          <span className="px-2.5 py-1 rounded-xl text-xs font-extrabold bg-amber-500/15 text-amber-800 dark:text-amber-200 border border-amber-500/30">
            Pendente
          </span>
        );
      case 'em_analise':
        return (
          <span className="px-2.5 py-1 rounded-xl text-xs font-extrabold bg-sky-500/15 text-sky-800 dark:text-sky-200 border border-sky-500/30">
            Em Análise
          </span>
        );
      case 'aprovado':
        return (
          <span className="px-2.5 py-1 rounded-xl text-xs font-extrabold bg-teal-500/15 text-teal-800 dark:text-teal-200 border border-teal-500/30">
            Aprovado (A Fazer)
          </span>
        );
      case 'em_producao':
        return (
          <span className="px-2.5 py-1 rounded-xl text-xs font-extrabold bg-[var(--color-primary-soft)] text-[var(--color-primary)] border border-[var(--color-primary)]/30">
            Em Produção
          </span>
        );
      case 'concluido':
        return (
          <span className="px-2.5 py-1 rounded-xl text-xs font-extrabold bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 border border-emerald-500/30">
            Concluído
          </span>
        );
      case 'recusado':
        return (
          <span className="px-2.5 py-1 rounded-xl text-xs font-extrabold bg-rose-500/15 text-rose-800 dark:text-rose-200 border border-rose-500/30">
            Recusado
          </span>
        );
      case 'cancelado':
        return (
          <span className="px-2.5 py-1 rounded-xl text-xs font-extrabold bg-slate-500/15 text-slate-700 dark:text-slate-300 border border-slate-500/30">
            Cancelado
          </span>
        );
      default:
        return null;
    }
  };

  return (
    <div className="space-y-5">
      {/* Banner informativo de perfil e permissões */}
      <div className="p-3.5 sm:p-4 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-elevated)] shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start sm:items-center gap-3">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
              canManageComunicacao
                ? 'bg-[var(--color-primary-soft)] text-[var(--color-primary)]'
                : 'bg-[var(--bg-secondary)] text-[var(--text-secondary)]'
            }`}
          >
            {canManageComunicacao ? (
              <ShieldCheck className="w-5 h-5" />
            ) : (
              <Lock className="w-5 h-5" />
            )}
          </div>
          <div className="text-xs sm:text-sm">
            {canManageComunicacao ? (
              <>
                <p className="font-bold text-[var(--text-primary)]">
                  {isComunicacao
                    ? 'Acesso da Equipe de Comunicação habilitado'
                    : 'Acesso Administrativo habilitado para triagem'}
                </p>
                <p className="text-xs text-[var(--text-muted)]">
                  Você pode aprovar, atribuir responsáveis, responder pareceres e agendar demandas no calendário editorial.
                </p>
              </>
            ) : (
              <>
                <p className="font-bold text-[var(--text-primary)]">
                  Portal do Solicitante (Triagem restrita à Comunicação)
                </p>
                <p className="text-xs text-[var(--text-muted)]">
                  Você pode abrir novas demandas, acompanhar pareceres em modo leitura e editar/excluir seus próprios tickets enquanto aguardam análise.
                </p>
              </>
            )}
          </div>
        </div>

        <Button
          onClick={handleOpenNewModal}
          size="sm"
          icon={<Plus className="w-4 h-4" />}
          className="w-full sm:w-auto justify-center shrink-0 font-bold min-h-[44px]"
        >
          Solicitar Material
        </Button>
      </div>

      {/* ── 1. MICRO-KPIS COM CONTROLE DIRETO DE FILTROS ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={() => setActiveTab('todas')}
          className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer flex items-center gap-3 bg-[var(--bg-elevated)] min-h-[72px] ${
            activeTab === 'todas'
              ? 'border-2 border-[var(--color-primary)] shadow-md ring-2 ring-offset-1 ring-[var(--color-primary)]/25'
              : 'border-[var(--border-default)] shadow-[var(--shadow-card)] hover:border-[var(--color-primary)]/50'
          }`}
        >
          <div
            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
              activeTab === 'todas'
                ? 'bg-[var(--color-primary)] text-white shadow-xs'
                : 'bg-[var(--color-primary-soft)] text-[var(--color-primary)]'
            }`}
          >
            <FileText className="w-4 h-4" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-1">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)] truncate">
                Total de Demandas
              </p>
              {activeTab === 'todas' && (
                <span className="px-1.5 py-0.5 rounded-full text-[9px] font-extrabold bg-[var(--color-primary-soft)] text-[var(--color-primary)]">
                  Ativo
                </span>
              )}
            </div>
            <p className="text-lg sm:text-xl font-display font-extrabold text-[var(--text-primary)]">
              {tabCounts.todas}
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('aguardando')}
          className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer flex items-center gap-3 bg-[var(--bg-elevated)] min-h-[72px] ${
            activeTab === 'aguardando'
              ? 'border-2 border-amber-500 shadow-md ring-2 ring-offset-1 ring-amber-500/25'
              : 'border-[var(--border-default)] shadow-[var(--shadow-card)] hover:border-amber-500/50'
          }`}
        >
          <div
            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
              activeTab === 'aguardando'
                ? 'bg-amber-500 text-white shadow-xs'
                : 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
            }`}
          >
            <Clock className="w-4 h-4" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-1">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)] truncate">
                Aguardando Triagem
              </p>
              {activeTab === 'aguardando' && (
                <span className="px-1.5 py-0.5 rounded-full text-[9px] font-extrabold bg-amber-500/15 text-amber-800 dark:text-amber-200">
                  Ativo
                </span>
              )}
            </div>
            <p className="text-lg sm:text-xl font-display font-extrabold text-amber-600 dark:text-amber-400">
              {tabCounts.aguardando}
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('em_producao')}
          className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer flex items-center gap-3 bg-[var(--bg-elevated)] min-h-[72px] ${
            activeTab === 'em_producao'
              ? 'border-2 border-blue-500 shadow-md ring-2 ring-offset-1 ring-blue-500/25'
              : 'border-[var(--border-default)] shadow-[var(--shadow-card)] hover:border-blue-500/50'
          }`}
        >
          <div
            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
              activeTab === 'em_producao'
                ? 'bg-blue-500 text-white shadow-xs'
                : 'bg-blue-500/10 text-blue-600 dark:text-blue-400'
            }`}
          >
            <Sparkles className="w-4 h-4" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-1">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)] truncate">
                Em Produção
              </p>
              {activeTab === 'em_producao' && (
                <span className="px-1.5 py-0.5 rounded-full text-[9px] font-extrabold bg-blue-500/15 text-blue-800 dark:text-blue-200">
                  Ativo
                </span>
              )}
            </div>
            <p className="text-lg sm:text-xl font-display font-extrabold text-blue-600 dark:text-blue-400">
              {tabCounts.em_producao}
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('concluido')}
          className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer flex items-center gap-3 bg-[var(--bg-elevated)] min-h-[72px] ${
            activeTab === 'concluido'
              ? 'border-2 border-emerald-500 shadow-md ring-2 ring-offset-1 ring-emerald-500/25'
              : 'border-[var(--border-default)] shadow-[var(--shadow-card)] hover:border-emerald-500/50'
          }`}
        >
          <div
            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
              activeTab === 'concluido'
                ? 'bg-emerald-500 text-white shadow-xs'
                : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
            }`}
          >
            <CheckCircle2 className="w-4 h-4" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-1">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)] truncate">
                Concluídos
              </p>
              {activeTab === 'concluido' && (
                <span className="px-1.5 py-0.5 rounded-full text-[9px] font-extrabold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                  Ativo
                </span>
              )}
            </div>
            <p className="text-lg sm:text-xl font-display font-extrabold text-emerald-600 dark:text-emerald-400">
              {tabCounts.concluido}
            </p>
          </div>
        </button>
      </div>

      {/* ── 2. BARRA DE NAVEGAÇÃO EM ABAS (CARROSSEL TÁTIL HORIZONTAL) ── */}
      <div className="flex items-center gap-2 overflow-x-auto touch-pan-x pb-1 pt-0.5 custom-scrollbar">
        {[
          { id: 'todas', label: 'Todas', count: tabCounts.todas },
          { id: 'aguardando', label: 'Aguardando Aprovação', count: tabCounts.aguardando },
          { id: 'aprovado', label: 'Aprovadas (A Fazer)', count: tabCounts.aprovado },
          { id: 'em_producao', label: 'Em Produção', count: tabCounts.em_producao },
          { id: 'concluido', label: 'Concluídas', count: tabCounts.concluido },
          { id: 'recusado', label: 'Recusadas / Canceladas', count: tabCounts.recusado },
        ].map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as TicketTab)}
              className={`px-3.5 py-2 min-h-[44px] rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap flex items-center gap-2 border shrink-0 ${
                isActive
                  ? 'bg-[var(--color-primary)] text-white border-[var(--color-primary)] shadow-sm'
                  : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] border-[var(--border-default)] hover:border-[var(--color-primary)]/50 hover:text-[var(--text-primary)]'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                  isActive
                    ? 'bg-white/20 text-white'
                    : 'bg-[var(--bg-secondary)] text-[var(--text-muted)]'
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* ── 3. BARRA DE FILTROS SECUNDÁRIOS ── */}
      <div className="p-4 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-elevated)] shadow-[var(--shadow-card)] card-contrast">
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          <div className="flex-1 min-w-0">
            <Input
              type="text"
              placeholder="Buscar solicitação por título, solicitante ou objetivo..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              icon={<Search className="w-4 h-4" />}
              className="bg-[var(--bg-secondary)]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:flex items-center gap-2 w-full md:w-auto">
            <select
              value={projetoFilter}
              onChange={(e) => setProjetoFilter(e.target.value)}
              className="px-3 py-2.5 min-h-[44px] rounded-xl text-base sm:text-sm bg-[var(--bg-secondary)] border border-[var(--border-default)] text-[var(--text-primary)] font-semibold cursor-pointer focus:outline-none focus:border-[var(--color-primary)]"
              aria-label="Filtrar por projeto"
            >
              <option value="todos">Todos os Projetos</option>
              {projetos.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nome}
                </option>
              ))}
            </select>

            <select
              value={urgenciaFilter}
              onChange={(e) => setUrgenciaFilter(e.target.value)}
              className="px-3 py-2.5 min-h-[44px] rounded-xl text-base sm:text-sm bg-[var(--bg-secondary)] border border-[var(--border-default)] text-[var(--text-primary)] font-semibold cursor-pointer focus:outline-none focus:border-[var(--color-primary)]"
              aria-label="Filtrar por urgência"
            >
              <option value="todos">Todas Urgências</option>
              <option value="urgente">Urgente</option>
              <option value="alta">Alta</option>
              <option value="normal">Normal</option>
              <option value="baixa">Baixa</option>
            </select>
          </div>
        </div>
      </div>

      {/* ── 4. LISTA / GRADE DE SOLICITAÇÕES ── */}
      {loading && tickets.length === 0 ? (
        <Card className="p-10 text-center text-sm text-[var(--text-muted)]">
          Carregando solicitações de comunicação...
        </Card>
      ) : filteredTickets.length === 0 ? (
        <Card className="p-10 sm:p-12 text-center text-[var(--text-muted)] space-y-3">
          <FileText className="w-12 h-12 mx-auto text-[var(--text-muted)] opacity-40" />
          <h4 className="font-bold text-base text-[var(--text-primary)]">
            Nenhuma solicitação encontrada
          </h4>
          <p className="max-w-md mx-auto text-xs sm:text-sm">
            {tickets.length === 0
              ? 'Nenhum voluntário abriu solicitações de materiais ainda. Qualquer voluntário pode solicitar posts, faixas, crachás ou coberturas!'
              : 'Nenhuma solicitação corresponde aos filtros de busca e aba selecionados.'}
          </p>
          <Button size="sm" onClick={handleOpenNewModal} className="min-h-[44px]">
            Abrir Primeira Solicitação
          </Button>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredTickets.map((ticket) => {
            const cor = ticket.projetos_sociais?.cor_identificacao || '#F2632D';
            const nomeProjeto = ticket.projetos_sociais?.nome || 'Institucional Geral (Ádapo)';
            const tipoObj = TIPOS_MATERIAL.find((t) => t.value === ticket.tipo_material);
            const isRedeSocial = !tipoObj || tipoObj.categoria === 'redes';
            const isAguardando = ticket.status === 'pendente' || ticket.status === 'em_analise';
            const solicitanteDisplay =
              ticket.solicitante_nome || ticket.solicitante?.nome_completo || 'Voluntário';
            const canEdit = canEditTicket(ticket);
            const canDelete = canDeleteTicket(ticket);
            const safeLink = normalizeExternalUrl(ticket.links_referencia);

            return (
              <Card
                key={ticket.id}
                className="p-5 flex flex-col justify-between border-[var(--border-default)] hover:border-[var(--color-primary)]/50 transition-all space-y-4"
                style={{ borderTop: `4px solid ${cor}` }}
              >
                <div className="space-y-3">
                  {/* Topo do Card: Projeto + Urgência + Status */}
                  <div className="flex items-center justify-between gap-1.5 flex-wrap">
                    <div
                      className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg text-[11px] font-bold border"
                      style={{
                        backgroundColor: `${cor}15`,
                        borderColor: `${cor}35`,
                        color: cor,
                      }}
                    >
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: cor }}
                      />
                      <span className="truncate max-w-[140px]">{nomeProjeto}</span>
                    </div>

                    <div className="flex items-center gap-1.5 flex-wrap">
                      {renderUrgenciaBadge(ticket.urgencia)}
                      {renderStatusBadge(ticket.status)}
                    </div>
                  </div>

                  {/* Tag do Tipo e Título da Demanda */}
                  <div>
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <span className="px-2 py-0.5 rounded text-[9px] uppercase font-bold tracking-wider bg-[var(--bg-secondary)] text-[var(--text-muted)] border border-[var(--border-default)] inline-block">
                        {getTipoMaterialLabel(ticket.tipo_material)}
                      </span>

                      {ticket.status === 'aprovado' && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-bold bg-teal-500/10 text-teal-700 dark:text-teal-300 border border-teal-500/25">
                          <FolderKanban className="w-3 h-3 text-teal-600" />
                          <span>No Quadro: A Fazer</span>
                        </span>
                      )}
                      {ticket.status === 'em_producao' && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-bold bg-[var(--color-primary-soft)] text-[var(--color-primary)] border border-[var(--color-primary)]/25">
                          <FolderKanban className="w-3 h-3" />
                          <span>No Quadro: Em Produção</span>
                        </span>
                      )}
                      {ticket.status === 'concluido' && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-bold bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25">
                          <Check className="w-3 h-3 text-emerald-600" />
                          <span>No Quadro: Concluído</span>
                        </span>
                      )}
                    </div>

                    <h4 className="font-display font-bold text-sm text-[var(--text-primary)] leading-snug line-clamp-2">
                      {ticket.titulo}
                    </h4>

                    {(ticket.objetivo || ticket.publico_alvo) && (
                      <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-[var(--text-muted)]">
                        {ticket.objetivo && (
                          <span className="inline-flex items-center gap-1 line-clamp-1">
                            <Target className="w-3 h-3 text-[var(--color-primary)] shrink-0" />
                            <span className="truncate max-w-[220px]">{ticket.objetivo}</span>
                          </span>
                        )}
                        {ticket.publico_alvo && (
                          <span className="inline-flex items-center gap-1 line-clamp-1">
                            <Users className="w-3 h-3 text-[var(--text-muted)] shrink-0" />
                            <span className="truncate max-w-[200px]">{ticket.publico_alvo}</span>
                          </span>
                        )}
                      </div>
                    )}

                    {ticket.descricao_detalhes && (
                      <p className="text-xs text-[var(--text-secondary)] line-clamp-2 mt-1.5 leading-relaxed">
                        {ticket.descricao_detalhes}
                      </p>
                    )}
                  </div>

                  {/* Referência e Destaque da Inspiração */}
                  {(safeLink || ticket.observacoes_referencia) && (
                    <div className="p-2.5 rounded-xl bg-[var(--bg-secondary)]/70 border border-[var(--border-default)] space-y-1.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--color-primary)] flex items-center gap-1">
                          <Bookmark className="w-3 h-3" />
                          <span>Referência &amp; Inspiração</span>
                        </span>
                        {safeLink && (
                          <a
                            href={safeLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[11px] font-bold text-[var(--color-primary)] hover:underline flex items-center gap-1 py-1"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            <span>Ver Link</span>
                          </a>
                        )}
                      </div>
                      {ticket.observacoes_referencia && (
                        <p className="text-[11px] text-[var(--text-secondary)] line-clamp-2 italic leading-snug">
                          &ldquo;{ticket.observacoes_referencia}&rdquo;
                        </p>
                      )}
                    </div>
                  )}

                  {/* Metadados: Solicitante, Prazo e Resposta */}
                  <div className="space-y-2 text-[11px] text-[var(--text-muted)] pt-2 border-t border-[var(--border-default)]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1 truncate text-[var(--text-secondary)]">
                        <User className="w-3.5 h-3.5 text-[var(--color-primary)] shrink-0" />
                        <span className="truncate">
                          Por: <strong>{solicitanteDisplay}</strong>
                        </span>
                      </span>

                      {ticket.prazo_desejado && (
                        <span className="flex items-center gap-1 shrink-0 font-semibold text-[var(--text-primary)]">
                          <Calendar className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                          <span>Até {formatDisplayDate(ticket.prazo_desejado)}</span>
                        </span>
                      )}
                    </div>

                    {ticket.responsavel?.nome_completo && (
                      <p className="text-[11px] text-[var(--text-secondary)]">
                        Responsável: <strong>{ticket.responsavel.nome_completo}</strong>
                      </p>
                    )}

                    {ticket.resposta_comunicacao && (
                      <div className="p-2 rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-default)] text-[11px] text-[var(--text-secondary)]">
                        <p className="font-bold text-[10px] uppercase text-[var(--color-primary)]">
                          Parecer da Comunicação:
                        </p>
                        <p className="line-clamp-2">{ticket.resposta_comunicacao}</p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Ações do Card */}
                <div className="pt-3 border-t border-[var(--border-default)] space-y-2">
                  {/* Ações exclusivas da equipe de Comunicação / Administração */}
                  {canManageComunicacao && isAguardando && (
                    <Button
                      size="sm"
                      onClick={() => handleOpenApprovalModal(ticket)}
                      className="w-full justify-center text-xs font-bold bg-[var(--color-primary)] text-white hover:opacity-90 shadow-2xs min-h-[44px]"
                      title="Aprovar e enviar para o Quadro de Tarefas na coluna desejada"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Aprovar Demanda</span>
                    </Button>
                  )}

                  {canManageComunicacao &&
                    !isAguardando &&
                    isRedeSocial &&
                    !ticket.conteudo_criado_id &&
                    ticket.status !== 'recusado' &&
                    ticket.status !== 'cancelado' && (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => onConvertToConteudo(ticket)}
                        className="w-full justify-center text-xs font-bold bg-[var(--color-primary-soft)] text-[var(--color-primary)] hover:bg-[var(--color-primary)] hover:text-white border border-[var(--color-primary)]/30 shadow-2xs min-h-[44px]"
                        title="Converter esta solicitação aprovada em publicação no Calendário Editorial"
                      >
                        <Sparkles className="w-4 h-4" />
                        <span>Agendar no Calendário</span>
                      </Button>
                    )}

                  {/* Linha de Ações Secundárias */}
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="secondary"
                      className="flex-1 justify-center text-xs font-bold min-h-[44px]"
                      onClick={() => handleOpenDetailModal(ticket)}
                    >
                      {canManageComunicacao ? 'Triagem & Responder' : 'Ver Detalhes'}
                    </Button>

                    {canEdit && (
                      <Button
                        size="sm"
                        variant="secondary"
                        className="px-3 text-xs font-bold shrink-0 min-h-[44px]"
                        onClick={() => handleOpenEditModal(ticket)}
                        title="Editar todos os dados desta solicitação"
                      >
                        <Edit3 className="w-4 h-4 text-[var(--text-secondary)]" />
                        <span>Editar</span>
                      </Button>
                    )}

                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => setDeletingTicket(ticket)}
                        className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-rose-500 hover:text-rose-700 hover:bg-rose-500/10 transition-colors border border-transparent hover:border-rose-500/20 shrink-0 cursor-pointer"
                        title="Excluir solicitação"
                        aria-label={`Excluir solicitação ${ticket.titulo}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* ── 5. MODAL: NOVA SOLICITAÇÃO OU EDIÇÃO COMPLETA DA DEMANDA ── */}
      <Modal
        isOpen={showNewModal}
        onClose={handleCloseFormModal}
        title={editingTicket ? 'Editar Solicitação de Material' : 'Solicitar Material de Comunicação'}
        subtitle={
          editingTicket
            ? 'Faça correções de projeto vinculado, objetivo, prazos ou informações da demanda'
            : 'Abra uma demanda detalhada para a equipe de Comunicação'
        }
        icon={editingTicket ? <Edit3 className="w-5 h-5" /> : <FileText className="w-5 h-5" />}
        maxWidth="lg"
        footer={
          <div className="flex items-center justify-end gap-2 w-full">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleCloseFormModal}
              className="min-h-[44px]"
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              form="ticket-demand-form"
              size="sm"
              disabled={saving}
              className="min-h-[44px]"
            >
              {saving
                ? 'Salvando...'
                : editingTicket
                ? 'Salvar Alterações'
                : 'Enviar Solicitação'}
            </Button>
          </div>
        }
      >
        {editingTicket &&
          (editingTicket.status === 'aprovado' ||
            editingTicket.status === 'em_producao' ||
            editingTicket.status === 'concluido') && (
            <div className="p-3 rounded-xl bg-blue-500/10 border border-blue-500/25 flex items-start gap-2.5 text-xs text-blue-800 dark:text-blue-200">
              <ShieldCheck className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">Demanda sincronizada com o Quadro de Tarefas</p>
                <p className="text-[11px] text-blue-700 dark:text-blue-300">
                  Esta solicitação já foi aprovada pela Comunicação. Atualizações feitas aqui refletem diretamente no fluxo de produção.
                </p>
              </div>
            </div>
          )}

        {formError && (
          <div className="p-3 rounded-xl bg-[var(--color-danger-soft)] border border-[var(--color-danger)]/25 text-xs text-[var(--color-danger)] font-medium flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{formError}</span>
          </div>
        )}

        <form id="ticket-demand-form" onSubmit={handleSubmitForm} className="space-y-4">
          <div>
            <label className="text-xs font-semibold text-[var(--text-secondary)] block mb-1.5">
              Título da Demanda / Ação *
            </label>
            <input
              type="text"
              placeholder="Ex: Divulgação da Oficina de Pintura / Crachás da Nova Turma"
              value={formTitulo}
              onChange={(e) => setFormTitulo(e.target.value)}
              className="w-full px-3.5 py-2.5 min-h-[44px] rounded-xl text-base sm:text-sm bg-[var(--bg-secondary)] border border-[var(--border-default)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--color-primary)] font-medium"
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-[var(--text-secondary)] block mb-1.5">
                Projeto Social Vinculado
              </label>
              <select
                value={formProjetoId}
                onChange={(e) => setFormProjetoId(e.target.value)}
                className="w-full px-3.5 py-2.5 min-h-[44px] rounded-xl text-base sm:text-sm bg-[var(--bg-secondary)] border border-[var(--border-default)] text-[var(--text-primary)] font-medium cursor-pointer focus:outline-none focus:border-[var(--color-primary)]"
              >
                <option value="">Institucional Geral (Ádapo)</option>
                {projetos.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nome}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-[var(--text-secondary)] block mb-1.5">
                Tipo de Peça / Material *
              </label>
              <select
                value={formTipoMaterial}
                onChange={(e) => setFormTipoMaterial(e.target.value)}
                className="w-full px-3.5 py-2.5 min-h-[44px] rounded-xl text-base sm:text-sm bg-[var(--bg-secondary)] border border-[var(--border-default)] text-[var(--text-primary)] font-medium cursor-pointer focus:outline-none focus:border-[var(--color-primary)]"
              >
                <optgroup label="Redes Sociais">
                  {TIPOS_MATERIAL.filter((t) => t.categoria === 'redes').map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Materiais Físicos & Gráficos">
                  {TIPOS_MATERIAL.filter((t) => t.categoria === 'fisico').map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Institucional & Cobertura">
                  {TIPOS_MATERIAL.filter((t) => t.categoria === 'institucional').map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </optgroup>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-[var(--text-secondary)] block mb-1.5">
                Nome do Solicitante (Voluntário) *
              </label>
              <select
                value={formSolicitanteId}
                onChange={(e) => {
                  const val = e.target.value;
                  setFormSolicitanteId(val);
                  if (val === 'outro_externo') {
                    setFormSolicitanteNome('');
                  } else {
                    const vol = voluntarios.find((v) => v.id === val);
                    setFormSolicitanteNome(vol ? vol.nome_completo : '');
                  }
                }}
                className="w-full px-3.5 py-2.5 min-h-[44px] rounded-xl text-base sm:text-sm bg-[var(--bg-secondary)] border border-[var(--border-default)] text-[var(--text-primary)] font-medium cursor-pointer focus:outline-none focus:border-[var(--color-primary)]"
                required
              >
                <option value="">Selecione o voluntário solicitante...</option>
                {selectableSolicitantes.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.nome_completo}
                    {v.area_atuacao ? ` (${v.area_atuacao})` : ''}
                    {v.status !== 'ativo' ? ' [Inativo]' : ''}
                  </option>
                ))}
                <option value="outro_externo">Outro (Parceiro / Demanda Externa)</option>
              </select>

              {formSolicitanteId === 'outro_externo' && (
                <input
                  type="text"
                  placeholder="Digite o nome do solicitante"
                  value={formSolicitanteNome}
                  onChange={(e) => setFormSolicitanteNome(e.target.value)}
                  className="w-full mt-2 px-3.5 py-2.5 min-h-[44px] rounded-xl text-base sm:text-sm bg-[var(--bg-secondary)] border border-[var(--border-default)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] font-medium focus:outline-none focus:border-[var(--color-primary)]"
                  required
                />
              )}
            </div>

            <div>
              <label className="text-xs font-semibold text-[var(--text-secondary)] block mb-1.5">
                Data Limite / Prazo Desejado
              </label>
              <input
                type="date"
                value={formPrazoDesejado}
                onChange={(e) => setFormPrazoDesejado(e.target.value)}
                className="w-full px-3.5 py-2.5 min-h-[44px] rounded-xl text-base sm:text-sm bg-[var(--bg-secondary)] border border-[var(--border-default)] text-[var(--text-primary)] font-medium focus:outline-none focus:border-[var(--color-primary)]"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-[var(--text-secondary)] block mb-1.5">
              Grau de Urgência
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {(['baixa', 'normal', 'alta', 'urgente'] as const).map((urg) => (
                <button
                  key={urg}
                  type="button"
                  onClick={() => setFormUrgencia(urg)}
                  className={`min-h-[44px] px-3 rounded-xl border text-xs font-bold capitalize transition-all cursor-pointer ${
                    formUrgencia === urg
                      ? urg === 'urgente'
                        ? 'bg-rose-500 text-white border-rose-500 shadow-xs'
                        : urg === 'alta'
                        ? 'bg-amber-500 text-white border-amber-500 shadow-xs'
                        : urg === 'baixa'
                        ? 'bg-slate-700 text-white border-slate-700 shadow-xs'
                        : 'bg-[var(--color-primary)] text-white border-[var(--color-primary)] shadow-xs'
                      : 'bg-[var(--bg-secondary)] text-[var(--text-secondary)] border-[var(--border-default)] hover:border-[var(--color-primary)]/50 hover:text-[var(--text-primary)]'
                  }`}
                >
                  {urg}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-[var(--text-secondary)] block mb-1.5">
                Público-Alvo
              </label>
              <input
                type="text"
                placeholder="Ex: Voluntários ativos, doadores, famílias..."
                value={formPublicoAlvo}
                onChange={(e) => setFormPublicoAlvo(e.target.value)}
                className="w-full px-3.5 py-2.5 min-h-[44px] rounded-xl text-base sm:text-sm bg-[var(--bg-secondary)] border border-[var(--border-default)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] font-medium focus:outline-none focus:border-[var(--color-primary)]"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-[var(--text-secondary)] block mb-1.5">
                Objetivo da Comunicação
              </label>
              <input
                type="text"
                placeholder="Ex: Divulgar evento, captar recursos, informar..."
                value={formObjetivo}
                onChange={(e) => setFormObjetivo(e.target.value)}
                className="w-full px-3.5 py-2.5 min-h-[44px] rounded-xl text-base sm:text-sm bg-[var(--bg-secondary)] border border-[var(--border-default)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] font-medium focus:outline-none focus:border-[var(--color-primary)]"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-[var(--text-secondary)] block mb-1.5">
              Detalhes, Informações Obrigatórias ou Roteiro
            </label>
            <textarea
              rows={3}
              placeholder="Descreva o que não pode faltar no material, textos obrigatórios, horários ou locais..."
              value={formDescricao}
              onChange={(e) => setFormDescricao(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl text-base sm:text-sm bg-[var(--bg-secondary)] border border-[var(--border-default)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] font-medium resize-y focus:outline-none focus:border-[var(--color-primary)]"
            />
          </div>

          {/* Bloco de Referência & Inspiração */}
          <div className="p-3.5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] space-y-3">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-[var(--color-primary-soft)] text-[var(--color-primary)] flex items-center justify-center shrink-0">
                <Link2 className="w-4 h-4" />
              </div>
              <div>
                <label className="font-bold text-[var(--text-primary)] text-xs block">
                  Link de Referência / Inspiração Visual
                </label>
                <span className="text-[11px] text-[var(--text-muted)]">
                  Post, vídeo curto, pasta do Drive ou arte no Canva (com ou sem https://)
                </span>
              </div>
            </div>

            <input
              type="text"
              inputMode="url"
              placeholder="https://instagram.com/p/... ou drive.google.com/..."
              value={formLinksReferencia}
              onChange={(e) => setFormLinksReferencia(e.target.value)}
              className="w-full px-3.5 py-2.5 min-h-[44px] rounded-xl text-base sm:text-sm bg-[var(--bg-elevated)] border border-[var(--border-default)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] font-medium focus:border-[var(--color-primary)] focus:outline-none"
            />

            <div className="space-y-2 pt-2 border-t border-[var(--border-default)]/60">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <label className="font-semibold text-[var(--text-secondary)] text-xs flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[var(--color-primary)]" />
                  <span>O que você destaca nesta referência?</span>
                </label>
                <span className="text-[11px] text-[var(--text-muted)]">Toque para marcar ou remover</span>
              </div>

              <div className="flex flex-wrap gap-1.5 py-0.5">
                {REFERENCIA_TAGS.map((tag) => {
                  const isSelected = formObservacoesReferencia.toLowerCase().includes(tag.toLowerCase());
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() =>
                        setFormObservacoesReferencia((prev) => toggleHighlightTag(prev, tag))
                      }
                      className={`px-3 py-1.5 min-h-[38px] rounded-lg text-xs font-semibold transition-all cursor-pointer border ${
                        isSelected
                          ? 'bg-[var(--color-primary)] text-white border-[var(--color-primary)] font-bold shadow-xs'
                          : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] border-[var(--border-default)] hover:border-[var(--color-primary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {isSelected ? `- ${tag}` : `+ ${tag}`}
                    </button>
                  );
                })}
              </div>

              <textarea
                rows={2}
                placeholder="Ex: Gostei muito da sequência de perguntas nos primeiros slides, da paleta de cores e da divisão em tópicos curtos..."
                value={formObservacoesReferencia}
                onChange={(e) => setFormObservacoesReferencia(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl text-base sm:text-sm bg-[var(--bg-elevated)] border border-[var(--border-default)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] font-medium resize-y focus:border-[var(--color-primary)] focus:outline-none"
              />
            </div>
          </div>
        </form>
      </Modal>

      {/* ── 6. MODAL: APROVAÇÃO RÁPIDA (EXCLUSIVO COMUNICAÇÃO/ADMIN) ── */}
      <Modal
        isOpen={Boolean(approvingTicket)}
        onClose={() => setApprovingTicket(null)}
        title="Aprovar Demanda para o Quadro"
        subtitle="Selecione a coluna de destino no Quadro de Tarefas e o responsável da Comunicação"
        icon={<CheckCircle2 className="w-5 h-5" />}
        maxWidth="lg"
        footer={
          <div className="flex items-center justify-end gap-2 w-full">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setApprovingTicket(null)}
              className="min-h-[44px]"
            >
              Cancelar
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={approving}
              onClick={handleConfirmApproval}
              className="bg-[var(--color-primary)] text-white hover:opacity-90 min-h-[44px]"
            >
              {approving ? 'Aprovando...' : 'Confirmar Aprovação'}
            </Button>
          </div>
        }
      >
        {approvingTicket && (
          <div className="space-y-4">
            <div className="p-3.5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] space-y-1.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-[var(--text-primary)] text-sm line-clamp-1">
                  {approvingTicket.titulo}
                </span>
                {renderUrgenciaBadge(approvingTicket.urgencia)}
              </div>
              <div className="flex items-center justify-between flex-wrap gap-2 text-[11px] text-[var(--text-muted)] pt-1">
                <span>
                  Solicitado por:{' '}
                  <strong>
                    {approvingTicket.solicitante_nome ||
                      approvingTicket.solicitante?.nome_completo ||
                      'Voluntário'}
                  </strong>
                </span>
                <span>
                  Projeto:{' '}
                  <strong>{approvingTicket.projetos_sociais?.nome || 'Institucional Geral'}</strong>
                </span>
              </div>
            </div>

            <div className="space-y-2">
              <label className="font-bold text-xs text-[var(--text-primary)] block">
                Coluna de Destino no Quadro de Tarefas *
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setApprovalDestino('a_fazer')}
                  className={`p-3.5 min-h-[72px] rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-1.5 ${
                    approvalDestino === 'a_fazer'
                      ? 'border-2 border-teal-500 bg-teal-500/10 shadow-xs'
                      : 'border-[var(--border-default)] bg-[var(--bg-secondary)] hover:border-teal-500/50'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-extrabold text-xs text-teal-800 dark:text-teal-200 flex items-center gap-1.5">
                      <FolderKanban className="w-4 h-4 text-teal-600" />
                      <span>A Fazer (Espera)</span>
                    </span>
                    {approvalDestino === 'a_fazer' && <Check className="w-4 h-4 text-teal-600" />}
                  </div>
                  <p className="text-[11px] text-[var(--text-muted)] leading-snug">
                    Entra na fila aguardando início da produção.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setApprovalDestino('em_producao')}
                  className={`p-3.5 min-h-[72px] rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-1.5 ${
                    approvalDestino === 'em_producao'
                      ? 'border-2 border-[var(--color-primary)] bg-[var(--color-primary-soft)] shadow-xs'
                      : 'border-[var(--border-default)] bg-[var(--bg-secondary)] hover:border-[var(--color-primary)]/50'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-extrabold text-xs text-[var(--color-primary)] flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4" />
                      <span>Em Produção</span>
                    </span>
                    {approvalDestino === 'em_producao' && (
                      <Check className="w-4 h-4 text-[var(--color-primary)]" />
                    )}
                  </div>
                  <p className="text-[11px] text-[var(--text-muted)] leading-snug">
                    Entra imediatamente em produção ativa pela equipe.
                  </p>
                </button>
              </div>
            </div>

            <div>
              <label className="font-semibold text-[var(--text-secondary)] text-xs block mb-1.5">
                Responsável na Equipe de Comunicação (opcional)
              </label>
              <select
                value={approvalResponsavelId}
                onChange={(e) => setApprovalResponsavelId(e.target.value)}
                className="w-full px-3.5 py-2.5 min-h-[44px] rounded-xl text-base sm:text-sm bg-[var(--bg-secondary)] border border-[var(--border-default)] text-[var(--text-primary)] font-medium cursor-pointer focus:outline-none focus:border-[var(--color-primary)]"
              >
                <option value="">Não atribuído no momento</option>
                {comResponsaveis.length > 0 && (
                  <optgroup label="Equipe de Comunicação">
                    {comResponsaveis.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.nome_completo}
                        {v.funcao ? ` — ${v.funcao}` : ''}
                      </option>
                    ))}
                  </optgroup>
                )}
                {outrosResponsaveis.length > 0 && (
                  <optgroup label="Outros Voluntários">
                    {outrosResponsaveis.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.nome_completo}
                        {v.area_atuacao ? ` (${v.area_atuacao})` : ''}
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>
            </div>

            <div>
              <label className="font-semibold text-[var(--text-secondary)] text-xs block mb-1.5">
                Parecer / Resposta para o Solicitante (opcional)
              </label>
              <textarea
                rows={2}
                placeholder="Ex: Demanda aprovada! Previsão de entrega até sexta-feira."
                value={approvalResposta}
                onChange={(e) => setApprovalResposta(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl text-base sm:text-sm bg-[var(--bg-secondary)] border border-[var(--border-default)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] font-medium resize-y focus:outline-none focus:border-[var(--color-primary)]"
              />
            </div>
          </div>
        )}
      </Modal>

      {/* ── 7. MODAL: DETALHES & TRIAGEM (TRIAGEM EDITÁVEL APENAS COMUNICAÇÃO/ADMIN) ── */}
      <Modal
        isOpen={Boolean(selectedTicketDetail)}
        onClose={() => setSelectedTicketDetail(null)}
        title={
          selectedTicketDetail
            ? canManageComunicacao
              ? `Gerenciar Solicitação #${selectedTicketDetail.id.slice(0, 8)}`
              : `Detalhes da Solicitação #${selectedTicketDetail.id.slice(0, 8)}`
            : 'Detalhes da Solicitação'
        }
        subtitle={
          canManageComunicacao
            ? 'Atualize o status, atribua o responsável e envie o parecer ao solicitante'
            : 'Acompanhe as informações da demanda e o retorno da equipe de Comunicação'
        }
        icon={<FolderKanban className="w-5 h-5" />}
        maxWidth="lg"
        footer={
          selectedTicketDetail ? (
            <div className="flex flex-wrap items-center justify-between gap-2 w-full">
              {canManageComunicacao &&
              (selectedTicketDetail.status === 'pendente' ||
                selectedTicketDetail.status === 'em_analise') ? (
                <Button
                  type="button"
                  size="sm"
                  className="bg-[var(--color-primary)] text-white hover:opacity-90 font-bold min-h-[44px]"
                  icon={<CheckCircle2 className="w-4 h-4" />}
                  onClick={() => {
                    const t = selectedTicketDetail;
                    setSelectedTicketDetail(null);
                    handleOpenApprovalModal(t);
                  }}
                >
                  Aprovar Demanda
                </Button>
              ) : (
                <div />
              )}

              <div className="flex flex-wrap items-center gap-2 ml-auto">
                {canEditTicket(selectedTicketDetail) && (
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    icon={<Edit3 className="w-4 h-4" />}
                    onClick={() => handleOpenEditModal(selectedTicketDetail)}
                    className="min-h-[44px]"
                  >
                    Editar Dados
                  </Button>
                )}

                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setSelectedTicketDetail(null)}
                  className="min-h-[44px]"
                >
                  Fechar
                </Button>

                {canManageComunicacao && (
                  <Button
                    type="button"
                    size="sm"
                    disabled={saving}
                    onClick={handleSaveGestao}
                    className="min-h-[44px]"
                  >
                    {saving ? 'Salvando...' : 'Salvar Triagem'}
                  </Button>
                )}
              </div>
            </div>
          ) : null
        }
      >
        {selectedTicketDetail && (
          <div className="space-y-4">
            {/* Cartão resumo da demanda */}
            <div className="p-3.5 rounded-xl bg-[var(--bg-secondary)]/70 border border-[var(--border-default)] space-y-2.5 text-xs">
              <div className="flex items-start justify-between gap-2 flex-wrap">
                <div className="space-y-1">
                  <span className="px-2 py-0.5 rounded text-[10px] uppercase font-bold tracking-wider bg-[var(--bg-elevated)] text-[var(--text-muted)] border border-[var(--border-default)] inline-block">
                    {getTipoMaterialLabel(selectedTicketDetail.tipo_material)}
                  </span>
                  <h4 className="font-bold text-[var(--text-primary)] text-sm sm:text-base">
                    {selectedTicketDetail.titulo}
                  </h4>
                </div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {renderUrgenciaBadge(selectedTicketDetail.urgencia)}
                  {renderStatusBadge(selectedTicketDetail.status)}
                </div>
              </div>

              {(selectedTicketDetail.objetivo || selectedTicketDetail.publico_alvo) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                  {selectedTicketDetail.publico_alvo && (
                    <div className="p-2.5 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-default)]">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)] block">
                        Público-Alvo
                      </span>
                      <p className="font-medium text-[var(--text-primary)] mt-0.5">
                        {selectedTicketDetail.publico_alvo}
                      </p>
                    </div>
                  )}
                  {selectedTicketDetail.objetivo && (
                    <div className="p-2.5 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-default)]">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)] block">
                        Objetivo
                      </span>
                      <p className="font-medium text-[var(--text-primary)] mt-0.5">
                        {selectedTicketDetail.objetivo}
                      </p>
                    </div>
                  )}
                </div>
              )}

              <p className="text-[var(--text-secondary)] whitespace-pre-line leading-relaxed">
                {selectedTicketDetail.descricao_detalhes || 'Sem detalhes fornecidos.'}
              </p>

              <div className="pt-2 border-t border-[var(--border-default)] flex items-center justify-between flex-wrap gap-2 text-[11px] text-[var(--text-muted)]">
                <span>
                  Solicitante:{' '}
                  <strong>
                    {selectedTicketDetail.solicitante_nome ||
                      selectedTicketDetail.solicitante?.nome_completo ||
                      'Voluntário'}
                  </strong>
                </span>
                <span>
                  Projeto:{' '}
                  <strong>
                    {selectedTicketDetail.projetos_sociais?.nome || 'Institucional Geral'}
                  </strong>
                </span>
                {selectedTicketDetail.prazo_desejado && (
                  <span>
                    Prazo: <strong>{formatDisplayDate(selectedTicketDetail.prazo_desejado)}</strong>
                  </span>
                )}
              </div>

              {(selectedTicketDetail.links_referencia || selectedTicketDetail.observacoes_referencia) && (
                <div className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-default)] space-y-2">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div className="flex items-center gap-1.5 font-bold text-xs text-[var(--text-primary)]">
                      <Bookmark className="w-3.5 h-3.5 text-[var(--color-primary)]" />
                      <span>Referência Visual &amp; Destaques</span>
                    </div>
                    {selectedTicketDetail.links_referencia && (
                      <a
                        href={normalizeExternalUrl(selectedTicketDetail.links_referencia) || '#'}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-lg text-xs font-bold bg-[var(--color-primary-soft)] text-[var(--color-primary)] hover:bg-[var(--color-primary)] hover:text-white transition-all shadow-2xs"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Abrir Link de Referência</span>
                      </a>
                    )}
                  </div>

                  {selectedTicketDetail.observacoes_referencia ? (
                    <div className="p-2.5 rounded-lg bg-[var(--bg-secondary)] border-l-3 border-[var(--color-primary)] text-xs text-[var(--text-secondary)] space-y-1">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--color-primary)] flex items-center gap-1">
                        <Sparkles className="w-3 h-3" />
                        <span>O que foi destacado nesta referência:</span>
                      </p>
                      <p className="whitespace-pre-line leading-relaxed font-medium text-[var(--text-primary)]">
                        {selectedTicketDetail.observacoes_referencia}
                      </p>
                    </div>
                  ) : (
                    <p className="text-[11px] text-[var(--text-muted)] italic">
                      Nenhum destaque ou observação específica informada.
                    </p>
                  )}
                </div>
              )}
            </div>

            {canManageComunicacao ? (
              <div className="space-y-3">
                <div>
                  <label className="text-xs font-semibold text-[var(--text-secondary)] block mb-1.5">
                    Status da Solicitação
                  </label>
                  <select
                    value={gestaoStatus}
                    onChange={(e) => setGestaoStatus(e.target.value as SolicitacaoComunicacaoItem['status'])}
                    className="w-full px-3.5 py-2.5 min-h-[44px] rounded-xl text-base sm:text-sm bg-[var(--bg-secondary)] border border-[var(--border-default)] text-[var(--text-primary)] font-bold cursor-pointer focus:outline-none focus:border-[var(--color-primary)]"
                  >
                    <option value="pendente">Pendente (Aguardando Aprovação)</option>
                    <option value="em_analise">Em Análise</option>
                    <option value="aprovado">Aprovado (No Quadro: A Fazer)</option>
                    <option value="em_producao">Em Produção (No Quadro: Produção)</option>
                    <option value="concluido">Concluído</option>
                    <option value="recusado">Recusado</option>
                    <option value="cancelado">Cancelado</option>
                  </select>
                </div>

                {(gestaoStatus === 'recusado' || gestaoStatus === 'cancelado') && (
                  <div>
                    <label className="text-xs font-semibold text-[var(--text-secondary)] block mb-1.5">
                      Motivo da Recusa / Cancelamento
                    </label>
                    <input
                      type="text"
                      placeholder="Ex: Prazo inviável, duplicado ou demanda atendida por outra peça..."
                      value={gestaoMotivoCancelamento}
                      onChange={(e) => setGestaoMotivoCancelamento(e.target.value)}
                      className="w-full px-3.5 py-2.5 min-h-[44px] rounded-xl text-base sm:text-sm bg-[var(--bg-secondary)] border border-[var(--border-default)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] font-medium focus:outline-none focus:border-[var(--color-primary)]"
                    />
                  </div>
                )}

                <div>
                  <label className="text-xs font-semibold text-[var(--text-secondary)] block mb-1.5">
                    Responsável na Equipe de Comunicação
                  </label>
                  <select
                    value={gestaoResponsavelId}
                    onChange={(e) => setGestaoResponsavelId(e.target.value)}
                    className="w-full px-3.5 py-2.5 min-h-[44px] rounded-xl text-base sm:text-sm bg-[var(--bg-secondary)] border border-[var(--border-default)] text-[var(--text-primary)] font-medium cursor-pointer focus:outline-none focus:border-[var(--color-primary)]"
                  >
                    <option value="">Não atribuído</option>
                    {comResponsaveis.length > 0 && (
                      <optgroup label="Equipe de Comunicação">
                        {comResponsaveis.map((v) => (
                          <option key={v.id} value={v.id}>
                            {v.nome_completo}
                            {v.funcao ? ` — ${v.funcao}` : ''}
                          </option>
                        ))}
                      </optgroup>
                    )}
                    {outrosResponsaveis.length > 0 && (
                      <optgroup label="Outros Voluntários">
                        {outrosResponsaveis.map((v) => (
                          <option key={v.id} value={v.id}>
                            {v.nome_completo}
                            {v.area_atuacao ? ` (${v.area_atuacao})` : ''}
                          </option>
                        ))}
                      </optgroup>
                    )}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold text-[var(--text-secondary)] block mb-1.5">
                    Parecer / Resposta da Comunicação
                  </label>
                  <textarea
                    rows={2}
                    placeholder="Ex: Aprovado! Arte agendada para produção. Link do arquivo entregue em..."
                    value={gestaoResposta}
                    onChange={(e) => setGestaoResposta(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl text-base sm:text-sm bg-[var(--bg-secondary)] border border-[var(--border-default)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] font-medium resize-y focus:outline-none focus:border-[var(--color-primary)]"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-[var(--text-secondary)] block mb-1.5">
                    Observações &amp; Destaques da Referência (Editável)
                  </label>
                  <textarea
                    rows={2}
                    placeholder="Ajuste ou adicione notas sobre o que reproduzir da referência..."
                    value={gestaoObservacoesReferencia}
                    onChange={(e) => setGestaoObservacoesReferencia(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl text-base sm:text-sm bg-[var(--bg-secondary)] border border-[var(--border-default)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] font-medium resize-y focus:outline-none focus:border-[var(--color-primary)]"
                  />
                </div>
              </div>
            ) : (
              /* Visualização Somente Leitura para usuários fora da equipe de Comunicação */
              <div className="p-4 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] space-y-2.5 text-xs">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="font-bold text-[var(--text-primary)] flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-[var(--color-primary)]" />
                    <span>Parecer &amp; Triagem da Comunicação</span>
                  </span>
                  <span className="text-[11px] text-[var(--text-muted)]">
                    Responsável:{' '}
                    <strong>{selectedTicketDetail.responsavel?.nome_completo || 'A definir'}</strong>
                  </span>
                </div>

                {selectedTicketDetail.resposta_comunicacao ? (
                  <p className="text-[var(--text-primary)] bg-[var(--bg-elevated)] p-3 rounded-lg border border-[var(--border-default)] whitespace-pre-line leading-relaxed">
                    {selectedTicketDetail.resposta_comunicacao}
                  </p>
                ) : (
                  <p className="text-[var(--text-muted)] italic">
                    A equipe de Comunicação ainda não registrou um parecer para este ticket.
                  </p>
                )}

                {selectedTicketDetail.motivo_cancelamento && (
                  <p className="text-rose-700 dark:text-rose-300 bg-rose-500/10 p-2.5 rounded-lg border border-rose-500/20">
                    <strong>Motivo registrado:</strong> {selectedTicketDetail.motivo_cancelamento}
                  </p>
                )}

                <p className="text-[11px] text-[var(--text-muted)]">
                  Aprovação, alteração de status e respostas oficiais são restritas à equipe de Comunicação.
                </p>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* ── 8. MODAL IN-APP DE EXCLUSÃO SEGURA ── */}
      <Modal
        isOpen={Boolean(deletingTicket)}
        onClose={() => !isDeleting && setDeletingTicket(null)}
        title="Excluir Solicitação"
        subtitle="Esta ação removerá permanentemente o ticket de comunicação."
        icon={<Trash2 className="w-5 h-5" />}
        maxWidth="sm"
        footer={
          <div className="flex items-center justify-end gap-2 w-full">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={isDeleting}
              onClick={() => setDeletingTicket(null)}
              className="min-h-[44px]"
            >
              Cancelar
            </Button>
            <Button
              type="button"
              variant="danger"
              size="sm"
              disabled={isDeleting}
              onClick={handleConfirmDelete}
              className="min-h-[44px]"
            >
              {isDeleting ? 'Excluindo...' : 'Confirmar Exclusão'}
            </Button>
          </div>
        }
      >
        {deletingTicket && (
          <div className="space-y-3 text-sm text-[var(--text-secondary)]">
            <p>
              Tem certeza que deseja excluir a solicitação{' '}
              <strong className="text-[var(--text-primary)]">&ldquo;{deletingTicket.titulo}&rdquo;</strong>?
            </p>
            <p className="text-xs text-[var(--text-muted)]">
              Caso este ticket já esteja em produção, considere alterar o status para Cancelado em vez de excluí-lo.
            </p>
          </div>
        )}
      </Modal>
    </div>
  );
}
