import { useState, useCallback } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Save, Loader2, Bot, BrainCircuit } from 'lucide-react';
import { apiUpdateEstimate } from '@/lib/api';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import {
  DECISAO_OPTIONS,
  ENTRADA_DADOS_OPTIONS,
  ESTABILIDADE_OPTIONS,
  CAPTCHA_OPTIONS,
  FREQUENCIA_OPTIONS,
  PICOS_OPTIONS,
  ETAPAS_OPTIONS,
  DIFICULDADE_OPTIONS,
  APLICACOES_OPTIONS,
  CITRIX_OPTIONS,
  ESCANEADOS_OPTIONS,
  ESTRUTURADO_OPTIONS,
} from '@/lib/rpa-calculator';
import {
  PADRAO_ERP_OPTIONS,
  RACIOCINIO_OPTIONS,
  AI_APRENDIZADO_OPTIONS,
  AI_ETAPAS_OPTIONS,
  AI_DIFICULDADE_OPTIONS,
  AI_APLICACOES_OPTIONS,
  AI_APIS_OPTIONS,
  AI_NAO_ESTRUTURADO_OPTIONS,
} from '@/lib/ai-calculator';

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

type ColType = 'text' | 'number' | 'select';

interface SelectOption { value: string; label: string }

interface Col {
  key: string;
  label: string;
  type: ColType;
  width: number;
  section: string;
  prefix?: string;
  suffix?: string;
  options?: SelectOption[];
  min?: number;
  max?: number;
  step?: number;
}

// ─────────────────────────────────────────────────────────────────────────────
// Shared column blocks
// ─────────────────────────────────────────────────────────────────────────────

const ID_COLS: Col[] = [
  { section: 'Identificação', key: 'nome',                  label: 'Nome',                          type: 'text',   width: 200 },
  { section: 'Identificação', key: 'area',                  label: 'Área',                          type: 'text',   width: 160 },
  { section: 'Identificação', key: 'sistemasUtilizados',    label: 'Sistemas Utilizados',           type: 'text',   width: 180 },
  { section: 'Identificação', key: 'clienteJaPossuiApis',   label: 'Cliente Já Possui As APIs?',    type: 'text',   width: 220 },
  { section: 'Identificação', key: 'passoAPasso',           label: 'Passo a Passo',                 type: 'text',   width: 200 },
  { section: 'Identificação', key: 'linkEspecificacao',     label: 'Link Especificação',            type: 'text',   width: 160 },
];

const METRICS_COLS: Col[] = [
  { section: 'Métricas', key: 'frequencia',          label: 'Frequência',         type: 'select', width: 150, options: FREQUENCIA_OPTIONS.map(o => ({ value: o.value, label: o.label })) },
  { section: 'Métricas', key: 'volumeTransacoes',    label: 'Vol. Transações',    type: 'number', width: 110, min: 0 },
  { section: 'Métricas', key: 'tempoMedioTransacao', label: 'Tempo Médio (min)',  type: 'number', width: 120, min: 0 },
  { section: 'Métricas', key: 'qtdColaboradores',    label: 'Qtd. Colaboradores', type: 'number', width: 120, min: 1 },
  { section: 'Métricas', key: 'custoTotalMensal',    label: 'Custo Mensal',       type: 'number', width: 130, min: 0, prefix: 'R$' },
  { section: 'Métricas', key: 'cargaHorariaDiaria',  label: 'CH Diária (h)',      type: 'number', width: 100, min: 0 },
  { section: 'Métricas', key: 'mediaDiasMes',        label: 'Dias/Mês',           type: 'number', width: 80,  min: 0 },
  { section: 'Métricas', key: 'mediaErrosHumanos',   label: 'Erros Humanos (%)',  type: 'number', width: 120, min: 0, max: 100, step: 0.1 },
];

