export type Temperature = 'quente' | 'morno' | 'frio';
export type Priority = 'alta' | 'media' | 'baixa';
export type Technology = 'RPA' | 'IA' | 'RPA+IA';

export interface PipelineColumn {
  id: string;
  name: string;
  description: string;
  position: number;
  color: string;
  isDefault: boolean;
}

export interface PipelineCard {
  id: string;
  columnId: string;
  position: number;
  clientName: string;
  responsible: string;
  temperature: Temperature;
  priority: Priority;
  technology: Technology;
  currentStatus: string;
  blocked: boolean;
  blockedReason: string;
  opportunitiesCount: number;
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
  createdAt: string;
}

export function calcScore(card: PipelineCard): number {
  const sum =
    card.scoreFinancial +
    card.scoreOpportunities +
    card.scoreConversion +
    card.scoreUrgency +
    card.scoreData +
    card.scoreComplexity;
  return Math.round((sum / 30) * 100);
}

export function isStale(card: PipelineCard, days = 7): boolean {
  const diff = Date.now() - new Date(card.updatedAt).getTime();
  return diff > days * 24 * 60 * 60 * 1000;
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
  clientName: '',
  responsible: '',
  temperature: 'morno',
  priority: 'media',
  technology: 'RPA',
  currentStatus: '',
  blocked: false,
  blockedReason: '',
  opportunitiesCount: 0,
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
});
