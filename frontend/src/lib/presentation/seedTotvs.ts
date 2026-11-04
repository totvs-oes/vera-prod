import type { Slide, Block } from '@/types/presentation';

// Modelo inicial baseado no deck TOTVS: slides institucionais como imagens fixas + slides de dados
// já com blocos ligados a tokens. Serve de ponto de partida editável no Montador de Apresentações.

let _n = 0;
const id = () => `seed-${_n++}-${Math.random().toString(36).slice(2, 7)}`;

type Pos = { x: number; y: number; w: number; h: number };
const image = (n: number): Slide => ({ id: id(), theme: 'dark', background: `/deck/totvs/Slide${n}.png`, blocks: [] });
const slide = (theme: 'dark' | 'light', blocks: Block[]): Slide => ({ id: id(), theme, blocks });
const heading = (text: string, pos: Pos = { x: 80, y: 56, w: 1120, h: 72 }): Block => ({ id: id(), type: 'heading', text, pos });
const kpiGrid = (kpis: { label: string; token: string }[], pos: Pos = { x: 80, y: 170, w: 1120, h: 360 }): Block => ({ id: id(), type: 'kpiGrid', kpis, pos });
const table = (columns: { label: string; token: string }[], pos: Pos = { x: 80, y: 170, w: 1120, h: 460 }): Block => ({ id: id(), type: 'table', loop: 'estimativas', columns, pos });

export function totvsSeedSlides(): Slide[] {
  _n = 0;
  return [
    image(1),  // Capa
    image(2),  // Posicionamento
    image(3),  // Agentes Inteligentes
    image(4),  // Por que embarcar
    image(5),  // Etapas do projeto
    image(6),  // Divisória — Resumo
    // Sumário executivo (dados)
    slide('dark', [
      heading('Sumário Executivo'),
      kpiGrid([
        { label: 'Automações', token: '{{proposta.totalProcessos}}' },
        { label: 'Total de horas', token: '{{proposta.totalHoras}}' },
        { label: 'Retorno anual', token: '{{proposta.totalROI}}' },
        { label: 'Investimento total', token: '{{proposta.totalInvestimento}}' },
        { label: 'FTE As-Is', token: '{{proposta.fteAsIs}}' },
        { label: 'FTE To-Be', token: '{{proposta.fteToBe}}' },
        { label: 'Custo de retrabalho', token: '{{proposta.custoRetrabalho}}' },
        { label: 'Recorrente mensal', token: '{{proposta.totalRecorrente}}' },
      ]),
    ]),
    // Priorização / lista de automações (loop por estimativa)
    slide('dark', [
      heading('Automações Analisadas'),
      table([
        { label: 'Automação', token: '{{estimativa.nome}}' },
        { label: 'Tipo', token: '{{estimativa.tipo}}' },
        { label: 'Horas', token: '{{estimativa.horas}}' },
        { label: 'ROI anual', token: '{{estimativa.roi}}' },
        { label: 'Payback', token: '{{estimativa.payback}}' },
      ]),
    ]),
    // Business Case (dados)
    slide('dark', [
      heading('Business Case — Resultados Estimados'),
      kpiGrid([
        { label: 'VPL 3 anos', token: '{{bc.npv3}}' },
        { label: 'VPL 5 anos', token: '{{bc.npv5}}' },
        { label: 'VPL 7 anos', token: '{{bc.npv7}}' },
        { label: 'TIR anual', token: '{{bc.irr}}' },
        { label: 'Payback', token: '{{bc.payback}}' },
        { label: 'Economia total', token: '{{bc.economiaTotal}}' },
      ]),
    ]),
    image(14), // Divisória — Investimento
    // Investimento (dados)
    slide('dark', [
      heading('Investimentos'),
      kpiGrid([
        { label: 'Setup (desenvolvimento)', token: '{{proposta.totalSetup}}' },
        { label: 'Recorrente mensal', token: '{{proposta.totalRecorrente}}' },
      ], { x: 80, y: 160, w: 1120, h: 150 }),
      table([
        { label: 'Agente', token: '{{estimativa.nome}}' },
        { label: 'Setup', token: '{{estimativa.setup}}' },
        { label: 'Recorrente', token: '{{estimativa.recorrente}}' },
      ], { x: 80, y: 330, w: 1120, h: 330 }),
    ]),
    image(17), // Premissas
    image(18), // Etapas detalhadas
    image(19), // Obrigado
    image(20), // BC Premissas
  ];
}