const ESTIMATE_COLS: Col[] = [
  { section: 'Estimativa', key: 'documentacao',          label: 'Documentação (h)',  type: 'number', width: 120, min: 0, suffix: 'h' },
  { section: 'Estimativa', key: 'homologacao',            label: 'Homologação (h)',   type: 'number', width: 120, min: 0, suffix: 'h' },
  { section: 'Estimativa', key: 'operacaoAssistida',     label: 'Op. Assistida (h)', type: 'number', width: 120, min: 0, suffix: 'h' },
  { section: 'Estimativa', key: 'acrescimoHoras',        label: 'Acréscimo (h)',     type: 'number', width: 110, suffix: 'h' },
  { section: 'Estimativa', key: 'margemPercentual',      label: 'Margem (%)',        type: 'number', width: 90,  min: 0, step: 0.1, suffix: '%' },
  { section: 'Estimativa', key: 'percentualSustentacao', label: '% Sustentação',     type: 'number', width: 110, min: 0, step: 0.1, suffix: '%' },
  { section: 'Estimativa', key: 'custoMedioRPA',         label: 'Valor Recorrente',  type: 'number', width: 130, min: 0, prefix: 'R$' },
  { section: 'Estimativa', key: 'comentarios',            label: 'Comentários',       type: 'text',   width: 220 },
];

// ─────────────────────────────────────────────────────────────────────────────
// RPA-specific column blocks
// ─────────────────────────────────────────────────────────────────────────────

const RPA_VIAB_COLS: Col[] = [
  { section: 'Viabilidade', key: 'decisaoRegras',  label: 'Tipo de Decisão',  type: 'select', width: 220, options: DECISAO_OPTIONS.map(o => ({ value: o.value, label: o.label })) },
  { section: 'Viabilidade', key: 'entradaDados',   label: 'Entrada de Dados', type: 'select', width: 200, options: ENTRADA_DADOS_OPTIONS.map(o => ({ value: o.value, label: o.label })) },
  { section: 'Viabilidade', key: 'mudancaProcesso',label: 'Estab. Processo',  type: 'select', width: 200, options: ESTABILIDADE_OPTIONS.map(o => ({ value: o.value, label: o.label })) },
  { section: 'Viabilidade', key: 'mudancaSistema', label: 'Estab. Sistemas',  type: 'select', width: 200, options: ESTABILIDADE_OPTIONS.map(o => ({ value: o.value, label: o.label })) },
  { section: 'Viabilidade', key: 'captcha',        label: 'CAPTCHA',          type: 'select', width: 90,  options: CAPTCHA_OPTIONS.map(o => ({ value: o.value, label: o.label })) },
];

const RPA_COMPLEX_COLS: Col[] = [
  { section: 'Complexidade', key: 'picosProcesso',         label: 'Picos',                type: 'select', width: 200, options: PICOS_OPTIONS.map(o => ({ value: o.value, label: o.label })) },
  { section: 'Complexidade', key: 'qtdEtapas',             label: 'Qtd. Etapas',          type: 'select', width: 140, options: ETAPAS_OPTIONS.map(o => ({ value: o.value, label: o.label })) },
  { section: 'Complexidade', key: 'dificuldadeDecisoes',   label: 'Dificuldade',          type: 'select', width: 180, options: DIFICULDADE_OPTIONS.map(o => ({ value: o.value, label: o.label })) },
  { section: 'Complexidade', key: 'mediaCasosIncompletos', label: 'Casos Incompletos (%)',type: 'number', width: 140, min: 0, max: 100, step: 0.1 },
  { section: 'Complexidade', key: 'qtdAplicacoes',         label: 'Nº Aplicações',        type: 'select', width: 130, options: APLICACOES_OPTIONS.map(o => ({ value: o.value, label: o.label })) },
  { section: 'Complexidade', key: 'citrixVDI',             label: 'Citrix/VDI',           type: 'select', width: 100, options: CITRIX_OPTIONS.map(o => ({ value: o.value, label: o.label })) },
  { section: 'Complexidade', key: 'percentualDigital',     label: '% Digital',            type: 'number', width: 90,  min: 0, max: 100, suffix: '%' },
  { section: 'Complexidade', key: 'dadosEscaneados',       label: 'Dados Escaneados',     type: 'select', width: 140, options: ESCANEADOS_OPTIONS.map(o => ({ value: o.value, label: o.label })) },
  { section: 'Complexidade', key: 'percentualEstruturado', label: '% Estruturados',       type: 'select', width: 140, options: ESTRUTURADO_OPTIONS.map(o => ({ value: o.value, label: o.label })) },
];

