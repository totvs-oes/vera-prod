import { Response } from 'express';
import { Router } from '../utils/asyncRouter';
import { hasScreenPermission, requireScreen } from '../utils/permissions';
import crypto from 'crypto';
import { pool } from '../db';
import { authenticate, requireApproved, AuthRequest } from '../middleware/auth';

// 5 blocos fixos do Pipeline — nunca criados/editados/excluídos/reordenados via API.
// Mantido em sincronia manual com PIPELINE_BLOCKS em frontend/src/types/pipeline.ts.
const PIPELINE_BLOCKS = [
  { key: 'qualificacao', name: 'Qualificação' },
  { key: 'documentacao', name: 'Documentação' },
  { key: 'proposta', name: 'Proposta' },
  { key: 'cancelado', name: 'Cancelado' },
  { key: 'finalizado', name: 'Finalizado' },
] as const;
const BLOCK_KEYS = PIPELINE_BLOCKS.map(b => b.key) as string[];

// Salva contatos na tabela client_contacts (substitui todos os contatos do cliente)
async function saveContacts(clientId: number, contacts: any[]): Promise<void> {
  await pool.query('DELETE FROM client_contacts WHERE client_id = $1', [clientId]);
  for (const c of contacts) {
    if (!c?.nome?.trim()) continue;
    await pool.query(
      'INSERT INTO client_contacts (client_id, nome, email, area) VALUES ($1, $2, $3, $4)',
      [clientId, c.nome.trim(), c.email?.trim() ?? '', c.area?.trim() ?? '']
    );
  }
}

// Salva nome_fantasia direto na tabela clients
async function saveNomeFantasia(clientId: number, nomeFantasia: string): Promise<void> {
  if (!nomeFantasia?.trim()) return;
  await pool.query(
    `UPDATE clients SET nome_fantasia = $1 WHERE client_id = $2`,
    [nomeFantasia.trim(), clientId]
  );
}

// Salva segmento direto na tabela clients
async function saveSegmento(clientId: number, segmento: string): Promise<void> {
  if (!segmento?.trim()) return;
  await pool.query(
    `UPDATE clients SET segmento = $1 WHERE client_id = $2`,
    [segmento.trim(), clientId]
  );
}

// Busca ou cria cliente na tabela clients, retorna client_id (bigint)
async function resolveClientId(
  clientName: string,
  clientId?: string | null,
  cnpj?: string | null,
  contacts?: any[] | null,
  nomeFantasia?: string | null,
  segmento?: string | null,
): Promise<number | null> {
  const cleanCnpj = cnpj?.replace(/\D/g, '') || null;

  // Se veio um ID numérico válido, apenas atualiza campos extras e retorna
  if (clientId) {
    const num = Number(clientId);
    if (!isNaN(num)) {
      if (cleanCnpj) {
        await pool.query(
          `UPDATE clients SET cnpj = $1 WHERE client_id = $2 AND (cnpj IS NULL OR cnpj = '')`,
          [cleanCnpj, num]
        );
      }
      if (nomeFantasia) await saveNomeFantasia(num, nomeFantasia);
      if (segmento) await saveSegmento(num, segmento);
      if (contacts && contacts.length > 0) await saveContacts(num, contacts);
      return num;
    }
  }

  const name = clientName?.trim();
  if (!name) return null;

  // Busca por nome exato (case-insensitive)
  const existing = await pool.query(
    'SELECT client_id FROM clients WHERE LOWER(client_name) = LOWER($1) AND is_active = true LIMIT 1',
    [name]
  );
  if (existing.rows.length > 0) {
    const id = Number(existing.rows[0].client_id);
    if (cleanCnpj) {
      await pool.query(
        `UPDATE clients SET cnpj = $1 WHERE client_id = $2 AND (cnpj IS NULL OR cnpj = '')`,
        [cleanCnpj, id]
      );
    }
    if (nomeFantasia) await saveNomeFantasia(id, nomeFantasia);
    if (segmento) await saveSegmento(id, segmento);
    if (contacts && contacts.length > 0) await saveContacts(id, contacts);
    return id;
  }

  // Cria novo cliente com código gerado
  const code = 'CLI' + crypto.randomBytes(4).toString('hex').toUpperCase();
  const created = await pool.query(
    `INSERT INTO clients (client_name, client_code, cnpj, segmento) VALUES ($1, $2, $3, $4) RETURNING client_id`,
    [name, code, cleanCnpj, segmento?.trim() || null]
  );
  const newId = Number(created.rows[0].client_id);
  if (nomeFantasia) await saveNomeFantasia(newId, nomeFantasia);
  if (contacts && contacts.length > 0) await saveContacts(newId, contacts);
  return newId;
}

