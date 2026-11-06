// Modelo do "Montador de Apresentações" (deck web parametrizável). Um template é uma lista de
// slides; cada slide tem uma imagem de fundo opcional e blocos estruturados. Os blocos carregam
// textos com tokens {{escopo.campo}} que são resolvidos (whitelist) na hora de apresentar.

export type TokenScope = 'proposta' | 'estimativa' | 'analiseTecnica' | 'bc' | 'app';

export type BlockType = 'heading' | 'richText' | 'bullets' | 'kpiGrid' | 'table' | 'image' | 'chart' | 'loopCards' | 'shape' | 'line';

// Gradiente linear de 2 cores (preenchimento). `angle` em graus no padrão CSS (0 = para cima, 90 = para a direita).
export interface Gradient { from: string; to: string; angle: number }

// Estilo da "caixa" de um elemento (fundo, borda, cantos, sombra, opacidade) — aplicável a qualquer bloco.
export interface BoxStyle {
  fill?: string;        // cor de preenchimento (hex)
  gradient?: Gradient;  // preenchimento em gradiente (tem precedência sobre `fill` quando presente)
  borderColor?: string;
  borderWidth?: number; // px (palco 1280×720)
  radius?: number;      // raio dos cantos (px)
  shadow?: boolean;
  opacity?: number;     // 0..1
}

// Um KPI puxa ou um token da proposta (`token`) ou um dado agregado do app/BI (`app`).
export interface AppKpi { source: string; aggregation: string; measure?: string | null }
export interface KpiItem { label: string; token?: string; app?: AppKpi }
export interface TableColumn { label: string; token: string; width?: number } // width: largura da coluna em px (palco); ausente = automática
// Gráfico (barras). Dois modos: BI agrupado (source = fonte do catálogo + groupBy + aggregation)
// ou por automação (source = 'estimativas' + metric). Resolvido no servidor (BI) ou do contexto.
export interface ChartSpec { source: string; aggregation?: string; measure?: string | null; groupBy?: string; metric?: string; kind?: 'bar' | 'line' | 'pie' }

export interface Block {
  id: string;
  type: BlockType;
  // Conteúdo por tipo (campos opcionais usados conforme `type`):
  text?: string;              // heading / richText (pode conter tokens)
  items?: string[];           // bullets (cada item pode conter tokens)
  kpis?: KpiItem[];           // kpiGrid
  columns?: TableColumn[];    // table (colunas)
  loop?: string;              // table: fonte de loop (ex.: "estimativas")
  src?: string;               // image: caminho/asset
  // Posição/tamanho livre no slide (unidades do palco 1280×720). Ausente = flui na pilha.
  pos?: { x: number; y: number; w: number; h: number };
  rotation?: number;          // rotação em graus (sentido horário), em torno do centro; ausente/0 = sem rotação
  chart?: ChartSpec;          // chart
  align?: 'left' | 'center';
  style?: TextStyle;          // formatação de texto (heading / richText / bullets)
  box?: BoxStyle;             // fundo/borda/cantos/sombra/opacidade da caixa
  shapeKind?: string; // shape (ver lib/presentation/shapes.ts)
  lockAspect?: boolean;       // imagem: trava de proporção no editor (não afeta a renderização)
  lineDir?: 'h' | 'v' | 'd1' | 'd2'; // linha: orientação (horizontal, vertical, diagonal ↘, diagonal ↗)
  tableLineColor?: string;    // table: cor das linhas/bordas internas (hex); ausente = cor do tema
  rowH?: number;              // table: altura mínima das linhas em px (palco); ausente = pela altura do conteúdo
  // Condicional: ocultar o bloco quando não há dado (vazio) ou quando o token `showIf` vier vazio.
  hideWhenEmpty?: boolean;
  showIf?: string;            // token {{escopo.campo}}; mostra o bloco só se resolver para algo
}

export interface TextStyle {
  font?: string;   // família da fonte
  size?: number;   // tamanho em px (unidades do palco 1280×720)
  color?: string;  // hex
  bold?: boolean;
  bg?: string;     // cor de fundo da caixa (hex) — cobre o texto original ao editar slides de PDF
}

export type SlideTheme = 'dark' | 'light';

export interface Slide {
  id: string;
  title?: string;
  theme: SlideTheme;
  background?: string;        // imagem de fundo (slide institucional = só background)
  blocks: Block[];
  notes?: string;            // notas do apresentador (pode conter tokens)
}

// Rodapé do deck (mesmo em todos os slides): texto (pode ter tokens), numeração e logo opcional.
export interface DeckFooter { text?: string; showNumber?: boolean; logo?: string }

export interface PresentationTemplate {
  id: string;
  name: string;
  slides: Slide[];
  accent?: string; // cor de destaque da marca (hex), aplicada aos slides de blocos
  font?: string;   // fonte padrão do deck (aplicada a textos sem fonte própria)
  footer?: DeckFooter;
  shared: boolean;
  createdBy: string | null;
  createdByName: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PresentationTemplatePayload {
  name: string;
  slides: Slide[];
  accent?: string;
  font?: string;
  footer?: DeckFooter;
  shared?: boolean;
}
