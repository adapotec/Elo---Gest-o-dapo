'use client';

import { useState, useEffect } from 'react';
import { createClient } from '@/lib/supabase/client';

export interface UserRoleInfo {
  userId: string | null;
  voluntarioId: string | null;
  isBrincante: boolean;
  isAdmin: boolean;
  isComunicacao: boolean;
  canManageComunicacao: boolean;
  tipo: string | null;
  role: string | null;
  areaAtuacao: string | null;
  funcao: string | null;
  email: string | null;
  nomeCompleto: string | null;
  loading: boolean;
}

function normalizeText(value?: string | null): string {
  return (value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function detectIsComunicacao(
  areaAtuacao?: string | null,
  funcao?: string | null,
  role?: string | null
): boolean {
  const fields = [normalizeText(areaAtuacao), normalizeText(funcao), normalizeText(role)];
  const keywords = [
    'comunicac',
    'relacoes publicas',
    'story maker',
    'social media',
    'marketing',
    'audiovisual',
    'imprensa',
  ];
  return fields.some((field) => keywords.some((kw) => field.includes(kw)));
}

export function useUserRole(): UserRoleInfo {
  const [roleInfo, setRoleInfo] = useState<UserRoleInfo>(() => {
    // Leitura síncrona do cache em memória para resposta instantânea (0ms)
    if (typeof window !== 'undefined') {
      try {
        const cached = sessionStorage.getItem('elo_user_profile_cache') || localStorage.getItem('elo_user_profile_cache');
        if (cached) {
          const parsed = JSON.parse(cached);
          const isBrinc =
            parsed.isBrincante === true ||
            parsed.tipo === 'brincante' ||
            parsed.role === 'brincante' ||
            parsed.role === 'voluntario_brincante';
          const isAdm = parsed.isAdmin === true || parsed.role === 'admin';
          const isCom =
            parsed.isComunicacao === true ||
            detectIsComunicacao(parsed.areaAtuacao || parsed.area_atuacao, parsed.funcao, parsed.role);

          return {
            userId: parsed.userId || null,
            voluntarioId: parsed.voluntarioId || null,
            isBrincante: isBrinc,
            isAdmin: isAdm,
            isComunicacao: isCom,
            canManageComunicacao: parsed.canManageComunicacao === true || isCom || isAdm,
            tipo: parsed.tipo || null,
            role: parsed.role || null,
            areaAtuacao: parsed.areaAtuacao || parsed.area_atuacao || null,
            funcao: parsed.funcao || null,
            email: parsed.email || null,
            nomeCompleto: parsed.name || parsed.nome_completo || null,
            loading: false,
          };
        }
      } catch (e) {
        console.warn('Erro ao ler cache de papel do usuário:', e);
      }
    }

    return {
      userId: null,
      voluntarioId: null,
      isBrincante: false,
      isAdmin: false,
      isComunicacao: false,
      canManageComunicacao: false,
      tipo: null,
      role: null,
      areaAtuacao: null,
      funcao: null,
      email: null,
      nomeCompleto: null,
      loading: true,
    };
  });

  useEffect(() => {
    let isMounted = true;

    async function checkRole() {
      try {
        const supabase = createClient();
        const { data: { user } } = await supabase.auth.getUser();

        if (!user) {
          if (isMounted) {
            setRoleInfo((prev) => ({ ...prev, loading: false }));
          }
          return;
        }

        const volQuery = user.email
          ? supabase
              .from('voluntarios')
              .select('id, tipo, funcao, area_atuacao, nome_completo')
              .or(`auth_user_id.eq.${user.id},email.ilike.${user.email}`)
              .limit(1)
              .maybeSingle()
          : supabase
              .from('voluntarios')
              .select('id, tipo, funcao, area_atuacao, nome_completo')
              .eq('auth_user_id', user.id)
              .limit(1)
              .maybeSingle();

        const [respProfile, respVol] = await Promise.all([
          supabase
            .from('profiles')
            .select('role, nome_completo, email, area_atuacao')
            .eq('id', user.id)
            .maybeSingle(),
          volQuery,
        ]);

        const profile = respProfile?.data;
        const vol = respVol?.data;

        const isBrinc =
          vol?.tipo === 'brincante' ||
          profile?.role === 'brincante' ||
          profile?.role === 'voluntario_brincante';

        const resolvedArea = profile?.area_atuacao?.trim() || vol?.area_atuacao?.trim() || null;
        const resolvedFuncao = vol?.funcao?.trim() || null;
        const resolvedRole = profile?.role || vol?.funcao || null;
        const isAdm = profile?.role === 'admin';
        const isCom =
          detectIsComunicacao(profile?.area_atuacao, vol?.funcao, profile?.role) ||
          detectIsComunicacao(vol?.area_atuacao, vol?.funcao, profile?.role);
        const canManageCom = isCom || isAdm;

        const updated: UserRoleInfo = {
          userId: user.id,
          voluntarioId: vol?.id || null,
          isBrincante: isBrinc,
          isAdmin: isAdm,
          isComunicacao: isCom,
          canManageComunicacao: canManageCom,
          tipo: vol?.tipo || null,
          role: resolvedRole,
          areaAtuacao: resolvedArea,
          funcao: resolvedFuncao,
          email: user.email || null,
          nomeCompleto: profile?.nome_completo || vol?.nome_completo || null,
          loading: false,
        };

        if (isMounted) {
          setRoleInfo(updated);
        }

        // Atualiza cache compartilhado do sistema
        try {
          const cached = sessionStorage.getItem('elo_user_profile_cache') || localStorage.getItem('elo_user_profile_cache');
          const prev = cached ? JSON.parse(cached) : {};
          const merged = {
            ...prev,
            userId: user.id,
            voluntarioId: vol?.id || null,
            tipo: vol?.tipo || null,
            isBrincante: isBrinc,
            isAdmin: isAdm,
            isComunicacao: isCom,
            canManageComunicacao: canManageCom,
            areaAtuacao: resolvedArea,
            funcao: resolvedFuncao,
            role: resolvedRole,
            email: user.email || prev.email || null,
            nome_completo: updated.nomeCompleto || prev.nome_completo || null,
          };
          sessionStorage.setItem('elo_user_profile_cache', JSON.stringify(merged));
          localStorage.setItem('elo_user_profile_cache', JSON.stringify(merged));
        } catch (e) {}
      } catch (err) {
        console.error('Erro ao verificar papéis de acesso do usuário:', err);
        if (isMounted) {
          setRoleInfo((prev) => ({ ...prev, loading: false }));
        }
      }
    }

    checkRole();

    return () => {
      isMounted = false;
    };
  }, []);

  return roleInfo;
}
