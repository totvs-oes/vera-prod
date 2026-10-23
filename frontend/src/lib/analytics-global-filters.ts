import type { IndicatorFilters } from '@/types/customIndicator';
import type { AnalyticsCatalog, FilterSpec } from '@/types/analytics';

// Traduz a barra de filtros global da tela "Meus Indicadores" (IndicatorFilters) em filtros do
// catálogo (FilterSpec[]), para aplicar também aos indicadores de catálogo. Cada fonte tem
// nomes de campo próprios — só adiciona um filtro se a fonte REALMENTE tiver aquele campo (checa
// o catálogo), então é seguro para qualquer fonte. Combinado (AND) com os filtros do indicador.
export function globalFiltersToCatalog(
  sourceKey: string,
  filters: IndicatorFilters,
  catalog: AnalyticsCatalog | null,
): FilterSpec[] {
  const source = catalog?.sources.find((s) => s.key === sourceKey);
  if (!source) return [];
  const has = (key: string) => source.fields.some((f) => f.key === key);
  const out: FilterSpec[] = [];

  // Bloco: cards usam block_key; estimativas usam current_block.
  if (filters.blocks.length) {
    if (has('block_key')) out.push({ field: 'block_key', op: 'in', value: filters.blocks });
    else if (has('current_block')) out.push({ field: 'current_block', op: 'in', value: filters.blocks });
  }
  // Temperatura: só cards têm.
  if (filters.temperature.length && has('temperature')) {
    out.push({ field: 'temperature', op: 'in', value: filters.temperature });
  }
  // Segmento do cliente: presente em quase todas as fontes.
  if (filters.segments.length && has('segmento')) {
    out.push({ field: 'segmento', op: 'in', value: filters.segments });
  }
  // Período: aplica na coluna de data da fonte (created_at em cards/clients; saved_at nas demais).
  if (filters.dateFrom || filters.dateTo) {
    const dateField = has('created_at') ? 'created_at' : has('saved_at') ? 'saved_at' : null;
    if (dateField) {
      if (filters.dateFrom) out.push({ field: dateField, op: 'gte', value: filters.dateFrom });
      if (filters.dateTo) out.push({ field: dateField, op: 'lte', value: filters.dateTo });
    }
  }
  // Ativo/inativo: só estimativas têm o campo `ativo`. 'todas' não filtra.
  if (filters.ativo !== 'todas' && has('ativo')) {
    out.push({ field: 'ativo', op: 'eq', value: filters.ativo === 'ativas' });
  }
  return out;
}
