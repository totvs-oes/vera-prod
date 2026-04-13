import { Router, Response } from 'express';
import { pool } from '../db';
import { authenticate, requireApproved, AuthRequest } from '../middleware/auth';

const router = Router();

router.use(authenticate, requireApproved);

// Listar todas as estimativas
router.get('/', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const result = await pool.query(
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
        type, nome, cliente, area, responsavel,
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
        margem_percentual, percentual_sustentacao, custo_medio_rpa, comentarios,
        created_by
      ) VALUES (
        $1, $2, $3, $4, $5,
        $6, $7, $8, $9,
        $10, $11, $12, $13,
        $14, $15, $16, $17, $18,
        $19, $20, $21, $22,
        $23, $24, $25, $26,
        $27, $28, $29, $30,
        $31, $32,
        $33, $34, $35, $36,
        $37, $38, $39,
        $40, $41, $42, $43,
        $44, $45, $46, $47,
        $48
      )
      RETURNING *`,
      [
        d.type,
        isAI ? (d.nomeAgente ?? '') : (d.nomeAutomacao ?? ''),
        d.cliente ?? '',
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
        type = $1, nome = $2, cliente = $3, area = $4, responsavel = $5,
        sistemas_utilizados = $6, passo_a_passo = $7, link_especificacao = $8, entrada_dados = $9,
        decisao_regras = $10, mudanca_processo = $11, mudanca_sistema = $12, captcha = $13,
        padrao_erp = $14, nivel_raciocinio = $15, estabilidade_processo = $16, estabilidade_sistemas = $17, autenticacao_avancada = $18,
        frequencia = $19, volume_transacoes = $20, tempo_medio_transacao = $21, qtd_colaboradores = $22,
        custo_total_mensal = $23, carga_horaria_diaria = $24, media_dias_mes = $25, media_erros_humanos = $26,
        qtd_etapas = $27, dificuldade_decisoes = $28, media_casos_incompletos = $29, qtd_aplicacoes = $30,
        percentual_digital = $31, dados_escaneados = $32,
        picos_processo = $33, citrix_vdi = $34, tipos_acoes = $35, percentual_estruturado = $36,
        aprendizado_continuo = $37, apis_integrados = $38, percentual_nao_estruturado = $39,
        documentacao = $40, homologacao = $41, operacao_assistida = $42, acrescimo_horas = $43,
        margem_percentual = $44, percentual_sustentacao = $45, custo_medio_rpa = $46, comentarios = $47,
        updated_at = NOW()
      WHERE id = $48
      RETURNING *`,
      [
        d.type,
        isAI ? (d.nomeAgente ?? '') : (d.nomeAutomacao ?? ''),
        d.cliente ?? '',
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
