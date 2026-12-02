// Apresentação comercial em HTML único, baixada da Calculadora de Viabilidade.
// O arquivo é autocontido: dados em JSON + CSS + script que monta os slides no navegador
// (rolagem de slide em slide, setas do teclado, tema claro/escuro e impressão em PDF).
// Os números vêm das mesmas funções da Calculadora, do Painel Executivo e do Business Case.

import { calculateAI } from './ai-calculator';
import { calculateRPA } from './rpa-calculator';
import { dbRowToInputs, enrichEstimateRow, aggregateClientEstimates } from './estimate-metrics';
import { calculateBusinessCase } from '@/hooks/useCalculations';
import type { SavedBusinessCase } from '@/types/businessCase';

export interface ApresentacaoAutomacao {
  nome: string;
  tipo: 'IA' | 'RPA';
  area: string;
  sistemas: string;
  passoAPasso: string;
  frequencia: string;
  volume: number;
  tempoMedioMin: number;
  colaboradores: number;
  viabilidade: string;
  esforco: string;
  horasProjeto: number | string;
  horasInvestidasMes: number;
  percentualAutomacao: number;
  beneficioAnual: number;
  paybackMeses: number;
  fteAsIs: number;
  fteToBe: number;
  implantacao: number;
  recorrenteMensal: number;
  premissasTecnicas: string;
}

export interface ApresentacaoBusinessCase {
  inicio: string;
  wacc: number;
  metrics: {
    npv3: number; npv5: number; npv7: number; npvTotal: number;
    irr: number | null; paybackMonths: number | null; totalCostSavings: number;
  };
  anos: { ano: number; economia: number; opex: number; fluxo: number; acumulado: number; fteAsIs: number; fteToBe: number }[];
}

export interface ApresentacaoDados {
  cliente: { nome: string; fantasia?: string | null; segmento?: string | null };
  geradoEm: string;
  responsavel: string;
  resumo: {
    beneficioAnual: number;
    fteAsIs: number;
    fteToBe: number;
    recorrenteMensal: number;
    implantacao: number;
    horasProjeto: number;
  };
  automacoes: ApresentacaoAutomacao[];
  bc: ApresentacaoBusinessCase | null;
  premissas: string[];
}

// Linha de `estimates` como vem de GET /api/estimates (só os campos usados aqui).
export interface EstimateRow {
  type?: string;
  nome?: string | null;
  area?: string | null;
  sistemas_utilizados?: string | null;
  passo_a_passo?: string | null;
  frequencia?: string | null;
  volume_transacoes?: number | string | null;
  tempo_medio_transacao?: number | string | null;
  qtd_colaboradores?: number | string | null;
  custo_implantacao?: number | string | null;
  analise_tecnica?: { premissas?: string | null } | null;
  [campo: string]: unknown;
}

interface MontarOpcoes {
  cliente: ApresentacaoDados['cliente'];
  responsavel: string;
  premissas: string[];
  businessCase?: SavedBusinessCase | null;
  agora?: Date;
}

function resumirBusinessCase(bc: SavedBusinessCase): ApresentacaoBusinessCase {
  const { metrics, annualSummaries } = calculateBusinessCase(bc.premises, bc.automations, bc.recurringCosts, bc.perpetuityGrowth);
  return {
    inicio: `${String(bc.premises.startMonth ?? 1).padStart(2, '0')}/${bc.premises.startYear}`,
    wacc: bc.premises.wacc,
    metrics: {
      npv3: metrics.npv3, npv5: metrics.npv5, npv7: metrics.npv7, npvTotal: metrics.npvTotal,
      irr: metrics.irr, paybackMonths: metrics.paybackMonths, totalCostSavings: metrics.totalCostSavings,
    },
    anos: annualSummaries.map(a => ({
      ano: a.year, economia: a.totalCostSavings, opex: a.totalOpex, fluxo: a.freeCashFlow,
      acumulado: a.cumulativeCashFlow, fteAsIs: a.totalFteAsIs, fteToBe: a.totalFteToBe,
    })),
  };
}

// `rows`: estimativas ativas do cliente.
export function montarDadosApresentacao(rows: EstimateRow[], opts: MontarOpcoes): ApresentacaoDados {
  const automacoes: ApresentacaoAutomacao[] = rows.map(r => {
    const isAI = r.type === 'ai';
    const inputs = dbRowToInputs(r);
    // Mesmo cálculo da lista da Calculadora (horas, payback, benefício anual).
    const res = isAI ? calculateAI(inputs) : calculateRPA(inputs);
    const en = enrichEstimateRow(r);
    return {
      nome: r.nome ?? '',
      tipo: isAI ? 'IA' : 'RPA',
      area: r.area ?? '',
      sistemas: r.sistemas_utilizados ?? '',
      passoAPasso: r.passo_a_passo ?? '',
      frequencia: r.frequencia ?? '',
      volume: Number(r.volume_transacoes ?? 0),
      tempoMedioMin: Number(r.tempo_medio_transacao ?? 0),
      colaboradores: Number(r.qtd_colaboradores ?? 0),
      viabilidade: res.viabilidade ?? '',
      esforco: res.esforco ?? '',
      horasProjeto: res.propostaHoras,
      horasInvestidasMes: Number(res.horasInvestidas ?? 0),
      percentualAutomacao: Number(res.percentualAutomacao ?? 0),
      beneficioAnual: Number(res.beneficiosAnuais ?? 0),
      paybackMeses: Number(res.paybackEstimado ?? 0),
      fteAsIs: en.fteAsIs,
      fteToBe: en.fteToBe,
      implantacao: Number(r.custo_implantacao ?? 0),
      recorrenteMensal: en.recorrenteComMargem,
      premissasTecnicas: r.analise_tecnica?.premissas ?? '',
    };
  });
  const agg = aggregateClientEstimates(rows);
  return {
    cliente: opts.cliente,
    geradoEm: (opts.agora ?? new Date()).toISOString(),
    responsavel: opts.responsavel,
    resumo: {
      beneficioAnual: agg.retornoAnualSum,
      fteAsIs: agg.fteAsIsSum,
      fteToBe: agg.fteToBeSum,
      recorrenteMensal: agg.recorrenteComMargemSum,
      implantacao: automacoes.reduce((s, a) => s + a.implantacao, 0),
      horasProjeto: automacoes.reduce((s, a) => s + (typeof a.horasProjeto === 'number' ? a.horasProjeto : 0), 0),
    },
    automacoes,
    bc: opts.businessCase ? resumirBusinessCase(opts.businessCase) : null,
    premissas: opts.premissas,
  };
}

