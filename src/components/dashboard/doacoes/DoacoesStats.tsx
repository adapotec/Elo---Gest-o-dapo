'use client';

import React from 'react';
import { Gift, TrendingUp, Users, HeartHandshake } from 'lucide-react';
import { FieldInfo } from '@/components/ui/FieldInfo';

interface DoacoesStatsProps {
  totalDoacoesValor: number;
  totalDoacoesCount: number;
  totalAvulsasMes: number;
  totalProgramasCount: number;
  programasAtivosCount: number;
  mrrTotal: number;
  totalDoadoresCount: number;
}

export function DoacoesStats({
  totalDoacoesValor,
  totalDoacoesCount,
  totalAvulsasMes,
  totalProgramasCount,
  programasAtivosCount,
  mrrTotal,
  totalDoadoresCount,
}: DoacoesStatsProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      <div className="p-5 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-elevated)] shadow-[var(--shadow-card)] flex items-center justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <span className="text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1">
            Arrecadado (Avulso)
            <FieldInfo text="Soma das doações avulsas financeiras de acordo com os filtros ativos. Também exibe o acumulado do mês corrente." />
          </span>
          <p className="font-display text-2xl font-bold text-[var(--text-primary)] truncate">
            {totalDoacoesValor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
          </p>
          <p className="text-[11px] text-[var(--text-muted)] truncate">
            {totalDoacoesCount} {totalDoacoesCount === 1 ? 'registro' : 'registros'} • Mês:{' '}
            {totalAvulsasMes.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
          </p>
        </div>
        <div className="w-11 h-11 rounded-xl bg-[var(--color-primary-soft)] text-[var(--color-primary)] flex items-center justify-center shrink-0">
          <Gift className="w-5 h-5" />
        </div>
      </div>

      <div className="p-5 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-elevated)] shadow-[var(--shadow-card)] flex items-center justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <span className="text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1">
            MRR Recorrente
            <FieldInfo text="Receita Mensal Recorrente (Monthly Recurring Revenue) proveniente das assinaturas ativas via Asaas." />
          </span>
          <p className="font-display text-2xl font-bold text-[var(--color-success)] truncate">
            {mrrTotal.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
          </p>
          <p className="text-[11px] text-[var(--text-muted)] truncate">
            Assinaturas ativas mensais
          </p>
        </div>
        <div className="w-11 h-11 rounded-xl bg-[var(--color-success-soft)] text-[var(--color-success)] flex items-center justify-center shrink-0">
          <TrendingUp className="w-5 h-5" />
        </div>
      </div>

      <div className="p-5 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-elevated)] shadow-[var(--shadow-card)] flex items-center justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <span className="text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1">
            Programas de Captação
            <FieldInfo text="Campanhas e programas permanentes de financiamento institucional cadastrados." />
          </span>
          <p className="font-display text-2xl font-bold text-emerald-600 dark:text-emerald-400">
            {totalProgramasCount}
          </p>
          <p className="text-[11px] text-[var(--text-muted)] truncate">
            {programasAtivosCount} {programasAtivosCount === 1 ? 'programa ativo' : 'programas ativos'}
          </p>
        </div>
        <div className="w-11 h-11 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
          <HeartHandshake className="w-5 h-5" />
        </div>
      </div>

      <div className="p-5 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-elevated)] shadow-[var(--shadow-card)] flex items-center justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <span className="text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1">
            Doadores Únicos
            <FieldInfo text="Base unificada entre assinantes recorrentes e doadores avulsos conforme filtros aplicados." />
          </span>
          <p className="font-display text-2xl font-bold text-amber-600 dark:text-amber-400">
            {totalDoadoresCount}
          </p>
          <p className="text-[11px] text-[var(--text-muted)] truncate">
            Base consolidada de apoio
          </p>
        </div>
        <div className="w-11 h-11 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
          <Users className="w-5 h-5" />
        </div>
      </div>
    </div>
  );
}