const router = Router();
router.use(authenticate, requireApproved);

// ── helpers ─────────────────────────────────────────────────────────────────

async function fetchCardById(id: string) {
  const res = await pool.query(
    `SELECT pc.*, COALESCE(cl.nome_fantasia, '') AS nome_fantasia, cl.segmento
     FROM pipeline_cards pc
     LEFT JOIN clients cl ON cl.client_id = pc.client_id
     WHERE pc.id = $1`,
    [id]
  );
  return res.rows.length > 0 ? rowToCard(res.rows[0]) : null;
}

function rowToCard(r: any) {
  return {
    id: r.id,
    columnId: r.column_id,
    position: r.position,
    clientId: r.client_id != null ? String(r.client_id) : null,
    clientName: r.client_name,
    responsible: r.responsible,
    temperature: r.temperature,
    priority: r.priority,
    technology: r.technology,
    currentStatus: r.current_status,
    blocked: r.blocked,
    blockedReason: r.blocked_reason,
    winReason: r.win_reason ?? '',
    lossReason: r.loss_reason ?? '',
    estimatedValue: Number(r.estimated_value),
    scoreFinancial: r.score_financial,
    scoreOpportunities: r.score_opportunities,
    scoreConversion: r.score_conversion,
    scoreUrgency: r.score_urgency,
    scoreData: r.score_data,
    scoreComplexity: r.score_complexity,
    nextStep: r.next_step,
    notes: r.notes,
    lastContactAt: r.last_contact_at,
    fastAssessmentResponsible: r.fast_assessment_responsible ?? '',
    nomeFantasia: r.nome_fantasia ?? '',
    clienteTCloud: r.cliente_t_cloud ?? null,
    codigoT: r.codigo_t ?? '',
    probableSaleDate: r.probable_sale_date ?? null,
    clienteUnidade: r.cliente_unidade ?? null,
    unidadeNome: r.unidade_nome ?? '',
    segmento: r.segmento ?? null,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

// ── columns ──────────────────────────────────────────────────────────────────

function rowToColumn(r: any) {
  return {
    id: r.id,
    name: r.name,
    description: r.description,
    position: r.position,
    color: r.color,
    isDefault: r.is_default,
    hidden: r.hidden ?? false,
    blockKey: r.block_key,
    createdBy: r.created_by,
  };
}

// Colunas padrão (is_default) nunca podem ser renomeadas, excluídas ou movidas de bloco,
// por ninguém — nem admin. Colunas criadas por usuário só podem ser editadas/excluídas/movidas
// pelo próprio criador ou por um admin (bypass já usado no resto do produto).
function canManageColumn(col: any, user?: AuthRequest['user']): boolean {
  if (col.is_default) return false;
  if (user?.role === 'admin') return true;
  return !!col.created_by && col.created_by === user?.id;
}

router.get('/blocks', async (_req: AuthRequest, res: Response): Promise<void> => {
  res.json(PIPELINE_BLOCKS);
});

router.get('/columns', async (_req: AuthRequest, res: Response): Promise<void> => {
  const result = await pool.query('SELECT * FROM pipeline_columns ORDER BY position ASC');
  res.json(result.rows.map(rowToColumn));
});

router.post('/columns', requireScreen('pipeline', 'canWrite'), async (req: AuthRequest, res: Response): Promise<void> => {
  const { name, color = '#6366f1', description = '', blockKey } = req.body;
  if (!name?.trim()) { res.status(400).json({ error: 'Nome é obrigatório.' }); return; }
  if (!BLOCK_KEYS.includes(blockKey)) { res.status(400).json({ error: 'Bloco inválido.' }); return; }
  const posRes = await pool.query(
    'SELECT COALESCE(MAX(position), -1) + 1 AS pos FROM pipeline_columns WHERE block_key = $1',
    [blockKey]
  );
  const position = posRes.rows[0].pos;
  const result = await pool.query(
    `INSERT INTO pipeline_columns (name, description, position, color, block_key, is_default, created_by)
     VALUES ($1, $2, $3, $4, $5, false, $6) RETURNING *`,
    [name.trim(), description, position, color, blockKey, req.user?.id]
  );
  res.status(201).json(rowToColumn(result.rows[0]));
});

router.put('/columns/:id', requireScreen('pipeline', 'canEdit'), async (req: AuthRequest, res: Response): Promise<void> => {
  const { id } = req.params;
  const { name, color, description, hidden, position, blockKey } = req.body;
  const existing = await pool.query('SELECT * FROM pipeline_columns WHERE id = $1', [id]);
  if (existing.rows.length === 0) { res.status(404).json({ error: 'Coluna não encontrada.' }); return; }
  const r = existing.rows[0];

  if (r.is_default) {
    // Colunas padrão: só o toggle de visibilidade é permitido, nada de estrutura.
    if (name !== undefined || description !== undefined || color !== undefined || blockKey !== undefined) {
      res.status(403).json({ error: 'Colunas padrão do sistema não podem ser renomeadas, recoloridas ou movidas de bloco.' });
      return;
    }
  } else if (!canManageColumn(r, req.user)) {
    res.status(403).json({ error: 'Você só pode editar colunas criadas por você.' });
    return;
  }

  if (blockKey !== undefined && !BLOCK_KEYS.includes(blockKey)) {
    res.status(400).json({ error: 'Bloco inválido.' });
    return;
  }

  const result = await pool.query(
    `UPDATE pipeline_columns SET
       name = $1, color = $2, description = $3, hidden = $4, position = $5, block_key = $6
     WHERE id = $7 RETURNING *`,
    [
      name ?? r.name,
      color ?? r.color,
      description ?? r.description,
      hidden !== undefined ? hidden : r.hidden,
      position ?? r.position,
      blockKey ?? r.block_key,
      id,
    ]
  );
  res.json(rowToColumn(result.rows[0]));
});

router.delete('/columns/:id', requireScreen('pipeline', 'canDelete'), async (req: AuthRequest, res: Response): Promise<void> => {
  const { id } = req.params;
  const existing = await pool.query('SELECT * FROM pipeline_columns WHERE id = $1', [id]);
  if (existing.rows.length === 0) { res.status(404).json({ error: 'Coluna não encontrada.' }); return; }
  const r = existing.rows[0];

  if (r.is_default) {
    res.status(403).json({ error: 'Colunas padrão do sistema não podem ser excluídas.' });
    return;
  }
  if (!canManageColumn(r, req.user)) {
    res.status(403).json({ error: 'Você só pode excluir colunas criadas por você.' });
    return;
  }

  const cardCount = await pool.query('SELECT COUNT(*) FROM pipeline_cards WHERE column_id = $1', [id]);
  if (Number(cardCount.rows[0].count) > 0) {
    res.status(400).json({ error: 'Não é possível excluir uma coluna com cards. Mova os cards primeiro.' });
    return;
  }
  await pool.query('DELETE FROM pipeline_columns WHERE id = $1', [id]);
  res.json({ ok: true });
});

// ── cards ────────────────────────────────────────────────────────────────────

router.get('/cards', async (_req: AuthRequest, res: Response): Promise<void> => {
  const result = await pool.query(
    `SELECT pc.*, COALESCE(cl.nome_fantasia, '') AS nome_fantasia, cl.segmento
     FROM pipeline_cards pc
     LEFT JOIN clients cl ON cl.client_id = pc.client_id
     ORDER BY pc.column_id, pc.position ASC`
  );
  res.json(result.rows.map(rowToCard));
});

router.post('/cards', requireScreen('pipeline', 'canWrite'), async (req: AuthRequest, res: Response): Promise<void> => {
  const {
    columnId, clientId = null, clientName, responsible = '', temperature = 'morno',
    priority = 'media', technology = 'RPA', currentStatus = '',
    blocked = false, blockedReason = '', winReason = '', lossReason = '', estimatedValue = 0,
    scoreFinancial = 3, scoreOpportunities = 3,
    scoreConversion = 3, scoreUrgency = 3, scoreData = 3, scoreComplexity = 3,
    nextStep = '', notes = '', lastContactAt = null,
    cnpj = null, contacts = null, nomeFantasia = null, segmento = null,
    fastAssessmentResponsible = '',
    clienteTCloud = null, codigoT = '',
    probableSaleDate = null,
    clienteUnidade = null,
    unidadeNome = '',
  } = req.body;

  if (!columnId || !clientName?.trim()) {
    res.status(400).json({ error: 'columnId e clientName são obrigatórios.' });
    return;
  }

  // Resolve (ou cria) o cliente na tabela clients
  const resolvedClientId = await resolveClientId(clientName, clientId, cnpj, contacts, nomeFantasia, segmento);

  // position = max + 1 na coluna
  const posResult = await pool.query(
    'SELECT COALESCE(MAX(position), -1) + 1 AS pos FROM pipeline_cards WHERE column_id = $1',
    [columnId]
  );
  const position = posResult.rows[0].pos;

  const result = await pool.query(
    `INSERT INTO pipeline_cards
      (column_id, position, client_id, client_name, responsible, temperature, priority, technology,
       current_status, blocked, blocked_reason, win_reason, loss_reason, estimated_value,
       score_financial, score_opportunities, score_conversion, score_urgency, score_data,
       score_complexity, next_step, notes, last_contact_at, fast_assessment_responsible,
       cliente_t_cloud, codigo_t, probable_sale_date, cliente_unidade, unidade_nome, created_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27,$28,$29,$30)
     RETURNING *`,
    [
      columnId, position, resolvedClientId, clientName.trim(), responsible, temperature, priority, technology,
      currentStatus, blocked, blockedReason, winReason, lossReason, estimatedValue,
      scoreFinancial, scoreOpportunities, scoreConversion, scoreUrgency, scoreData,
      scoreComplexity, nextStep, notes, lastContactAt || null, fastAssessmentResponsible,
      clienteTCloud, codigoT, probableSaleDate || null, clienteUnidade, unidadeNome, req.user?.id,
    ]
  );

  const created = await fetchCardById(result.rows[0].id);
  res.status(201).json(created);
});

router.put('/cards/:id', requireScreen('pipeline', 'canEdit'), async (req: AuthRequest, res: Response): Promise<void> => {
  const { id } = req.params;
  const {
    columnId, position, clientId, clientName, responsible, temperature, priority, technology,
    currentStatus, blocked, blockedReason, winReason, lossReason, estimatedValue,
    scoreFinancial, scoreOpportunities, scoreConversion, scoreUrgency, scoreData,
    scoreComplexity, nextStep, notes, lastContactAt,
    cnpj = null, contacts = null, nomeFantasia = null, segmento = null,
    fastAssessmentResponsible,
    clienteTCloud, codigoT,
    probableSaleDate,
    clienteUnidade,
    unidadeNome,
  } = req.body;

  const existing = await pool.query('SELECT * FROM pipeline_cards WHERE id = $1', [id]);
  if (existing.rows.length === 0) {
    res.status(404).json({ error: 'Card não encontrado.' });
    return;
  }

  const r = existing.rows[0];

  // Resolve (ou cria) cliente se o nome mudou ou clientId não veio
  const nameToResolve = (clientName ?? r.client_name)?.trim();
  const resolvedClientId = nameToResolve
    ? await resolveClientId(nameToResolve, clientId !== undefined ? clientId : String(r.client_id), cnpj, contacts, nomeFantasia, segmento)
    : r.client_id;

  const result = await pool.query(
    `UPDATE pipeline_cards SET
      column_id = $1, position = $2, client_id = $3, client_name = $4, responsible = $5,
      temperature = $6, priority = $7, technology = $8, current_status = $9,
      blocked = $10, blocked_reason = $11, win_reason = $12, loss_reason = $13, estimated_value = $14,
      score_financial = $15, score_opportunities = $16, score_conversion = $17,
      score_urgency = $18, score_data = $19, score_complexity = $20,
      next_step = $21, notes = $22, last_contact_at = $23,
      fast_assessment_responsible = $24, cliente_t_cloud = $25, codigo_t = $26,
      probable_sale_date = $27, cliente_unidade = $28, unidade_nome = $29,
      updated_at = NOW()
     WHERE id = $30 RETURNING *`,
    [
      columnId ?? r.column_id,
      position ?? r.position,
      resolvedClientId,
      nameToResolve,
      responsible ?? r.responsible,
      temperature ?? r.temperature,
      priority ?? r.priority,
      technology ?? r.technology,
      currentStatus ?? r.current_status,
      blocked ?? r.blocked,
      blockedReason ?? r.blocked_reason,
      winReason !== undefined ? winReason : (r.win_reason ?? ''),
      lossReason !== undefined ? lossReason : (r.loss_reason ?? ''),
      estimatedValue ?? r.estimated_value,
      scoreFinancial ?? r.score_financial,
      scoreOpportunities ?? r.score_opportunities,
      scoreConversion ?? r.score_conversion,
      scoreUrgency ?? r.score_urgency,
      scoreData ?? r.score_data,
      scoreComplexity ?? r.score_complexity,
      nextStep ?? r.next_step,
      notes ?? r.notes,
      lastContactAt !== undefined ? (lastContactAt || null) : r.last_contact_at,
      fastAssessmentResponsible !== undefined ? fastAssessmentResponsible : (r.fast_assessment_responsible ?? ''),
      clienteTCloud !== undefined ? clienteTCloud : (r.cliente_t_cloud ?? null),
      codigoT !== undefined ? codigoT : (r.codigo_t ?? ''),
      probableSaleDate !== undefined ? (probableSaleDate || null) : r.probable_sale_date,
      clienteUnidade !== undefined ? clienteUnidade : (r.cliente_unidade ?? null),
      unidadeNome !== undefined ? unidadeNome : (r.unidade_nome ?? ''),
      id,
    ]
  );

  // Registra no histórico campos que mudaram
  const TRACKED_FIELDS: { col: string; label: string; format?: (v: any) => string }[] = [
    { col: 'column_id',                 label: 'Coluna' },
    { col: 'current_status',            label: 'Status Atual' },
    { col: 'temperature',               label: 'Temperatura' },
    { col: 'priority',                  label: 'Prioridade' },
    { col: 'technology',                label: 'Tecnologia' },
    { col: 'responsible',               label: 'Responsável' },
    { col: 'fast_assessment_responsible', label: 'Resp. V.E.R.A' },
    { col: 'estimated_value',           label: 'Valor Estimado', format: v => `R$ ${Number(v).toLocaleString('pt-BR')}` },
    { col: 'blocked',                   label: 'Travado', format: v => v ? 'Sim' : 'Não' },
    { col: 'blocked_reason',            label: 'Motivo Bloqueio' },
    { col: 'win_reason',               label: 'Motivo da Vitória' },
    { col: 'loss_reason',              label: 'Motivo da Perda' },
    { col: 'next_step',                 label: 'Próximo Passo' },
    { col: 'last_contact_at',           label: 'Data Próxima Reunião', format: v => v ? new Date(v).toLocaleDateString('pt-BR') : '—' },
    { col: 'cliente_t_cloud',           label: 'Cliente no T-Cloud', format: v => v === true ? 'Sim' : v === false ? 'Não' : '—' },
    { col: 'codigo_t',                  label: 'Código T' },
    { col: 'probable_sale_date',        label: 'Data Provável de Venda', format: v => v ? new Date(v).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }) : '—' },
  ];

  const historyInserts: Promise<any>[] = [];

  for (const field of TRACKED_FIELDS) {
    const oldVal = r[field.col];
    const newVal = result.rows[0][field.col];
    const fmt = field.format ?? String;
    const oldStr = oldVal != null ? fmt(oldVal) : '—';
    const newStr = newVal != null ? fmt(newVal) : '—';

    if (String(oldVal ?? '') !== String(newVal ?? '')) {
      if (field.col === 'column_id') {
        // Coluna: busca nomes legíveis
        const [oldCol, newCol] = await Promise.all([
          pool.query('SELECT name FROM pipeline_columns WHERE id = $1', [oldVal]),
          pool.query('SELECT name FROM pipeline_columns WHERE id = $1', [newVal]),
        ]);
        historyInserts.push(pool.query(
          `INSERT INTO pipeline_history (card_id, action, detail, old_value, new_value, created_by)
           VALUES ($1, 'moved', 'Card movido de coluna', $2, $3, $4)`,
          [id, oldCol.rows[0]?.name ?? oldStr, newCol.rows[0]?.name ?? newStr, req.user?.id]
        ));
      } else {
        historyInserts.push(pool.query(
          `INSERT INTO pipeline_history (card_id, action, detail, old_value, new_value, created_by)
           VALUES ($1, 'updated', $2, $3, $4, $5)`,
          [id, field.label, oldStr, newStr, req.user?.id]
        ));
      }
    }
  }

  await Promise.all(historyInserts);

  const updated = await fetchCardById(result.rows[0].id);
  res.json(updated);
});