const escHtml = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

export function gerarApresentacaoHtml(dados: ApresentacaoDados): string {
  if (dados.automacoes.length === 0) throw new Error('Nenhuma estimativa ativa para apresentar.');
  const nome = dados.cliente.fantasia || dados.cliente.nome;
  // Escapa `<` para nenhum texto dos dados (ex.: "</script>") fechar a tag antes da hora.
  const json = JSON.stringify(dados).replace(/</g, '\\u003c');
  return '<!doctype html>\n<html lang="pt-BR">\n<head>\n<meta charset="utf-8">\n'
    + '<meta name="viewport" content="width=device-width, initial-scale=1">\n'
    + `<title>${escHtml(nome)} · Viabilidade de Automação</title>\n`
    + '<link rel="preconnect" href="https://fonts.googleapis.com">\n'
    + '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n'
    + '<link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet">\n'
    + `<style>\n${CSS}\n</style>\n</head>\n<body class="deck">\n`
    + `<script id="dados" type="application/json">${json}</script>\n`
    + `<div class="scroller" id="root"></div>\n<script>\n${RUNTIME}\n</script>\n</body>\n</html>\n`;
}

export function nomeArquivoApresentacao(dados: ApresentacaoDados): string {
  const nome = (dados.cliente.fantasia || dados.cliente.nome).replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim();
  return `Apresentação - ${nome} - ${dados.geradoEm.slice(0, 10)}.html`;
}