// ─────────────────────────────────────────────────────────────────────────────
// AI-specific column blocks
// ─────────────────────────────────────────────────────────────────────────────

const AI_VIAB_COLS: Col[] = [
  { section: 'Viabilidade', key: 'padraoERP',            label: 'Padrão ERP',         type: 'select', width: 160, options: PADRAO_ERP_OPTIONS.map(o => ({ value: o.value, label: o.label })) },
  { section: 'Viabilidade', key: 'nivelRaciocinio',      label: 'Nível Raciocínio',   type: 'select', width: 200, options: RACIOCINIO_OPTIONS.map(o => ({ value: o.value, label: o.label })) },
  { section: 'Viabilidade', key: 'entradaDados',         label: 'Entrada de Dados',   type: 'select', width: 200, options: ENTRADA_DADOS_OPTIONS.map(o => ({ value: o.value, label: o.label })) },
  { section: 'Viabilidade', key: 'estabilidadeProcesso', label: 'Estab. Processo',    type: 'select', width: 200, options: ESTABILIDADE_OPTIONS.map(o => ({ value: o.value, label: o.label })) },
  { section: 'Viabilidade', key: 'estabilidadeSistemas', label: 'Estab. Sistemas',    type: 'select', width: 200, options: ESTABILIDADE_OPTIONS.map(o => ({ value: o.value, label: o.label })) },
  { section: 'Viabilidade', key: 'autenticacaoAvancada', label: 'Autenticação Avç.',  type: 'select', width: 130, options: CAPTCHA_OPTIONS.map(o => ({ value: o.value, label: o.label })) },
];

const AI_COMPLEX_COLS: Col[] = [
  { section: 'Complexidade', key: 'aprendizadoContinuo',    label: 'Aprendizado',          type: 'select', width: 180, options: AI_APRENDIZADO_OPTIONS.map(o => ({ value: o.value, label: o.label })) },
  { section: 'Complexidade', key: 'qtdEtapas',              label: 'Qtd. Etapas',          type: 'select', width: 140, options: AI_ETAPAS_OPTIONS.map(o => ({ value: o.value, label: o.label })) },
  { section: 'Complexidade', key: 'dificuldadeDecisoes',    label: 'Dificuldade',          type: 'select', width: 180, options: AI_DIFICULDADE_OPTIONS.map(o => ({ value: o.value, label: o.label })) },
  { section: 'Complexidade', key: 'mediaCasosIncompletos',  label: 'Casos Incompletos (%)',type: 'number', width: 140, min: 0, max: 100, step: 0.1 },
  { section: 'Complexidade', key: 'qtdAplicacoes',          label: 'Nº Aplicações',        type: 'select', width: 130, options: AI_APLICACOES_OPTIONS.map(o => ({ value: o.value, label: o.label })) },
  { section: 'Complexidade', key: 'apisIntegrados',         label: 'APIs Integradas',      type: 'select', width: 180, options: AI_APIS_OPTIONS.map(o => ({ value: o.value, label: o.label })) },
  { section: 'Complexidade', key: 'percentualDigital',      label: '% Digital',            type: 'number', width: 90,  min: 0, max: 100, suffix: '%' },
  { section: 'Complexidade', key: 'dadosEscaneados',        label: 'Dados Escaneados',     type: 'select', width: 140, options: ESCANEADOS_OPTIONS.map(o => ({ value: o.value, label: o.label })) },
  { section: 'Complexidade', key: 'percentualNaoEstruturado', label: '% Não Estruturado',  type: 'select', width: 160, options: AI_NAO_ESTRUTURADO_OPTIONS.map(o => ({ value: o.value, label: o.label })) },
];

// ─────────────────────────────────────────────────────────────────────────────
// Final per-technology column sets
// ─────────────────────────────────────────────────────────────────────────────

