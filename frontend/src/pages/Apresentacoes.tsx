import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Plus, Trash2, ChevronUp, ChevronDown, ChevronLeft, ChevronRight, Copy, Save, Presentation, Pencil, Edit3,
  Heading, Type, List, LayoutGrid, Table as TableIcon, BarChart3, Image as ImageIcon, MousePointerClick, Undo2, Redo2, CopyPlus,
  Grid3x3, BringToFront, SendToBack, AlignHorizontalJustifyStart, AlignHorizontalJustifyCenter, AlignHorizontalJustifyEnd,
  AlignVerticalJustifyStart, AlignVerticalJustifyCenter, AlignVerticalJustifyEnd,
  AlignHorizontalSpaceBetween, AlignVerticalSpaceBetween, Minus, Loader2, Boxes, Braces, Palette, Square, Slash, StickyNote, MonitorPlay, CheckCheck,
  SlidersHorizontal, X, Lock, Maximize2 } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import AppLayout from '@/components/AppLayout';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { PageTitle } from '@/components/PageTitle';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Select as ShadcnSelect, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { apiListPresentations, apiCreatePresentation, apiUpdatePresentation, apiDeletePresentation, apiGetAnalyticsCatalog, apiGetClientEstimates } from '@/lib/api';
import { buildEstimateItems, type ProposalData } from '@/lib/proposal-generators';
import { buildTokenContext, resolveText, type BcMetrics } from '@/lib/presentation/resolveTokens';
import { ClientComboboxField } from '@/components/ClientComboboxField';
import { Popover, PopoverTrigger, PopoverContent, PopoverClose } from '@/components/ui/popover';
import { Command, CommandInput, CommandList, CommandEmpty, CommandItem } from '@/components/ui/command';
import { ContextMenu, ContextMenuTrigger, ContextMenuContent, ContextMenuItem } from '@/components/ui/context-menu';
import type { PresentationTemplate, Slide, Block, BlockType, KpiItem, TableColumn, TokenScope, DeckFooter } from '@/types/presentation';
import type { AnalyticsCatalog } from '@/types/analytics';
import { BASE_TOKENS, LOOP_SOURCES, SCOPE_LABELS, SCOPE_ORDER, tokensByScope, type TokenDef } from '@/lib/presentation/tokenCatalog';
import { renderTemplate } from '@/lib/presentation/renderTemplate';
import type { TokenContext } from '@/lib/presentation/resolveTokens';
import { SLIDE_PRESETS } from '@/lib/presentation/slidePresets';
import { SHAPES, POLY_POINTS, type ShapeKind } from '@/lib/presentation/shapes';
import { cssGradient, GRADIENT_PRESETS } from '@/lib/presentation/gradient';
import type { Gradient } from '@/types/presentation';
import { SlideView } from '@/components/propostas/DeckSlides';
import { BcMetricsComputer, useClientBc, useAppResolution } from '@/components/propostas/useDeckResolution';
import { ProposalDeck } from '@/components/propostas/ProposalDeck';
import { useHistoryState } from '@/hooks/useHistoryState';
import { fileToDataUrl } from '@/lib/presentation/imageFile';

const uid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2));

// Posição/tamanho padrão de um novo bloco (palco 1280×720), com leve escalonamento por índice
// para não sobrepor exatamente. Todo bloco nasce posicionado (edição livre, estilo PowerPoint).
function defaultPos(type: BlockType, i = 0) {
  const base: Record<string, { w: number; h: number }> = {
    heading: { w: 1120, h: 80 }, richText: { w: 1000, h: 200 }, bullets: { w: 1000, h: 300 },
    kpiGrid: { w: 1120, h: 340 }, table: { w: 1120, h: 420 }, loopCards: { w: 1120, h: 360 }, chart: { w: 1120, h: 420 }, image: { w: 560, h: 420 },
    shape: { w: 320, h: 220 }, line: { w: 600, h: 24 },
  };
  const { w, h } = base[type] ?? { w: 800, h: 160 };
  return { x: 80 + i * 24, y: 80 + i * 40, w, h };
}
const BLOCK_TYPES: { value: BlockType; label: string; icon: LucideIcon }[] = [
  { value: 'heading', label: 'Título', icon: Heading }, { value: 'richText', label: 'Texto', icon: Type }, { value: 'bullets', label: 'Lista', icon: List },
  { value: 'kpiGrid', label: 'Cards', icon: LayoutGrid }, { value: 'table', label: 'Tabela', icon: TableIcon }, { value: 'loopCards', label: 'Cards/auto.', icon: Boxes }, { value: 'chart', label: 'Gráfico', icon: BarChart3 }, { value: 'image', label: 'Imagem', icon: ImageIcon },
  { value: 'shape', label: 'Forma', icon: Square }, { value: 'line', label: 'Linha', icon: Slash },
];
const FONTS = ['Inter', 'Arial', 'Georgia', 'Times New Roman', 'Courier New', 'Verdana', 'Trebuchet MS'];
// Temas de marca (paleta de destaque + fonte) aplicáveis ao deck todo com 1 clique.
const BRAND_THEMES: { label: string; accent: string; font: string }[] = [
  { label: 'TOTVS', accent: '#CDEB45', font: 'Inter' },
  { label: 'Azul corporativo', accent: '#2563EB', font: 'Arial' },
  { label: 'Esmeralda', accent: '#10B981', font: 'Verdana' },
  { label: 'Roxo', accent: '#9333EA', font: 'Georgia' },
  { label: 'Âmbar', accent: '#F59E0B', font: 'Trebuchet MS' },
  { label: 'Grafite', accent: '#64748B', font: 'Inter' },
];
const TEXT_BLOCKS = ['heading', 'richText', 'bullets'];

// Contexto de demonstração: resolve cada token para o seu rótulo, só para o admin ver a estrutura.
function demoContext(): TokenContext {
  const proposta: Record<string, string> = {};
  const bc: Record<string, string> = {};
  const item: Record<string, string> = {};
  BASE_TOKENS.forEach((t) => {
    if (t.scope === 'proposta') proposta[t.key.split('.')[1]] = `[${t.label}]`;
    else if (t.scope === 'bc') bc[t.key.split('.')[1]] = `[${t.label}]`;
    else item[t.key] = `[${t.label}]`;
  });
  const demoEst = { name: 'Automação A', horas: 80, roi: 120000, payback: 6, investimento: 40000, setup: 30000, recorrente: 2500 };
  return { proposta, bc, estimativas: [item, item], estimativasChart: [demoEst, { ...demoEst, name: 'Automação B', roi: 80000 }] };
}

function blankSlide(): Slide {
  return { id: uid(), theme: 'dark', blocks: [{ id: uid(), type: 'heading', text: 'Novo slide', pos: defaultPos('heading') }] };
}

