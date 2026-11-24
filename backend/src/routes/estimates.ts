import { Response } from 'express';
import { Router } from '../utils/asyncRouter';
import { pool } from '../db';
import { authenticate, requireApproved, AuthRequest } from '../middleware/auth';
import { hasScreenPermission } from '../utils/permissions';

const router = Router();

// Coluna que guarda a Análise Técnica (parecer, scorecard, riscos) como JSON. ADD COLUMN IF NOT
// EXISTS é idempotente — mesmo padrão sem sistema de migração usado em custom_indicators.
pool.query(
  `ALTER TABLE estimates ADD COLUMN IF NOT EXISTS analise_tecnica JSONB;`
).catch(err => console.error('[estimates] table init error', err));

router.use(authenticate, requireApproved);

// Listar estimativas (opcionalmente filtradas por client_id)
router.get('/', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const clientId = req.query.clientId ? Number(req.query.clientId) : null;
    const result = clientId
      ? await pool.query(
          `SELECT e.*, u.name AS created_by_name
           FROM estimates e
           JOIN users u ON u.id = e.created_by
           WHERE e.client_id = $1
           ORDER BY e.saved_at DESC`,
          [clientId]
        )
      : await pool.query(
          `SELECT e.*, u.name AS created_by_name
           FROM estimates e
           JOIN users u ON u.id = e.created_by
           ORDER BY e.saved_at DESC`
        );
    res.json(result.rows);
  } catch (err) {
    console.error('[estimates:get]', err);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

// Salvar estimativa
router.post('/', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const d = req.body;
    const isAI = d.type === 'ai';
    const nome = isAI ? (d.nomeAgente ?? '') : (d.nomeAutomacao ?? '');
    const cliente = d.cliente ?? '';
    const clientId = d.clienteId ? Number(d.clienteId) : null;

    // Verificar duplicata: mesmo nome + cliente (case-insensitive)
    if (nome && cliente) {
      const dup = await pool.query(
        `SELECT id FROM estimates WHERE LOWER(nome) = LOWER($1) AND LOWER(cliente) = LOWER($2)`,
        [nome, cliente]
      );
      if (dup.rows.length > 0) {
        res.status(409).json({ error: `Já existe uma estimativa com o nome "${nome}" para o cliente "${cliente}".` });
        return;
      }
    }

    const result = await pool.query(
      `INSERT INTO estimates (
        type, nome, cliente, client_id, area, responsavel,
        sistemas_utilizados, cliente_ja_possui_apis, passo_a_passo, link_especificacao, entrada_dados,
        decisao_regras, mudanca_processo, mudanca_sistema, captcha,
        padrao_erp, nivel_raciocinio, estabilidade_processo, estabilidade_sistemas, autenticacao_avancada,
        frequencia, volume_transacoes, tempo_medio_transacao, qtd_colaboradores,
        custo_total_mensal, carga_horaria_diaria, media_dias_mes, media_erros_humanos,
        qtd_etapas, dificuldade_decisoes, media_casos_incompletos, qtd_aplicacoes,
        percentual_digital, dados_escaneados,
        picos_processo, citrix_vdi, tipos_acoes, percentual_estruturado,
        aprendizado_continuo, apis_integrados, percentual_nao_estruturado,
        documentacao, homologacao, operacao_assistida, acrescimo_horas,
        margem_percentual, percentual_sustentacao, custo_medio_rpa, custo_implantacao, margem_recorrente, comentarios,
        analise_tecnica, metrics_snapshot, created_by
      ) VALUES (
        $1, $2, $3, $4, $5, $6,
        $7, $8, $9, $10, $11,
        $12, $13, $14, $15,
        $16, $17, $18, $19, $20,
        $21, $22, $23, $24,
        $25, $26, $27, $28,
        $29, $30, $31, $32,
        $33, $34,
        $35, $36, $37, $38,
        $39, $40, $41,
        $42, $43, $44, $45,
        $46, $47, $48, $49, $50, $51,
        $52, $53, $54
      )
      RETURNING *`,
      [
        d.type,
        isAI ? (d.nomeAgente ?? '') : (d.nomeAutomacao ?? ''),
        d.cliente ?? '',
        clientId,
        d.area ?? '',
        (d.responsavel ?? '').toLowerCase(),
        d.sistemasUtilizados ?? '',
        d.clienteJaPossuiApis ?? '',
        d.passoAPasso ?? '',
        d.linkEspecificacao ?? '',
        d.entradaDados ?? '',
        // RPA only
        isAI ? null : (d.decisaoRegras ?? null),
        isAI ? null : (d.mudancaProcesso ?? null),
        isAI ? null : (d.mudancaSistema ?? null),
        isAI ? null : (d.captcha ?? null),
        // AI only
        isAI ? (d.padraoERP ?? null) : null,
        isAI ? (d.nivelRaciocinio ?? null) : null,
        isAI ? (d.estabilidadeProcesso ?? null) : null,
        isAI ? (d.estabilidadeSistemas ?? null) : null,
        isAI ? (d.autenticacaoAvancada ?? null) : null,
        // Métricas
        d.frequencia ?? '',
        d.volumeTransacoes ?? 0,
        d.tempoMedioTransacao ?? 0,
        d.qtdColaboradores ?? 0,
        d.custoTotalMensal ?? 0,
        d.cargaHorariaDiaria ?? 0,
        d.mediaDiasMes ?? 0,
        d.mediaErrosHumanos ?? 0,
        // Complexidade compartilhada
        d.qtdEtapas ?? '',
        d.dificuldadeDecisoes ?? '',
        d.mediaCasosIncompletos ?? 0,
        d.qtdAplicacoes ?? '',
        d.percentualDigital ?? 0,
        d.dadosEscaneados ?? '',
        // Complexidade RPA only
        isAI ? null : (d.picosProcesso ?? null),
        isAI ? null : (d.citrixVDI ?? null),
        isAI ? null : (d.tiposAcoes ?? null),
        isAI ? null : (d.percentualEstruturado ?? null),
        // Complexidade AI only
        isAI ? (d.aprendizadoContinuo ?? null) : null,
        isAI ? (d.apisIntegrados ?? null) : null,
        isAI ? (d.percentualNaoEstruturado ?? null) : null,
        // Estimativa
        d.documentacao ?? 0,
        d.homologacao ?? 0,
        d.operacaoAssistida ?? 0,
        d.acrescimoHoras ?? 0,
        d.margemPercentual ?? 15,
        d.percentualSustentacao ?? 5,
        d.custoMedioRPA ?? 0,
        d.custoImplantacao ?? 0,
        d.margemRecorrente ?? 0,
        d.comentarios ?? '',
        JSON.stringify(d.analiseTecnica ?? {}),
        d.metricsSnapshot ? JSON.stringify(d.metricsSnapshot) : null,
        req.user!.id,
      ]
    );

    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error('[estimates:post]', err);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

// Atualizar estimativa (criador, admin, ou papel com permissão de editar)
router.put('/:id', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;

    const existing = await pool.query('SELECT * FROM estimates WHERE id = $1', [id]);
    if (existing.rows.length === 0) {
      res.status(404).json({ error: 'Estimativa não encontrada' });
      return;
    }
    const isOwner = existing.rows[0].created_by === req.user!.id;
    const isAdmin = req.user!.role === 'admin';
    if (!isOwner && !isAdmin && !(await hasScreenPermission(req.user!.id, 'calculadora', 'canEdit'))) {
      res.status(403).json({ error: 'Sem permissão para editar esta estimativa' });
      return;
    }

    const d = req.body;
    const r = existing.rows[0];
    // Merge: campo ausente no corpo (undefined) mantém o valor atual do banco, em vez de ser
    // sobrescrito pelo default. Telas que salvam só parte dos campos (edição em massa, edição
    // inline na Análise de Cliente) não apagam mais dados. `null`/'' explícito continua
    // limpando, com o mesmo default de antes.
    const keep = (key: string, col: string, fallback: unknown = null) =>
      d[key] === undefined ? r[col] : (d[key] ?? fallback);
    const type = d.type ?? r.type;
    const isAI = type === 'ai';
    const nome = keep(isAI ? 'nomeAgente' : 'nomeAutomacao', 'nome', '') ?? '';
    const cliente = keep('cliente', 'cliente', '') ?? '';
    const clientId = d.clienteId === undefined
      ? r.client_id
      : (d.clienteId ? Number(d.clienteId) : null);
    // Campos exclusivos de RPA ou de IA continuam nulos no tipo que não os usa.
    const rpaOnly = (key: string, col: string) => (isAI ? null : keep(key, col));
    const aiOnly = (key: string, col: string) => (isAI ? keep(key, col) : null);

    // Verificar duplicata excluindo a própria estimativa sendo editada
    if (nome && cliente) {
      const dup = await pool.query(
        `SELECT id FROM estimates WHERE LOWER(nome) = LOWER($1) AND LOWER(cliente) = LOWER($2) AND id != $3`,
        [nome, cliente, id]
      );
      if (dup.rows.length > 0) {
        res.status(409).json({ error: `Já existe outra estimativa com o nome "${nome}" para o cliente "${cliente}".` });
        return;
      }
    }

    const result = await pool.query(
      `UPDATE estimates SET
        type = $1, nome = $2, cliente = $3, client_id = $4, area = $5, responsavel = $6,
        sistemas_utilizados = $7, cliente_ja_possui_apis = $8, passo_a_passo = $9, link_especificacao = $10, entrada_dados = $11,
        decisao_regras = $12, mudanca_processo = $13, mudanca_sistema = $14, captcha = $15,
        padrao_erp = $16, nivel_raciocinio = $17, estabilidade_processo = $18, estabilidade_sistemas = $19, autenticacao_avancada = $20,
        frequencia = $21, volume_transacoes = $22, tempo_medio_transacao = $23, qtd_colaboradores = $24,
        custo_total_mensal = $25, carga_horaria_diaria = $26, media_dias_mes = $27, media_erros_humanos = $28,
        qtd_etapas = $29, dificuldade_decisoes = $30, media_casos_incompletos = $31, qtd_aplicacoes = $32,
        percentual_digital = $33, dados_escaneados = $34,
        picos_processo = $35, citrix_vdi = $36, tipos_acoes = $37, percentual_estruturado = $38,
        aprendizado_continuo = $39, apis_integrados = $40, percentual_nao_estruturado = $41,
        documentacao = $42, homologacao = $43, operacao_assistida = $44, acrescimo_horas = $45,
        margem_percentual = $46, percentual_sustentacao = $47, custo_medio_rpa = $48, custo_implantacao = $49, margem_recorrente = $50, comentarios = $51,
        analise_tecnica = COALESCE($52, analise_tecnica), metrics_snapshot = COALESCE($53, metrics_snapshot),
        updated_at = NOW()
      WHERE id = $54
      RETURNING *`,
      [
        type,
        nome,
        cliente,
        clientId,
        keep('area', 'area', ''),
        String(keep('responsavel', 'responsavel', '') ?? '').toLowerCase(),
        keep('sistemasUtilizados', 'sistemas_utilizados', ''),
        keep('clienteJaPossuiApis', 'cliente_ja_possui_apis', ''),
        keep('passoAPasso', 'passo_a_passo', ''),
        keep('linkEspecificacao', 'link_especificacao', ''),
        keep('entradaDados', 'entrada_dados', ''),
        rpaOnly('decisaoRegras', 'decisao_regras'),
        rpaOnly('mudancaProcesso', 'mudanca_processo'),
        rpaOnly('mudancaSistema', 'mudanca_sistema'),
        rpaOnly('captcha', 'captcha'),
        aiOnly('padraoERP', 'padrao_erp'),
        aiOnly('nivelRaciocinio', 'nivel_raciocinio'),
        aiOnly('estabilidadeProcesso', 'estabilidade_processo'),
        aiOnly('estabilidadeSistemas', 'estabilidade_sistemas'),
        aiOnly('autenticacaoAvancada', 'autenticacao_avancada'),
        keep('frequencia', 'frequencia', ''),
        keep('volumeTransacoes', 'volume_transacoes', 0),
        keep('tempoMedioTransacao', 'tempo_medio_transacao', 0),
        keep('qtdColaboradores', 'qtd_colaboradores', 0),
        keep('custoTotalMensal', 'custo_total_mensal', 0),
        keep('cargaHorariaDiaria', 'carga_horaria_diaria', 0),
        keep('mediaDiasMes', 'media_dias_mes', 0),
        keep('mediaErrosHumanos', 'media_erros_humanos', 0),
        keep('qtdEtapas', 'qtd_etapas', ''),
        keep('dificuldadeDecisoes', 'dificuldade_decisoes', ''),
        keep('mediaCasosIncompletos', 'media_casos_incompletos', 0),
        keep('qtdAplicacoes', 'qtd_aplicacoes', ''),
        keep('percentualDigital', 'percentual_digital', 0),
        keep('dadosEscaneados', 'dados_escaneados', ''),
        rpaOnly('picosProcesso', 'picos_processo'),
        rpaOnly('citrixVDI', 'citrix_vdi'),
        rpaOnly('tiposAcoes', 'tipos_acoes'),
        rpaOnly('percentualEstruturado', 'percentual_estruturado'),
        aiOnly('aprendizadoContinuo', 'aprendizado_continuo'),
        aiOnly('apisIntegrados', 'apis_integrados'),
        aiOnly('percentualNaoEstruturado', 'percentual_nao_estruturado'),
        keep('documentacao', 'documentacao', 0),
        keep('homologacao', 'homologacao', 0),
        keep('operacaoAssistida', 'operacao_assistida', 0),
        keep('acrescimoHoras', 'acrescimo_horas', 0),
        keep('margemPercentual', 'margem_percentual', 15),
        keep('percentualSustentacao', 'percentual_sustentacao', 5),
        keep('custoMedioRPA', 'custo_medio_rpa', 0),
        keep('custoImplantacao', 'custo_implantacao', 0),
        keep('margemRecorrente', 'margem_recorrente', 0),
        keep('comentarios', 'comentarios', ''),
        // null quando o payload não traz o campo → COALESCE no SQL preserva o valor atual.
        d.analiseTecnica !== undefined ? JSON.stringify(d.analiseTecnica) : null,
        d.metricsSnapshot ? JSON.stringify(d.metricsSnapshot) : null,
        id,
      ]
    );

    res.json(result.rows[0]);
  } catch (err) {
    console.error('[estimates:put]', err);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

// Ativar/desativar estimativa (criador, admin, ou papel com permissão de editar)
router.patch('/:id/ativo', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { ativo } = req.body;

    if (typeof ativo !== 'boolean') {
      res.status(400).json({ error: 'Campo "ativo" deve ser booleano' });
      return;
    }

    const existing = await pool.query('SELECT created_by FROM estimates WHERE id = $1', [id]);
    if (existing.rows.length === 0) {
      res.status(404).json({ error: 'Estimativa não encontrada' });
      return;
    }
    const isOwner = existing.rows[0].created_by === req.user!.id;
    const isAdmin = req.user!.role === 'admin';
    if (!isOwner && !isAdmin && !(await hasScreenPermission(req.user!.id, 'calculadora', 'canEdit'))) {
      res.status(403).json({ error: 'Sem permissão para editar esta estimativa' });
      return;
    }

    const result = await pool.query(
      'UPDATE estimates SET ativo = $1, updated_at = NOW() WHERE id = $2 RETURNING *',
      [ativo, id]
    );

    res.json(result.rows[0]);
  } catch (err) {
    console.error('[estimates:patch-ativo]', err);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

// Deletar estimativa (criador, admin, ou papel com permissão de excluir)
router.delete('/:id', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;

    const existing = await pool.query('SELECT created_by FROM estimates WHERE id = $1', [id]);
    if (existing.rows.length === 0) {
      res.status(404).json({ error: 'Estimativa não encontrada' });
      return;
    }
    const isOwner = existing.rows[0].created_by === req.user!.id;
    const isAdmin = req.user!.role === 'admin';
    if (!isOwner && !isAdmin && !(await hasScreenPermission(req.user!.id, 'calculadora', 'canDelete'))) {
      res.status(403).json({ error: 'Sem permissão para excluir esta estimativa' });
      return;
    }

    await pool.query('DELETE FROM estimates WHERE id = $1', [id]);
    res.json({ message: 'Estimativa excluída com sucesso' });
  } catch (err) {
    console.error('[estimates:delete]', err);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

export default router;
