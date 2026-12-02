export type Temperature = 'quente' | 'morno' | 'frio';
export type Priority = 'alta' | 'media' | 'baixa';
export type Technology = 'RPA' | 'IA';

// 5 blocos fixos do Pipeline — nunca criados/editados/excluídos/reordenados pelo usuário.
// Mantido em sincronia manual com PIPELINE_BLOCKS em backend/src/routes/pipeline.ts.
export const PIPELINE_BLOCKS = [
  { key: 'qualificacao', name: 'Qualificação' },
  { key: 'documentacao', name: 'Documentação' },
  { key: 'proposta', name: 'Proposta' },
  { key: 'cancelado', name: 'Cancelado' },
  { key: 'finalizado', name: 'Finalizado' },
] as const;

export type BlockKey = typeof PIPELINE_BLOCKS[number]['key'];

export interface PipelineColumn {
  id: string;
  name: string;
  description: string;
  position: number;
  color: string;
  isDefault: boolean;
  hidden: boolean;
  blockKey: BlockKey;
  createdBy: string | null;
}

export interface PipelineClient {
  id: string;
  cnpj: string | null;
  name: string;
}

export interface PipelineCard {
  id: string;
  columnId: string;
  position: number;
  clientId: string | null;
  clientName: string;
  responsible: string;
  temperature: Temperature;
  priority: Priority;
  technology: Technology;
  currentStatus: string;
  blocked: boolean;
  blockedReason: string;
  winReason: string;
  lossReason: string;
  estimatedValue: number;
  scoreFinancial: number;
  scoreOpportunities: number;
  scoreConversion: number;
  scoreUrgency: number;
  scoreData: number;
  scoreComplexity: number;
  nextStep: string;
  notes: string;
  lastContactAt: string | null;
  fastAssessmentResponsible: string;
  nomeFantasia: string;
  clienteTCloud: boolean | null;
  codigoT: string;
  probableSaleDate: string | null;
  clienteUnidade: boolean | null;
  unidadeNome: string;
  segmento: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PipelineHistoryEntry {
  id: string;
  cardId: string;
  action: string;
  detail: string;
  oldValue: string;
  newValue: string;
  authorName: string | null;
  createdBy?: string | null;
  createdAt: string;
}

export function calcScore(card: PipelineCard): number {
  const sum = card.scoreFinancial + card.scoreConversion + card.scoreUrgency;
  return Math.round((sum / 15) * 100);
}

export function isStale(card: PipelineCard, days = 7): boolean {
  const diff = Date.now() - new Date(card.updatedAt).getTime();
  return diff > days * 24 * 60 * 60 * 1000;
}

export function isSaleOverdue(card: PipelineCard): boolean {
  if (!card.probableSaleDate) return false;
  const saleDate = new Date(card.probableSaleDate.slice(0, 10) + 'T00:00:00');
  const now = new Date();
  const saleYM = saleDate.getFullYear() * 12 + saleDate.getMonth();
  const nowYM = now.getFullYear() * 12 + now.getMonth();
  return saleYM < nowYM;
}

export const TEMP_LABELS: Record<Temperature, string> = {
  quente: 'Quente',
  morno: 'Morno',
  frio: 'Frio',
};

export const PRIORITY_LABELS: Record<Priority, string> = {
  alta: 'Alta',
  media: 'Média',
  baixa: 'Baixa',
};

export const ACTION_LABELS: Record<string, string> = {
  moved: 'Movido',
  contact: 'Contato registrado',
  updated: 'Atualizado',
  blocked: 'Bloqueado',
  unblocked: 'Desbloqueado',
  comment: 'Comentário',
};

export const emptyCard = (columnId: string): Omit<PipelineCard, 'id' | 'createdAt' | 'updatedAt'> => ({
  columnId,
  position: 0,
  clientId: null,
  clientName: '',
  responsible: '',
  temperature: 'morno',
  priority: 'media',
  technology: 'IA',
  currentStatus: '',
  blocked: false,
  blockedReason: '',
  winReason: '',
  lossReason: '',
  estimatedValue: 0,
  scoreFinancial: 3,
  scoreOpportunities: 3,
  scoreConversion: 3,
  scoreUrgency: 3,
  scoreData: 3,
  scoreComplexity: 3,
  nextStep: '',
  notes: '',
  lastContactAt: null,
  fastAssessmentResponsible: '',
  nomeFantasia: '',
  clienteTCloud: null,
  codigoT: '',
  probableSaleDate: null,
  clienteUnidade: null,
  unidadeNome: '',
  segmento: null,
});
