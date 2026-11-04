import type { ProposalData, EstimateItem } from '@/lib/proposal-generators';

// Modelo de slides do deck ao vivo — fiel ao template TOTVS. Os slides INSTITUCIONAIS (arte
// fixa) usam as próprias imagens exportadas do .pptx (idênticos); os de DADOS são reconstruídos
// no mesmo estilo (teal/ciano/amarelo-limão), preenchidos com os dados da proposta.

export type SlideKind = 'image' | 'priorization' | 'bc' | 'agents' | 'investment' | 'blocks';

export interface DeckSlide {
  id: string;
  kind: SlideKind;
  title: string;
  notes: string;
  data: Record<string, unknown>;
}

export interface SavedBC {
  id: string;
  clientName: string;
  perpetuityGrowth: number;
  premises: Record<string, unknown>;
  automations: unknown[];
  recurringCosts: unknown[];
}

const IMG = (n: number) => `/deck/totvs/Slide${n}.png`;
const brl = (v: number) => (Number.isFinite(v) ? v : 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
const horas = (v: number | string) => (typeof v === 'number' ? `${v.toFixed(0)}h` : String(v || '—'));
const snap = (e: EstimateItem, k: string) => Number((((e.row?.metrics_snapshot ?? {}) as Record<string, unknown>)[k]) ?? 0);
const recorrenteDe = (e: EstimateItem) => Number(e.row?.custo_medio_rpa ?? 0) * (1 + Number(e.row?.margem_recorrente ?? 0) / 100);
const chunk = <T,>(arr: T[], n: number): T[][] => { const o: T[][] = []; for (let i = 0; i < arr.length; i += n) o.push(arr.slice(i, i + n)); return o; };

export function buildSlides(data: ProposalData, bc: SavedBC | null): DeckSlide[] {
  const s: DeckSlide[] = [];
  const est = data.estimates;
  const img = (id: string, n: number, title: string, notes: string) =>
    s.push({ id, kind: 'image', title, notes, data: { src: IMG(n) } });

  const totalHoras = est.reduce((a, e) => a + (typeof e.results.propostaHoras === 'number' ? e.results.propostaHoras : 0), 0);
  const totalROI = est.reduce((a, e) => a + e.results.beneficiosAnuais, 0);
  const totalInvest = est.reduce((a, e) => a + e.results.custoPropostaTotal, 0);
  const totalSetup = est.reduce((a, e) => a + Number(e.row?.custo_implantacao ?? 0), 0);
  const totalRec = est.reduce((a, e) => a + recorrenteDe(e), 0);
  const fteAsIs = est.reduce((a, e) => a + snap(e, 'fteAsIs'), 0);
  const fteToBe = est.reduce((a, e) => a + snap(e, 'fteToBe'), 0);
  const retrabalho = est.reduce((a, e) => a + snap(e, 'custoRetrabalho'), 0);
  const roiPct = totalInvest > 0 ? ((totalROI - totalInvest) / totalInvest) * 100 : 0;

  // 1–6 institucionais (arte fixa)
  img('cover', 1, 'Capa', `Abertura para ${data.clientName}. ${est.length} agente(s), ROI anual ${brl(totalROI)}.`);
  img('manifesto', 2, 'Trusted Advisor', 'Posicionamento: traduzimos tecnologia em resultado de negócio.');
  img('quadrant', 3, 'Agentes Inteligentes', 'De algoritmos/chatbots a assistentes, copilotos e agentes inteligentes.');
  img('why', 4, 'Por que embarcar', 'Foco no ROI, tecnologia de ponta e produtividade.');
  img('stages', 5, 'Etapas do Projeto', 'Discovery → Implantação → Sustentação.');
  img('div-resumo', 6, 'Resumo de Automações', 'Visão consolidada das automações.');

  // 7 — Priorização + KPIs (DADOS)
  s.push({
    id: 'prioriz', kind: 'priorization', title: 'Sugestão de Priorização das Automações',
    notes: `${est.length} automações, ${horas(totalHoras)} de dev, ROI ${roiPct.toFixed(1)}%, retorno anual ${brl(totalROI)}.`,
    data: {
      kpis: [
        { label: 'Automações analisadas', value: String(est.length) },
        { label: 'Total de horas (Dev)', value: horas(totalHoras) },
        { label: 'ROI estimado', value: `${roiPct.toFixed(1)}%` },
        { label: 'Retorno anual estimado', value: brl(totalROI), sub: `Retorno mensal: ${brl(totalROI / 12)}` },
        { label: 'FTE As Is', value: fteAsIs.toFixed(2) },
        { label: 'FTE To Be', value: fteToBe.toFixed(2), sub: `Redução de ${(fteAsIs - fteToBe).toFixed(2)} FTEs` },
        { label: 'Custo de retrabalho', value: brl(retrabalho) },
        { label: 'Retorno em 3 anos', value: brl(totalROI * 3) },
      ],
      points: est.map((e) => ({
        name: e.nome,
        esforco: typeof e.results.propostaHoras === 'number' ? e.results.propostaHoras : 0,
        retorno: Math.round(e.results.beneficiosAnuais),
        payback: e.results.paybackEstimado,
      })),
      rank: [...est].sort((a, b) => b.results.beneficiosAnuais - a.results.beneficiosAnuais).map((e, i) => ({
        pos: String(i + 1).padStart(2, '0'), nome: e.nome,
        esforco: horas(e.results.propostaHoras), ganho: brl(e.results.beneficiosAnuais),
      })),
    },
  });

  // 8 — Business Case (DADOS)
  s.push({
    id: 'bc', kind: 'bc', title: 'Business Case — Resultados Estimados',
    notes: bc ? 'VPL, TIR, payback e fluxo de caixa do business case do cliente.' : 'Nenhum business case cadastrado para este cliente.',
    data: { bc },
  });

  // 9–13 — Agentes Identificados (DADOS) — 3 por slide, como o template
  const groups = chunk(est, 3);
  groups.forEach((g, gi) => {
    s.push({
      id: `agents-${gi}`, kind: 'agents', title: `Agentes Identificados (${gi + 1}/${groups.length})`,
      notes: g.map((e) => e.nome).join(', '),
      data: {
        part: `${gi + 1}/${groups.length}`,
        agents: g.map((e) => ({
          nome: e.nome,
          tipo: e.type.toUpperCase(),
          atividades: String(e.row?.passo_a_passo || '')
            .split(/\r?\n/).map((l) => l.replace(/^\s*[-•\d.]+\s*/, '').trim()).filter(Boolean).slice(0, 7),
        })),
      },
    });
  });

  // 14 — divisória Investimento (arte fixa)
  img('div-invest', 14, 'Investimento', 'Condições de investimento.');

  // 15 — Investimento (DADOS)
  s.push({
    id: 'investment', kind: 'investment', title: 'Investimentos',
    notes: `Setup ${brl(totalSetup)} e recorrente mensal ${brl(totalRec)}.`,
    data: {
      setup: brl(totalSetup), recorrente: brl(totalRec),
      rows: est.map((e) => ({ nome: e.nome, setup: brl(Number(e.row?.custo_implantacao ?? 0)), recorrente: brl(recorrenteDe(e)) })),
    },
  });

  // 17–20 institucionais (arte fixa)
  img('premises', 17, 'Premissas e Pontos de Atenção', 'Premissas de infra, acessos, segurança e escopo.');
  img('etapas', 18, 'Etapas do Projeto (detalhe)', 'Documentação MIT-041, desenvolvimento, homologação e sustentação.');
  img('thanks', 19, 'Obrigado!', 'Alinhe próximos passos.');
  img('bc-premissas', 20, 'Business Case — Premissas', 'WACC, IR/CSLL, inflação e meritocracia.');

  return s;
}
