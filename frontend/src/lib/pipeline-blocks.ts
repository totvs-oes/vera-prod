import { PipelineCard, PipelineColumn, BlockKey } from '@/types/pipeline';

// Blocos "ativos" do funil (etapa ainda em andamento, sem contar Cancelado/Finalizado).
export const ACTIVE_BLOCKS: BlockKey[] = ['qualificacao', 'documentacao', 'proposta'];
// Blocos considerados na Taxa de Conversão — exclui "Qualificação", que ainda não é negócio em curso.
export const FUNNEL_BLOCKS: BlockKey[] = ['documentacao', 'proposta', 'cancelado', 'finalizado'];

// Resolve o bloco atual de um card a partir da coluna em que ele está.
export function makeCardBlockKeyResolver(columns: PipelineColumn[]): (card: PipelineCard) => BlockKey | undefined {
  const map = new Map(columns.map(c => [c.id, c.blockKey]));
  return (card: PipelineCard) => map.get(card.columnId);
}