const RPA_COLS: Col[] = [...ID_COLS, ...RPA_VIAB_COLS, ...METRICS_COLS, ...RPA_COMPLEX_COLS, ...ESTIMATE_COLS];
const AI_COLS:  Col[] = [...ID_COLS, ...AI_VIAB_COLS,  ...METRICS_COLS, ...AI_COMPLEX_COLS,  ...ESTIMATE_COLS];

// ─────────────────────────────────────────────────────────────────────────────
// DB field mapping (col key → DB column name)
// ─────────────────────────────────────────────────────────────────────────────

const DB_MAP: Record<string, string> = {
  nome:                    'nome',
  area:                    'area',
  sistemasUtilizados:      'sistemas_utilizados',
  clienteJaPossuiApis:     'cliente_ja_possui_apis',
  passoAPasso:             'passo_a_passo',
  linkEspecificacao:       'link_especificacao',
  // RPA viability
  decisaoRegras:           'decisao_regras',
  entradaDados:            'entrada_dados',
  mudancaProcesso:         'mudanca_processo',
  mudancaSistema:          'mudanca_sistema',
  captcha:                 'captcha',
  // AI viability
  padraoERP:               'padrao_erp',
  nivelRaciocinio:         'nivel_raciocinio',
  estabilidadeProcesso:    'estabilidade_processo',
  estabilidadeSistemas:    'estabilidade_sistemas',
  autenticacaoAvancada:    'autenticacao_avancada',
  // Metrics
  frequencia:              'frequencia',
  volumeTransacoes:        'volume_transacoes',
  tempoMedioTransacao:     'tempo_medio_transacao',
  qtdColaboradores:        'qtd_colaboradores',
  custoTotalMensal:        'custo_total_mensal',
  cargaHorariaDiaria:      'carga_horaria_diaria',
  mediaDiasMes:            'media_dias_mes',
  mediaErrosHumanos:       'media_erros_humanos',
  // RPA complexity
  picosProcesso:           'picos_processo',
  qtdEtapas:               'qtd_etapas',
  dificuldadeDecisoes:     'dificuldade_decisoes',
  mediaCasosIncompletos:   'media_casos_incompletos',
  qtdAplicacoes:           'qtd_aplicacoes',
  citrixVDI:               'citrix_vdi',
  percentualDigital:       'percentual_digital',
  dadosEscaneados:         'dados_escaneados',
  percentualEstruturado:   'percentual_estruturado',
  // AI complexity
  aprendizadoContinuo:     'aprendizado_continuo',
  apisIntegrados:          'apis_integrados',
  percentualNaoEstruturado:'percentual_nao_estruturado',
  // Estimate
  documentacao:            'documentacao',
  homologacao:             'homologacao',
  operacaoAssistida:       'operacao_assistida',
  acrescimoHoras:          'acrescimo_horas',
  margemPercentual:        'margem_percentual',
  percentualSustentacao:   'percentual_sustentacao',
  custoMedioRPA:           'custo_medio_rpa',
  custoImplantacao:        'custo_implantacao',
  comentarios:             'comentarios',
};

function getValue(row: any, edits: Record<string, unknown>, key: string): string | number {
  if (key in edits) return edits[key] as string | number;
  const dbCol = DB_MAP[key] ?? key;
  const val = row[dbCol];
  if (val === null || val === undefined) return '';
  return val;
}

// ─────────────────────────────────────────────────────────────────────────────
// Build full API body from raw DB row
// ─────────────────────────────────────────────────────────────────────────────

