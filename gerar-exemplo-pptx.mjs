import PptxGenJS from './frontend/node_modules/pptxgenjs/dist/pptxgen.cjs.js';

const PRIMARY = '4F46E5';
const WHITE   = 'FFFFFF';
const LIGHT   = 'EEF2FF';
const GRAY    = '64748B';
const DARK    = '1E293B';

const pptx = new PptxGenJS();
pptx.layout = 'LAYOUT_WIDE';

// ── helpers ───────────────────────────────────────────────────────────────────
function addHeader(slide, titulo, subtitulo) {
  slide.addShape('rect', { x: 0, y: 0, w: '100%', h: 1.1, fill: { color: PRIMARY } });
  slide.addText(titulo,   { x: 0.5, y: 0.1,  w: '75%', h: 0.55, fontSize: 20, bold: true, color: WHITE });
  slide.addText(subtitulo,{ x: 0.5, y: 0.65, w: '75%', h: 0.35, fontSize: 12, color: 'C7D2FE' });
}

function addPassosSlide(pptx, processNome, passos) {
  const slide = pptx.addSlide();
  slide.background = { color: WHITE };
  addHeader(slide, processNome, 'Passo a Passo do Processo');

  const PER_ROW  = Math.min(passos.length, 4);
  const ROWS     = Math.ceil(passos.length / PER_ROW);
  const MARGIN_X = 0.35;
  const START_Y  = 1.25;
  const ARROW_W  = 0.28;
  const AVAIL_W  = 13.33 - MARGIN_X * 2;
  const BOX_W    = (AVAIL_W - ARROW_W * (PER_ROW - 1)) / PER_ROW;
  const BOX_H    = ROWS === 1 ? 2.4 : ROWS === 2 ? 1.85 : 1.5;
  const BADGE_R  = 0.22;
  const GAP_Y    = 0.28;

  passos.forEach((texto, idx) => {
    const row = Math.floor(idx / PER_ROW);
    const col = idx % PER_ROW;
    const x   = MARGIN_X + col * (BOX_W + ARROW_W);
    const y   = START_Y  + row * (BOX_H + GAP_Y + BADGE_R * 2);

    // Caixa
    slide.addShape('roundRect', {
      x, y: y + BADGE_R, w: BOX_W, h: BOX_H,
      fill: { color: LIGHT }, line: { color: PRIMARY, width: 1.2 }, rectRadius: 0.08,
    });

    // Badge número
    slide.addShape('ellipse', {
      x: x + BOX_W / 2 - BADGE_R, y,
      w: BADGE_R * 2, h: BADGE_R * 2,
      fill: { color: PRIMARY }, line: { color: WHITE, width: 1 },
    });
    slide.addText(String(idx + 1), {
      x: x + BOX_W / 2 - BADGE_R, y,
      w: BADGE_R * 2, h: BADGE_R * 2,
      fontSize: 9, bold: true, color: WHITE, align: 'center', valign: 'middle',
    });

    // Texto
    slide.addText(texto, {
      x: x + 0.1, y: y + BADGE_R + 0.1,
      w: BOX_W - 0.2, h: BOX_H - 0.18,
      fontSize: 9.5, color: DARK, align: 'center', valign: 'middle', wrap: true,
    });

    // Seta →
    const isLastInRow = col === PER_ROW - 1 || idx === passos.length - 1;
    if (!isLastInRow) {
      slide.addShape('rightArrow', {
        x: x + BOX_W, y: y + BADGE_R + BOX_H / 2 - 0.12,
        w: ARROW_W, h: 0.24,
        fill: { color: PRIMARY }, line: { color: PRIMARY, width: 0 },
      });
    }
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// SLIDE 1 — Capa  (variáveis substituídas em tempo de geração)
// ─────────────────────────────────────────────────────────────────────────────
const capa = pptx.addSlide();
capa.background = { color: PRIMARY };
capa.addText('{{titulo}}', {
  x: 0, y: 1.6, w: '100%', h: 0.9,
  fontSize: 34, bold: true, color: WHITE, align: 'center',
});
capa.addText('{{clientName}}', {
  x: 0, y: 2.7, w: '100%', h: 0.6,
  fontSize: 20, color: 'C7D2FE', align: 'center',
});
capa.addText('Gerado em {{dia}}/{{mes}}/{{ano}}  |  Válido por {{validadeDias}} dias', {
  x: 0, y: 3.45, w: '100%', h: 0.4,
  fontSize: 12, color: 'C7D2FE', align: 'center',
});
capa.addText('Responsável: {{responsavel}}', {
  x: 0, y: 3.95, w: '100%', h: 0.4,
  fontSize: 12, color: 'C7D2FE', align: 'center',
});

// ─────────────────────────────────────────────────────────────────────────────
// SLIDE 2 — Sumário Executivo
// ─────────────────────────────────────────────────────────────────────────────
const sum = pptx.addSlide();
sum.background = { color: WHITE };
sum.addShape('rect', { x: 0, y: 0, w: '100%', h: 1.0, fill: { color: PRIMARY } });
sum.addText('Sumário Executivo', {
  x: 0.5, y: 0.15, w: '90%', h: 0.7,
  fontSize: 24, bold: true, color: WHITE,
});

[
  { label: 'Automações',      value: '{{totalProcessos}}' },
  { label: 'Total de Horas',  value: '{{totalHoras}}' },
  { label: 'ROI Anual Total', value: '{{totalROI}}' },
  { label: 'Investimento',    value: '{{totalInvestimento}}' },
].forEach((k, i) => {
  const x = 0.4 + i * 3.2;
  sum.addShape('rect', { x, y: 1.2, w: 3.0, h: 1.4, fill: { color: LIGHT }, line: { color: PRIMARY, width: 1 } });
  sum.addText(k.value, { x, y: 1.28, w: 3.0, h: 0.7, fontSize: 20, bold: true, color: PRIMARY, align: 'center' });
  sum.addText(k.label, { x, y: 2.05, w: 3.0, h: 0.4, fontSize: 11, color: GRAY, align: 'center' });
});

sum.addText('Premissas da Proposta', {
  x: 0.5, y: 2.85, w: '90%', h: 0.4, fontSize: 13, bold: true, color: PRIMARY,
});
sum.addText('{{premissasFormatadas}}', {
  x: 0.5, y: 3.3, w: '90%', h: 2.5,
  fontSize: 10, color: DARK, valign: 'top', wrap: true,
});

// ─────────────────────────────────────────────────────────────────────────────
// SLIDE 3 — Marcador {{processos}}
// Este slide é substituído pelos slides de cada processo (detalhe + passo a passo)
// durante a geração da proposta. Posicione-o onde quiser na apresentação.
// ─────────────────────────────────────────────────────────────────────────────
const marker = pptx.addSlide();
marker.background = { color: LIGHT };
marker.addShape('rect', { x: 0, y: 0, w: '100%', h: 0.08, fill: { color: PRIMARY } });
marker.addShape('rect', { x: 0, y: 7.42, w: '100%', h: 0.08, fill: { color: PRIMARY } });
marker.addText('{{processos}}', {
  x: 0, y: 2.8, w: '100%', h: 0.7,
  fontSize: 22, bold: true, color: PRIMARY, align: 'center',
});
marker.addText('Este slide é substituído pelos slides de cada processo durante a geração', {
  x: 0.5, y: 3.6, w: '90%', h: 0.5,
  fontSize: 11, color: GRAY, align: 'center',
});

// ─────────────────────────────────────────────────────────────────────────────
// SLIDE 7 — Encerramento
// ─────────────────────────────────────────────────────────────────────────────
const enc = pptx.addSlide();
enc.background = { color: PRIMARY };
enc.addText('Próximos Passos', {
  x: 0, y: 1.6, w: '100%', h: 0.9,
  fontSize: 30, bold: true, color: WHITE, align: 'center',
});
enc.addText('Entre em contato para avançar com a proposta', {
  x: 0, y: 2.7, w: '100%', h: 0.5,
  fontSize: 16, color: 'C7D2FE', align: 'center',
});
enc.addText('{{responsavel}}', {
  x: 0, y: 3.4, w: '100%', h: 0.5,
  fontSize: 14, color: 'C7D2FE', align: 'center',
});

await pptx.writeFile({ fileName: 'template-proposta.pptx' });
console.log('✅  template-proposta.pptx gerado (4 slides)');
console.log('   Slide 1 — Capa               (variáveis {{titulo}}, {{clientName}}...)');
console.log('   Slide 2 — Sumário Executivo  (variáveis {{totalROI}}, {{premissasFormatadas}}...)');
console.log('   Slide 3 — {{processos}}       ← substituído pelos slides de cada processo');
console.log('   Slide 4 — Encerramento       (variável {{responsavel}})');