export function baixarApresentacaoHtml(dados: ApresentacaoDados): void {
  const blob = new Blob([gerarApresentacaoHtml(dados)], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nomeArquivoApresentacao(dados);
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const CSS = String.raw`
:root{
  --bg:#060b16; --bg2:#0a1324; --surface:#0f1a30; --surface2:#14223d;
  --line:rgba(255,255,255,.08); --line2:rgba(255,255,255,.16);
  --text:#eef3fb; --text2:#c3cee2; --muted:#8593ab;
  --accent:#14b8a6; --accent2:#00a5d9; --violet:#8b7cf6;
  --good:#22c55e; --warn:#f59e0b; --bad:#ef4444;
  --glow:radial-gradient(1200px 600px at 85% -10%, rgba(0,165,217,.18), transparent 60%),
         radial-gradient(900px 500px at -10% 110%, rgba(139,124,246,.14), transparent 60%);
}
body.light{
  --bg:#f5f7fb; --bg2:#ffffff; --surface:#ffffff; --surface2:#eef3f8;
  --line:rgba(11,27,43,.09); --line2:rgba(11,27,43,.18);
  --text:#0b1b2b; --text2:#30445a; --muted:#6a7c90;
  --accent:#0a8f86; --accent2:#0077b6; --violet:#5b4fd6;
  --good:#15803d; --warn:#b45309; --bad:#b91c1c;
  --glow:radial-gradient(1100px 520px at 90% -15%, rgba(0,119,182,.10), transparent 60%);
}
*{box-sizing:border-box;margin:0;padding:0}
html,body{background:var(--bg);color:var(--text);font-family:'Plus Jakarta Sans',system-ui,sans-serif;-webkit-font-smoothing:antialiased}
body.deck{height:100vh;overflow:hidden}
.scroller{height:100vh;overflow-y:auto;scroll-snap-type:y mandatory}
.slide{min-height:100vh;scroll-snap-align:start;position:relative;display:flex;align-items:center;background:var(--glow),var(--bg);border-bottom:1px solid var(--line)}
.wrap{width:100%;max-width:1220px;margin:0 auto;padding:72px 56px}
.eyebrow{font-size:12px;font-weight:700;letter-spacing:.16em;text-transform:uppercase;color:var(--accent)}
h1{font-size:clamp(40px,6vw,76px);line-height:1.02;font-weight:800;letter-spacing:-.03em}
h2{font-size:clamp(28px,3.6vw,44px);line-height:1.1;font-weight:800;letter-spacing:-.02em;margin:10px 0 8px}
h3{font-size:18px;font-weight:700}
.lead{font-size:clamp(16px,1.5vw,20px);color:var(--text2);line-height:1.55;max-width:760px}
.muted{color:var(--muted)}
.grad{background:linear-gradient(90deg,var(--accent),var(--accent2));-webkit-background-clip:text;background-clip:text;color:transparent}
.grid{display:grid;gap:16px}
.g4{grid-template-columns:repeat(4,1fr)} .g3{grid-template-columns:repeat(3,1fr)} .g2{grid-template-columns:repeat(2,1fr)}
.card{background:var(--surface);border:1px solid var(--line);border-radius:16px;padding:20px}
.stat .v{font-size:clamp(26px,2.6vw,36px);font-weight:800;letter-spacing:-.02em;font-variant-numeric:tabular-nums}
.stat .l{font-size:13px;color:var(--muted);margin-top:6px;line-height:1.4}
.chip{display:inline-flex;align-items:center;gap:6px;font-size:12px;font-weight:600;padding:5px 10px;border-radius:999px;border:1px solid var(--line2);color:var(--text2);margin:0 6px 6px 0}
.tag{font-size:11px;font-weight:700;padding:3px 8px;border-radius:999px;background:var(--surface2);color:var(--text2)}
.tag.ia{color:var(--violet)} .tag.ok{color:var(--good)} .tag.warn{color:var(--warn)} .tag.bad{color:var(--bad)}
table{width:100%;border-collapse:collapse;font-size:14px;font-variant-numeric:tabular-nums}
th{font-size:11px;letter-spacing:.1em;text-transform:uppercase;color:var(--muted);text-align:left;font-weight:700;padding:10px 12px;border-bottom:1px solid var(--line2)}
td{padding:14px 12px;border-bottom:1px solid var(--line);color:var(--text2)}
td.n,th.n{text-align:right} td strong{color:var(--text)}
.steps{list-style:none;display:grid;gap:8px}
.steps li{display:flex;gap:10px;font-size:14px;color:var(--text2);line-height:1.45}
.steps li .b{flex:none;width:22px;height:22px;border-radius:7px;background:var(--surface2);color:var(--accent);font-size:11px;font-weight:800;display:grid;place-items:center}
.steps li.sub{color:var(--text);font-weight:700;margin-top:6px}
.steps li.hum{color:var(--muted)}
.cover{display:grid;grid-template-columns:1.4fr 1fr;gap:48px;align-items:end}
.brand{display:flex;align-items:center;gap:10px;font-weight:800;letter-spacing:.02em}
.brand .dot{width:28px;height:28px;border-radius:9px;background:linear-gradient(135deg,var(--accent),var(--accent2))}
.meta{display:grid;gap:14px}
.meta>div{border-left:2px solid var(--line2);padding-left:14px}
.meta .k{font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:var(--muted)}
.meta .v{font-size:16px;font-weight:600;margin-top:3px}
.flow{display:flex;align-items:center;gap:14px;font-size:30px;font-weight:800}
.flow .arr{color:var(--accent);font-size:22px}
.prem{columns:2;column-gap:28px}
.prem div{break-inside:avoid;margin-bottom:14px;font-size:13px;line-height:1.5;color:var(--text2)}
.prem b{display:block;color:var(--text);font-size:13px;margin-bottom:2px}
.timeline{display:grid;grid-template-columns:repeat(4,1fr);gap:16px;counter-reset:s}
.timeline .card{position:relative;padding-top:44px}
.timeline .card:before{counter-increment:s;content:counter(s,decimal-leading-zero);position:absolute;top:16px;left:20px;font-weight:800;color:var(--accent);font-size:13px}
.note{font-size:12px;color:var(--muted);margin-top:14px}
/* mapa de priorização */
.prio{display:grid;grid-template-columns:1.6fr 1fr;gap:16px;margin-top:24px;align-items:start}
.chart{width:100%;height:auto;display:block}
.chart .gl{stroke:var(--line2);stroke-dasharray:3 4}
.chart .tk{fill:var(--muted);font-size:11px;font-family:inherit}
.chart .ax{fill:var(--muted);font-size:11px;font-weight:600;font-family:inherit}
.chart .pn{fill:#0f172a;font-size:12px;font-weight:800;font-family:inherit;pointer-events:none}
.chart .pt{cursor:default;transition:opacity .15s}
.pleg{display:flex;gap:16px;flex-wrap:wrap;font-size:12px;color:var(--text2);margin-bottom:6px}
.pleg i{display:inline-block;width:10px;height:10px;border-radius:99px;margin-right:6px;vertical-align:-1px}
.plist{list-style:none;display:grid;gap:6px;padding:12px}
.plist li{display:flex;gap:10px;align-items:flex-start;padding:8px;border-radius:10px;transition:background .15s}
.plist li div{display:grid;gap:2px;font-size:13px;line-height:1.35}
.plist .muted{font-size:12px}
.pnum{flex:none;width:22px;height:22px;border-radius:99px;display:grid;place-items:center;font-size:11px;font-weight:800;color:#0f172a}
.prio.hov .pt{opacity:.25} .prio.hov .pt.on{opacity:1}
.plist li.on{background:var(--surface2)}
/* premissas técnicas */
.ptec{list-style:none;display:grid;gap:12px;margin-top:24px;counter-reset:pt}
.ptec li{position:relative;padding:16px 18px 16px 54px;font-size:15px;line-height:1.55;color:var(--text2)}
.ptec li:before{counter-increment:pt;content:counter(pt);position:absolute;left:18px;top:15px;width:24px;height:24px;border-radius:8px;background:var(--surface2);color:var(--accent);font-size:12px;font-weight:800;display:grid;place-items:center}
.auto.solo{grid-template-columns:1fr}
.auto.solo .g2{grid-template-columns:repeat(4,1fr)}
@media (max-width:900px){.auto.solo .g2{grid-template-columns:repeat(2,1fr)}}
@media (max-width:900px){.prio{grid-template-columns:1fr}}
/* controles do deck */
.ctrl{position:fixed;right:22px;top:50%;transform:translateY(-50%);display:flex;flex-direction:column;gap:9px;z-index:10}
.ctrl button{width:9px;height:9px;border-radius:99px;border:0;background:var(--line2);cursor:pointer;padding:0;transition:.2s}
.ctrl button.on{background:var(--accent);height:22px}
.theme{position:fixed;top:18px;right:22px;z-index:12;display:flex;gap:2px;padding:3px;border-radius:999px;background:var(--surface);border:1px solid var(--line2);box-shadow:0 6px 20px rgba(0,0,0,.18)}
.theme button{border:0;background:transparent;color:var(--muted);font:600 12px 'Plus Jakarta Sans',system-ui,sans-serif;padding:7px 12px;border-radius:999px;cursor:pointer;display:flex;align-items:center;gap:6px;transition:.15s}
.theme button:hover{color:var(--text)}
.theme button.on{background:var(--surface2);color:var(--text)}
.theme svg{width:14px;height:14px}
.hud{position:fixed;left:24px;bottom:18px;font-size:12px;color:var(--muted);z-index:10;font-variant-numeric:tabular-nums}
.auto{display:grid;grid-template-columns:1.15fr 1fr;gap:28px;align-items:start}
@media (max-width:900px){
  .g4{grid-template-columns:repeat(2,1fr)} .g3,.g2,.cover,.auto,.timeline{grid-template-columns:1fr} .prem{columns:1}
  .wrap{padding:56px 20px} .ctrl{display:none}
}
@media print{
  @page{size:1280px 720px;margin:0}
  body.deck{height:auto;overflow:visible} .scroller{height:auto;overflow:visible}
  .slide{height:720px;min-height:720px;page-break-after:always;break-after:page}
  .ctrl,.hud,  .slide:last-child{page-break-after:auto;break-after:auto}
  .slide{overflow:hidden} .wrap{padding:40px 64px}
  .slide h2{font-size:38px} .steps li{font-size:13px} .card{padding:16px}
    *{-webkit-print-color-adjust:exact;print-color-adjust:exact}
}
`;

const RUNTIME = String.raw`
(function(){
var D=JSON.parse(document.getElementById('dados').textContent);
var brl=function(v,d){return (v||0).toLocaleString('pt-BR',{style:'currency',currency:'BRL',maximumFractionDigits:d==null?0:d})};
var num=function(v,d){return (v||0).toLocaleString('pt-BR',{maximumFractionDigits:d==null?0:d,minimumFractionDigits:d||0})};
var kbrl=function(v){return Math.abs(v)>=1e6?'R$ '+num(v/1e6,1)+' mi':Math.abs(v)>=1e3?'R$ '+num(v/1e3,0)+' mil':brl(v)};
var esc=function(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})};
var R=D.resumo, A=D.automacoes, C=D.cliente;
var nomeCli=C.fantasia||C.nome;
var dt=new Date(D.geradoEm).toLocaleDateString('pt-BR',{day:'2-digit',month:'long',year:'numeric'});
var pbTag=function(m){return m<=12?'<span class="tag ok">Payback '+num(m,1)+' meses</span>':m<=36?'<span class="tag warn">Payback '+num(m,1)+' meses</span>':'<span class="tag bad">Payback '+num(m,1)+' meses</span>'};
var horasLib=A.reduce(function(s,a){return s+a.horasInvestidasMes*a.percentualAutomacao},0);
var soIA=A.every(function(a){return a.tipo==='IA'});
var best=A.slice().sort(function(a,b){return a.paybackMeses-b.paybackMeses})[0];
function passos(t){
  var out=[],n=0;
  String(t||'').split(/\n+/).map(function(l){return l.trim()}).filter(Boolean).forEach(function(l){
    if(/^subprocesso/i.test(l)){out.push('<li class="sub">'+esc(l.replace(/^subprocesso\s*/i,''))+'</li>');return}
    var hum=/sem ia/i.test(l); n++;
    out.push('<li class="'+(hum?'hum':'')+'"><span class="b">'+n+'</span><span>'+esc(l.replace(/\s*-\s*sem ia\s*$/i,''))+(hum?' <span class="tag">humano</span>':'')+'</span></li>');
  });
  var lim=9, shown=out.slice(0,lim);
  while(shown.length&&shown[shown.length-1].indexOf('class="sub"')>0) shown.pop();
  var resto=out.slice(shown.length).filter(function(x){return x.indexOf('class="sub"')<0}).length;
  return shown.join('')+(resto?'<li class="muted">… e mais '+resto+' etapas</li>':'');
}
function freq(f){var k=String(f||'').toLowerCase();return /mens/.test(k)?'por mês':/sem/.test(k)?'por semana':/di[aá]r/.test(k)?'por dia':/anu/.test(k)?'por ano':esc(f||'')}
var S=[];
// 1. capa
S.push('<div class="wrap"><div class="cover"><div>'+
  '<div class="brand"><span class="dot"></span>TOTVS · V.E.R.A</div>'+
  '<p class="eyebrow" style="margin-top:56px">Viabilidade de '+(soIA?'automação com IA':'automação')+'</p>'+
  '<h1 style="margin-top:14px">'+esc(nomeCli)+'<br><span class="grad">'+A.length+' processos prontos para automatizar.</span></h1>'+
  '<p class="lead" style="margin-top:20px">Diagnóstico de viabilidade técnica e financeira das automações propostas, com ganho operacional, prazo de retorno e premissas de execução.</p>'+
  '</div><div class="meta">'+
  '<div><div class="k">Cliente</div><div class="v">'+esc(C.nome)+'</div></div>'+
  (C.segmento?'<div><div class="k">Segmento</div><div class="v">'+esc(C.segmento)+'</div></div>':'')+
  '<div><div class="k">Responsável</div><div class="v">'+esc(D.responsavel||'')+'</div></div>'+
  '<div><div class="k">Data</div><div class="v">'+dt+'</div></div></div></div></div>');
// 2. resumo
S.push('<div class="wrap"><p class="eyebrow">Resumo executivo</p><h2>O que muda na operação</h2>'+
  '<p class="lead">'+A.length+' processos avaliados. O de retorno mais rápido é <strong>'+esc(best.nome)+'</strong>, com payback de '+num(best.paybackMeses,1)+' meses.</p>'+
  '<div class="grid g4" style="margin-top:36px">'+
  '<div class="card stat"><div class="v grad">'+A.length+'</div><div class="l">'+(soIA?'agentes de IA avaliados':'automações avaliadas')+'</div></div>'+
  '<div class="card stat"><div class="v">'+num(horasLib,0)+'h</div><div class="l">horas de trabalho manual liberadas por mês</div></div>'+
  '<div class="card stat"><div class="v">'+kbrl(R.beneficioAnual)+'</div><div class="l">de benefício anual estimado</div></div>'+
  '<div class="card stat"><div class="flow" style="font-size:inherit"><span class="v">'+num(R.fteAsIs,2)+'</span><span class="arr">→</span><span class="v grad">'+num(R.fteToBe,2)+'</span></div><div class="l">FTE dedicado hoje → depois da automação</div></div>'+
  '</div></div>');
// 3. mapa
S.push('<div class="wrap"><p class="eyebrow">Mapa das automações</p><h2>Onde cada agente atua</h2>'+
  '<div class="card" style="margin-top:28px;padding:8px 8px"><table><thead><tr><th>Processo</th><th>Área</th><th class="n">Horas de projeto</th><th class="n">Benefício anual</th><th class="n">Payback</th><th>Viabilidade</th></tr></thead><tbody>'+
  A.map(function(a){return '<tr><td><strong>'+esc(a.nome)+'</strong></td><td>'+esc(a.area)+'</td><td class="n">'+num(a.horasProjeto,0)+'h</td><td class="n">'+brl(a.beneficioAnual)+'</td><td class="n">'+num(a.paybackMeses,1)+' meses</td><td><span class="tag ok">'+esc(a.viabilidade)+'</span></td></tr>'}).join('')+
  '</tbody></table></div></div>');
// 4. mapa de priorização (mesmo critério do Painel Executivo)
function pbColor(m){return m<12?'#22c55e':m<=24?'#eab308':'#ef4444'}
function nice(max,n){var raw=max/n,mag=Math.pow(10,Math.floor(Math.log10(raw||1))),f=raw/mag,st=(f<=1?1:f<=2?2:f<=2.5?2.5:f<=5?5:10)*mag;return st}
(function(){
  var pts=A.map(function(a){var h=typeof a.horasProjeto==='number'?a.horasProjeto:0;return {a:a,x:h,y:a.beneficioAnual,r:Math.max(8,Math.min(28,Math.sqrt(h)*1.5))*.85,c:pbColor(a.paybackMeses)}})
    .sort(function(p,q){return q.y-p.y});
  var W=760,H=420,L=78,Rm=28,T=24,B=52,pw=W-L-Rm,ph=H-T-B;
  var mx=Math.max.apply(null,pts.map(function(p){return p.x}))||1, my=Math.max.apply(null,pts.map(function(p){return p.y}))||1;
  var sx=nice(mx*1.08,5), sy=nice(my*1.12,5), X=Math.ceil(mx*1.08/sx)*sx, Y=Math.ceil(my*1.12/sy)*sy;
  var px=function(v){return L+v/X*pw}, py=function(v){return T+ph-v/Y*ph};
  var g='';
  for(var v=0;v<=X+1e-9;v+=sx) g+='<line x1="'+px(v)+'" x2="'+px(v)+'" y1="'+T+'" y2="'+(T+ph)+'" class="gl"/><text x="'+px(v)+'" y="'+(T+ph+18)+'" text-anchor="middle" class="tk">'+num(v)+'h</text>';
  for(var w=0;w<=Y+1e-9;w+=sy) g+='<line x1="'+L+'" x2="'+(L+pw)+'" y1="'+py(w)+'" y2="'+py(w)+'" class="gl"/><text x="'+(L-10)+'" y="'+(py(w)+4)+'" text-anchor="end" class="tk">R$'+num(w/1000)+'k</text>';
  g+='<text x="'+(L+pw/2)+'" y="'+(H-8)+'" text-anchor="middle" class="ax">Esforço (horas de projeto)</text>';
  g+='<text transform="translate(16 '+(T+ph/2)+') rotate(-90)" text-anchor="middle" class="ax">Retorno anual estimado (R$)</text>';
  var groups=[];
  pts.forEach(function(p,i){p.i=i;p.cx=px(p.x);p.cy=py(p.y);
    var g0=groups.filter(function(g){return Math.hypot(g.cx-p.cx,g.cy-p.cy)<Math.max(g.r,p.r)*0.9})[0];
    if(g0){g0.items.push(p);g0.r=Math.max(g0.r,p.r)} else groups.push({cx:p.cx,cy:p.cy,r:p.r,c:p.c,items:[p]});});
  var dots=groups.map(function(gp){
    var lab=gp.items.map(function(p){return p.i+1}).join('·'), r=Math.max(gp.r, 9+lab.length*3.6);
    var ids=gp.items.map(function(p){return p.i}).join(' ');
    var tit=gp.items.map(function(p){return (p.i+1)+'. '+p.a.nome+' · '+num(p.x)+'h · '+brl(p.y)+'/ano · payback '+num(p.a.paybackMeses,1)+' meses'}).join('\n');
    return '<g class="pt" data-p="'+ids+'"><circle cx="'+gp.cx+'" cy="'+gp.cy+'" r="'+r+'" fill="'+gp.c+'" fill-opacity=".88" stroke="var(--bg)" stroke-width="2"/><text x="'+gp.cx+'" y="'+(gp.cy+4)+'" text-anchor="middle" class="pn">'+lab+'</text><title>'+esc(tit)+'</title></g>'}).reverse().join('');
  var leg=pts.map(function(p,i){return '<li data-p="'+i+'"><span class="pnum" style="background:'+p.c+'">'+(i+1)+'</span><div><strong>'+esc(p.a.nome)+'</strong><span class="muted">'+num(p.x)+'h · '+brl(p.y)+'/ano · '+num(p.a.paybackMeses,1)+' meses</span></div></li>'}).join('');
  S.push('<div class="wrap"><p class="eyebrow">Mapa de priorização</p><h2>Por onde começar</h2>'+
    '<p class="lead">Quanto mais alto e à esquerda, mais retorno com menos esforço. A cor indica o prazo de retorno.</p>'+
    '<div class="prio"><div class="card"><div class="pleg"><span><i style="background:#22c55e"></i>&lt; 12 meses</span><span><i style="background:#eab308"></i>12–24 meses</span><span><i style="background:#ef4444"></i>&gt; 24 meses</span></div>'+
    '<svg viewBox="0 0 '+W+' '+H+'" class="chart" role="img" aria-label="Mapa de priorização">'+g+dots+'</svg></div>'+
    '<ol class="plist card">'+leg+'</ol></div></div>');
})();
// 5..n agentes + premissas técnicas
function itensPremissa(t){
  return String(t||'').split(/\n\s*\n|\n(?=\s*(?:premissa\s*\d+|[-•*]\s))/i)
    .map(function(x){return x.replace(/^\s*(?:premissa\s*\d+\s*[-–:.]?\s*|[-•*]\s+)/i,'').replace(/\s+/g,' ').trim()})
    .filter(Boolean);
}
A.forEach(function(a,i){
  var sist=String(a.sistemas||'').split(',').map(function(s){return s.trim()}).filter(Boolean);
  var temPasso=String(a.passoAPasso||'').trim().split(/\n+/).filter(Boolean).length>=3;
  S.push('<div class="wrap"><p class="eyebrow">Automação '+(i+1)+' de '+A.length+' · '+esc(a.area)+'</p><h2>'+esc(a.nome)+'</h2>'+
    '<div style="margin:6px 0 22px"><span class="tag ia">'+a.tipo+'</span> '+pbTag(a.paybackMeses)+'</div>'+
    '<div class="auto'+(temPasso?'':' solo')+'">'+(temPasso?'<div class="card"><h3 style="margin-bottom:14px">Como o agente executa</h3><ul class="steps">'+passos(a.passoAPasso)+'</ul>'+
    (sist.length?'<div style="margin-top:16px">'+sist.map(function(s){return '<span class="chip">'+esc(s)+'</span>'}).join('')+'</div>':'')+'</div>':'')+
    '<div class="grid" style="gap:14px">'+
      '<div class="card"><div class="muted" style="font-size:13px">Hoje</div><div style="margin-top:6px;font-size:15px;line-height:1.5">'+num(a.volume)+' transações '+freq(a.frequencia)+' · '+num(a.tempoMedioMin,1)+' min cada · '+num(a.colaboradores)+' pessoa(s)</div>'+(!temPasso&&sist.length?'<div style="margin-top:12px">'+sist.map(function(s){return '<span class="chip">'+esc(s)+'</span>'}).join('')+'</div>':'')+'</div>'+
      '<div class="grid g2" style="gap:14px">'+
        '<div class="card stat"><div class="v">'+num(a.percentualAutomacao*100,0)+'%</div><div class="l">do esforço automatizado</div></div>'+
        '<div class="card stat"><div class="v">'+num(a.paybackMeses,1)+'</div><div class="l">meses de payback</div></div>'+
        '<div class="card stat"><div class="v">'+kbrl(a.beneficioAnual)+'</div><div class="l">benefício anual</div></div>'+
        '<div class="card stat"><div class="v">'+num(a.horasProjeto,0)+'h</div><div class="l">de projeto ('+esc(a.esforco||'')+')</div></div>'+
      '</div>'+
      '<div class="card"><div class="muted" style="font-size:13px">Investimento</div><div style="margin-top:6px;font-size:15px">'+(a.implantacao>0?'Implantação <strong>'+brl(a.implantacao)+'</strong> · ':'')+'Recorrente <strong>'+brl(a.recorrenteMensal)+'/mês</strong></div></div>'+
    '</div></div></div>');
  var pt=itensPremissa(a.premissasTecnicas);
  if(pt.length) S.push('<div class="wrap"><p class="eyebrow">Premissas técnicas · automação '+(i+1)+' de '+A.length+'</p><h2>'+esc(a.nome)+'</h2>'+
    '<p class="lead">Condições levantadas na análise técnica para este agente.</p>'+
    '<ol class="ptec">'+pt.map(function(x){return '<li class="card">'+esc(x)+'</li>'}).join('')+'</ol></div>');
});
// investimento
S.push('<div class="wrap"><p class="eyebrow">Investimento</p><h2>Quanto custa colocar no ar</h2>'+
  '<div class="grid '+(R.implantacao>0?'g3':'g2')+'" style="margin-top:28px">'+
  (R.implantacao>0?'<div class="card stat"><div class="v">'+brl(R.implantacao)+'</div><div class="l">implantação (pagamento único)</div></div>':'')+
  '<div class="card stat"><div class="v">'+brl(R.recorrenteMensal)+'</div><div class="l">recorrente mensal (sustentação e operação)</div></div>'+
  '<div class="card stat"><div class="v">'+num(R.horasProjeto,0)+'h</div><div class="l">de projeto no total</div></div></div>'+
  '<div class="card" style="margin-top:16px;padding:8px"><table><thead><tr><th>Processo</th>'+(R.implantacao>0?'<th class="n">Implantação</th>':'')+'<th class="n">Recorrente/mês</th><th class="n">Benefício/ano</th></tr></thead><tbody>'+
  A.map(function(a){return '<tr><td><strong>'+esc(a.nome)+'</strong></td>'+(R.implantacao>0?'<td class="n">'+brl(a.implantacao)+'</td>':'')+'<td class="n">'+brl(a.recorrenteMensal)+'</td><td class="n">'+brl(a.beneficioAnual)+'</td></tr>'}).join('')+
  '</tbody></table></div></div>');
// business case (quando o cliente tem BC salvo)
if(D.bc){(function(){
  var b=D.bc,m=b.metrics,Y=b.anos;
  var W=1100,H=290,L=86,Rm=20,T=16,Bm=34,pw=W-L-Rm,ph=H-T-Bm;
  var vals=Y.map(function(a){return a.fluxo}).concat(Y.map(function(a){return a.acumulado})).concat([0]);
  var mx=Math.max.apply(null,vals), mn=Math.min.apply(null,vals);
  var st=nice((mx-mn)||1,5), top=Math.ceil(mx/st)*st, bot=Math.floor(mn/st)*st; if(top===bot) top=bot+st;
  var py=function(v){return T+(top-v)/(top-bot)*ph}, bw=pw/Y.length;
  var cx=function(i){return L+bw*i+bw/2};
  var g='';
  for(var v=bot;v<=top+1e-6;v+=st) g+='<line x1="'+L+'" x2="'+(L+pw)+'" y1="'+py(v)+'" y2="'+py(v)+'" class="gl"/><text x="'+(L-10)+'" y="'+(py(v)+4)+'" text-anchor="end" class="tk">'+kbrl(v).replace('R$ ','R$')+'</text>';
  Y.forEach(function(a,i){var y0=py(0),y1=py(a.fluxo);g+='<rect x="'+(cx(i)-bw*.28)+'" y="'+Math.min(y0,y1)+'" width="'+(bw*.56)+'" height="'+Math.max(1,Math.abs(y1-y0))+'" rx="6" fill="'+(a.fluxo>=0?'var(--accent)':'var(--bad)')+'" fill-opacity=".85"><title>'+a.ano+' · fluxo '+brl(a.fluxo)+'</title></rect><text x="'+cx(i)+'" y="'+(T+ph+20)+'" text-anchor="middle" class="tk">'+a.ano+'</text>'});
  g+='<polyline fill="none" stroke="var(--violet)" stroke-width="2.5" points="'+Y.map(function(a,i){return cx(i)+','+py(a.acumulado)}).join(' ')+'"/>';
  g+=Y.map(function(a,i){return '<circle cx="'+cx(i)+'" cy="'+py(a.acumulado)+'" r="4" fill="var(--violet)"><title>'+a.ano+' · acumulado '+brl(a.acumulado)+'</title></circle>'}).join('');
  var tir=m.irr==null?'—':num(m.irr*100,0)+'%';
  S.push('<div class="wrap"><p class="eyebrow">Business case · '+Y.length+' anos a partir de '+esc(b.inicio)+'</p><h2>O retorno do projeto</h2>'+
    '<p class="lead">Fluxo de caixa livre do projeto, descontado a um WACC de '+num(b.wacc*100,0)+'% ao ano.</p>'+
    '<div class="grid g4" style="margin-top:24px">'+
      '<div class="card stat"><div class="v grad">'+kbrl(m.npvTotal)+'</div><div class="l">VPL total (7 anos + perpetuidade)</div></div>'+
      '<div class="card stat"><div class="v">'+tir+'</div><div class="l">TIR anual</div></div>'+
      '<div class="card stat"><div class="v">'+(m.paybackMonths?m.paybackMonths+' meses':'—')+'</div><div class="l">payback do projeto</div></div>'+
      '<div class="card stat"><div class="v">'+kbrl(m.totalCostSavings)+'</div><div class="l">economia acumulada em '+Y.length+' anos</div></div>'+
    '</div>'+
    '<div class="card" style="margin-top:16px"><div class="pleg"><span><i style="background:var(--accent)"></i>Fluxo de caixa livre no ano</span><span><i style="background:var(--violet)"></i>Acumulado</span></div>'+
    '<svg viewBox="0 0 '+W+' '+H+'" class="chart" role="img" aria-label="Fluxo de caixa do business case">'+g+'</svg></div></div>');
  S.push('<div class="wrap"><p class="eyebrow">Business case · detalhamento</p><h2>Ano a ano</h2>'+
    '<div class="card" style="margin-top:24px;padding:8px"><table><thead><tr><th>Ano</th><th class="n">Economia</th><th class="n">Custos do projeto</th><th class="n">Fluxo de caixa livre</th><th class="n">Acumulado</th><th class="n">FTE hoje → depois</th></tr></thead><tbody>'+
    Y.map(function(a){return '<tr><td><strong>'+a.ano+'</strong></td><td class="n">'+brl(a.economia)+'</td><td class="n">'+brl(a.opex)+'</td><td class="n"><strong>'+brl(a.fluxo)+'</strong></td><td class="n">'+brl(a.acumulado)+'</td><td class="n">'+num(a.fteAsIs,1)+' → '+num(a.fteToBe,1)+'</td></tr>'}).join('')+
    '</tbody></table></div>'+
    '<div class="grid g3" style="margin-top:16px">'+
      '<div class="card stat"><div class="v">'+kbrl(m.npv3)+'</div><div class="l">VPL 3 anos</div></div>'+
      '<div class="card stat"><div class="v">'+kbrl(m.npv5)+'</div><div class="l">VPL 5 anos</div></div>'+
      '<div class="card stat"><div class="v">'+kbrl(m.npv7)+'</div><div class="l">VPL 7 anos</div></div>'+
    '</div></div>');
})();}
// premissas gerais (todas, paginadas)
var P=(D.premissas||[]).filter(function(p,i,arr){return arr.indexOf(p)===i});
if(P.length){
  var pages=Math.ceil(P.length/6), per=Math.ceil(P.length/pages);
  for(var pg=0;pg<pages;pg++){
    S.push('<div class="wrap"><p class="eyebrow">Premissas gerais'+(pages>1?' · '+(pg+1)+' de '+pages:'')+'</p><h2>'+(pg===0?'O que precisa estar pronto':'O que precisa estar pronto (cont.)')+'</h2><div class="prem" style="margin-top:24px">'+
      P.slice(pg*per,(pg+1)*per).map(function(p){var k=p.indexOf(':');return '<div><b>'+esc(k>0?p.slice(0,k):'')+'</b>'+esc(k>0?p.slice(k+1).trim():p)+'</div>'}).join('')+
      '</div></div>');
  }
}
// próximos passos
S.push('<div class="wrap"><p class="eyebrow">Próximos passos</p><h2>Do aceite ao primeiro agente no ar</h2>'+
  '<div class="timeline" style="margin-top:28px">'+
  '<div class="card"><h3>Validação do escopo</h3><p class="muted" style="margin-top:8px;font-size:14px;line-height:1.5">Confirmar processos, volumes e acessos com os responsáveis de cada área.</p></div>'+
  '<div class="card"><h3>Especificação (MIT-041)</h3><p class="muted" style="margin-top:8px;font-size:14px;line-height:1.5">Documentação funcional aprovada e assinada via TAE.</p></div>'+
  '<div class="card"><h3>Desenvolvimento</h3><p class="muted" style="margin-top:8px;font-size:14px;line-height:1.5">Entregas sequenciais, começando por '+esc(best.nome)+'.</p></div>'+
  '<div class="card"><h3>Go-live e sustentação</h3><p class="muted" style="margin-top:8px;font-size:14px;line-height:1.5">Operação assistida e acompanhamento dos resultados.</p></div>'+
  '</div><p class="lead" style="margin-top:48px">Obrigado. <span class="grad">Vamos automatizar juntos.</span></p></div>');

// alternância claro/escuro (lembrada neste navegador)
(function(){
  var sun='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
  var moon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>';
  var t=document.createElement('div');t.className='theme';t.setAttribute('role','group');t.setAttribute('aria-label','Tema');
  t.innerHTML='<button type="button" data-t="dark">'+moon+'Escuro</button><button type="button" data-t="light">'+sun+'Claro</button>';
  var cur='dark';try{var sv=localStorage.getItem('vera-tema');if(sv==='light'||sv==='dark')cur=sv}catch(e){}
  function apply(v){cur=v;document.body.classList.toggle('light',v==='light');[].forEach.call(t.children,function(b){b.classList.toggle('on',b.getAttribute('data-t')===v)});try{localStorage.setItem('vera-tema',v)}catch(e){}}
  [].forEach.call(t.children,function(b){b.onclick=function(){apply(b.getAttribute('data-t'))}});
  document.addEventListener('keydown',function(e){if((e.key==='t'||e.key==='T')&&!e.metaKey&&!e.ctrlKey)apply(cur==='light'?'dark':'light')});
  apply(cur);document.body.appendChild(t);
})();
var root=document.getElementById('root');
root.innerHTML=S.map(function(s,i){return '<section class="slide" id="s'+(i+1)+'">'+s+'</section>'}).join('');
[].forEach.call(document.querySelectorAll('.prio'),function(box){
  function set(i){box.classList.toggle('hov',i!==null);[].forEach.call(box.querySelectorAll('[data-p]'),function(el){el.classList.toggle('on',i!==null&&(' '+el.getAttribute('data-p')+' ').indexOf(' '+i+' ')>=0)})}
  [].forEach.call(box.querySelectorAll('[data-p]'),function(el){el.addEventListener('mouseenter',function(){set(el.getAttribute('data-p'))});el.addEventListener('mouseleave',function(){set(null)})});
});
var all=[].slice.call(root.querySelectorAll('.slide')), slides=[], cur=0;
var ctrl=document.createElement('nav');ctrl.className='ctrl';
var hud=document.createElement('div');hud.className='hud';
document.body.appendChild(ctrl);document.body.appendChild(hud);
function build(){slides=all;ctrl.innerHTML='';slides.forEach(function(s,i){var b=document.createElement('button');b.title='Slide '+(i+1);b.onclick=function(){go(i)};ctrl.appendChild(b)});mark(Math.min(cur,slides.length-1))}
function mark(i){cur=i;[].forEach.call(ctrl.children,function(b,j){b.classList.toggle('on',j===i)});hud.textContent=String(i+1).padStart(2,'0')+' / '+String(slides.length).padStart(2,'0')+'  ·  ← → ou rolagem'}
function go(i){i=Math.max(0,Math.min(slides.length-1,i));slides[i].scrollIntoView({behavior:'smooth'})}
var io=new IntersectionObserver(function(es){es.forEach(function(e){var k=slides.indexOf(e.target);if(k>=0&&e.isIntersecting&&e.intersectionRatio>.55)mark(k)})},{root:root,threshold:[.6]});
all.forEach(function(s){io.observe(s)});build();
document.addEventListener('keydown',function(e){
  if(['ArrowDown','ArrowRight','PageDown',' '].indexOf(e.key)>=0){e.preventDefault();go(cur+1)}
  else if(['ArrowUp','ArrowLeft','PageUp'].indexOf(e.key)>=0){e.preventDefault();go(cur-1)}
  else if(e.key==='Home'){go(0)} else if(e.key==='End'){go(slides.length-1)}
});
})();
`;
