import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import { createRoot } from 'react-dom/client';
import { createElement } from 'react';
import { SlideView } from '@/components/propostas/DeckSlides';
import type { DeckSlide } from '@/components/propostas/buildSlides';

const W = 1280;
const H = 720;

// Exporta o deck para PDF (1 página por slide, paisagem). Renderiza cada slide num host oculto
// de tamanho fixo (1280×720), captura com html2canvas e adiciona ao jsPDF. Mesmo ferramental
// (jspdf + html2canvas) já usado no generatePDFFromTemplate.
export async function exportDeckPDF(slides: DeckSlide[], filename: string): Promise<void> {
  const host = document.createElement('div');
  host.style.cssText = `position:fixed;left:-99999px;top:0;width:${W}px;height:${H}px;background:#ffffff;overflow:hidden;`;
  document.body.appendChild(host);
  const root = createRoot(host);
  const pdf = new jsPDF({ orientation: 'landscape', unit: 'px', format: [W, H] });

  try {
    for (let i = 0; i < slides.length; i++) {
      await new Promise<void>((resolve) => {
        root.render(
          createElement('div', { style: { width: W, height: H, position: 'relative', background: '#fff' } },
            createElement(SlideView, { slide: slides[i] })),
        );
        // Aguarda layout + render dos gráficos (Recharts) antes de capturar.
        setTimeout(resolve, 400);
      });
      const canvas = await html2canvas(host, { width: W, height: H, scale: 2, backgroundColor: '#ffffff', logging: false });
      const img = canvas.toDataURL('image/png');
      if (i > 0) pdf.addPage([W, H], 'landscape');
      pdf.addImage(img, 'PNG', 0, 0, W, H);
    }
    pdf.save(filename.endsWith('.pdf') ? filename : `${filename}.pdf`);
  } finally {
    root.unmount();
    document.body.removeChild(host);
  }
}
