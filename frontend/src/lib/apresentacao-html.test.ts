import { describe, it, expect } from 'vitest';
import { montarDadosApresentacao, gerarApresentacaoHtml, nomeArquivoApresentacao, todasSecoes } from './apresentacao-html';

const row = (over: Record<string, unknown> = {}) => ({
  id: '1', type: 'ai', nome: 'LOG - Gestão de Frete', area: 'Logística', ativo: true,
  sistemas_utilizados: 'TOTVS Protheus, E-Mail', passo_a_passo: 'Ler e-mails\nExtrair tabelas\nCadastrar rotas',
  frequencia: 'mensal', volume_transacoes: 698, tempo_medio_transacao: 16, qtd_colaboradores: 4,
  custo_total_mensal: 20000, carga_horaria_diaria: 8, media_dias_mes: 22, custo_medio_rpa: 4500,
  custo_implantacao: 54538.3, margem_percentual: 15, percentual_sustentacao: 5,
  analise_tecnica: { veredito: 'viavel_ressalvas', premissas: 'Premissa 1 - API disponível no Protheus.\n\nPremissa 2 - Acesso liberado.' },
  ...over,
});

const opts = { cliente: { nome: 'CLIENTE TESTE S/A', fantasia: 'Cliente Teste' }, premissas: ['Acesso: o cliente libera o ambiente.'], agora: new Date('2026-12-02T12:00:00Z') };

describe('apresentação HTML', () => {
  it('monta os dados das estimativas ativas com premissas técnicas', () => {
    const d = montarDadosApresentacao([row()], opts);
    expect(d.automacoes).toHaveLength(1);
    expect(d.automacoes[0].tipo).toBe('IA');
    expect(d.automacoes[0].premissasTecnicas).toContain('Premissa 1');
    expect(d.automacoes[0].vereditoLabel).toBe('Viável com ressalvas');
    expect(montarDadosApresentacao([row({ analise_tecnica: null })], opts).automacoes[0].vereditoLabel).toBe('');
    expect(d.automacoes[0].custoImplantacao).toBeCloseTo(54538.3);
    expect(d.automacoes[0].recorrenteComMargem).toBe(4500);
    expect(d.bc).toBeNull();
    expect(d.premissas).toEqual(opts.premissas);
  });

  it('gera um HTML autocontido com os dados embutidos e o botão de tema', () => {
    const html = gerarApresentacaoHtml(montarDadosApresentacao([row()], opts));
    expect(html.startsWith('<!doctype html>')).toBe(true);
    expect(html).toContain('<title>Cliente Teste · Viabilidade de Automação</title>');
    expect(html).toContain('<script id="dados" type="application/json">');
    expect(html).toContain("data-t=\"light\"");
    const json = html.match(/<script id="dados" type="application\/json">(.*?)<\/script>/s)?.[1] ?? '';
    expect(JSON.parse(json).cliente.nome).toBe('CLIENTE TESTE S/A');
  });

  it('não deixa texto dos dados fechar a tag <script>', () => {
    const html = gerarApresentacaoHtml(montarDadosApresentacao([row({ nome: 'X </script><script>alert(1)</script>' })], opts));
    const json = html.match(/<script id="dados" type="application\/json">(.*?)<\/script>/s)?.[1] ?? '';
    expect(json).not.toContain('</script>');
    expect(JSON.parse(json).automacoes[0].nome).toBe('X </script><script>alert(1)</script>');
  });

  it('usa o recorrente com margem do Painel Executivo', () => {
    const d = montarDadosApresentacao([row({ custo_medio_rpa: 3000, margem_recorrente: 20 }), row({ custo_medio_rpa: 1000 })], opts);
    expect(d.automacoes[0].recorrenteComMargem).toBeCloseTo(3600);
    expect(d.resumo.recorrenteComMargem).toBeCloseTo(4600);
  });

  it('inclui todos os blocos por padrão e respeita os desmarcados', () => {
    expect(Object.values(montarDadosApresentacao([row()], opts).secoes).every(Boolean)).toBe(true);
    const d = montarDadosApresentacao([row()], { ...opts, secoes: { resumo: false } });
    expect(d.secoes.resumo).toBe(false);
    expect(d.secoes.investimento).toBe(true);
    const json = gerarApresentacaoHtml(d).match(/<script id="dados" type="application\/json">(.*?)<\/script>/s)?.[1] ?? '';
    expect(JSON.parse(json).secoes.resumo).toBe(false);
  });

  it('recusa gerar sem nenhum bloco selecionado', () => {
    const nada = Object.fromEntries(Object.keys(todasSecoes()).map(k => [k, false]));
    expect(() => gerarApresentacaoHtml(montarDadosApresentacao([row()], { ...opts, secoes: nada }))).toThrow();
  });

  it('recusa gerar sem estimativas ativas', () => {
    expect(() => gerarApresentacaoHtml(montarDadosApresentacao([], opts))).toThrow();
  });

  it('nomeia o arquivo com o cliente e a data, sem caracteres inválidos', () => {
    const d = montarDadosApresentacao([row()], { ...opts, cliente: { nome: 'A/B: C*D' } });
    expect(nomeArquivoApresentacao(d)).toBe('Apresentação - A B C D - 2026-12-02.html');
  });
});
