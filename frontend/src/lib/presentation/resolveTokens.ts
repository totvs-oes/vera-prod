import type { ProposalData, EstimateItem } from '@/lib/proposal-generators';
import { deriveAnaliseTecnica, VEREDITO_OPTIONS, type AnaliseTecnica } from '@/lib/ai-calculator';

// Resolve os tokens {{escopo.campo}} de uma apresentação a partir dos dados da proposta + métricas
// de BC. "proposta/bc" são valores únicos; "estimativa/analiseTecnica" são por item (loop).

export interface BcMetrics {
  npv3: number; npv5: number; npv7: number; irr: number | null; paybackMonths: number | null; totalCostSavings: number;
}

export interface EstimativaChart {
  name: string; horas: number; roi: number; payback: number; investimento: number; setup: number; recorrente: number;
}

export interface TokenContext {
  proposta: Record<string, string>;
  estimativas: Record<string, string>[]; // cada item carrega chaves "estimativa.*" e "analiseTecnica.*"
  estimativasChart: EstimativaChart[];    // valores numéricos por automação (para gráficos)
  bc: Record<string, string>;
}

const brl = (v: number) => (Number.isFinite(v) ? v : 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
const horas = (v: number | string) => (typeof v === 'number' ? `${v.toFixed(0)}h` : String(v || '—'));
const snap = (e: EstimateItem, k: string) => Number((((e.row?.metrics_snapshot ?? {}) as Record<string, unknown>)[k]) ?? 0);
const recorrenteDe = (e: EstimateItem) => Number(e.row?.custo_medio_rpa ?? 0) * (1 + Number(e.row?.margem_recorrente ?? 0) / 100);

export function buildTokenContext(data: ProposalData, bc: BcMetrics | null): TokenContext {
  const est = data.estimates;
  const totalHoras = est.reduce((a, e) => a + (typeof e.results.propostaHoras === 'number' ? e.results.propostaHoras : 0), 0);
  const totalROI = est.reduce((a, e) => a + e.results.beneficiosAnuais, 0);
  const totalInvest = est.reduce((a, e) => a + e.results.custoPropostaTotal, 0);
  const totalSetup = est.reduce((a, e) => a + Number(e.row?.custo_implantacao ?? 0), 0);
  const totalRec = est.reduce((a, e) => a + recorrenteDe(e), 0);
  const fteAsIs = est.reduce((a, e) => a + snap(e, 'fteAsIs'), 0);
  const fteToBe = est.reduce((a, e) => a + snap(e, 'fteToBe'), 0);
  const retrabalho = est.reduce((a, e) => a + snap(e, 'custoRetrabalho'), 0);

  const proposta: Record<string, string> = {
    clientName: data.clientName,
    titulo: data.titulo,
    responsavel: data.responsavel,
    dataGeracao: data.dataGeracao,
    validadeDias: String(data.validadeDias),
    totalProcessos: String(est.length),
    totalHoras: horas(totalHoras),
    totalROI: brl(totalROI),
    totalInvestimento: brl(totalInvest),
    totalSetup: brl(totalSetup),
    totalRecorrente: brl(totalRec),
    fteAsIs: fteAsIs.toFixed(2),
    fteToBe: fteToBe.toFixed(2),
    custoRetrabalho: brl(retrabalho),
    introducao: data.introducao ?? '',
    condicoesComerciais: data.condicoesComerciais ?? '',
    premissasAdicionais: data.premissasAdicionais ?? '',
  };

  const estimativas = est.map((e) => {
    const m: Record<string, string> = {
      'estimativa.nome': e.nome,
      'estimativa.tipo': e.type.toUpperCase(),
      'estimativa.area': e.area || '—',
      'estimativa.viabilidade': e.results.viabilidade,
      'estimativa.horas': horas(e.results.propostaHoras),
      'estimativa.roi': brl(e.results.beneficiosAnuais),
      'estimativa.payback': `${e.results.paybackEstimado.toFixed(1)} meses`,
      'estimativa.investimento': brl(e.results.custoPropostaTotal),
      'estimativa.setup': brl(Number(e.row?.custo_implantacao ?? 0)),
      'estimativa.recorrente': brl(recorrenteDe(e)),
      'estimativa.sistemas': e.row?.sistemas_utilizados || '—',
      'analiseTecnica.veredito': '—', 'analiseTecnica.score': '—', 'analiseTecnica.esforcoHoras': '—', 'analiseTecnica.senioridade': '—',
    };
    if (e.type === 'ai') {
      const at = (e.row?.analise_tecnica ?? {}) as Partial<AnaliseTecnica>;
      if (at.veredito || (Array.isArray(at.scorecard) && at.scorecard.some((x) => x?.nota != null))) {
        const atd = deriveAnaliseTecnica(at as AnaliseTecnica);
        m['analiseTecnica.veredito'] = VEREDITO_OPTIONS.find((o) => o.value === at.veredito)?.label ?? '—';
        m['analiseTecnica.score'] = String(atd.score);
        m['analiseTecnica.esforcoHoras'] = `${atd.esforcoHoras}h`;
        m['analiseTecnica.senioridade'] = atd.senioridade;
      }
    }
    return m;
  });

  const bcMap: Record<string, string> = bc ? {
    npv3: brl(bc.npv3), npv5: brl(bc.npv5), npv7: brl(bc.npv7),
    irr: bc.irr != null ? `${(bc.irr * 100).toFixed(1)}%` : '—',
    payback: bc.paybackMonths != null ? `${bc.paybackMonths}m` : '—',
    economiaTotal: brl(bc.totalCostSavings),
  } : { npv3: '—', npv5: '—', npv7: '—', irr: '—', payback: '—', economiaTotal: '—' };

  const estimativasChart: EstimativaChart[] = est.map((e) => ({
    name: e.nome,
    horas: typeof e.results.propostaHoras === 'number' ? e.results.propostaHoras : 0,
    roi: e.results.beneficiosAnuais,
    payback: e.results.paybackEstimado,
    investimento: e.results.custoPropostaTotal,
    setup: Number(e.row?.custo_implantacao ?? 0),
    recorrente: recorrenteDe(e),
  }));

  return { proposta, estimativas, estimativasChart, bc: bcMap };
}

// Substitui {{escopo.campo}} num texto. `item` = linha do loop (estimativa) quando aplicável.
export function resolveText(text: string, ctx: TokenContext, item?: Record<string, string>): string {
  if (!text) return '';
  return text.replace(/\{\{\s*([a-zA-Z]+)\.([a-zA-Z0-9_]+)\s*\}\}/g, (full, scope: string, field: string) => {
    if (scope === 'estimativa' || scope === 'analiseTecnica') return item?.[`${scope}.${field}`] ?? full;
    if (scope === 'proposta') return ctx.proposta[field] ?? full;
    if (scope === 'bc') return ctx.bc[field] ?? full;
    return ''; // app.* (resolvido em fase futura) ou desconhecido
  });
}
