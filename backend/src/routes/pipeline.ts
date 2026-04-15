import { Router, Response } from 'express';
import { pool } from '../db';
import { authenticate, requireApproved, AuthRequest } from '../middleware/auth';

const router = Router();
router.use(authenticate, requireApproved);

// ── helpers ─────────────────────────────────────────────────────────────────

function rowToCard(r: any) {
  return {
    id: r.id,
    columnId: r.column_id,
    position: r.position,
    clientName: r.client_name,
    responsible: r.responsible,
    temperature: r.temperature,
    priority: r.priority,
    technology: r.technology,
    currentStatus: r.current_status,
    blocked: r.blocked,
    blockedReason: r.blocked_reason,
    opportunitiesCount: Number(r.opportunities_count),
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
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

// ── columns ──────────────────────────────────────────────────────────────────

router.get('/columns', async (_req: AuthRequest, res: Response): Promise<void> => {
  const result = await pool.query(
    'SELECT * FROM pipeline_columns ORDER BY position ASC'
  );
  res.json(result.rows.map(r => ({
    id: r.id,
    name: r.name,
    description: r.description,
    position: r.position,
    color: r.color,
    isDefault: r.is_default,
  })));
});

// ── cards ────────────────────────────────────────────────────────────────────

router.get('/cards', async (_req: AuthRequest, res: Response): Promise<void> => {
  const result = await pool.query(
    'SELECT * FROM pipeline_cards ORDER BY column_id, position ASC'
  );
  res.json(result.rows.map(rowToCard));
});

router.post('/cards', async (req: AuthRequest, res: Response): Promise<void> => {
  const {
    columnId, clientName, responsible = '', temperature = 'morno',
    priority = 'media', technology = 'RPA', currentStatus = '',
    blocked = false, blockedReason = '', opportunitiesCount = 0,
    estimatedValue = 0, scoreFinancial = 3, scoreOpportunities = 3,
    scoreConversion = 3, scoreUrgency = 3, scoreData = 3, scoreComplexity = 3,
    nextStep = '', notes = '', lastContactAt = null,
  } = req.body;

  if (!columnId || !clientName?.trim()) {
    res.status(400).json({ error: 'columnId e clientName são obrigatórios.' });
    return;
  }

  // position = max + 1 na coluna
  const posResult = await pool.query(
    'SELECT COALESCE(MAX(position), -1) + 1 AS pos FROM pipeline_cards WHERE column_id = $1',
    [columnId]
  );
  const position = posResult.rows[0].pos;

  const result = await pool.query(
    `INSERT INTO pipeline_cards
      (column_id, position, client_name, responsible, temperature, priority, technology,
       current_status, blocked, blocked_reason, opportunities_count, estimated_value,
       score_financial, score_opportunities, score_conversion, score_urgency, score_data,
       score_complexity, next_step, notes, last_contact_at, created_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22)
     RETURNING *`,
    [
      columnId, position, clientName.trim(), responsible, temperature, priority, technology,
      currentStatus, blocked, blockedReason, opportunitiesCount, estimatedValue,
      scoreFinancial, scoreOpportunities, scoreConversion, scoreUrgency, scoreData,
      scoreComplexity, nextStep, notes, lastContactAt || null, req.user?.id,
    ]
  );

  res.status(201).json(rowToCard(result.rows[0]));
});

router.put('/cards/:id', async (req: AuthRequest, res: Response): Promise<void> => {
  const { id } = req.params;
  const {
    columnId, position, clientName, responsible, temperature, priority, technology,
    currentStatus, blocked, blockedReason, opportunitiesCount, estimatedValue,
    scoreFinancial, scoreOpportunities, scoreConversion, scoreUrgency, scoreData,
    scoreComplexity, nextStep, notes, lastContactAt,
  } = req.body;

  const existing = await pool.query('SELECT * FROM pipeline_cards WHERE id = $1', [id]);
  if (existing.rows.length === 0) {
    res.status(404).json({ error: 'Card não encontrado.' });
    return;
  }

  const r = existing.rows[0];

  const result = await pool.query(
    `UPDATE pipeline_cards SET
      column_id = $1, position = $2, client_name = $3, responsible = $4,
      temperature = $5, priority = $6, technology = $7, current_status = $8,
      blocked = $9, blocked_reason = $10, opportunities_count = $11, estimated_value = $12,
      score_financial = $13, score_opportunities = $14, score_conversion = $15,
      score_urgency = $16, score_data = $17, score_complexity = $18,
      next_step = $19, notes = $20, last_contact_at = $21, updated_at = NOW()
     WHERE id = $22 RETURNING *`,
    [
      columnId ?? r.column_id,
      position ?? r.position,
      (clientName ?? r.client_name).trim(),
      responsible ?? r.responsible,
      temperature ?? r.temperature,
      priority ?? r.priority,
      technology ?? r.technology,
      currentStatus ?? r.current_status,
      blocked ?? r.blocked,
      blockedReason ?? r.blocked_reason,
      opportunitiesCount ?? r.opportunities_count,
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
      id,
    ]
  );

  // Se mudou de coluna, registra no histórico
  if (columnId && columnId !== r.column_id) {
    const [oldCol, newCol] = await Promise.all([
      pool.query('SELECT name FROM pipeline_columns WHERE id = $1', [r.column_id]),
      pool.query('SELECT name FROM pipeline_columns WHERE id = $1', [columnId]),
    ]);
    await pool.query(
      `INSERT INTO pipeline_history (card_id, action, detail, old_value, new_value, created_by)
       VALUES ($1, 'moved', 'Card movido de coluna', $2, $3, $4)`,
      [id, oldCol.rows[0]?.name ?? '', newCol.rows[0]?.name ?? '', req.user?.id]
    );
  }

  res.json(rowToCard(result.rows[0]));
});

router.delete('/cards/:id', async (req: AuthRequest, res: Response): Promise<void> => {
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
    createdAt: r.created_at,
  })));
});

router.post('/cards/:id/history', async (req: AuthRequest, res: Response): Promise<void> => {
  const { action = 'contact', detail = '', oldValue = '', newValue = '' } = req.body;
  const result = await pool.query(
    `INSERT INTO pipeline_history (card_id, action, detail, old_value, new_value, created_by)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
    [req.params.id, action, detail, oldValue, newValue, req.user?.id]
  );
  // update updated_at on card
  await pool.query('UPDATE pipeline_cards SET updated_at = NOW() WHERE id = $1', [req.params.id]);
  res.status(201).json({ id: result.rows[0].id });
});

export default router;
