import { Router, Response } from 'express';
import { pool } from '../db';
import { authenticate, requireApproved, requireAdmin, AuthRequest } from '../middleware/auth';

const router = Router();

router.use(authenticate, requireApproved);

// Listar todas as configurações
router.get('/', async (_req: AuthRequest, res: Response): Promise<void> => {
  try {
    const result = await pool.query(`SELECT key, value, label FROM app_settings ORDER BY key`);
    res.json(result.rows);
  } catch (err) {
    console.error('[settings:get]', err);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

// Atualizar configuração (admin only)
router.put('/:key', requireAdmin, async (req: AuthRequest, res: Response): Promise<void> => {
  const { key } = req.params;
  const { value } = req.body;

  if (value === undefined || value === null || String(value).trim() === '') {
    res.status(400).json({ error: 'Valor não pode ser vazio' });
    return;
  }

  try {
    const result = await pool.query(
      `INSERT INTO app_settings (key, value, label)
       VALUES ($1, $2, $1)
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value
       RETURNING *`,
      [key, String(value).trim()]
    );
    res.json(result.rows[0]);
  } catch (err) {
    console.error('[settings:put]', err);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

// ── Word template (base64 stored in app_settings) ────────────────────────────

const TEMPLATE_KEY = 'proposal_word_template';
const TEMPLATE_NAME_KEY = 'proposal_word_template_name';

// GET /api/settings/template/word — returns { name, base64, uploadedAt, uploadedBy } or 404
router.get('/template/word', async (_req: AuthRequest, res: Response): Promise<void> => {
  try {
    const keys = [TEMPLATE_KEY, TEMPLATE_NAME_KEY, `${TEMPLATE_KEY}_uploaded_at`, `${TEMPLATE_KEY}_uploaded_by`];
    const result = await pool.query(`SELECT key, value FROM app_settings WHERE key = ANY($1)`, [keys]);
    const map: Record<string, string> = {};
    for (const row of result.rows) map[row.key] = row.value;

    if (!map[TEMPLATE_KEY]) {
      res.status(404).json({ error: 'Nenhum template configurado' });
      return;
    }
    res.json({
      name: map[TEMPLATE_NAME_KEY] ?? 'template.docx',
      base64: map[TEMPLATE_KEY],
      uploadedAt: map[`${TEMPLATE_KEY}_uploaded_at`] ?? null,
      uploadedBy: map[`${TEMPLATE_KEY}_uploaded_by`] ?? null,
    });
  } catch (err) {
    console.error('[settings:template:get]', err);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

// POST /api/settings/template/word — body: { name, base64 }
router.post('/template/word', requireAdmin, async (req: AuthRequest, res: Response): Promise<void> => {
  const { name, base64 } = req.body;
  if (!base64) { res.status(400).json({ error: 'base64 é obrigatório' }); return; }

  try {
    await pool.query(
      `INSERT INTO app_settings (key, value, label)
       VALUES ($1, $2, 'Template Word para propostas')
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
      [TEMPLATE_KEY, base64]
    );
    if (name) {
      await pool.query(
        `INSERT INTO app_settings (key, value, label)
         VALUES ($1, $2, 'Nome do template Word')
         ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
        [TEMPLATE_NAME_KEY, name]
      );
    }
    res.json({ ok: true });
  } catch (err) {
    console.error('[settings:template:post]', err);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

// DELETE /api/settings/template/word
router.delete('/template/word', requireAdmin, async (_req: AuthRequest, res: Response): Promise<void> => {
  try {
    await pool.query(`DELETE FROM app_settings WHERE key = ANY($1)`, [[TEMPLATE_KEY, TEMPLATE_NAME_KEY]]);
    res.json({ ok: true });
  } catch (err) {
    console.error('[settings:template:delete]', err);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

// ── Chunked template upload (shared helper) ───────────────────────────────────
// Splits large files into ≤3 MB chunks stored as individual DB rows.
// On the final chunk, assembles and stores under the canonical key.

async function storeChunk(
  sessionId: string,
  chunkIndex: number,
  totalChunks: number,
  data: string,
  finalKey: string,
  finalNameKey: string,
  name: string,
  label: string,
  uploadedBy: string,
): Promise<{ done: boolean }> {
  const chunkKey = `_chunk_${sessionId}_${chunkIndex}`;
  await pool.query(
    `INSERT INTO app_settings (key, value, label)
     VALUES ($1, $2, 'upload-chunk')
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
    [chunkKey, data]
  );

  if (chunkIndex < totalChunks - 1) return { done: false };

  // Last chunk — assemble all pieces
  const keys = Array.from({ length: totalChunks }, (_, i) => `_chunk_${sessionId}_${i}`);
  const result = await pool.query(
    `SELECT key, value FROM app_settings WHERE key = ANY($1) ORDER BY key`,
    [keys]
  );
  const sorted = keys.map(k => {
    const row = result.rows.find(r => r.key === k);
    if (!row) throw new Error(`Chunk faltando: ${k}`);
    return row.value as string;
  });
  const assembled = sorted.join('');

  await pool.query(
    `INSERT INTO app_settings (key, value, label)
     VALUES ($1, $2, $3)
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
    [finalKey, assembled, label]
  );
  await pool.query(
    `INSERT INTO app_settings (key, value, label)
     VALUES ($1, $2, $3)
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
    [finalNameKey, name, `${label} — nome`]
  );
  await pool.query(
    `INSERT INTO app_settings (key, value, label)
     VALUES ($1, $2, $3)
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
    [`${finalKey}_uploaded_at`, new Date().toISOString(), `${label} — data upload`]
  );
  await pool.query(
    `INSERT INTO app_settings (key, value, label)
     VALUES ($1, $2, $3)
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
    [`${finalKey}_uploaded_by`, uploadedBy, `${label} — responsável upload`]
  );
  // Clean up chunk rows
  await pool.query(`DELETE FROM app_settings WHERE key = ANY($1)`, [keys]);

  return { done: true };
}

// ── Word template ─────────────────────────────────────────────────────────────

// POST /api/settings/template/word/chunk — chunked upload
router.post('/template/word/chunk', requireAdmin, async (req: AuthRequest, res: Response): Promise<void> => {
  const { sessionId, chunkIndex, totalChunks, name, data } = req.body;
  if (!sessionId || chunkIndex === undefined || !totalChunks || !data) {
    res.status(400).json({ error: 'Campos obrigatórios: sessionId, chunkIndex, totalChunks, data' });
    return;
  }
  try {
    const result = await storeChunk(sessionId, Number(chunkIndex), Number(totalChunks), data, TEMPLATE_KEY, TEMPLATE_NAME_KEY, name ?? 'template.docx', 'Template Word para propostas', (req as AuthRequest).user?.email ?? '');
    res.json(result);
  } catch (err) {
    console.error('[settings:template:word:chunk]', err);
    res.status(500).json({ error: 'Erro ao processar chunk' });
  }
});

// ── PPTX template ─────────────────────────────────────────────────────────────

const PPTX_KEY = 'proposal_pptx_template';
const PPTX_NAME_KEY = 'proposal_pptx_template_name';

router.get('/template/pptx', async (_req: AuthRequest, res: Response): Promise<void> => {
  try {
    const keys = [PPTX_KEY, PPTX_NAME_KEY, `${PPTX_KEY}_uploaded_at`, `${PPTX_KEY}_uploaded_by`];
    const result = await pool.query(`SELECT key, value FROM app_settings WHERE key = ANY($1)`, [keys]);
    const map: Record<string, string> = {};
    for (const row of result.rows) map[row.key] = row.value;

    if (!map[PPTX_KEY]) {
      res.status(404).json({ error: 'Nenhum template PPTX configurado' });
      return;
    }
    res.json({
      name: map[PPTX_NAME_KEY] ?? 'template.pptx',
      base64: map[PPTX_KEY],
      uploadedAt: map[`${PPTX_KEY}_uploaded_at`] ?? null,
      uploadedBy: map[`${PPTX_KEY}_uploaded_by`] ?? null,
    });
  } catch (err) {
    console.error('[settings:template:pptx:get]', err);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

// POST /api/settings/template/pptx/chunk — chunked upload
router.post('/template/pptx/chunk', requireAdmin, async (req: AuthRequest, res: Response): Promise<void> => {
  const { sessionId, chunkIndex, totalChunks, name, data } = req.body;
  if (!sessionId || chunkIndex === undefined || !totalChunks || !data) {
    res.status(400).json({ error: 'Campos obrigatórios: sessionId, chunkIndex, totalChunks, data' });
    return;
  }
  try {
    const result = await storeChunk(sessionId, Number(chunkIndex), Number(totalChunks), data, PPTX_KEY, PPTX_NAME_KEY, name ?? 'template.pptx', 'Template PPTX para propostas', (req as AuthRequest).user?.email ?? '');
    res.json(result);
  } catch (err) {
    console.error('[settings:template:pptx:chunk]', err);
    res.status(500).json({ error: 'Erro ao processar chunk' });
  }
});

router.delete('/template/pptx', requireAdmin, async (_req: AuthRequest, res: Response): Promise<void> => {
  try {
    await pool.query(`DELETE FROM app_settings WHERE key = ANY($1)`, [[PPTX_KEY, PPTX_NAME_KEY]]);
    res.json({ ok: true });
  } catch (err) {
    console.error('[settings:template:pptx:delete]', err);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

export default router;
