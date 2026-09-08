import { FileSpreadsheet } from 'lucide-react';
import { ReportCard } from './ReportCard';
import { downloadEstimatesByClientXLSX } from '@/lib/reports/estimatesByClientReport';

// Lista de relatórios disponíveis — adicionar um relatório novo é só empurrar mais um item
// aqui, reaproveitando o ReportCard.
const REPORTS = [
  {
    id: 'estimates-by-client',
    icon: FileSpreadsheet,
    title: 'Estimativas por Cliente',
    description: 'Exporta todas as estimativas cadastradas, agrupadas por cliente, com todos os campos da Calculadora, do Painel Executivo e os dados financeiros.',
    onDownload: downloadEstimatesByClientXLSX,
  },
];

export function ReportsSection() {
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-widest mb-3">Relatórios</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {REPORTS.map(report => (
          <ReportCard
            key={report.id}
            icon={report.icon}
            title={report.title}
            description={report.description}
            onDownload={report.onDownload}
          />
        ))}
      </div>
    </div>
  );
}