function dbRowToApiBody(row: any): Record<string, unknown> {
  const isAI = row.type === 'ai';
  return {
    type:                     row.type,
    nomeAutomacao:             isAI ? '' : (row.nome ?? ''),
    nomeAgente:                isAI ? (row.nome ?? '') : '',
    cliente:                   row.cliente ?? '',
    clienteId:                 row.client_id != null ? String(row.client_id) : null,
    area:                     row.area ?? '',
    responsavel:               row.responsavel ?? '',
    sistemasUtilizados:        row.sistemas_utilizados ?? '',
    clienteJaPossuiApis:       row.cliente_ja_possui_apis ?? '',
    passoAPasso:               row.passo_a_passo ?? '',
    linkEspecificacao:         row.link_especificacao ?? '',
    entradaDados:              row.entrada_dados ?? '',
    decisaoRegras:             row.decisao_regras ?? null,
    mudancaProcesso:           row.mudanca_processo ?? null,
    mudancaSistema:            row.mudanca_sistema ?? null,
    captcha:                   row.captcha ?? null,
    padraoERP:                 row.padrao_erp ?? null,
    nivelRaciocinio:           row.nivel_raciocinio ?? null,
    estabilidadeProcesso:      row.estabilidade_processo ?? null,
    estabilidadeSistemas:      row.estabilidade_sistemas ?? null,
    autenticacaoAvancada:      row.autenticacao_avancada ?? null,
    frequencia:                row.frequencia ?? '',
    volumeTransacoes:          Number(row.volume_transacoes ?? 0),
    tempoMedioTransacao:       Number(row.tempo_medio_transacao ?? 0),
    qtdColaboradores:          Number(row.qtd_colaboradores ?? 0),
    custoTotalMensal:          Number(row.custo_total_mensal ?? 0),
    cargaHorariaDiaria:        Number(row.carga_horaria_diaria ?? 0),
    mediaDiasMes:              Number(row.media_dias_mes ?? 0),
    mediaErrosHumanos:         Number(row.media_erros_humanos ?? 0),
    qtdEtapas:                 row.qtd_etapas ?? '',
    dificuldadeDecisoes:       row.dificuldade_decisoes ?? '',
    mediaCasosIncompletos:     Number(row.media_casos_incompletos ?? 0),
    qtdAplicacoes:             row.qtd_aplicacoes ?? '',
    citrixVDI:                 row.citrix_vdi ?? null,
    percentualDigital:         Number(row.percentual_digital ?? 0),
    dadosEscaneados:           row.dados_escaneados ?? null,
    percentualEstruturado:     row.percentual_estruturado ?? null,
    picosProcesso:             row.picos_processo ?? null,
    tiposAcoes:                row.tipos_acoes ?? null,
    aprendizadoContinuo:       row.aprendizado_continuo ?? null,
    apisIntegrados:            row.apis_integrados ?? null,
    percentualNaoEstruturado:  row.percentual_nao_estruturado ?? null,
    documentacao:              Number(row.documentacao ?? 0),
    homologacao:               Number(row.homologacao ?? 0),
    operacaoAssistida:         Number(row.operacao_assistida ?? 0),
    acrescimoHoras:            Number(row.acrescimo_horas ?? 0),
    margemPercentual:          Number(row.margem_percentual ?? 15),
    percentualSustentacao:     Number(row.percentual_sustentacao ?? 5),
    custoMedioRPA:             Number(row.custo_medio_rpa ?? 0),
    custoImplantacao:          Number(row.custo_implantacao ?? 0),
    margemRecorrente:          Number(row.margem_recorrente ?? 0),
    comentarios:               row.comentarios ?? '',
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Cell component
// ─────────────────────────────────────────────────────────────────────────────

function Cell({
  col,
  value,
  dirty,
  onChange,
}: {
  col: Col;
  value: string | number;
  dirty: boolean;
  onChange: (v: string | number) => void;
}) {
  const baseClass = cn(
    'w-full bg-transparent text-xs outline-none border-0 py-1.5',
    'focus:ring-1 focus:ring-inset focus:ring-primary/60',
    dirty && 'bg-amber-400/20',
  );

  return (
    <td
      className={cn('p-0 border-r border-border last:border-r-0 relative', dirty && 'bg-amber-400/20')}
      style={{ minWidth: col.width, maxWidth: col.width }}
    >
      <div className="flex items-center">
        {col.prefix && (
          <span className="pl-1.5 text-[10px] text-muted-foreground select-none shrink-0">{col.prefix}</span>
        )}

        {col.type === 'select' ? (
          <select
            value={value as string}
            onChange={e => onChange(e.target.value)}
            className={cn(baseClass, 'px-1.5 cursor-pointer appearance-none')}
            style={{ flex: 1 }}
          >
            <option value="">—</option>
            {col.options!.map(o => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        ) : col.type === 'number' ? (
          <input
            type="number"
            value={value}
            min={col.min}
            max={col.max}
            step={col.step ?? 1}
            onChange={e => onChange(e.target.value === '' ? 0 : Number(e.target.value))}
            className={cn(baseClass, 'px-1.5', col.prefix && 'pl-0.5', col.suffix && 'pr-0.5')}
            style={{ flex: 1 }}
          />
        ) : (
          <input
            type="text"
            value={value as string}
            onChange={e => onChange(e.target.value)}
            className={cn(baseClass, 'px-2')}
            style={{ flex: 1 }}
          />
        )}

        {col.suffix && (
          <span className="pr-1.5 text-[10px] text-muted-foreground select-none shrink-0">{col.suffix}</span>
        )}
      </div>

      {dirty && (
        <span className="absolute top-0.5 right-0.5 w-1.5 h-1.5 rounded-full bg-amber-400 pointer-events-none" />
      )}
    </td>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Sub-table component
// ─────────────────────────────────────────────────────────────────────────────

function EstimateTable({
  cols,
  rows,
  edits,
  onCellChange,
}: {
  cols: Col[];
  rows: any[];
  edits: Record<string, Record<string, string | number>>;
  onCellChange: (rowId: string, key: string, value: string | number) => void;
}) {
  const sections = Array.from(new Set(cols.map(c => c.section)));
  const sectionSpans = sections.map(sec => ({ sec, cols: cols.filter(c => c.section === sec) }));

  return (
    <table className="border-collapse text-xs" style={{ tableLayout: 'fixed' }}>
      <thead className="sticky top-0 z-10">
        <tr className="bg-muted/80 border-b border-border">
          {sectionSpans.map(({ sec, cols: sCols }) => (
            <th
              key={sec}
              colSpan={sCols.length}
              className="px-2 py-1 text-left text-[10px] font-bold uppercase tracking-wider text-primary border-r border-border last:border-r-0"
              style={{ minWidth: sCols.reduce((a, c) => a + c.width, 0) }}
            >
              {sec}
            </th>
          ))}
        </tr>
        <tr className="bg-muted border-b-2 border-border">
          {cols.map(col => (
            <th
              key={col.key}
              className="px-2 py-1.5 text-left text-[10px] font-semibold uppercase tracking-wide text-muted-foreground border-r border-border last:border-r-0 whitespace-nowrap"
              style={{ minWidth: col.width, maxWidth: col.width }}
            >
              {col.label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="divide-y divide-border">
        {rows.map((row, i) => (
          <tr
            key={row.id}
            className={cn('hover:bg-muted/20', i % 2 === 0 ? 'bg-background' : 'bg-muted/10')}
          >
            {cols.map(col => {
              const rowEdits = edits[row.id] ?? {};
              const dirty = col.key in rowEdits;
              const value = getValue(row, rowEdits, col.key);
              return (
                <Cell
                  key={col.key}
                  col={col}
                  value={value}
                  dirty={dirty}
                  onChange={v => onCellChange(row.id, col.key, v)}
                />
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Modal
// ─────────────────────────────────────────────────────────────────────────────

interface Props {
  clienteName: string;
  rows: any[];
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
}

export function EstimateBulkEditModal({ clienteName, rows, open, onClose, onSaved }: Props) {
  const [edits, setEdits] = useState<Record<string, Record<string, string | number>>>({});
  const [saving, setSaving] = useState(false);

  const rpaRows = rows.filter(r => r.type !== 'ai');
  const aiRows  = rows.filter(r => r.type === 'ai');
  const hasBoth = rpaRows.length > 0 && aiRows.length > 0;

  const setCell = useCallback((rowId: string, key: string, value: string | number) => {
    setEdits(prev => ({
      ...prev,
      [rowId]: { ...(prev[rowId] ?? {}), [key]: value },
    }));
  }, []);

  const dirtyCount = Object.values(edits).filter(r => Object.keys(r).length > 0).length;

  const handleSave = async () => {
    const dirtyIds = Object.keys(edits).filter(id => Object.keys(edits[id]).length > 0);
    if (dirtyIds.length === 0) { onClose(); return; }

    setSaving(true);
    try {
      await Promise.all(
        dirtyIds.map(id => {
          const row = rows.find(r => r.id === id);
          if (!row) return Promise.resolve();

          const body = dbRowToApiBody(row);
          const rowEdits = edits[id];
          const merged: Record<string, unknown> = { ...body };

          for (const [key, val] of Object.entries(rowEdits)) {
            if (key === 'nome') {
              if (row.type === 'ai') merged.nomeAgente = val;
              else merged.nomeAutomacao = val;
            } else {
              merged[key] = val;
            }
          }
          return apiUpdateEstimate(id, merged);
        })
      );

      toast.success('Estimativas salvas', {
        description: `${dirtyIds.length} ${dirtyIds.length === 1 ? 'estimativa atualizada' : 'estimativas atualizadas'}.`,
      });
      setEdits({});
      onSaved();
      onClose();
    } catch (err: any) {
      toast.error('Erro', { description: err.message });
    } finally {
      setSaving(false);
    }
  };

  const handleClose = () => {
    if (dirtyCount > 0 && !confirm('Existem alterações não salvas. Deseja sair?')) return;
    setEdits({});
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={v => { if (!v) handleClose(); }}>
      <DialogContent
        className="flex flex-col p-0 gap-0"
        style={{ maxWidth: '97vw', width: '97vw', maxHeight: '92vh' }}
      >
        <DialogHeader className="px-5 pt-5 pb-3 border-b border-border shrink-0">
          <DialogTitle className="text-base font-semibold">
            Editar estimativas — {clienteName}
          </DialogTitle>
          <p className="text-xs text-muted-foreground">
            Edite os campos diretamente na tabela. Células em amarelo indicam alterações pendentes.
          </p>
        </DialogHeader>

        <div className="flex-1 overflow-auto min-h-0">
          <div className="flex flex-col">
            {rpaRows.length > 0 && (
              <>
                {hasBoth && (
                  <div className="flex items-center gap-2 px-4 py-2 bg-muted/50 border-b border-border sticky top-0 z-20">
                    <Bot className="w-3.5 h-3.5 text-primary" />
                    <span className="text-xs font-semibold text-primary uppercase tracking-wider">RPA</span>
                    <span className="text-[10px] text-muted-foreground">({rpaRows.length} estimativa{rpaRows.length !== 1 ? 's' : ''})</span>
                  </div>
                )}
                <EstimateTable
                  cols={RPA_COLS}
                  rows={rpaRows}
                  edits={edits}
                  onCellChange={setCell}
                />
              </>
            )}

            {aiRows.length > 0 && (
              <>
                {hasBoth && (
                  <div className="flex items-center gap-2 px-4 py-2 bg-muted/50 border-b border-border border-t sticky top-0 z-20">
                    <BrainCircuit className="w-3.5 h-3.5 text-violet-500" />
                    <span className="text-xs font-semibold text-violet-500 uppercase tracking-wider">IA</span>
                    <span className="text-[10px] text-muted-foreground">({aiRows.length} estimativa{aiRows.length !== 1 ? 's' : ''})</span>
                  </div>
                )}
                <EstimateTable
                  cols={AI_COLS}
                  rows={aiRows}
                  edits={edits}
                  onCellChange={setCell}
                />
              </>
            )}
          </div>
        </div>

        <div className="px-5 py-3 border-t border-border shrink-0 flex items-center justify-between gap-3">
          <p className="text-xs text-muted-foreground">
            {dirtyCount > 0
              ? <span className="text-amber-500 font-medium">{dirtyCount} {dirtyCount === 1 ? 'linha modificada' : 'linhas modificadas'}</span>
              : 'Nenhuma alteração pendente'
            }
          </p>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={handleClose} disabled={saving}>
              Cancelar
            </Button>
            <Button size="sm" onClick={handleSave} disabled={saving || dirtyCount === 0}>
              {saving
                ? <><Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" />Salvando…</>
                : <><Save className="w-3.5 h-3.5 mr-1" />Salvar{dirtyCount > 0 ? ` (${dirtyCount})` : ''}</>
              }
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
