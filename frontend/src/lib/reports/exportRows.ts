import * as XLSX from 'xlsx';

// Gera e baixa um .xlsx a partir de uma lista de objetos (uma linha por objeto). Mesmo padrão
// SheetJS já usado em estimatesByClientReport.ts — centralizado aqui para reuso pelos cards de
// indicador e pelo painel "Explorar dados".
export function downloadRowsXLSX(
  rows: Record<string, unknown>[],
  filename: string,
  sheetName = 'Dados',
): void {
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31)); // limite do Excel p/ nome de aba
  const wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  const blob = new Blob([wbout], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
