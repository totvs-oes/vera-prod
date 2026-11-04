import type { Slide, Block, SlideTheme } from '@/types/presentation';

// Slides prontos (layouts) já com blocos posicionados e tokens — ponto de partida sem código.
// Cada build() gera ids novos a cada inserção.

const uid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2));
type Pos = { x: number; y: number; w: number; h: number };

const heading = (text: string, pos: Pos = { x: 80, y: 56, w: 1120, h: 72 }, align?: 'center'): Block =>
  ({ id: uid(), type: 'heading', text, pos, ...(align ? { align } : {}) });
const rich = (text: string, pos: Pos, align?: 'center'): Block =>
  ({ id: uid(), type: 'richText', text, pos, ...(align ? { align } : {}) });
const kpis = (items: { label: string; token: string }[], pos: Pos): Block =>
  ({ id: uid(), type: 'kpiGrid', kpis: items, pos });
const table = (columns: { label: string; token: string }[], pos: Pos): Block =>
  ({ id: uid(), type: 'table', loop: 'estimativas', columns, pos });
const loopCards = (columns: { label: string; token: string }[], pos: Pos): Block =>
  ({ id: uid(), type: 'loopCards', loop: 'estimativas', columns, pos });

const slide = (theme: SlideTheme, blocks: Block[]): Slide => ({ id: uid(), theme, blocks });

export interface SlidePreset { key: string; label: string; build: () => Slide }

export const SLIDE_PRESETS: SlidePreset[] = [
  {
    key: 'capa', label: 'Capa',
    build: () => slide('dark', [
      heading('{{proposta.titulo}}', { x: 100, y: 240, w: 1080, h: 120 }),
      rich('{{proposta.clientName}}', { x: 100, y: 370, w: 1080, h: 60 }),
      rich('Gerado em {{proposta.dataGeracao}} · {{proposta.responsavel}}', { x: 100, y: 440, w: 1080, h: 50 }),
    ]),
  },
  {
    key: 'sumario', label: 'Sumário executivo',
    build: () => slide('dark', [
      heading('Sumário Executivo'),
      kpis([
        { label: 'Automações', token: '{{proposta.totalProcessos}}' },
        { label: 'Total de horas', token: '{{proposta.totalHoras}}' },
        { label: 'Retorno anual', token: '{{proposta.totalROI}}' },
        { label: 'Investimento total', token: '{{proposta.totalInvestimento}}' },
        { label: 'FTE As-Is', token: '{{proposta.fteAsIs}}' },
        { label: 'FTE To-Be', token: '{{proposta.fteToBe}}' },
        { label: 'Custo de retrabalho', token: '{{proposta.custoRetrabalho}}' },
        { label: 'Recorrente mensal', token: '{{proposta.totalRecorrente}}' },
      ], { x: 80, y: 170, w: 1120, h: 440 }),
    ]),
  },
  {
    key: 'automacoes-tabela', label: 'Automações (tabela)',
    build: () => slide('dark', [
      heading('Automações Analisadas'),
      table([
        { label: 'Automação', token: '{{estimativa.nome}}' },
        { label: 'Tipo', token: '{{estimativa.tipo}}' },
        { label: 'Horas', token: '{{estimativa.horas}}' },
        { label: 'ROI anual', token: '{{estimativa.roi}}' },
        { label: 'Payback', token: '{{estimativa.payback}}' },
      ], { x: 80, y: 170, w: 1120, h: 470 }),
    ]),
  },
  {
    key: 'automacoes-cards', label: 'Automações (cards)',
    build: () => slide('dark', [
      heading('Automações Analisadas'),
      loopCards([
        { label: 'Automação', token: '{{estimativa.nome}}' },
        { label: 'ROI anual', token: '{{estimativa.roi}}' },
        { label: 'Payback', token: '{{estimativa.payback}}' },
        { label: 'Horas', token: '{{estimativa.horas}}' },
      ], { x: 80, y: 170, w: 1120, h: 460 }),
    ]),
  },
  {
    key: 'investimento', label: 'Investimento',
    build: () => slide('dark', [
      heading('Investimentos'),
      kpis([
        { label: 'Setup (desenvolvimento)', token: '{{proposta.totalSetup}}' },
        { label: 'Recorrente mensal', token: '{{proposta.totalRecorrente}}' },
      ], { x: 80, y: 160, w: 1120, h: 150 }),
      table([
        { label: 'Agente', token: '{{estimativa.nome}}' },
        { label: 'Setup', token: '{{estimativa.setup}}' },
        { label: 'Recorrente', token: '{{estimativa.recorrente}}' },
      ], { x: 80, y: 330, w: 1120, h: 330 }),
    ]),
  },
  {
    key: 'business-case', label: 'Business Case',
    build: () => slide('dark', [
      heading('Business Case — Resultados Estimados'),
      kpis([
        { label: 'VPL 3 anos', token: '{{bc.npv3}}' },
        { label: 'VPL 5 anos', token: '{{bc.npv5}}' },
        { label: 'VPL 7 anos', token: '{{bc.npv7}}' },
        { label: 'TIR anual', token: '{{bc.irr}}' },
        { label: 'Payback', token: '{{bc.payback}}' },
        { label: 'Economia total', token: '{{bc.economiaTotal}}' },
      ], { x: 80, y: 170, w: 1120, h: 440 }),
    ]),
  },
  {
    key: 'obrigado', label: 'Obrigado',
    build: () => slide('dark', [
      heading('Obrigado!', { x: 100, y: 260, w: 1080, h: 110 }, 'center'),
      rich('{{proposta.responsavel}}', { x: 100, y: 390, w: 1080, h: 50 }, 'center'),
    ]),
  },
];