router.delete('/cards/:id', requireScreen('pipeline', 'canDelete'), async (req: AuthRequest, res: Response): Promise<void> => {
  const { id } = req.params;
  const existing = await pool.query('SELECT id FROM pipeline_cards WHERE id = $1', [id]);
  if (existing.rows.length === 0) {
    res.status(404).json({ error: 'Card não encontrado.' });
    return;
  }
  await pool.query('DELETE FROM pipeline_cards WHERE id = $1', [id]);
  res.json({ ok: true });
});

// ── history ──────────────────────────────────────────────────────────────────

router.get('/cards/:id/history', async (req: AuthRequest, res: Response): Promise<void> => {
  const result = await pool.query(
    `SELECT h.*, u.name AS author_name
     FROM pipeline_history h
     LEFT JOIN users u ON u.id = h.created_by
     WHERE h.card_id = $1
     ORDER BY h.created_at DESC`,
    [req.params.id]
  );
  res.json(result.rows.map(r => ({
    id: r.id,
    cardId: r.card_id,
    action: r.action,
    detail: r.detail,
    oldValue: r.old_value,
    newValue: r.new_value,
    authorName: r.author_name,
    createdBy: r.created_by,
    createdAt: r.created_at,
  })));
});

router.post('/cards/:id/history', requireScreen('pipeline', 'canEdit'), async (req: AuthRequest, res: Response): Promise<void> => {
  const { action = 'contact', detail = '', oldValue = '', newValue = '' } = req.body;

  if (!detail?.trim() && action === 'contact') {
    res.status(400).json({ error: 'O campo de contato não pode estar vazio.' });
    return;
  }

  // Verifica se o card existe
  const cardCheck = await pool.query('SELECT id FROM pipeline_cards WHERE id = $1', [req.params.id]);
  if (cardCheck.rows.length === 0) {
    res.status(404).json({ error: 'Card não encontrado.' });
    return;
  }

  try {
    const result = await pool.query(
      `INSERT INTO pipeline_history (card_id, action, detail, old_value, new_value, created_by)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [req.params.id, action, detail.trim(), oldValue, newValue, req.user?.id ?? null]
    );
    await pool.query('UPDATE pipeline_cards SET updated_at = NOW() WHERE id = $1', [req.params.id]);
    res.status(201).json({ id: result.rows[0].id });
  } catch (err) {
    console.error('[pipeline] history insert error', err);
    res.status(500).json({ error: 'Erro ao registrar histórico.' });
  }
});

// Excluir registro de histórico: admin, quem tem `pipeline.canDelete`, ou o próprio autor.
router.delete('/history/:id', async (req: AuthRequest, res: Response): Promise<void> => {
  const existing = await pool.query('SELECT created_by FROM pipeline_history WHERE id = $1', [req.params.id]);
  if (existing.rows.length === 0) {
    res.status(404).json({ error: 'Registro não encontrado.' });
    return;
  }
  const isAuthor = !!existing.rows[0].created_by && existing.rows[0].created_by === req.user!.id;
  const allowed = req.user!.role === 'admin' || isAuthor
    || await hasScreenPermission(req.user!.id, 'pipeline', 'canDelete');
  if (!allowed) {
    res.status(403).json({ error: 'Você só pode excluir registros criados por você.' });
    return;
  }
  await pool.query('DELETE FROM pipeline_history WHERE id = $1', [req.params.id]);
  res.json({ ok: true });
});

// ── all meeting history (for calendar) ────────────────────────────────────────
router.get('/history/meetings', async (req: AuthRequest, res: Response): Promise<void> => {
  const result = await pool.query(
    `SELECT h.id, h.card_id, h.detail, h.created_at,
            c.client_name, COALESCE(cl.nome_fantasia, '') AS nome_fantasia,
            c.temperature, c.technology,
            c.responsible, c.next_step, c.notes, c.fast_assessment_responsible
     FROM pipeline_history h
     JOIN pipeline_cards c ON c.id = h.card_id
     LEFT JOIN clients cl ON cl.client_id = c.client_id
     WHERE h.action = 'meeting'
     ORDER BY h.created_at DESC`
  );
  res.json(result.rows.map(r => {
    const detail: string = r.detail ?? '';
    const dateMatch = detail.match(/(\d{2})\/(\d{2})\/(\d{4})/);
    const date = dateMatch
      ? `${dateMatch[3]}-${dateMatch[2]}-${dateMatch[1]}`
      : (r.created_at as Date).toISOString().slice(0, 10);
    const dashIdx = detail.indexOf(' — ');
    const comment = dashIdx !== -1 ? detail.slice(dashIdx + 3).trim() : null;
    return {
      id: r.id,
      cardId: r.card_id,
      date,
      comment: comment || null,
      clientName: r.client_name,
      nomeFantasia: r.nome_fantasia,
      temperature: r.temperature,
      technology: r.technology,
      responsible: r.responsible,
      nextStep: r.next_step,
      notes: r.notes,
      fastAssessmentResponsible: r.fast_assessment_responsible,
    };
  }));
});

// ── bulk "moved" history (for stage aging calculations) ───────────────────────
router.get('/history/moved', async (_req: AuthRequest, res: Response): Promise<void> => {
  const result = await pool.query(
    `SELECT card_id, old_value, new_value, created_at
     FROM pipeline_history
     WHERE action = 'moved'
     ORDER BY card_id, created_at ASC`
  );
  res.json(result.rows.map(r => ({
    cardId: r.card_id,
    oldValue: r.old_value,
    newValue: r.new_value,
    createdAt: r.created_at,
  })));
});

export default router;