export default function Apresentacoes() {
  const [list, setList] = useState<PresentationTemplate[]>([]);
  const [current, setCurrent] = useState<PresentationTemplate | null>(null);
  const [name, setName] = useState('');
  const [shared, setShared] = useState(false);
  const [accent, setAccent] = useState('');
  const [font, setFont] = useState('');
  const [footer, setFooter] = useState<DeckFooter>({});
  const { state: slides, set: setSlides, checkpoint: checkpointSlides, undo, redo, reset: resetSlides, canUndo, canRedo } = useHistoryState<Slide[]>([]);
  const [sel, setSel] = useState(0);
  const [saving, setSaving] = useState(false);
  const [view, setView] = useState<'list' | 'editor'>('list'); // tela 1 (seleção) / tela 2 (edição)
  const [renaming, setRenaming] = useState<{ id: string; value: string } | null>(null);
  const [selIds, setSelIds] = useState<string[]>([]); // elementos selecionados (1 = barra contextual; 2+ = alinhar/distribuir)
  const [zoom, setZoom] = useState(1); // zoom de exibição do canvas
  const [editingId, setEditingId] = useState<string | null>(null); // edição de texto inline (duplo-clique)
  const editTaRef = useRef<HTMLTextAreaElement | null>(null); // textarea ativa da edição inline
  const [dataScope, setDataScope] = useState<TokenScope>('proposta'); // escopo ("tela") do seletor de dado
  const [grid, setGrid] = useState(false); // grade + snap à grade no canvas
  const [formatOpen, setFormatOpen] = useState(false); // painel "Formatar imagem" (lado direito)
  const [presenting, setPresenting] = useState(false); // abre o apresentador (deck ao vivo + PDF)
  const [autoState, setAutoState] = useState<'idle' | 'saving' | 'saved'>('idle'); // autosave
  const savedRef = useRef<string | null>(null); // última versão salva (serializada) p/ autosave
  // Pré-visualização com dados reais de um cliente (senão, mostra os rótulos dos tokens).
  const [previewClient, setPreviewClient] = useState<{ id: string; name: string } | null>(null);
  const [previewData, setPreviewData] = useState<ProposalData | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  useEffect(() => {
    if (!previewClient) { setPreviewData(null); return; }
    let cancelled = false;
    setPreviewLoading(true);
    apiGetClientEstimates(previewClient.id)
      .then((rows) => {
        if (cancelled) return;
        const items = buildEstimateItems(rows);
        setPreviewData({
          clientName: previewClient.name, titulo: `Proposta — ${previewClient.name}`, responsavel: '',
          validadeDias: 30, introducao: '', condicoesComerciais: '', premissasAdicionais: '',
          estimates: items, dataGeracao: new Date().toLocaleDateString('pt-BR'), premises: [],
        });
      })
      .catch(() => { if (!cancelled) { setPreviewData(null); toast.error('Erro ao carregar dados do cliente'); } })
      .finally(() => { if (!cancelled) setPreviewLoading(false); });
    return () => { cancelled = true; };
  }, [previewClient]);
  // BC do cliente + métricas (tokens bc.*) e dados de BI (app.*) para o preview real.
  const previewBc = useClientBc(previewData ? previewClient?.name : undefined);
  const [bcMetrics, setBcMetrics] = useState<BcMetrics | null>(null);
  useEffect(() => { if (!previewBc) setBcMetrics(null); }, [previewBc]);
  const previewCtx = useMemo(() => (previewData ? buildTokenContext(previewData, bcMetrics) : demoContext()), [previewData, bcMetrics]);
  const [pendingToken, setPendingToken] = useState<TokenDef | null>(null); // "carimbo" armado: clique no slide posiciona
  useEffect(() => { setSelIds([]); setEditingId(null); setFormatOpen(false); }, [sel]); // trocar de slide limpa seleção/edição
  // Edição de texto inline no canvas (duplo-clique).
  const startEditBlock = (bid: string) => { checkpointSlides(); setSelIds([bid]); setEditingId(bid); };
  const editBlockText = (bid: string, value: string) => {
    const b = slide?.blocks.find((x) => x.id === bid); if (!b) return;
    if (b.type === 'bullets') patchBlock(bid, { items: value.split('\n') }, false);
    else patchBlock(bid, { text: value }, false);
  };
  // Aplica/alterna um marcador (** ou *) na seleção da caixa em edição (usado pelo botão B e atalhos).
  const wrapInline = (mk: string) => {
    const el = editTaRef.current; if (!el || !editingId) return;
    const r = toggleWrap(el.value, el.selectionStart, el.selectionEnd, mk);
    el.value = r.value; el.setSelectionRange(r.selStart, r.selEnd);
    editBlockText(editingId, el.value);
    el.style.height = 'auto'; el.style.height = `${el.scrollHeight}px`;
    el.focus();
  };
  useEffect(() => { // Esc cancela o modo de posicionamento
    if (!pendingToken) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setPendingToken(null); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [pendingToken]);

  const [catalog, setCatalog] = useState<AnalyticsCatalog | null>(null);
  const load = () => apiListPresentations().then(setList).catch(() => toast.error('Erro ao carregar apresentações'));
  useEffect(() => { load(); apiGetAnalyticsCatalog().then(setCatalog).catch(() => {}); }, []);

  const open = (t: PresentationTemplate) => { setCurrent(t); setName(t.name); setShared(t.shared); setAccent(t.accent ?? ''); setFont(t.font ?? ''); setFooter(t.footer ?? {}); resetSlides(t.slides.length ? t.slides : [blankSlide()]); setSel(0); setView('editor'); savedRef.current = null; setAutoState('idle'); };
  const novo = () => { setCurrent(null); setName('Nova apresentação'); setShared(false); setAccent(''); setFont(''); setFooter({}); resetSlides([blankSlide()]); setSel(0); setView('editor'); };

  // Verifica problemas comuns: elementos fora do slide e tokens desconhecidos (no preview real).
  const validate = () => {
    const issues: string[] = [];
    slides.forEach((s, i) => s.blocks.forEach((b) => {
      if (b.pos && (b.pos.x < 0 || b.pos.y < 0 || b.pos.x + b.pos.w > 1281 || b.pos.y + b.pos.h > 721)) issues.push(`Slide ${i + 1}: elemento fora do slide`);
      if (previewData) {
        const texts = [b.text, ...(b.items ?? []), ...(b.kpis ?? []).map((k) => k.token), ...(b.columns ?? []).map((c) => c.token)].filter(Boolean) as string[];
        texts.forEach((t) => { if (resolveText(t, previewCtx, previewCtx.estimativas[0]).includes('{{')) issues.push(`Slide ${i + 1}: token desconhecido em "${t}"`); });
      }
    }));
    if (issues.length === 0) toast.success('Tudo certo — nenhum problema encontrado.');
    else toast.warning(`${issues.length} aviso(s)`, { description: [...new Set(issues)].slice(0, 6).join(' · ') });
  };

  // Serialização do estado persistível (para detectar mudança no autosave).
  const serializePayload = () => {
    const hasFooter = !!(footer.text || footer.showNumber || footer.logo);
    return JSON.stringify({ name: name.trim(), slides, shared, accent: accent || undefined, font: font || undefined, footer: hasFooter ? footer : undefined });
  };
  const save = async () => {
    if (!name.trim()) { toast.error('Dê um nome à apresentação.'); return; }
    const payload = JSON.parse(serializePayload());
    setSaving(true);
    try {
      if (current) { const u = await apiUpdatePresentation(current.id, payload); setCurrent(u); }
      else { const c = await apiCreatePresentation(payload); setCurrent(c); }
      savedRef.current = serializePayload(); setAutoState('saved');
      toast.success('Apresentação salva'); load();
    } catch (e) { toast.error(e instanceof Error ? e.message : 'Erro ao salvar'); } finally { setSaving(false); }
  };
  // Autosave: grava automaticamente (após 1,5s de inatividade) apresentações já existentes.
  useEffect(() => {
    if (view !== 'editor' || !current || !name.trim()) return;
    const ser = serializePayload();
    if (savedRef.current === null) { savedRef.current = ser; return; }
    if (ser === savedRef.current) return;
    setAutoState('saving');
    const t = setTimeout(async () => {
      try { await apiUpdatePresentation(current.id, JSON.parse(ser)); savedRef.current = ser; setAutoState('saved'); load(); }
      catch { setAutoState('idle'); }
    }, 1500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, current, name, slides, shared, accent, font, footer]);
  const duplicate = async (t: PresentationTemplate) => {
    try { await apiCreatePresentation({ name: `${t.name} (cópia)`, slides: t.slides, shared: false }); toast.success('Duplicada'); load(); }
    catch (e) { toast.error(e instanceof Error ? e.message : 'Erro'); }
  };
  const commitRename = async () => {
    const r = renaming; setRenaming(null);
    if (!r) return;
    const t = list.find((x) => x.id === r.id); const val = r.value.trim();
    if (!t || !val || val === t.name) return;
    try { await apiUpdatePresentation(t.id, { name: val, slides: t.slides, shared: t.shared, accent: t.accent }); if (current?.id === t.id) setName(val); toast.success('Renomeada'); load(); }
    catch (e) { toast.error(e instanceof Error ? e.message : 'Erro'); }
  };
  const remove = async (t: PresentationTemplate) => {
    if (!confirm(`Excluir "${t.name}"?`)) return;
    try { await apiDeletePresentation(t.id); if (current?.id === t.id) { setCurrent(null); resetSlides([]); setView('list'); } toast.success('Excluída'); load(); }
    catch (e) { toast.error(e instanceof Error ? e.message : 'Erro'); }
  };

  // ── edição de slides/blocos ──────────────────────────────────────────────────────────────
  const slide = slides[sel];
  const selBlockId = selIds.length === 1 ? selIds[0] : null;
  const selBlock = slide?.blocks.find((b) => b.id === selBlockId) ?? null;
  const showFormat = formatOpen && selBlock?.type === 'image'; // painel de formatação só p/ imagem selecionada
  const selBlocks = slide ? slide.blocks.filter((b) => selIds.includes(b.id) && b.pos) : [];
  const patchSlide = (p: Partial<Slide>, record = true) => setSlides((s) => s.map((x, i) => (i === sel ? { ...x, ...p } : x)), record);
  // record=false durante arrastar/redimensionar (um único passo de histórico via checkpoint no início).
  const patchBlock = (bid: string, p: Partial<Block>, record = true) =>
    setSlides((s) => s.map((x, i) => (i === sel ? { ...x, blocks: x.blocks.map((b) => (b.id === bid ? { ...b, ...p } : b)) } : x)), record);
  const addBlock = (type: BlockType, shapeKind: ShapeKind = 'rect') => {
    const src0 = catalog?.sources[0];
    const dim0 = src0?.fields.find((f) => f.role === 'dimension')?.key ?? '';
    const id = uid();
    patchSlide({ blocks: [...slide.blocks, {
      id, type, pos: defaultPos(type, slide.blocks.length),
      ...(type === 'bullets' ? { items: [''] } : {}),
      ...(type === 'kpiGrid' ? { kpis: [] } : {}),
      ...(type === 'table' || type === 'loopCards' ? { columns: [], loop: 'estimativas' } : {}),
      ...(type === 'chart' ? { chart: { source: src0?.key ?? 'cards', aggregation: 'count', measure: null, groupBy: dim0 } } : {}),
      ...(type === 'shape' ? { shapeKind, box: { fill: '#2BC4DE', ...(shapeKind === 'rect' ? { radius: 12 } : {}) } } : {}),
      ...(type === 'line' ? { box: { borderWidth: 3 } } : {}),
    }] });
    setSelIds([id]); // já seleciona o novo elemento (abre a barra contextual dele)
  };
  const delBlock = (bid: string) => { patchSlide({ blocks: slide.blocks.filter((b) => b.id !== bid) }); setSelIds((cur) => cur.filter((x) => x !== bid)); };
  const deleteSelected = () => { if (!selIds.length) return; patchSlide({ blocks: slide.blocks.filter((b) => !selIds.includes(b.id)) }); setSelIds([]); };
  // Posiciona o token "carimbado" no ponto clicado do slide. Campo de loop (por automação) vira
  // uma tabela com essa coluna; campo normal vira uma caixa de texto com a tag.
  const placeToken = (x: number, y: number) => {
    const tok = pendingToken; if (!tok) return;
    const id = uid();
    if (tok.loopOnly) {
      const w = 1120, h = 220;
      patchSlide({ blocks: [...slide.blocks, { id, type: 'table', loop: 'estimativas', columns: [{ label: tok.label, token: tok.token }], pos: { x: clamp(x, 0, 1280 - w), y: clamp(y, 0, 720 - h), w, h } }] });
      toast.info('Campo "por automação" vira tabela — adicione mais colunas na barra acima.');
    } else {
      const w = 520, h = 80;
      patchSlide({ blocks: [...slide.blocks, { id, type: 'richText', text: tok.token, pos: { x: clamp(x, 0, 1280 - w), y: clamp(y, 0, 720 - h), w, h } }] });
    }
    setSelIds([id]);
    setPendingToken(null);
  };
  const moveSlide = (from: number, dir: -1 | 1) => {
    const to = from + dir; if (to < 0 || to >= slides.length) return;
    const copy = [...slides]; [copy[from], copy[to]] = [copy[to], copy[from]]; setSlides(copy); setSel(to);
  };
  const dragSlideRef = useRef<number | null>(null);
  const moveSlideTo = (from: number, to: number) => {
    if (from === to || to < 0 || to >= slides.length) return;
    setSlides((s) => { const a = [...s]; const [x] = a.splice(from, 1); a.splice(to, 0, x); return a; });
    setSel(to); setSelIds([]);
  };
  const addSlide = () => { setSlides((s) => [...s, blankSlide()]); setSel(slides.length); };
  const delSlide = (i: number) => { if (slides.length <= 1) return; setSlides((s) => s.filter((_, x) => x !== i)); setSel(Math.max(0, i - 1)); };
  // Insere um slide pronto (layout) depois do slide atual.
  const insertPreset = (key: string) => {
    const p = SLIDE_PRESETS.find((x) => x.key === key); if (!p) return;
    const s = p.build();
    setSlides((cur) => [...cur.slice(0, sel + 1), s, ...cur.slice(sel + 1)]);
    setSel(sel + 1); setSelIds([]);
  };

  const selectedBlocks = slide ? slide.blocks.filter((b) => selIds.includes(b.id)) : [];
  // Atualiza a posição de vários blocos de uma vez (mover em grupo).
  const patchBlocks = (updates: { id: string; pos: Block['pos'] }[], record = true) =>
    setSlides((s) => s.map((x, i) => (i === sel ? { ...x, blocks: x.blocks.map((b) => { const u = updates.find((u) => u.id === b.id); return u ? { ...b, pos: u.pos } : b; }) } : x)), record);

  // ── duplicar / copiar-colar / mover por teclado ──────────────────────────────────────────────
  const clipboard = useRef<Block[]>([]);
  const cloneBlock = (b: Block): Block => {
    const c = JSON.parse(JSON.stringify(b)) as Block; c.id = uid();
    if (c.pos) { c.pos = { ...c.pos, x: clamp(c.pos.x + 16, 0, 1280 - c.pos.w), y: clamp(c.pos.y + 16, 0, 720 - c.pos.h) }; }
    return c;
  };
  const addBlockToSlide = (b: Block) => { patchSlide({ blocks: [...slide.blocks, b] }); setSelIds([b.id]); };
  const addBlocks = (bs: Block[]) => { patchSlide({ blocks: [...slide.blocks, ...bs] }); setSelIds(bs.map((b) => b.id)); };
  const duplicateSlide = (i: number) => {
    const dup = JSON.parse(JSON.stringify(slides[i])) as Slide; dup.id = uid(); dup.blocks.forEach((b) => (b.id = uid()));
    setSlides((s) => [...s.slice(0, i + 1), dup, ...s.slice(i + 1)]); setSel(i + 1);
  };
  const duplicateSelected = () => {
    if (selectedBlocks.length > 1) addBlocks(selectedBlocks.map(cloneBlock));
    else if (selBlock) addBlockToSlide(cloneBlock(selBlock));
    else if (slide) duplicateSlide(sel);
  };
  const copySelected = () => { if (selectedBlocks.length) { clipboard.current = selectedBlocks.map((b) => JSON.parse(JSON.stringify(b)) as Block); toast.success(`${selectedBlocks.length} elemento(s) copiado(s)`); } };
  const pasteClipboard = () => { if (clipboard.current.length && slide) { addBlocks(clipboard.current.map(cloneBlock)); toast.success(`${clipboard.current.length} elemento(s) colado(s)`); } };
  // Mover a seleção (1 ou vários) mantendo o grupo dentro do slide.
  const nudgeSelected = (dx: number, dy: number) => {
    if (!selBlocks.length) return;
    const minX = Math.min(...selBlocks.map((b) => b.pos!.x)), maxR = Math.max(...selBlocks.map((b) => b.pos!.x + b.pos!.w));
    const minY = Math.min(...selBlocks.map((b) => b.pos!.y)), maxB = Math.max(...selBlocks.map((b) => b.pos!.y + b.pos!.h));
    const cdx = clamp(dx, -minX, 1280 - maxR), cdy = clamp(dy, -minY, 720 - maxB);
    patchBlocks(selBlocks.map((b) => ({ id: b.id, pos: { ...b.pos!, x: b.pos!.x + cdx, y: b.pos!.y + cdy } })));
  };
  // Alinhar vários elementos à caixa que os envolve (bounding box da seleção).
  const alignGroup = (type: 'left' | 'centerH' | 'right' | 'top' | 'middleV' | 'bottom') => {
    if (selBlocks.length < 2) return;
    const minX = Math.min(...selBlocks.map((b) => b.pos!.x)), maxR = Math.max(...selBlocks.map((b) => b.pos!.x + b.pos!.w)), cx = (minX + maxR) / 2;
    const minY = Math.min(...selBlocks.map((b) => b.pos!.y)), maxB = Math.max(...selBlocks.map((b) => b.pos!.y + b.pos!.h)), cy = (minY + maxB) / 2;
    patchBlocks(selBlocks.map((b) => { const p = b.pos!; let { x, y } = p;
      if (type === 'left') x = minX; else if (type === 'centerH') x = Math.round(cx - p.w / 2); else if (type === 'right') x = maxR - p.w;
      else if (type === 'top') y = minY; else if (type === 'middleV') y = Math.round(cy - p.h / 2); else if (type === 'bottom') y = maxB - p.h;
      return { id: b.id, pos: { ...p, x, y } };
    }));
  };
  // Distribuir espaçamento igual (horizontal/vertical) entre 3+ elementos.
  const distribute = (axis: 'h' | 'v') => {
    if (selBlocks.length < 3) return;
    const center = (b: Block) => (axis === 'h' ? b.pos!.x + b.pos!.w / 2 : b.pos!.y + b.pos!.h / 2);
    const sorted = [...selBlocks].sort((a, b) => center(a) - center(b));
    const first = center(sorted[0]), last = center(sorted[sorted.length - 1]), step = (last - first) / (sorted.length - 1);
    patchBlocks(sorted.slice(1, -1).map((b, i) => { const c = first + step * (i + 1); const p = b.pos!;
      return { id: b.id, pos: axis === 'h' ? { ...p, x: Math.round(c - p.w / 2) } : { ...p, y: Math.round(c - p.h / 2) } };
    }));
  };
  // Ordem de camadas: reposiciona o bloco no array (mais ao fim = na frente).
  const reorderBlock = (bid: string, dir: 'front' | 'back' | 'forward' | 'backward') => patchSlide({ blocks: (() => {
    const bs = [...slide.blocks]; const i = bs.findIndex((b) => b.id === bid); if (i < 0) return bs;
    const [b] = bs.splice(i, 1);
    if (dir === 'front') bs.push(b);
    else if (dir === 'back') bs.unshift(b);
    else if (dir === 'forward') bs.splice(Math.min(bs.length, i + 1), 0, b);
    else bs.splice(Math.max(0, i - 1), 0, b);
    return bs;
  })() });

  // Atalhos de teclado no editor (ignora quando digitando em campos).
  useEffect(() => {
    if (view !== 'editor') return;
    const onKey = (e: KeyboardEvent) => {
      const el = document.activeElement as HTMLElement | null;
      const typing = !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable);
      const mod = e.metaKey || e.ctrlKey;
      const k = e.key.toLowerCase();
      if (mod && k === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
      if (mod && k === 'y') { e.preventDefault(); redo(); return; }
      if (typing) return;
      if (mod && k === 'd') { e.preventDefault(); duplicateSelected(); return; }
      if (mod && k === 'c') { copySelected(); return; }
      if (mod && k === 'v') { if (clipboard.current) { e.preventDefault(); pasteClipboard(); } return; }
      if (mod && selBlockId && (e.key === ']' || e.key === '[')) { e.preventDefault(); reorderBlock(selBlockId, e.shiftKey ? (e.key === ']' ? 'front' : 'back') : (e.key === ']' ? 'forward' : 'backward')); return; }
      if ((e.key === 'Delete' || e.key === 'Backspace') && selIds.length) { e.preventDefault(); deleteSelected(); return; }
      if (selBlocks.length && e.key.startsWith('Arrow')) {
        e.preventDefault(); const step = e.shiftKey ? 10 : 1;
        nudgeSelected(e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0, e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, sel, selIds, slides]);

  // Mantém o índice do slide selecionado válido após desfazer/refazer/excluir.
  useEffect(() => { if (sel > slides.length - 1) setSel(Math.max(0, slides.length - 1)); }, [slides.length, sel]);

  const previewTemplate = useMemo<PresentationTemplate>(() => ({ id: 'preview', name, slides, accent: accent || undefined, font: font || undefined, footer, shared: false, createdBy: null, createdByName: null, createdAt: '', updatedAt: '' }), [name, slides, accent, font, footer]);
  const { appValues, chartData } = useAppResolution(previewTemplate, !!previewData);
  const previewSlides = useMemo(() => (current || slides.length ? renderTemplate(previewTemplate, previewCtx, appValues, chartData) : []), [previewTemplate, current, slides.length, previewCtx, appValues, chartData]);

  return (
    <AppLayout>
      <div className={view === 'editor' ? 'h-[calc(100vh-2.75rem)] flex flex-col min-h-0' : 'max-w-6xl mx-auto px-6 py-8 space-y-6'}>
        {view === 'list' ? (
          /* ── Tela 1: seleção da apresentação a editar ──────────────────────────────────── */
          <>
            <div className="flex items-center justify-between">
              <PageTitle title="Apresentações" description="Escolha uma apresentação para editar ou crie uma nova. Os dados são puxados automaticamente — sem código." />
              <div className="flex items-center gap-2">
                <Button size="sm" className="gap-1.5" onClick={novo}><Plus className="w-3.5 h-3.5" /> Nova</Button>
              </div>
            </div>

            {list.length === 0 ? (
              <div className="glass-card flex flex-col items-center justify-center gap-3 py-20 text-center">
                <Presentation className="w-8 h-8 text-muted-foreground" />
                <p className="text-sm text-muted-foreground">Nenhuma apresentação ainda.<br />Clique em "Nova" para começar.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {list.map((t) => (
                  <div key={t.id} className="glass-card p-4 flex flex-col gap-3 group">
                    <div className="flex items-start gap-2.5">
                      <div className="rounded-md bg-primary/10 p-2 shrink-0"><Presentation className="w-5 h-5 text-primary" /></div>
                      <div className="min-w-0 flex-1">
                        {renaming?.id === t.id ? (
                          <Input autoFocus value={renaming.value}
                            onChange={(e) => setRenaming({ id: t.id, value: e.target.value })}
                            onKeyDown={(e) => { if (e.key === 'Enter') commitRename(); if (e.key === 'Escape') setRenaming(null); }}
                            onBlur={commitRename} className="h-7 text-sm" />
                        ) : (
                          <button className="block w-full text-left" onClick={() => open(t)}>
                            <p className="text-sm font-medium truncate">{t.name}</p>
                          </button>
                        )}
                        <p className="text-xs text-muted-foreground">{t.slides.length} slide{t.slides.length === 1 ? '' : 's'}{t.shared ? ' · compartilhada' : ''}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 pt-1 border-t border-border">
                      <Button size="sm" variant="ghost" className="h-7 text-xs gap-1 flex-1" onClick={() => open(t)}><Pencil className="w-3 h-3" /> Editar</Button>
                      <button onClick={() => setRenaming({ id: t.id, value: t.name })} className="p-1.5 text-muted-foreground hover:text-foreground" title="Renomear"><Edit3 className="w-3.5 h-3.5" /></button>
                      <button onClick={() => duplicate(t)} className="p-1.5 text-muted-foreground hover:text-foreground" title="Duplicar"><Copy className="w-3.5 h-3.5" /></button>
                      <button onClick={() => remove(t)} className="p-1.5 text-muted-foreground hover:text-destructive" title="Excluir"><Trash2 className="w-3.5 h-3.5" /></button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        ) : (
          /* ── Tela 2: edição da apresentação selecionada ────────────────────────────────── */
          <ErrorBoundary resetKey={slide?.id} message="Algo quebrou ao renderizar o editor. A navegação continua funcionando.">
          <>
            <div className="shrink-0 flex items-center justify-between gap-3 h-12 px-3 border-b border-border">
              <div className="flex items-center gap-2 min-w-0">
                <Button size="sm" variant="ghost" className="gap-1.5 shrink-0" onClick={() => setView('list')}><ChevronLeft className="w-4 h-4" /> Voltar</Button>
                <PageTitle title={name || 'Apresentação'} />
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <div className="flex items-center gap-0.5">
                  <Button size="icon" variant="ghost" className="h-8 w-8" onClick={undo} disabled={!canUndo} title="Desfazer (Ctrl+Z)"><Undo2 className="w-4 h-4" /></Button>
                  <Button size="icon" variant="ghost" className="h-8 w-8" onClick={redo} disabled={!canRedo} title="Refazer (Ctrl+Shift+Z)"><Redo2 className="w-4 h-4" /></Button>
                  <Button size="icon" variant="ghost" className="h-8 w-8" onClick={duplicateSelected} title={selBlock ? 'Duplicar elemento (Ctrl+D)' : 'Duplicar slide (Ctrl+D)'}><CopyPlus className="w-4 h-4" /></Button>
                </div>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button size="sm" variant="outline" className="gap-1.5"><Palette className="w-3.5 h-3.5" /> Marca</Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-72 p-3 space-y-3" align="end">
                    <div>
                      <Label className="text-[11px] text-muted-foreground">Tema da marca</Label>
                      <div className="flex flex-wrap gap-1.5 mt-1">
                        {BRAND_THEMES.map((t) => (
                          <button key={t.label} type="button" onClick={() => { setAccent(t.accent); setFont(t.font); }} title={`${t.label} · ${t.font}`}
                            className="h-7 px-2 rounded-full border border-border text-[11px] flex items-center gap-1 hover:bg-muted">
                            <span className="w-3 h-3 rounded-full" style={{ background: t.accent }} /> {t.label}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="flex items-center gap-1.5"><Label className="text-[11px] text-muted-foreground">Destaque</Label>
                        <input type="color" value={accent || '#CDEB45'} onChange={(e) => setAccent(e.target.value)} className="h-7 w-9 rounded border border-border bg-transparent cursor-pointer" />
                      </div>
                      <div className="flex items-center gap-1.5 flex-1"><Label className="text-[11px] text-muted-foreground">Fonte</Label>
                        <ShadcnSelect value={font || '__default__'} onValueChange={(v) => setFont(v === '__default__' ? '' : v)}>
                          <SelectTrigger className="h-7 text-xs flex-1"><SelectValue /></SelectTrigger>
                          <SelectContent><SelectItem value="__default__">Padrão</SelectItem>{FONTS.map((f) => <SelectItem key={f} value={f}><span style={{ fontFamily: f }}>{f}</span></SelectItem>)}</SelectContent>
                        </ShadcnSelect>
                      </div>
                    </div>
                    <div className="border-t border-border pt-2 space-y-2">
                      <Label className="text-[11px] text-muted-foreground">Rodapé (em todos os slides)</Label>
                      <Input value={footer.text ?? ''} onChange={(e) => setFooter((f) => ({ ...f, text: e.target.value }))} placeholder="Ex.: {{proposta.clientName}} · Confidencial" className="h-8 text-xs" />
                      <label className="flex items-center gap-2 text-xs cursor-pointer"><Switch checked={!!footer.showNumber} onCheckedChange={(v) => setFooter((f) => ({ ...f, showNumber: v }))} /> Numerar slides</label>
                      <div className="flex items-center gap-2"><Label className="text-[11px] text-muted-foreground shrink-0">Logo</Label>
                        <ImageInput value={footer.logo} onChange={(src) => setFooter((f) => ({ ...f, logo: src || undefined }))} placeholder="URL ou enviar" compact />
                      </div>
                    </div>
                  </PopoverContent>
                </Popover>
                <div className="flex items-center gap-1.5"><Label className="text-xs text-muted-foreground">Compartilhar</Label><Switch checked={shared} onCheckedChange={setShared} /></div>
                <Button size="sm" variant="ghost" className="gap-1.5" onClick={validate} title="Verificar tokens e elementos fora do slide"><CheckCheck className="w-3.5 h-3.5" /> Verificar</Button>
                <Button size="sm" variant="outline" className="gap-1.5" onClick={() => { if (previewData) setPresenting(true); else toast.info('Selecione um cliente em "Pré-visualizar" para apresentar.'); }}><MonitorPlay className="w-3.5 h-3.5" /> Apresentar</Button>
                {current && <span className="text-[11px] text-muted-foreground w-14 text-right">{autoState === 'saving' ? 'salvando…' : autoState === 'saved' ? 'salvo' : ''}</span>}
                <Button size="sm" className="gap-1.5" onClick={save} disabled={saving}><Save className="w-3.5 h-3.5" /> {saving ? 'Salvando…' : 'Salvar'}</Button>
              </div>
            </div>

            {/* Barra de ferramentas única (estilo Google Slides): Inserir + Dado + configurações do slide */}
            <div className="shrink-0 flex items-center gap-1 flex-wrap px-3 py-1 border-b border-border">
              <span className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground pr-1.5 border-r border-border mr-1">Inserir</span>
              {BLOCK_TYPES.map((t) => (t.value === 'shape' ? (
                <Popover key={t.value}>
                  <PopoverTrigger asChild>
                    <button title="Adicionar forma — escolha o tipo"
                      className="flex flex-col items-center justify-center gap-0.5 px-2 py-1 rounded-md text-muted-foreground hover:bg-muted hover:text-foreground min-w-[52px]">
                      <t.icon className="w-4 h-4" />
                      <span className="text-[10px] leading-none flex items-center gap-0.5">{t.label}<ChevronDown className="w-3 h-3" /></span>
                    </button>
                  </PopoverTrigger>
                  <PopoverContent className="w-60 p-2" align="start">
                    <div className="text-[10px] uppercase tracking-wide text-muted-foreground px-1 pb-1.5">Escolha a forma</div>
                    <div className="grid grid-cols-5 gap-1.5">
                      {SHAPES.map((s) => (
                        <PopoverClose asChild key={s.kind}>
                          <button onClick={() => addBlock('shape', s.kind)} title={s.label}
                            className="aspect-square rounded border border-border hover:bg-muted hover:border-primary flex items-center justify-center p-1.5 text-foreground">
                            {shapeMini(s.kind)}
                          </button>
                        </PopoverClose>
                      ))}
                    </div>
                  </PopoverContent>
                </Popover>
              ) : (
                <button key={t.value} onClick={() => addBlock(t.value)} title={`Adicionar ${t.label}`}
                  className="flex flex-col items-center justify-center gap-0.5 px-2 py-1 rounded-md text-muted-foreground hover:bg-muted hover:text-foreground min-w-[52px]">
                  <t.icon className="w-4 h-4" />
                  <span className="text-[10px] leading-none">{t.label}</span>
                </button>
              )))}
              <span className="w-px h-7 bg-border mx-1" />
              <span className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground pr-1.5 border-r border-border mr-1">Dado</span>
              <ShadcnSelect value={dataScope} onValueChange={(v) => { setDataScope(v as TokenScope); setPendingToken(null); }}>
                <SelectTrigger className="h-8 w-36 text-xs" title="Tela / origem do dado"><SelectValue /></SelectTrigger>
                <SelectContent>{SCOPE_ORDER.map((s) => <SelectItem key={s} value={s}>{SCOPE_LABELS[s]}</SelectItem>)}</SelectContent>
              </ShadcnSelect>
              <TokenPicker scope={dataScope} ctx={previewCtx} onPick={setPendingToken} />
              {pendingToken && (
                <div className="flex items-center gap-2 rounded-md bg-primary/10 px-2 py-1 text-xs text-primary">
                  <MousePointerClick className="w-3.5 h-3.5 shrink-0" />
                  <span>Clique no slide para posicionar <code className="font-mono">{pendingToken.token}</code></span>
                  <button onClick={() => setPendingToken(null)} className="text-muted-foreground hover:text-foreground underline">Cancelar</button>
                </div>
              )}
              <div className="ml-auto flex items-center gap-2 pl-2 border-l border-border">
                <button onClick={() => setGrid((g) => !g)} className={cn('h-8 w-8 flex items-center justify-center rounded border', grid ? 'border-primary text-primary' : 'border-border text-muted-foreground')} title="Grade (snap)"><Grid3x3 className="w-4 h-4" /></button>
                <ShadcnSelect value={slide.theme} onValueChange={(v) => patchSlide({ theme: v as 'dark' | 'light' })}>
                  <SelectTrigger className="h-8 w-24 text-xs" title="Tema do slide"><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="dark">Escuro</SelectItem><SelectItem value="light">Claro</SelectItem></SelectContent>
                </ShadcnSelect>
                <BackgroundPicker value={slide.background} onChange={(bg) => patchSlide({ background: bg })} />
                <ImageInput value={slide.background} onChange={(src) => patchSlide({ background: src })} placeholder="Fundo: URL ou enviar" compact />
              </div>
            </div>

            {/* Área central: miniaturas (esq.) | canvas (centro) | propriedades (dir.) */}
            <div className="flex-1 min-h-0 flex">
              {/* Miniaturas dos slides */}
              <div className="w-52 shrink-0 overflow-y-auto border-r border-border p-2 space-y-2">
                {slides.map((s, i) => (
                  <div key={s.id} className="group flex items-start gap-1.5 cursor-grab active:cursor-grabbing"
                    draggable
                    onDragStart={() => { dragSlideRef.current = i; }}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => { if (dragSlideRef.current != null) moveSlideTo(dragSlideRef.current, i); dragSlideRef.current = null; }}
                    onDragEnd={() => { dragSlideRef.current = null; }}>
                    <span className="w-4 text-right text-[10px] text-muted-foreground pt-1 shrink-0">{i + 1}</span>
                    <div className="relative">
                      <button onClick={() => setSel(i)} className={cn('block overflow-hidden rounded-sm ring-2 transition', i === sel ? 'ring-primary' : 'ring-transparent hover:ring-border')}>
                        <SlideThumb resolved={previewSlides[i]} />
                      </button>
                      <div className="absolute top-0.5 right-0.5 hidden flex-col gap-0.5 rounded bg-background/80 p-0.5 backdrop-blur-sm group-hover:flex">
                        <button onClick={(e) => { e.stopPropagation(); moveSlide(i, -1); }} className="p-0.5 text-muted-foreground hover:text-foreground" title="Mover para cima"><ChevronUp className="w-3 h-3" /></button>
                        <button onClick={(e) => { e.stopPropagation(); moveSlide(i, 1); }} className="p-0.5 text-muted-foreground hover:text-foreground" title="Mover para baixo"><ChevronDown className="w-3 h-3" /></button>
                        <button onClick={(e) => { e.stopPropagation(); delSlide(i); }} className="p-0.5 text-muted-foreground hover:text-destructive" title="Excluir slide"><Trash2 className="w-3 h-3" /></button>
                      </div>
                    </div>
                  </div>
                ))}
                <Button variant="outline" size="sm" className="w-full gap-1 text-xs" onClick={addSlide}><Plus className="w-3 h-3" /> Novo slide</Button>
                <ShadcnSelect value="" onValueChange={insertPreset}>
                  <SelectTrigger className="h-8 w-full text-xs"><SelectValue placeholder="+ Layout pronto" /></SelectTrigger>
                  <SelectContent>{SLIDE_PRESETS.map((p) => <SelectItem key={p.key} value={p.key}>{p.label}</SelectItem>)}</SelectContent>
                </ShadcnSelect>
              </div>

              {/* Canvas — ocupa o espaço restante e preenche a altura */}
              <div className="flex-1 min-w-0 min-h-0 flex flex-col bg-muted/20">
                <div className="shrink-0 flex items-center justify-between gap-2 px-3 py-1.5 border-b border-border">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-[11px] text-muted-foreground shrink-0">Pré-visualizar:</span>
                    <div className="w-56"><ClientComboboxField value={previewClient?.name ?? ''} onChange={(id, nm) => setPreviewClient(id ? { id, name: nm } : null)} /></div>
                    {previewLoading && <Loader2 className="w-3.5 h-3.5 animate-spin text-muted-foreground" />}
                    {previewClient && <button onClick={() => setPreviewClient(null)} className="text-[11px] text-muted-foreground hover:text-foreground underline shrink-0">rótulos</button>}
                    {previewBc && <BcMetricsComputer bc={previewBc} onReady={setBcMetrics} />}
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button onClick={() => setZoom((z) => Math.max(0.25, Math.round((z - 0.1) * 100) / 100))} className="h-7 w-7 flex items-center justify-center rounded border border-border text-muted-foreground hover:text-foreground" title="Diminuir zoom"><Minus className="w-3.5 h-3.5" /></button>
                    <button onClick={() => setZoom(1)} className="h-7 px-2 rounded border border-border text-[11px] text-muted-foreground hover:text-foreground tabular-nums" title="Ajustar (100%)">{Math.round(zoom * 100)}%</button>
                    <button onClick={() => setZoom((z) => Math.min(2, Math.round((z + 0.1) * 100) / 100))} className="h-7 w-7 flex items-center justify-center rounded border border-border text-muted-foreground hover:text-foreground" title="Aumentar zoom"><Plus className="w-3.5 h-3.5" /></button>
                  </div>
                </div>
                <div className="flex-1 min-h-0">
                  <EditableCanvas resolved={previewSlides[sel]} source={slide} selectedIds={selIds} onSelectIds={setSelIds} onPatch={(bid, pos) => patchBlock(bid, { pos }, false)} onPatchMany={(u) => patchBlocks(u, false)} onRotate={(bid, deg) => patchBlock(bid, { rotation: deg }, false)} onDragStart={checkpointSlides} placing={!!pendingToken} onPlace={placeToken} showGrid={grid} zoom={zoom} fit
                    editingId={editingId} onEdit={startEditBlock} onText={editBlockText} onEditEnd={() => setEditingId(null)} taRef={editTaRef}
                    onFormat={(id) => { setSelIds([id]); setFormatOpen(true); }} />
                </div>
              </div>

              {/* Propriedades do elemento selecionado (coluna direita, estilo PowerPoint —
                  não reduz a altura do canvas no centro) */}
              {(selIds.length >= 2 || selBlock) && (
                <div className="w-[320px] shrink-0 overflow-y-auto border-l border-border p-2 space-y-2">
                  {selIds.length >= 2 ? (
                    <GroupToolbar count={selIds.length} onAlign={alignGroup} onDistribute={distribute} onDelete={deleteSelected} />
                  ) : selBlock && (
                    <>
                      <BlockEditor block={selBlock} catalog={catalog} onChange={(p) => patchBlock(selBlock.id, p)} onDelete={() => delBlock(selBlock.id)} onReorder={(dir) => reorderBlock(selBlock.id, dir)} editing={editingId === selBlock.id} onBold={() => wrapInline('**')} onItalic={() => wrapInline('*')} />
                      {showFormat && <ImageFormatPanel block={selBlock} onChange={(p) => patchBlock(selBlock.id, p)} onClose={() => setFormatOpen(false)} />}
                    </>
                  )}
                </div>
              )}
            </div>

            {/* Notas do apresentador (faixa fina embaixo) */}
            <div className="shrink-0 border-t border-border px-3 py-1.5 flex items-center gap-2">
              <Label className="text-[11px] text-muted-foreground flex items-center gap-1.5 shrink-0"><StickyNote className="w-3.5 h-3.5" /> Notas (slide {sel + 1})</Label>
              <Textarea value={slide.notes ?? ''} onChange={(e) => patchSlide({ notes: e.target.value })} rows={1} className="text-sm min-h-0 h-8 py-1.5 resize-none" placeholder="Anotações que aparecem só para você ao apresentar (aceita tokens)." />
            </div>
          </>
          </ErrorBoundary>
        )}
      </div>
      {presenting && previewData && <ProposalDeck data={previewData} template={previewTemplate} onClose={() => setPresenting(false)} />}
    </AppLayout>
  );
}

// Miniatura de slide (painel lateral estilo PowerPoint): renderiza o slide resolvido em escala
// reduzida dentro de uma caixa 16:9 fixa, não interativa.
const THUMB_W = 180;
function SlideThumb({ resolved }: { resolved?: ReturnType<typeof renderTemplate>[number] }) {
  const scale = THUMB_W / 1280;
  return (
    <div className="relative overflow-hidden rounded-sm" style={{ width: THUMB_W, height: THUMB_W * 9 / 16, background: '#0A2731' }}>
      <div className="pointer-events-none" style={{ width: 1280, height: 720, transform: `scale(${scale})`, transformOrigin: 'top left' }}>
        {resolved && <SlideView slide={resolved} />}
      </div>
    </div>
  );
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

// Painel "Formatar imagem" (lado direito, estilo PowerPoint): posição/tamanho em px do palco
// (1280×720), trava de proporção e "ajustar à proporção da imagem" (usa as dimensões reais).
function ImageFormatPanel({ block, onChange, onClose }: { block: Block; onChange: (p: Partial<Block>) => void; onClose: () => void }) {
  const [nat, setNat] = useState<{ w: number; h: number } | null>(null);
  useEffect(() => {
    setNat(null);
    const src = block.src; if (!src) return;
    const img = new Image();
    img.onload = () => setNat({ w: img.naturalWidth, h: img.naturalHeight });
    img.src = src;
  }, [block.src]);

  const p = block.pos ?? { x: 0, y: 0, w: 560, h: 420 };
  const ratio = p.h ? p.w / p.h : 1;
  const setPos = (patch: Partial<typeof p>) => onChange({ pos: { ...p, ...patch } });
  const onW = (v: number) => { const w = clamp(Math.round(v) || 20, 20, 1280); setPos(block.lockAspect ? { w, h: clamp(Math.round(w / ratio), 20, 720) } : { w }); };
  const onH = (v: number) => { const h = clamp(Math.round(v) || 20, 20, 720); setPos(block.lockAspect ? { h, w: clamp(Math.round(h * ratio), 20, 1280) } : { h }); };
  const fitToImage = () => {
    if (!nat || !nat.w || !nat.h) return;
    let w = p.w, h = Math.round(w * nat.h / nat.w);
    if (h > 720) { h = 720; w = Math.round(h * nat.w / nat.h); }
    onChange({ pos: { ...p, w, h } });
  };
  const fieldCls = 'h-8 w-full text-xs';

  return (
    <div className="glass-card p-3 space-y-3 lg:sticky lg:top-4 self-start">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold flex items-center gap-1.5"><SlidersHorizontal className="w-3.5 h-3.5" /> Formatar imagem</span>
        <button onClick={onClose} className="p-1 text-muted-foreground hover:text-foreground" title="Fechar"><X className="w-4 h-4" /></button>
      </div>

      <div className="space-y-1.5">
        <span className="text-[10px] uppercase tracking-wide text-muted-foreground">Posição (px)</span>
        <div className="grid grid-cols-2 gap-2">
          <label className="text-[11px] text-muted-foreground">L<Input type="number" value={Math.round(p.x)} onChange={(e) => setPos({ x: Math.round(Number(e.target.value)) })} className={fieldCls} /></label>
          <label className="text-[11px] text-muted-foreground">T<Input type="number" value={Math.round(p.y)} onChange={(e) => setPos({ y: Math.round(Number(e.target.value)) })} className={fieldCls} /></label>
        </div>
      </div>

      <div className="space-y-1.5">
        <span className="text-[10px] uppercase tracking-wide text-muted-foreground">Tamanho (px)</span>
        <div className="grid grid-cols-2 gap-2">
          <label className="text-[11px] text-muted-foreground">Larg.<Input type="number" value={Math.round(p.w)} onChange={(e) => onW(Number(e.target.value))} className={fieldCls} /></label>
          <label className="text-[11px] text-muted-foreground">Alt.<Input type="number" value={Math.round(p.h)} onChange={(e) => onH(Number(e.target.value))} className={fieldCls} /></label>
        </div>
      </div>

      <button onClick={() => onChange({ lockAspect: !block.lockAspect })}
        className={cn('w-full h-8 rounded border text-[11px] flex items-center justify-center gap-1.5', block.lockAspect ? 'border-primary text-primary' : 'border-border text-muted-foreground hover:text-foreground')}
        title="Manter proporção ao redimensionar">
        <Lock className="w-3.5 h-3.5" /> Manter proporção {block.lockAspect ? '(ligado)' : '(desligado)'}
      </button>

      <button onClick={fitToImage} disabled={!nat}
        className="w-full h-8 rounded border border-border text-[11px] flex items-center justify-center gap-1.5 text-muted-foreground hover:text-foreground disabled:opacity-50"
        title="Ajustar a caixa à proporção original da imagem (remove as bordas vazias)">
        <Maximize2 className="w-3.5 h-3.5" /> Ajustar à proporção da imagem
      </button>
      <p className="text-[10px] text-muted-foreground">{nat ? `Original ${nat.w}×${nat.h}px (proporção ${(nat.w / nat.h).toFixed(2)}:1)` : 'Lendo dimensões da imagem…'}</p>
    </div>
  );
}

// Alterna um marcador inline (ex.: ** / *) ao redor da seleção: envolve se não tiver, remove se já tiver.
function toggleWrap(v: string, s: number, en: number, mk: string): { value: string; selStart: number; selEnd: number } {
  const L = mk.length; const sel = v.slice(s, en);
  if (sel.length >= 2 * L && sel.startsWith(mk) && sel.endsWith(mk)) {
    const inner = sel.slice(L, sel.length - L);
    return { value: v.slice(0, s) + inner + v.slice(en), selStart: s, selEnd: s + inner.length };
  }
  if (s >= L && v.slice(s - L, s) === mk && v.slice(en, en + L) === mk) {
    return { value: v.slice(0, s - L) + sel + v.slice(en + L), selStart: s - L, selEnd: en - L };
  }
  return { value: v.slice(0, s) + mk + sel + mk + v.slice(en), selStart: s + L, selEnd: en + L };
}

// Canvas editável: palco de TAMANHO FIXO (como o slide no PowerPoint), onde se posicionam os
// elementos arrastando/redimensionando. Palco lógico 1280×720 exibido a uma escala constante.
const DISPLAY_W = 880;
const SCALE = DISPLAY_W / 1280; // ~0.6875
const SNAP = 6;   // tolerância de "grudar" (px lógicos)
const GRID = 20;  // passo da grade

// Acha o melhor alinhamento de um conjunto de bordas a um conjunto de alvos (dentro de SNAP).
function snapAxis(edges: number[], targets: number[]): { delta: number; line: number } | null {
  let best: { delta: number; line: number } | null = null; let bestDist = SNAP + 0.001;
  for (const g of edges) for (const t of targets) {
    const d = Math.abs(t - g); if (d < bestDist) { bestDist = d; best = { delta: t - g, line: t }; }
  }
  return best;
}

type Rect = { x: number; y: number; w: number; h: number };
interface OrigBlock { id: string; pos: Rect }

// Indica se um bloco carrega dado dinâmico (token/loop/BI) — para destacar no canvas.
function hasBlockToken(b: Block): boolean {
  const tok = (s?: string) => !!s && s.includes('{{');
  if (tok(b.text)) return true;
  if ((b.items ?? []).some(tok)) return true;
  if ((b.kpis ?? []).some((k) => tok(k.token) || !!k.app)) return true;
  if ((b.type === 'table' || b.type === 'loopCards') && (b.columns ?? []).length > 0) return true;
  if (b.type === 'chart' && b.chart) return true;
  return false;
}
// Alças de redimensionamento: 4 cantos + 4 lados. Cada uma move só as bordas da sua direção.
const RESIZE_HANDLES: { dir: string; style: React.CSSProperties; cursor: string }[] = [
  { dir: 'nw', style: { left: -4, top: -4 }, cursor: 'nwse-resize' },
  { dir: 'n', style: { left: '50%', top: -4, transform: 'translateX(-50%)' }, cursor: 'ns-resize' },
  { dir: 'ne', style: { right: -4, top: -4 }, cursor: 'nesw-resize' },
  { dir: 'e', style: { right: -4, top: '50%', transform: 'translateY(-50%)' }, cursor: 'ew-resize' },
  { dir: 'se', style: { right: -4, bottom: -4 }, cursor: 'nwse-resize' },
  { dir: 's', style: { left: '50%', bottom: -4, transform: 'translateX(-50%)' }, cursor: 'ns-resize' },
  { dir: 'sw', style: { left: -4, bottom: -4 }, cursor: 'nesw-resize' },
  { dir: 'w', style: { left: -4, top: '50%', transform: 'translateY(-50%)' }, cursor: 'ew-resize' },
];
function EditableCanvas({ resolved, source, selectedIds, onSelectIds, onPatch, onPatchMany, onRotate, onDragStart, placing = false, onPlace, showGrid = false, zoom = 1, fit = false, editingId = null, onEdit, onText, onEditEnd, onFormat, taRef }: {
  resolved: ReturnType<typeof renderTemplate>[number] | undefined;
  source: Slide;
  selectedIds: string[];
  onSelectIds: (ids: string[]) => void;
  onPatch: (bid: string, pos: Rect) => void;
  onPatchMany: (updates: { id: string; pos: Rect }[]) => void;
  onRotate: (bid: string, deg: number) => void;
  onDragStart?: () => void;
  placing?: boolean;
  onPlace?: (x: number, y: number) => void;
  showGrid?: boolean;
  zoom?: number;
  fit?: boolean; // responsivo: ajusta a escala para caber na área disponível (zoom multiplica em cima)
  editingId?: string | null;
  onEdit?: (bid: string) => void;
  onText?: (bid: string, value: string) => void;
  onEditEnd?: () => void;
  onFormat?: (bid: string) => void;
  taRef?: React.MutableRefObject<HTMLTextAreaElement | null>;
}) {
  const stageRef = useRef<HTMLDivElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const [avail, setAvail] = useState<{ w: number; h: number } | null>(null);
  // No modo "fit", mede a área disponível e calcula a escala-base para o slide 16:9 caber nela.
  useEffect(() => {
    if (!fit) return;
    const el = wrapRef.current; if (!el) return;
    const measure = () => setAvail({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [fit]);
  const baseScale = fit && avail ? Math.max(0.1, Math.min(avail.w / 1280, avail.h / 720) * 0.97) : SCALE;
  const scale = baseScale * zoom;
  const W = 1280 * scale;
  const [guides, setGuides] = useState<{ v: number[]; h: number[] }>({ v: [], h: [] });
  const [marquee, setMarquee] = useState<Rect | null>(null);
  // Callbacks sempre atualizados (os listeners de janela são registrados uma vez).
  const cb = useRef({ onPatch, onPatchMany, onSelectIds, onRotate });
  cb.current = { onPatch, onPatchMany, onSelectIds, onRotate };

  const logical = (e: { clientX: number; clientY: number }) => {
    const r = stageRef.current!.getBoundingClientRect();
    return { x: (e.clientX - r.left) / scale, y: (e.clientY - r.top) / scale };
  };
  const onStageDown = (e: React.PointerEvent) => {
    if (placing && onPlace) { const p = logical(e); onPlace(p.x, p.y); return; }
    const p = logical(e);
    drag.current = { mode: 'marquee', scale, ox: p.x, oy: p.y, rect: { x: p.x, y: p.y, w: 0, h: 0 }, blocks: source.blocks.filter((b) => b.pos).map((b) => ({ id: b.id, pos: b.pos! })), additive: e.shiftKey || e.metaKey || e.ctrlKey, base: selectedIds };
  };
  const drag = useRef<
    | null
    | { mode: 'move'; scale: number; sx: number; sy: number; orig: OrigBlock[]; others: Rect[]; grid: boolean }
    | { mode: 'resize'; scale: number; sx: number; sy: number; bid: string; o: Rect; others: Rect[]; grid: boolean; lockRatio?: number; dir: string }
    | { mode: 'rotate'; scale: number; bid: string; cx: number; cy: number; startRot: number; startPointer: number }
    | { mode: 'marquee'; scale: number; ox: number; oy: number; rect: Rect; blocks: OrigBlock[]; additive: boolean; base: string[] }
  >(null);

  const startMove = (bid: string, e: React.PointerEvent) => {
    if (e.button !== 0) return; // só o botão esquerdo move; o direito abre o menu de contexto
    const mod = e.shiftKey || e.metaKey || e.ctrlKey;
    const inSel = selectedIds.includes(bid);
    if (mod) { onSelectIds(inSel ? selectedIds.filter((x) => x !== bid) : [...selectedIds, bid]); return; }
    const ids = inSel ? selectedIds : [bid];
    if (!inSel) onSelectIds([bid]);
    onDragStart?.();
    const orig: OrigBlock[] = source.blocks.filter((b) => b.pos && ids.includes(b.id)).map((b) => ({ id: b.id, pos: { ...b.pos! } }));
    const others = source.blocks.filter((b) => b.pos && !ids.includes(b.id)).map((b) => b.pos!);
    drag.current = { mode: 'move', scale, sx: e.clientX, sy: e.clientY, orig, others, grid: showGrid };
  };
  const startResize = (bid: string, pos: Rect, e: React.PointerEvent, dir: string) => {
    onDragStart?.();
    const others = source.blocks.filter((b) => b.pos && b.id !== bid).map((b) => b.pos!);
    const blk = source.blocks.find((b) => b.id === bid);
    const lockRatio = blk?.lockAspect && pos.h ? pos.w / pos.h : undefined;
    drag.current = { mode: 'resize', scale, sx: e.clientX, sy: e.clientY, bid, o: { ...pos }, others, grid: showGrid, lockRatio, dir };
  };
  const startRotate = (bid: string, pos: Rect, e: React.PointerEvent) => {
    onDragStart?.();
    const cx = pos.x + pos.w / 2, cy = pos.y + pos.h / 2;
    const pl = logical(e);
    const startPointer = Math.atan2(pl.y - cy, pl.x - cx) * 180 / Math.PI;
    const startRot = source.blocks.find((b) => b.id === bid)?.rotation ?? 0;
    drag.current = { mode: 'rotate', scale, bid, cx, cy, startRot, startPointer };
  };

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const d = drag.current; if (!d) return;
      if (d.mode === 'marquee') {
        const r = stageRef.current!.getBoundingClientRect();
        const x = (e.clientX - r.left) / d.scale, y = (e.clientY - r.top) / d.scale;
        d.rect = { x: Math.min(d.ox, x), y: Math.min(d.oy, y), w: Math.abs(x - d.ox), h: Math.abs(y - d.oy) };
        setMarquee(d.rect);
        return;
      }
      if (d.mode === 'rotate') {
        const r = stageRef.current!.getBoundingClientRect();
        const x = (e.clientX - r.left) / d.scale, y = (e.clientY - r.top) / d.scale;
        const ang = Math.atan2(y - d.cy, x - d.cx) * 180 / Math.PI;
        let rot = d.startRot + (ang - d.startPointer);
        if (e.shiftKey) rot = Math.round(rot / 15) * 15;
        rot = Math.round(((rot % 360) + 360) % 360);
        cb.current.onRotate(d.bid, rot);
        return;
      }
      const dx = (e.clientX - d.sx) / d.scale, dy = (e.clientY - d.sy) / d.scale;
      if (d.mode === 'move') {
        let mdx = dx, mdy = dy; const v: number[] = [], hh: number[] = [];
        // Bounding box do grupo (= caixa do bloco único quando só há um selecionado).
        const gx = Math.min(...d.orig.map((o) => o.pos.x)), gr = Math.max(...d.orig.map((o) => o.pos.x + o.pos.w));
        const gy = Math.min(...d.orig.map((o) => o.pos.y)), gb = Math.max(...d.orig.map((o) => o.pos.y + o.pos.h));
        const gw = gr - gx, gh = gb - gy;
        if (d.grid) { mdx = Math.round((gx + dx) / GRID) * GRID - gx; mdy = Math.round((gy + dy) / GRID) * GRID - gy; }
        else {
          const tX = [0, 640, 1280], tY = [0, 360, 720];
          d.others.forEach((o) => { tX.push(o.x, o.x + o.w / 2, o.x + o.w); tY.push(o.y, o.y + o.h / 2, o.y + o.h); });
          const sX = snapAxis([gx + mdx, gx + mdx + gw / 2, gx + mdx + gw], tX); if (sX) { mdx += sX.delta; v.push(sX.line); }
          const sY = snapAxis([gy + mdy, gy + mdy + gh / 2, gy + mdy + gh], tY); if (sY) { mdy += sY.delta; hh.push(sY.line); }
        }
        mdx = clamp(mdx, -gx, 1280 - gr); mdy = clamp(mdy, -gy, 720 - gb);
        setGuides({ v, h: hh });
        cb.current.onPatchMany(d.orig.map((o) => ({ id: o.id, pos: { ...o.pos, x: o.pos.x + mdx, y: o.pos.y + mdy } })));
      } else {
        // Redimensiona pela alça (d.dir): cada borda envolvida (n/s/e/w) se move; as outras ficam ancoradas.
        const west = d.dir.includes('w'), east = d.dir.includes('e'), north = d.dir.includes('n'), south = d.dir.includes('s');
        let left = d.o.x, top = d.o.y, right = d.o.x + d.o.w, bottom = d.o.y + d.o.h;
        if (east) right = d.o.x + d.o.w + dx;
        if (west) left = d.o.x + dx;
        if (south) bottom = d.o.y + d.o.h + dy;
        if (north) top = d.o.y + dy;
        const rv: number[] = [], rh: number[] = [];
        if (d.grid) {
          if (east) right = Math.round(right / GRID) * GRID;
          if (west) left = Math.round(left / GRID) * GRID;
          if (south) bottom = Math.round(bottom / GRID) * GRID;
          if (north) top = Math.round(top / GRID) * GRID;
        } else {
          // Guias inteligentes: a(s) borda(s) arrastada(s) grudam nas bordas/centro do palco e dos outros blocos.
          const tX = [0, 640, 1280], tY = [0, 360, 720];
          d.others.forEach((o) => { tX.push(o.x, o.x + o.w / 2, o.x + o.w); tY.push(o.y, o.y + o.h / 2, o.y + o.h); });
          if (east) { const s = snapAxis([right], tX); if (s) { right += s.delta; rv.push(s.line); } }
          if (west) { const s = snapAxis([left], tX); if (s) { left += s.delta; rv.push(s.line); } }
          if (south) { const s = snapAxis([bottom], tY); if (s) { bottom += s.delta; rh.push(s.line); } }
          if (north) { const s = snapAxis([top], tY); if (s) { top += s.delta; rh.push(s.line); } }
        }
        let w = right - left, h = bottom - top;
        if (d.lockRatio) {
          const r = d.lockRatio;
          if ((east || west) && (north || south)) { // canto: altura segue a largura, ancora o canto oposto
            h = w / r; if (north) top = bottom - h; else bottom = top + h;
          } else if (east || west) {                 // lado horizontal: ancora o centro vertical
            const cy = d.o.y + d.o.h / 2; h = w / r; top = cy - h / 2; bottom = cy + h / 2;
          } else {                                    // lado vertical: ancora o centro horizontal
            const cx = d.o.x + d.o.w / 2; w = h * r; left = cx - w / 2; right = cx + w / 2;
          }
        }
        const minW = 60, minH = 32;
        if (w < minW) { if (west) left = right - minW; else right = left + minW; w = minW; }
        if (h < minH) { if (north) top = bottom - minH; else bottom = top + minH; h = minH; }
        setGuides({ v: rv, h: rh });
        cb.current.onPatch(d.bid, { x: left, y: top, w, h });
      }
    };
    const onUp = () => {
      const d = drag.current; drag.current = null; setGuides({ v: [], h: [] });
      if (d?.mode === 'marquee') {
        setMarquee(null);
        const m = d.rect;
        if (m.w > 4 || m.h > 4) {
          const hit = d.blocks.filter((b) => !(b.pos.x + b.pos.w < m.x || b.pos.x > m.x + m.w || b.pos.y + b.pos.h < m.y || b.pos.y > m.y + m.h)).map((b) => b.id);
          cb.current.onSelectIds(d.additive ? [...new Set([...d.base, ...hit])] : hit);
        } else if (!d.additive) {
          cb.current.onSelectIds([]);
        }
      }
    };
    window.addEventListener('pointermove', onMove); window.addEventListener('pointerup', onUp);
    return () => { window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp); };
  }, []);

  const positioned = source.blocks.filter((b) => b.pos);
  const single = selectedIds.length === 1;
  return (
    <div ref={wrapRef} className={fit ? 'w-full h-full overflow-auto flex items-center justify-center' : 'contents'}>
    <div ref={stageRef} className="relative mx-auto overflow-hidden rounded-md shadow-lg" style={{ width: W, height: W * 9 / 16, background: '#0A2731', cursor: placing ? 'crosshair' : undefined }}
      onPointerDown={onStageDown}>
      <div style={{ width: 1280, height: 720, transform: `scale(${scale})`, transformOrigin: 'top left' }}>
        {resolved && <SlideView slide={resolved} />}
        {showGrid && (
          <div className="absolute inset-0 pointer-events-none" style={{
            backgroundImage: 'linear-gradient(to right, rgba(255,255,255,0.09) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.09) 1px, transparent 1px)',
            backgroundSize: `${GRID}px ${GRID}px`,
          }} />
        )}
        <div style={{ pointerEvents: placing ? 'none' : undefined }}>
          {positioned.map((b) => {
            const isSel = selectedIds.includes(b.id);
            const isText = b.type === 'heading' || b.type === 'richText' || b.type === 'bullets';
            const isEditing = editingId === b.id && isText;
            const node = (
              <div key={b.id}
                onPointerDown={(e) => { if (isEditing) return; e.stopPropagation(); if (e.button === 0) e.preventDefault(); startMove(b.id, e); }}
                onDoubleClick={(e) => { if (isText && onEdit) { e.stopPropagation(); onEdit(b.id); } }}
                className={isEditing ? 'absolute' : 'absolute cursor-move'}
                style={{ left: b.pos!.x, top: b.pos!.y, width: b.pos!.w, height: b.pos!.h, border: isSel ? '2px solid #22d3ee' : '2px dashed rgba(34,211,238,0.5)', boxShadow: isSel ? '0 0 0 2px rgba(34,211,238,0.25)' : undefined, transform: b.rotation ? `rotate(${b.rotation}deg)` : undefined }}>
                {isEditing && (
                  <textarea
                    autoFocus
                    ref={(el) => { if (taRef) taRef.current = el; if (el) { el.style.height = 'auto'; el.style.height = `${Math.max(el.scrollHeight, b.pos!.h)}px`; } }}
                    defaultValue={b.type === 'bullets' ? (b.items ?? []).join('\n') : (b.text ?? '')}
                    onChange={(e) => onText?.(b.id, e.target.value)}
                    onInput={(e) => { const t = e.currentTarget; t.style.height = 'auto'; t.style.height = `${Math.max(t.scrollHeight, b.pos!.h)}px`; }}
                    onBlur={() => onEditEnd?.()}
                    onKeyDown={(e) => {
                      e.stopPropagation();
                      if ((e.metaKey || e.ctrlKey) && (e.key === 'b' || e.key === 'i')) {
                        e.preventDefault();
                        const el = e.currentTarget; const mk = e.key === 'b' ? '**' : '*';
                        const r = toggleWrap(el.value, el.selectionStart, el.selectionEnd, mk);
                        el.value = r.value; el.setSelectionRange(r.selStart, r.selEnd);
                        onText?.(b.id, el.value);
                        el.style.height = 'auto'; el.style.height = `${Math.max(el.scrollHeight, b.pos!.h)}px`;
                        return;
                      }
                      if (e.key === 'Escape') { e.preventDefault(); e.currentTarget.blur(); }
                    }}
                    onPointerDown={(e) => e.stopPropagation()}
                    className="absolute left-0 top-0 w-full border-none outline-none resize-none p-0 overflow-hidden"
                    style={{
                      color: b.style?.color || (source.theme === 'light' ? '#0A2731' : '#FFFFFF'),
                      background: source.theme === 'light' ? 'rgba(255,255,255,0.94)' : 'rgba(10,39,49,0.94)',
                      fontFamily: b.style?.font,
                      fontSize: (b.style?.size ?? (b.type === 'heading' ? 48 : 24)),
                      fontWeight: (b.style?.bold || b.type === 'heading') ? 700 : 400,
                      textAlign: b.align === 'center' ? 'center' : 'left',
                      lineHeight: 1.25,
                    }}
                  />
                )}
                {hasBlockToken(b) && (
                  <div className="absolute -top-2.5 -left-2.5 flex items-center justify-center rounded bg-[#FF2D95] text-white pointer-events-none" style={{ width: 18, height: 18 }} title="Contém dado dinâmico">
                    <Braces style={{ width: 11, height: 11 }} />
                  </div>
                )}
                {isSel && single && !isEditing && RESIZE_HANDLES.map((hnd) => (
                  <div key={hnd.dir}
                    onPointerDown={(e) => { if (e.button !== 0) return; e.stopPropagation(); e.preventDefault(); startResize(b.id, b.pos!, e, hnd.dir); }}
                    className="absolute w-2.5 h-2.5 bg-cyan-400 border border-white/80 rounded-[2px]"
                    style={{ ...hnd.style, cursor: hnd.cursor }} />
                ))}
                {isSel && single && !isEditing && (<>
                  <div className="absolute pointer-events-none" style={{ left: '50%', top: -22, width: 1, height: 22, background: '#22d3ee', transform: 'translateX(-50%)' }} />
                  <div onPointerDown={(e) => { if (e.button !== 0) return; e.stopPropagation(); e.preventDefault(); startRotate(b.id, b.pos!, e); }}
                    className="absolute w-3 h-3 bg-white border border-cyan-400 rounded-full cursor-grab active:cursor-grabbing"
                    style={{ left: '50%', top: -28, transform: 'translateX(-50%)' }} title="Girar (segure Shift para 15°)" />
                </>)}
              </div>
            );
            if (b.type === 'image' && onFormat) {
              return (
                <ContextMenu key={b.id}>
                  <ContextMenuTrigger asChild>{node}</ContextMenuTrigger>
                  <ContextMenuContent className="w-44">
                    <ContextMenuItem onSelect={() => onFormat(b.id)}>
                      <SlidersHorizontal className="w-4 h-4 mr-2" /> Formatar
                    </ContextMenuItem>
                  </ContextMenuContent>
                </ContextMenu>
              );
            }
            return node;
          })}
        </div>
        {marquee && <div className="absolute pointer-events-none" style={{ left: marquee.x, top: marquee.y, width: marquee.w, height: marquee.h, border: '1px dashed #22d3ee', background: 'rgba(34,211,238,0.1)' }} />}
        {guides.v.map((x, i) => <div key={`v${i}`} className="absolute top-0 bottom-0 pointer-events-none" style={{ left: x, width: 1, background: '#FF2D95' }} />)}
        {guides.h.map((y, i) => <div key={`h${i}`} className="absolute left-0 right-0 pointer-events-none" style={{ top: y, height: 1, background: '#FF2D95' }} />)}
      </div>
    </div>
    </div>
  );
}

// Seletor de campo com busca e PRÉVIA do valor (resolvido no contexto atual: cliente real ou rótulos).
function TokenPicker({ scope, ctx, onPick }: { scope: TokenScope; ctx: TokenContext; onPick: (t: TokenDef) => void }) {
  const [open, setOpen] = useState(false);
  const tokens = tokensByScope(scope);
  const sample = ctx.estimativas[0];
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm" className="h-8 w-56 justify-between text-xs font-normal text-muted-foreground">
          Escolher campo… <MousePointerClick className="w-3.5 h-3.5 opacity-60" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-72 p-0" align="start">
        <Command>
          <CommandInput placeholder="Buscar campo…" className="h-9" />
          <CommandList>
            <CommandEmpty>Nenhum campo.</CommandEmpty>
            {tokens.map((t) => {
              const val = resolveText(t.token, ctx, sample);
              return (
                <CommandItem key={t.key} value={`${t.label} ${t.key}`} onSelect={() => { onPick(t); setOpen(false); }} className="flex items-center justify-between gap-2">
                  <span className="truncate">{t.label}</span>
                  <span className="text-[11px] text-muted-foreground truncate max-w-[45%] text-right">{val || '—'}</span>
                </CommandItem>
              );
            })}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

// Barra de ações para múltiplos elementos selecionados: alinhar à seleção e distribuir espaçamento.
function GroupToolbar({ count, onAlign, onDistribute, onDelete }: {
  count: number;
  onAlign: (t: 'left' | 'centerH' | 'right' | 'top' | 'middleV' | 'bottom') => void;
  onDistribute: (axis: 'h' | 'v') => void;
  onDelete: () => void;
}) {
  const b = 'h-7 w-7 flex items-center justify-center rounded border border-border text-muted-foreground hover:text-foreground hover:bg-muted';
  return (
    <div className="flex flex-wrap items-center gap-1">
      <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground mr-1">{count} selecionados</span>
      <button className={b} title="Alinhar à esquerda" onClick={() => onAlign('left')}><AlignHorizontalJustifyStart className="w-3.5 h-3.5" /></button>
      <button className={b} title="Centralizar (horizontal)" onClick={() => onAlign('centerH')}><AlignHorizontalJustifyCenter className="w-3.5 h-3.5" /></button>
      <button className={b} title="Alinhar à direita" onClick={() => onAlign('right')}><AlignHorizontalJustifyEnd className="w-3.5 h-3.5" /></button>
      <span className="w-px h-5 bg-border mx-0.5" />
      <button className={b} title="Alinhar ao topo" onClick={() => onAlign('top')}><AlignVerticalJustifyStart className="w-3.5 h-3.5" /></button>
      <button className={b} title="Centralizar (vertical)" onClick={() => onAlign('middleV')}><AlignVerticalJustifyCenter className="w-3.5 h-3.5" /></button>
      <button className={b} title="Alinhar à base" onClick={() => onAlign('bottom')}><AlignVerticalJustifyEnd className="w-3.5 h-3.5" /></button>
      <span className="w-px h-5 bg-border mx-0.5" />
      <button className={b} title="Distribuir horizontalmente (3+)" onClick={() => onDistribute('h')}><AlignHorizontalSpaceBetween className="w-3.5 h-3.5" /></button>
      <button className={b} title="Distribuir verticalmente (3+)" onClick={() => onDistribute('v')}><AlignVerticalSpaceBetween className="w-3.5 h-3.5" /></button>
      <span className="w-px h-5 bg-border mx-0.5" />
      <button className="h-7 w-7 flex items-center justify-center rounded border border-border text-muted-foreground hover:text-destructive" title="Excluir selecionados (Delete)" onClick={onDelete}><Trash2 className="w-3.5 h-3.5" /></button>
    </div>
  );
}

// Seletor de fundo do slide: cor sólida ou gradiente (presets). Valor vazio = usa o tema.
const BG_PRESETS: { label: string; value: string }[] = [
  { label: 'Tema', value: '' },
  { label: 'Branco', value: '#FFFFFF' },
  { label: 'Escuro', value: '#0A2731' },
  { label: 'Teal', value: 'linear-gradient(135deg,#0A2731,#0E3B49)' },
  { label: 'Cyan', value: 'linear-gradient(135deg,#0E3B49,#2BC4DE)' },
  { label: 'Lima', value: 'linear-gradient(135deg,#1a2e05,#5a7302)' },
  { label: 'Slate', value: 'linear-gradient(135deg,#1e293b,#334155)' },
  { label: 'Roxo', value: 'linear-gradient(135deg,#2e1065,#7c3aed)' },
  { label: 'Azul', value: 'linear-gradient(135deg,#0c4a6e,#0ea5e9)' },
  { label: 'Âmbar', value: 'linear-gradient(135deg,#78350f,#f59e0b)' },
];
function BackgroundPicker({ value, onChange }: { value?: string; onChange: (bg: string) => void }) {
  const [open, setOpen] = useState(false);
  const isUrl = !!value && /^(data:|https?:|\/)/.test(value);
  const swatch = isUrl ? '#334155' : (value || 'linear-gradient(135deg,#0A2731,#0E3B49)');
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button type="button" className="h-8 w-8 rounded border border-border shrink-0" style={{ background: swatch }} title="Cor / gradiente de fundo do slide" />
      </PopoverTrigger>
      <PopoverContent className="w-56 p-3 space-y-3" align="end">
        <div className="grid grid-cols-5 gap-1.5">
          {BG_PRESETS.map((p) => (
            <button key={p.label} type="button" onClick={() => { onChange(p.value); setOpen(false); }} title={p.label}
              className={cn('h-8 rounded border', value === p.value ? 'border-primary ring-1 ring-primary' : 'border-border')}
              style={{ background: p.value || 'repeating-linear-gradient(45deg,rgba(136,136,136,0.25) 0 4px,transparent 4px 8px)' }} />
          ))}
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[11px] text-muted-foreground">Cor sólida</span>
          <input type="color" value={/^#[0-9a-f]{6}$/i.test(value ?? '') ? value : '#0A2731'} onChange={(e) => onChange(e.target.value)} className="h-7 w-10 rounded border border-border bg-transparent cursor-pointer" />
        </div>
      </PopoverContent>
    </Popover>
  );
}

// Campo de imagem: enviar arquivo (botão ou arrastar/soltar) ou informar uma URL. A imagem enviada
// é reduzida e embutida como data URL.
function ImageInput({ value, onChange, placeholder, compact }: { value?: string; onChange: (src: string) => void; placeholder?: string; compact?: boolean }) {
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);
  const isData = !!value && value.startsWith('data:');
  const handle = async (file?: File | null) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) { toast.error('Selecione um arquivo de imagem'); return; }
    setBusy(true);
    try { onChange(await fileToDataUrl(file)); } catch { toast.error('Falha ao processar a imagem'); } finally { setBusy(false); }
  };
  return (
    <div
      onDragOver={(e) => { e.preventDefault(); setOver(true); }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); handle(e.dataTransfer.files?.[0]); }}
      className={cn('flex items-center gap-1.5 rounded-md', over && 'ring-2 ring-primary')}
    >
      <input ref={ref} type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (ref.current) ref.current.value = ''; handle(f); }} />
      <Input
        value={isData ? '(imagem enviada)' : (value ?? '')}
        readOnly={isData}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder ?? 'URL da imagem ou arraste um arquivo'}
        className={cn('h-8 text-xs', compact ? 'w-40' : 'flex-1')}
        title={over ? 'Solte a imagem aqui' : undefined}
      />
      <Button type="button" variant="outline" size="sm" className="h-8 gap-1 text-xs shrink-0" onClick={() => ref.current?.click()} disabled={busy}>
        <ImageIcon className="w-3.5 h-3.5" /> {busy ? '...' : 'Enviar'}
      </Button>
      {value && <button type="button" onClick={() => onChange('')} className="p-1 text-muted-foreground hover:text-destructive shrink-0" title="Remover imagem"><Trash2 className="w-3.5 h-3.5" /></button>}
    </div>
  );
}

// Seletor de preenchimento: cor sólida OU gradiente (presets + gradiente de 2 cores com ângulo).
function FillPicker({ fill, gradient, onChange }: { fill?: string; gradient?: Gradient; onChange: (patch: { fill?: string; gradient?: Gradient | undefined }) => void }) {
  const [open, setOpen] = useState(false);
  const swatch = gradient ? cssGradient(gradient) : (fill ?? '#2BC4DE');
  const g: Gradient = gradient ?? { from: fill ?? '#2BC4DE', to: '#1D4ED8', angle: 135 };
  const setG = (patch: Partial<Gradient>) => onChange({ gradient: { ...g, ...patch } });
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button type="button" className="h-7 w-8 rounded border border-border shrink-0" style={{ background: swatch }} title="Escolher cor sólida ou gradiente" />
      </PopoverTrigger>
      <PopoverContent className="w-64 p-3 space-y-3" align="start">
        <div className="space-y-1.5">
          <span className="text-[10px] uppercase tracking-wide text-muted-foreground">Cor sólida</span>
          <input type="color" value={/^#[0-9a-f]{6}$/i.test(fill ?? '') ? (fill as string) : '#2BC4DE'} onChange={(e) => onChange({ fill: e.target.value, gradient: undefined })} className="h-8 w-full rounded border border-border bg-transparent cursor-pointer" />
        </div>
        <div className="space-y-1.5">
          <span className="text-[10px] uppercase tracking-wide text-muted-foreground">Gradiente</span>
          <div className="grid grid-cols-5 gap-1.5">
            {GRADIENT_PRESETS.map((p) => (
              <button key={p.label} type="button" title={p.label} onClick={() => onChange({ gradient: p.grad })}
                className={cn('h-8 rounded border', gradient && gradient.from === p.grad.from && gradient.to === p.grad.to && gradient.angle === p.grad.angle ? 'border-primary ring-1 ring-primary' : 'border-border')}
                style={{ background: cssGradient(p.grad) }} />
            ))}
          </div>
          <div className="flex items-center gap-2 pt-1">
            <input type="color" value={g.from} onChange={(e) => setG({ from: e.target.value })} className="h-7 w-8 rounded border border-border bg-transparent cursor-pointer" title="Cor inicial" />
            <input type="color" value={g.to} onChange={(e) => setG({ to: e.target.value })} className="h-7 w-8 rounded border border-border bg-transparent cursor-pointer" title="Cor final" />
            <label className="flex items-center gap-1 text-[11px] text-muted-foreground flex-1" title="Ângulo do gradiente">Âng.
              <input type="range" min={0} max={360} step={15} value={g.angle} onChange={(e) => setG({ angle: Number(e.target.value) })} className="flex-1" />
            </label>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}

// Miniatura de uma forma (preview no seletor), na cor atual do texto.
function shapeMini(kind?: string) {
  if (!kind || kind === 'rect') return <div className="w-full h-full rounded-[2px] bg-current" />;
  if (kind === 'ellipse') return <div className="w-full h-full rounded-full bg-current" />;
  const pts = POLY_POINTS[kind as ShapeKind];
  if (!pts) return null;
  return <svg viewBox="0 0 100 100" className="w-full h-full" preserveAspectRatio="none"><polygon points={pts} fill="currentColor" /></svg>;
}

function BlockEditor({ block, catalog, onChange, onDelete, onReorder, editing, onBold, onItalic }: { block: Block; catalog: AnalyticsCatalog | null; onChange: (p: Partial<Block>) => void; onDelete: () => void; onReorder?: (dir: 'front' | 'back' | 'forward' | 'backward') => void; editing?: boolean; onBold?: () => void; onItalic?: () => void }) {
  const setKpi = (i: number, patch: Partial<KpiItem>) => onChange({ kpis: (block.kpis ?? []).map((x, j) => (j === i ? { ...x, ...patch } : x)) });
  const p = block.pos;
  const alignTo = (x?: number, y?: number) => { if (!p) return; onChange({ pos: { ...p, ...(x !== undefined ? { x } : {}), ...(y !== undefined ? { y } : {}) } }); };
  const toolBtn = 'h-7 w-7 flex items-center justify-center rounded border border-border text-muted-foreground hover:text-foreground hover:bg-muted';
  return (
    <div className="rounded-md border border-border p-2.5 space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{BLOCK_TYPES.find((t) => t.value === block.type)?.label}</span>
        <button onClick={onDelete} className="p-1 text-muted-foreground hover:text-destructive"><Trash2 className="w-3.5 h-3.5" /></button>
      </div>

      {p && (() => {
        const setPos = (patch: Partial<NonNullable<Block['pos']>>) => onChange({ pos: { ...p, ...patch } });
        const num = (label: string, val: number, on: (v: number) => void, title: string) => (
          <label className="flex items-center gap-1 text-[11px] text-muted-foreground" title={title}>{label}
            <Input type="number" value={Math.round(val)} onChange={(e) => on(Number(e.target.value) || 0)} className="h-7 w-16 text-xs" />
          </label>
        );
        return (
          <div className="space-y-1.5 pb-1 border-b border-border">
            <span className="text-[10px] uppercase tracking-wide text-muted-foreground">Posição & tamanho</span>
            <div className="flex flex-wrap items-center gap-1.5">
              {num('X', p.x, (v) => setPos({ x: Math.max(0, v) }), 'Posição horizontal (px)')}
              {num('Y', p.y, (v) => setPos({ y: Math.max(0, v) }), 'Posição vertical (px)')}
              {num('L', p.w, (v) => setPos({ w: Math.max(20, v) }), 'Largura (px)')}
              {num('A', p.h, (v) => setPos({ h: Math.max(20, v) }), 'Altura (px)')}
              <label className="flex items-center gap-1 text-[11px] text-muted-foreground" title="Rotação em graus (horário)">Âng.
                <Input type="number" value={Math.round(block.rotation ?? 0)} onChange={(e) => { const r = ((Number(e.target.value) || 0) % 360 + 360) % 360; onChange({ rotation: r || undefined }); }} className="h-7 w-16 text-xs" />
              </label>
              {!!block.rotation && <button onClick={() => onChange({ rotation: undefined })} className="h-7 px-2 rounded border border-border text-[11px] text-muted-foreground hover:text-foreground" title="Zerar rotação">0°</button>}
            </div>
            <div className="flex flex-wrap items-center gap-1">
              <span className="text-[10px] uppercase tracking-wide text-muted-foreground mr-1">Alinhar</span>
              <button className={toolBtn} title="Esquerda" onClick={() => alignTo(0)}><AlignHorizontalJustifyStart className="w-3.5 h-3.5" /></button>
              <button className={toolBtn} title="Centro (horizontal)" onClick={() => alignTo(Math.round((1280 - p.w) / 2))}><AlignHorizontalJustifyCenter className="w-3.5 h-3.5" /></button>
              <button className={toolBtn} title="Direita" onClick={() => alignTo(1280 - p.w)}><AlignHorizontalJustifyEnd className="w-3.5 h-3.5" /></button>
              <span className="w-px h-5 bg-border mx-0.5" />
              <button className={toolBtn} title="Topo" onClick={() => alignTo(undefined, 0)}><AlignVerticalJustifyStart className="w-3.5 h-3.5" /></button>
              <button className={toolBtn} title="Centro (vertical)" onClick={() => alignTo(undefined, Math.round((720 - p.h) / 2))}><AlignVerticalJustifyCenter className="w-3.5 h-3.5" /></button>
              <button className={toolBtn} title="Base" onClick={() => alignTo(undefined, 720 - p.h)}><AlignVerticalJustifyEnd className="w-3.5 h-3.5" /></button>
              {onReorder && <>
                <span className="w-px h-5 bg-border mx-0.5" />
                <button className={toolBtn} title="Trazer para frente (Ctrl+Shift+])" onClick={() => onReorder('front')}><BringToFront className="w-3.5 h-3.5" /></button>
                <button className={toolBtn} title="Enviar para trás (Ctrl+Shift+[)" onClick={() => onReorder('back')}><SendToBack className="w-3.5 h-3.5" /></button>
              </>}
            </div>
          </div>
        );
      })()}

      {/* Condicional: ocultar quando vazio / mostrar só se um dado existir (recolhível) */}
      <details className="group border-b border-border pb-1">
        <summary className="cursor-pointer list-none text-[10px] uppercase tracking-wide text-muted-foreground flex items-center gap-1 select-none">
          <ChevronRight className="w-3 h-3 transition-transform group-open:rotate-90" /> Condicional
        </summary>
        <div className="flex flex-wrap items-center gap-2 text-[11px] pt-1.5">
          <label className="flex items-center gap-1 cursor-pointer text-muted-foreground">
            <input type="checkbox" checked={!!block.hideWhenEmpty} onChange={(e) => onChange({ hideWhenEmpty: e.target.checked })} /> Ocultar se vazio
          </label>
          <span className="text-muted-foreground">· Mostrar só se:</span>
          <ShadcnSelect value={block.showIf ?? '__none__'} onValueChange={(v) => onChange({ showIf: v === '__none__' ? undefined : v })}>
            <SelectTrigger className="h-7 w-44 text-[11px]"><SelectValue /></SelectTrigger>
            <SelectContent className="max-h-64">
              <SelectItem value="__none__">(sempre)</SelectItem>
              {BASE_TOKENS.filter((t) => !t.loopOnly).map((t) => <SelectItem key={t.key} value={t.token}>{t.scope} · {t.label}</SelectItem>)}
            </SelectContent>
          </ShadcnSelect>
        </div>
      </details>

      {/* Estilo da caixa: preenchimento, borda, cantos, sombra, opacidade (qualquer elemento) */}
      {(() => {
        const bx = block.box ?? {};
        const setBox = (p: Partial<NonNullable<Block['box']>>) => onChange({ box: { ...bx, ...p } });
        const isLine = block.type === 'line';
        return (
          <div className="flex flex-wrap items-center gap-2 text-[11px] pb-1 border-b border-border">
            <span className="uppercase tracking-wide text-muted-foreground">Caixa</span>
            {block.type === 'shape' && (
              <Popover>
                <PopoverTrigger asChild>
                  <button className="h-7 pl-1.5 pr-2 rounded border border-border text-[11px] flex items-center gap-1.5 text-muted-foreground hover:text-foreground" title="Escolher forma">
                    <span className="w-4 h-4 inline-flex text-foreground">{shapeMini(block.shapeKind)}</span>
                    {SHAPES.find((s) => s.kind === block.shapeKind)?.label ?? 'Forma'}
                  </button>
                </PopoverTrigger>
                <PopoverContent className="w-56 p-2" align="start">
                  <div className="grid grid-cols-5 gap-1.5">
                    {SHAPES.map((s) => (
                      <button key={s.kind} onClick={() => onChange({ shapeKind: s.kind })} title={s.label}
                        className={cn('aspect-square rounded border flex items-center justify-center p-1.5 text-foreground', block.shapeKind === s.kind ? 'border-primary ring-1 ring-primary' : 'border-border hover:bg-muted')}>
                        {shapeMini(s.kind)}
                      </button>
                    ))}
                  </div>
                </PopoverContent>
              </Popover>
            )}
            <label className="flex items-center gap-1 text-muted-foreground" title={isLine ? 'Cor da linha (sólida ou gradiente)' : 'Preenchimento (sólido ou gradiente)'}>{isLine ? 'Cor' : 'Fundo'}
              <FillPicker fill={bx.fill} gradient={bx.gradient} onChange={setBox} />
            </label>
            {!isLine && (bx.fill || bx.gradient) && <button onClick={() => setBox({ fill: undefined, gradient: undefined })} className="text-muted-foreground hover:text-foreground underline">sem fundo</button>}
            {isLine ? (
              <>
                <label className="flex items-center gap-1 text-muted-foreground" title="Espessura">Esp.<Input type="number" value={bx.borderWidth ?? 3} onChange={(e) => setBox({ borderWidth: Number(e.target.value) || 1 })} className="h-7 w-14 text-xs" /></label>
                <span className="text-muted-foreground ml-1">Direção</span>
                {([['h', 'Horizontal', [2, 8, 14, 8]], ['v', 'Vertical', [8, 2, 8, 14]], ['d1', 'Diagonal ↘', [2, 2, 14, 14]], ['d2', 'Diagonal ↗', [2, 14, 14, 2]]] as const).map(([d, label, c]) => {
                  const active = (block.lineDir ?? ((block.pos?.w ?? 1) >= (block.pos?.h ?? 1) ? 'h' : 'v')) === d;
                  return (
                    <button key={d} onClick={() => onChange({ lineDir: d })} title={label}
                      className={cn('h-7 w-7 flex items-center justify-center rounded border', active ? 'border-primary text-primary' : 'border-border text-muted-foreground hover:text-foreground')}>
                      <svg width="16" height="16" viewBox="0 0 16 16"><line x1={c[0]} y1={c[1]} x2={c[2]} y2={c[3]} stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
                    </button>
                  );
                })}
              </>
            ) : (
              <>
                <label className="flex items-center gap-1 text-muted-foreground" title="Borda (espessura)">Borda<Input type="number" value={bx.borderWidth ?? ''} placeholder="0" onChange={(e) => setBox({ borderWidth: e.target.value ? Number(e.target.value) : undefined })} className="h-7 w-14 text-xs" /></label>
                <input type="color" value={bx.borderColor ?? '#000000'} onChange={(e) => setBox({ borderColor: e.target.value })} className="h-7 w-8 rounded border border-border bg-transparent cursor-pointer" title="Cor da borda" />
                <label className="flex items-center gap-1 text-muted-foreground" title="Cantos arredondados">Cantos<Input type="number" value={bx.radius ?? ''} placeholder="0" onChange={(e) => setBox({ radius: e.target.value ? Number(e.target.value) : undefined })} className="h-7 w-14 text-xs" /></label>
                <button onClick={() => setBox({ shadow: !bx.shadow })} className={cn('h-7 px-2 rounded border text-[11px]', bx.shadow ? 'border-primary text-primary' : 'border-border text-muted-foreground')} title="Sombra">Sombra</button>
              </>
            )}
            <label className="flex items-center gap-1 text-muted-foreground" title="Opacidade">Opac.
              <input type="range" min={0.1} max={1} step={0.05} value={bx.opacity ?? 1} onChange={(e) => setBox({ opacity: Number(e.target.value) })} className="w-16" />
            </label>
          </div>
        );
      })()}

      {TEXT_BLOCKS.includes(block.type) && (() => {
        const st = block.style ?? {};
        const setStyle = (p: Partial<NonNullable<Block['style']>>) => onChange({ style: { ...st, ...p } });
        return (
          <div className="flex flex-wrap items-center gap-1.5">
            <ShadcnSelect value={st.font ?? 'Inter'} onValueChange={(v) => setStyle({ font: v })}>
              <SelectTrigger className="h-8 text-xs w-32"><SelectValue /></SelectTrigger>
              <SelectContent>{FONTS.map((f) => <SelectItem key={f} value={f}><span style={{ fontFamily: f }}>{f}</span></SelectItem>)}</SelectContent>
            </ShadcnSelect>
            <Input type="number" value={st.size ?? ''} placeholder="Tam." onChange={(e) => setStyle({ size: e.target.value ? Number(e.target.value) : undefined })} className="h-8 w-16 text-xs" title="Tamanho (px)" />
            <input type="color" value={st.color ?? '#ffffff'} onChange={(e) => setStyle({ color: e.target.value })} className="h-8 w-9 rounded border border-border bg-transparent cursor-pointer" title="Cor do texto" />
            <button onMouseDown={(e) => { if (editing) e.preventDefault(); }} onClick={() => (editing ? onBold?.() : setStyle({ bold: !st.bold }))} className={cn('w-8 h-8 rounded border text-sm font-bold', !editing && st.bold ? 'border-primary text-primary' : 'border-border text-muted-foreground')} title={editing ? 'Negrito na seleção' : 'Negrito (bloco todo)'}>B</button>
            {editing && <button onMouseDown={(e) => e.preventDefault()} onClick={() => onItalic?.()} className="w-8 h-8 rounded border border-border text-sm italic text-muted-foreground hover:text-foreground" title="Itálico na seleção">I</button>}
            <button onClick={() => onChange({ align: block.align === 'center' ? 'left' : 'center' })} className={cn('px-2 h-8 rounded border text-[11px]', block.align === 'center' ? 'border-primary text-primary' : 'border-border text-muted-foreground')} title="Alinhamento">{block.align === 'center' ? 'Centro' : 'Esquerda'}</button>
            <div className="flex items-center gap-1 pl-1.5 ml-0.5 border-l border-border">
              <input type="color" value={st.bg ?? '#ffffff'} onChange={(e) => setStyle({ bg: e.target.value })} className="h-8 w-9 rounded border border-border bg-transparent cursor-pointer" title="Cor de fundo da caixa (cobre o texto original)" />
              {st.bg && <button onClick={() => setStyle({ bg: undefined })} className="px-2 h-8 rounded border border-border text-[11px] text-muted-foreground hover:text-foreground" title="Remover fundo da caixa">Sem fundo</button>}
            </div>
          </div>
        );
      })()}

      {TEXT_BLOCKS.includes(block.type) && (
        <p className="text-[11px] text-muted-foreground">Dê um duplo-clique no slide para escrever. Para inserir um dado, use "Dado" na faixa acima ou digite {'{{escopo.campo}}'}.</p>
      )}

      {block.type === 'kpiGrid' && (
        <div className="space-y-1.5">
          {(block.kpis ?? []).map((k, i) => {
            const isApp = !!k.app;
            const srcFields = catalog?.sources.find((s) => s.key === k.app?.source);
            const measures = srcFields?.fields.filter((f) => f.role === 'measure') ?? [];
            return (
              <div key={i} className="flex flex-wrap items-center gap-1.5">
                <Input value={k.label} onChange={(e) => setKpi(i, { label: e.target.value })} className="h-8 text-xs w-32" placeholder="Rótulo" />
                <ShadcnSelect value={isApp ? 'app' : 'proposta'} onValueChange={(v) => setKpi(i, v === 'app' ? { token: undefined, app: { source: catalog?.sources[0]?.key ?? 'cards', aggregation: 'count', measure: null } } : { app: undefined, token: '' })}>
                  <SelectTrigger className="h-8 text-xs w-24"><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="proposta">Proposta</SelectItem><SelectItem value="app">App (BI)</SelectItem></SelectContent>
                </ShadcnSelect>
                {!isApp ? (
                  <ShadcnSelect value={k.token ?? ''} onValueChange={(v) => setKpi(i, { token: v })}>
                    <SelectTrigger className="h-8 text-xs flex-1 min-w-[160px]"><SelectValue placeholder="Dado da proposta" /></SelectTrigger>
                    <SelectContent className="max-h-64">{BASE_TOKENS.filter((t) => !t.loopOnly).map((t) => <SelectItem key={t.key} value={t.token}>{t.scope} · {t.label}</SelectItem>)}</SelectContent>
                  </ShadcnSelect>
                ) : (
                  <>
                    <ShadcnSelect value={k.app!.source} onValueChange={(v) => setKpi(i, { app: { ...k.app!, source: v, measure: null } })}>
                      <SelectTrigger className="h-8 text-xs w-32"><SelectValue placeholder="Fonte" /></SelectTrigger>
                      <SelectContent>{(catalog?.sources ?? []).map((s) => <SelectItem key={s.key} value={s.key}>{s.label}</SelectItem>)}</SelectContent>
                    </ShadcnSelect>
                    <ShadcnSelect value={k.app!.aggregation} onValueChange={(v) => setKpi(i, { app: { ...k.app!, aggregation: v } })}>
                      <SelectTrigger className="h-8 text-xs w-24"><SelectValue /></SelectTrigger>
                      <SelectContent>{['count', 'sum', 'avg', 'min', 'max'].map((a) => <SelectItem key={a} value={a}>{a}</SelectItem>)}</SelectContent>
                    </ShadcnSelect>
                    {k.app!.aggregation !== 'count' && (
                      <ShadcnSelect value={k.app!.measure ?? ''} onValueChange={(v) => setKpi(i, { app: { ...k.app!, measure: v } })}>
                        <SelectTrigger className="h-8 text-xs w-32"><SelectValue placeholder="Campo" /></SelectTrigger>
                        <SelectContent>{measures.map((m) => <SelectItem key={m.key} value={m.key}>{m.label}</SelectItem>)}</SelectContent>
                      </ShadcnSelect>
                    )}
                  </>
                )}
                <button onClick={() => onChange({ kpis: (block.kpis ?? []).filter((_, j) => j !== i) })} className="p-1 text-muted-foreground hover:text-destructive"><Trash2 className="w-3 h-3" /></button>
              </div>
            );
          })}
          <Button variant="ghost" size="sm" className="h-7 text-xs gap-1" onClick={() => onChange({ kpis: [...(block.kpis ?? []), { label: '', token: '' }] })}><Plus className="w-3 h-3" /> KPI</Button>
        </div>
      )}

      {(block.type === 'table' || block.type === 'loopCards') && (() => {
        const isCards = block.type === 'loopCards';
        const setCol = (i: number, patch: Partial<TableColumn>) => onChange({ columns: (block.columns ?? []).map((x, j) => (j === i ? { ...x, ...patch } : x)) });
        return (
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <Label className="text-[11px]">{isCards ? 'Um card por' : 'Loop'}:</Label>
            <ShadcnSelect value={block.loop ?? 'estimativas'} onValueChange={(v) => onChange({ loop: v })}>
              <SelectTrigger className="h-7 w-48 text-[11px]"><SelectValue /></SelectTrigger>
              <SelectContent>{LOOP_SOURCES.map((l) => <SelectItem key={l.key} value={l.key}>{l.label}</SelectItem>)}</SelectContent>
            </ShadcnSelect>
            {isCards && <span className="text-[10px] text-muted-foreground">1º campo = título do card</span>}
          </div>
          {!isCards && (
            <div className="flex items-center gap-2 flex-wrap text-[11px] text-muted-foreground border-b border-border pb-1.5">
              <span className="uppercase tracking-wide">Linhas</span>
              <label className="flex items-center gap-1" title="Cor das linhas/bordas da tabela">Cor
                <input type="color" value={block.tableLineColor ?? '#334155'} onChange={(e) => onChange({ tableLineColor: e.target.value })} className="h-7 w-8 rounded border border-border bg-transparent cursor-pointer" />
              </label>
              {block.tableLineColor && <button onClick={() => onChange({ tableLineColor: undefined })} className="underline hover:text-foreground">padrão</button>}
              <label className="flex items-center gap-1" title="Altura das linhas em px (vazio = automática)">Altura<Input type="number" value={block.rowH ?? ''} placeholder="auto" onChange={(e) => onChange({ rowH: e.target.value ? Number(e.target.value) : undefined })} className="h-7 w-16 text-xs" /></label>
              <span className="text-[10px]">· largura por coluna ao lado de cada campo →</span>
            </div>
          )}
          {(block.columns ?? []).map((c, i) => (
            <div key={i} className="flex items-center gap-1.5">
              <Input value={c.label} onChange={(e) => setCol(i, { label: e.target.value })} className="h-8 text-xs w-32" placeholder={isCards ? 'Rótulo' : 'Coluna'} />
              {/* Conteúdo: texto livre (pode conter {{dados}}); o seletor ao lado insere um dado no campo. */}
              <Input value={c.token} onChange={(e) => setCol(i, { token: e.target.value })} className="h-8 text-xs flex-1" placeholder="Texto livre ou {{dado}}" />
              <ShadcnSelect value="" onValueChange={(v) => setCol(i, { token: (c.token ?? '') + v })}>
                <SelectTrigger className="h-8 w-9 px-0 justify-center shrink-0" title="Inserir um dado"><Braces className="w-3.5 h-3.5" /></SelectTrigger>
                <SelectContent className="max-h-64">{BASE_TOKENS.filter((t) => t.loopOnly).map((t) => <SelectItem key={t.key} value={t.token}>{t.label}</SelectItem>)}</SelectContent>
              </ShadcnSelect>
              {!isCards && <Input type="number" value={c.width ?? ''} placeholder="larg." title="Largura da coluna em px (vazio = automática)" onChange={(e) => setCol(i, { width: e.target.value ? Number(e.target.value) : undefined })} className="h-8 w-16 text-xs" />}
              <button onClick={() => onChange({ columns: (block.columns ?? []).filter((_, j) => j !== i) })} className="p-1 text-muted-foreground hover:text-destructive"><Trash2 className="w-3 h-3" /></button>
            </div>
          ))}
          <Button variant="ghost" size="sm" className="h-7 text-xs gap-1" onClick={() => onChange({ columns: [...(block.columns ?? []), { label: '', token: '' }] })}><Plus className="w-3 h-3" /> {isCards ? 'campo' : 'coluna'}</Button>
        </div>
        );
      })()}

      {block.type === 'chart' && block.chart && (() => {
        const c = block.chart; const isEst = c.source === 'estimativas';
        const src = catalog?.sources.find((s) => s.key === c.source);
        const dims = src?.fields.filter((f) => f.role === 'dimension') ?? [];
        const meas = src?.fields.filter((f) => f.role === 'measure') ?? [];
        const onSource = (v: string) => onChange({ chart: v === 'estimativas'
          ? { source: 'estimativas', metric: 'roi', kind: c.kind }
          : { source: v, aggregation: 'count', measure: null, groupBy: catalog?.sources.find((s) => s.key === v)?.fields.find((f) => f.role === 'dimension')?.key ?? '', kind: c.kind } });
        return (
          <div className="flex flex-wrap items-center gap-1.5">
            <ShadcnSelect value={c.kind ?? 'bar'} onValueChange={(v) => onChange({ chart: { ...c, kind: v as 'bar' | 'line' | 'pie' } })}>
              <SelectTrigger className="h-8 text-xs w-28" title="Tipo de gráfico"><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="bar">Barras</SelectItem><SelectItem value="line">Linha</SelectItem><SelectItem value="pie">Pizza</SelectItem></SelectContent>
            </ShadcnSelect>
            <ShadcnSelect value={c.source} onValueChange={onSource}>
              <SelectTrigger className="h-8 text-xs w-36"><SelectValue placeholder="Fonte" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="estimativas">Por automação</SelectItem>
                {(catalog?.sources ?? []).map((s) => <SelectItem key={s.key} value={s.key}>{s.label}</SelectItem>)}
              </SelectContent>
            </ShadcnSelect>
            {isEst ? (
              <ShadcnSelect value={c.metric ?? 'roi'} onValueChange={(v) => onChange({ chart: { ...c, metric: v } })}>
                <SelectTrigger className="h-8 text-xs w-36"><SelectValue placeholder="Métrica" /></SelectTrigger>
                <SelectContent>{[['roi', 'ROI anual'], ['horas', 'Horas'], ['payback', 'Payback'], ['investimento', 'Investimento'], ['setup', 'Setup'], ['recorrente', 'Recorrente']].map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}</SelectContent>
              </ShadcnSelect>
            ) : (
              <>
                <ShadcnSelect value={c.aggregation ?? 'count'} onValueChange={(v) => onChange({ chart: { ...c, aggregation: v } })}>
                  <SelectTrigger className="h-8 text-xs w-24"><SelectValue /></SelectTrigger>
                  <SelectContent>{['count', 'sum', 'avg', 'min', 'max'].map((a) => <SelectItem key={a} value={a}>{a}</SelectItem>)}</SelectContent>
                </ShadcnSelect>
                {c.aggregation !== 'count' && (
                  <ShadcnSelect value={c.measure ?? ''} onValueChange={(v) => onChange({ chart: { ...c, measure: v } })}>
                    <SelectTrigger className="h-8 text-xs w-32"><SelectValue placeholder="Campo" /></SelectTrigger>
                    <SelectContent>{meas.map((m) => <SelectItem key={m.key} value={m.key}>{m.label}</SelectItem>)}</SelectContent>
                  </ShadcnSelect>
                )}
                <span className="text-[11px] text-muted-foreground">por</span>
                <ShadcnSelect value={c.groupBy ?? ''} onValueChange={(v) => onChange({ chart: { ...c, groupBy: v } })}>
                  <SelectTrigger className="h-8 text-xs w-36"><SelectValue placeholder="Agrupar por" /></SelectTrigger>
                  <SelectContent>{dims.map((dmn) => <SelectItem key={dmn.key} value={dmn.key}>{dmn.label}</SelectItem>)}</SelectContent>
                </ShadcnSelect>
              </>
            )}
          </div>
        );
      })()}

      {block.type === 'image' && (
        <ImageInput value={block.src} onChange={(src) => {
          onChange({ src });
          // Ao definir a imagem, ajusta a caixa à proporção dela (mantendo a largura) p/ entrar sem letterbox.
          const pp = block.pos; if (!src || !pp) return;
          const img = new Image();
          img.onload = () => {
            if (!img.naturalWidth || !img.naturalHeight) return;
            let w = pp.w, h = Math.round(w * img.naturalHeight / img.naturalWidth);
            if (h > 720) { h = 720; w = Math.round(h * img.naturalWidth / img.naturalHeight); }
            onChange({ pos: { ...pp, w, h } });
          };
          img.src = src;
        }} />
      )}
    </div>
  );
}
