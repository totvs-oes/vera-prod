import { Router, Response } from 'express';
import { pool } from '../db';
import { authenticate, requireApproved, AuthRequest } from '../middleware/auth';

const router = Router();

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
        sistemas_utilizados, passo_a_passo, link_especificacao, entrada_dados,
        decisao_regras, mudanca_processo, mudanca_sistema, captcha,
        padrao_erp, nivel_raciocinio, estabilidade_processo, estabilidade_sistemas, autenticacao_avancada,
        frequencia, volume_transacoes, tempo_medio_transacao, qtd_colaboradores,
        custo_total_mensal, carga_horaria_diaria, media_dias_mes, media_erros_humanos,
        qtd_etapas, dificuldade_decisoes, media_casos_incompletos, qtd_aplicacoes,
        percentual_digital, dados_escaneados,
        picos_processo, citrix_vdi, tipos_acoes, percentual_estruturado,
        aprendizado_continuo, apis_integrados, percentual_nao_estruturado,
        documentacao, homologacao, operacao_assistida, acrescimo_horas,
        margem_percentual, percentual_sustentacao, custo_medio_rpa, custo_implantacao, comentarios,
        created_by
      ) VALUES (
        $1, $2, $3, $4, $5, $6,
        $7, $8, $9, $10,
        $11, $12, $13, $14,
        $15, $16, $17, $18, $19,
        $20, $21, $22, $23,
        $24, $25, $26, $27,
        $28, $29, $30, $31,
        $32, $33,
        $34, $35, $36, $37,
        $38, $39, $40,
        $41, $42, $43, $44,
        $45, $46, $47, $48, $49,
        $50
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
        d.custoMedioRPA ?? 200,
        d.custoImplantacao ?? 0,
        d.comentarios ?? '',
        req.user!.id,
      ]
    );

    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error('[estimates:post]', err);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

// Atualizar estimativa (só o criador)
router.put('/:id', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;

    const existing = await pool.query('SELECT created_by FROM estimates WHERE id = $1', [id]);
    if (existing.rows.length === 0) {
      res.status(404).json({ error: 'Estimativa não encontrada' });
      return;
    }
    if (existing.rows[0].created_by !== req.user!.id) {
      res.status(403).json({ error: 'Apenas o criador pode editar esta estimativa' });
      return;
    }

    const d = req.body;
    const isAI = d.type === 'ai';
    const nome = isAI ? (d.nomeAgente ?? '') : (d.nomeAutomacao ?? '');
    const cliente = d.cliente ?? '';
    const clientId = d.clienteId ? Number(d.clienteId) : null;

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
        sistemas_utilizados = $7, passo_a_passo = $8, link_especificacao = $9, entrada_dados = $10,
        decisao_regras = $11, mudanca_processo = $12, mudanca_sistema = $13, captcha = $14,
        padrao_erp = $15, nivel_raciocinio = $16, estabilidade_processo = $17, estabilidade_sistemas = $18, autenticacao_avancada = $19,
        frequencia = $20, volume_transacoes = $21, tempo_medio_transacao = $22, qtd_colaboradores = $23,
        custo_total_mensal = $24, carga_horaria_diaria = $25, media_dias_mes = $26, media_erros_humanos = $27,
        qtd_etapas = $28, dificuldade_decisoes = $29, media_casos_incompletos = $30, qtd_aplicacoes = $31,
        percentual_digital = $32, dados_escaneados = $33,
        picos_processo = $34, citrix_vdi = $35, tipos_acoes = $36, percentual_estruturado = $37,
        aprendizado_continuo = $38, apis_integrados = $39, percentual_nao_estruturado = $40,
        documentacao = $41, homologacao = $42, operacao_assistida = $43, acrescimo_horas = $44,
        margem_percentual = $45, percentual_sustentacao = $46, custo_medio_rpa = $47, custo_implantacao = $48, comentarios = $49,
        updated_at = NOW()
      WHERE id = $50
      RETURNING *`,
      [
        d.type,
        isAI ? (d.nomeAgente ?? '') : (d.nomeAutomacao ?? ''),
        d.cliente ?? '',
        clientId,
        d.area ?? '',
        (d.responsavel ?? '').toLowerCase(),
        d.sistemasUtilizados ?? '',
        d.passoAPasso ?? '',
        d.linkEspecificacao ?? '',
        d.entradaDados ?? '',
        isAI ? null : (d.decisaoRegras ?? null),
        isAI ? null : (d.mudancaProcesso ?? null),
        isAI ? null : (d.mudancaSistema ?? null),
        isAI ? null : (d.captcha ?? null),
        isAI ? (d.padraoERP ?? null) : null,
        isAI ? (d.nivelRaciocinio ?? null) : null,
        isAI ? (d.estabilidadeProcesso ?? null) : null,
        isAI ? (d.estabilidadeSistemas ?? null) : null,
        isAI ? (d.autenticacaoAvancada ?? null) : null,
        d.frequencia ?? '',
        d.volumeTransacoes ?? 0,
        d.tempoMedioTransacao ?? 0,
        d.qtdColaboradores ?? 0,
        d.custoTotalMensal ?? 0,
        d.cargaHorariaDiaria ?? 0,
        d.mediaDiasMes ?? 0,
        d.mediaErrosHumanos ?? 0,
        d.qtdEtapas ?? '',
        d.dificuldadeDecisoes ?? '',
        d.mediaCasosIncompletos ?? 0,
        d.qtdAplicacoes ?? '',
        d.percentualDigital ?? 0,
        d.dadosEscaneados ?? '',
        isAI ? null : (d.picosProcesso ?? null),
        isAI ? null : (d.citrixVDI ?? null),
        isAI ? null : (d.tiposAcoes ?? null),
        isAI ? null : (d.percentualEstruturado ?? null),
        isAI ? (d.aprendizadoContinuo ?? null) : null,
        isAI ? (d.apisIntegrados ?? null) : null,
        isAI ? (d.percentualNaoEstruturado ?? null) : null,
        d.documentacao ?? 0,
        d.homologacao ?? 0,
        d.operacaoAssistida ?? 0,
        d.acrescimoHoras ?? 0,
        d.margemPercentual ?? 15,
        d.percentualSustentacao ?? 5,
        d.custoMedioRPA ?? 200,
        d.custoImplantacao ?? 0,
        d.comentarios ?? '',
        id,
      ]
    );

    res.json(result.rows[0]);
  } catch (err) {
    console.error('[estimates:put]', err);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

// Deletar estimativa (só o criador)
router.delete('/:id', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;

    const existing = await pool.query('SELECT created_by FROM estimates WHERE id = $1', [id]);
    if (existing.rows.length === 0) {
      res.status(404).json({ error: 'Estimativa não encontrada' });
      return;
    }
    if (existing.rows[0].created_by !== req.user!.id) {
      res.status(403).json({ error: 'Apenas o criador pode excluir esta estimativa' });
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
