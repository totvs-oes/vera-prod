import type { MatrixData } from '@/lib/custom-indicator-engine';

export interface PivotRow {
  key: unknown;   // dimensão 1 (categoria / Eixo X)
  key2?: unknown; // dimensão 2 (série / coluna)
  value: number;
}

// Converte as linhas de um pivot do servidor ({key, key2, value}) no formato "largo" MatrixData
// esperado pelo IndicatorGroupedBarChart (uma linha por categoria, uma coluna por série). Assim o
// indicador de catálogo com "Cruzar por" reaproveita o mesmo gráfico do builder legado.
export function pivotRowsToMatrix(
  rows: PivotRow[],
  label1: (key: unknown) => string,
  label2: (key: unknown) => string,
): MatrixData {
  const categoryKey = 'category';
  const catOrder: string[] = [];
  const seriesTotals = new Map<string, number>();
  const byCat = new Map<string, Record<string, string | number>>();

  for (const r of rows) {
    const cat = label1(r.key);
    const ser = label2(r.key2);
    if (!byCat.has(cat)) { byCat.set(cat, { [categoryKey]: cat }); catOrder.push(cat); }
    byCat.get(cat)![ser] = r.value;
    seriesTotals.set(ser, (seriesTotals.get(ser) ?? 0) + r.value);
  }

  // Séries ordenadas pelo total (desc) — legenda/cores estáveis em todas as barras.
  const seriesKeys = Array.from(seriesTotals.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([k]) => k);

  // Garante que toda categoria tenha todas as séries (0 quando ausente).
  const matrixRows = catOrder.map((cat) => {
    const row = byCat.get(cat)!;
    for (const s of seriesKeys) if (!(s in row)) row[s] = 0;
    return row;
  });

  return {
    rows: matrixRows,
    categoryKey,
    seriesKeys,
    truncatedGroups: { shown: catOrder.length, total: catOrder.length },
    truncatedSeries: { shown: seriesKeys.length, total: seriesKeys.length },
  };
}
