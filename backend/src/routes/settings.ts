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

// ── Word templates (múltiplos, nomeados pelo usuário — tabela word_templates) ─

// GET /api/settings/templates/word — lista todos (sem o base64, só metadados)
router.get('/templates/word', async (_req: AuthRequest, res: Response): Promise<void> => {
  try {
    const result = await pool.query(
      `SELECT id, name, file_name, uploaded_at, uploaded_by, length(content_base64) AS b64len
       FROM word_templates ORDER BY name`
    );
    res.json(result.rows.map(r => ({
      id: r.id,
      name: r.name,
      fileName: r.file_name,
      size: Math.round((Number(r.b64len) * 3) / 4),
      uploadedAt: r.uploaded_at,
      uploadedBy: r.uploaded_by,
    })));
  } catch (err) {
    console.error('[settings:templates:word:list]', err);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

// GET /api/settings/templates/word/:id — um template com o base64 completo
router.get('/templates/word/:id', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const result = await pool.query(
      `SELECT id, name, file_name, content_base64, uploaded_at, uploaded_by FROM word_templates WHERE id = $1`,
      [req.params.id]
    );
    if (result.rows.length === 0) {
      res.status(404).json({ error: 'Template não encontrado' });
      return;
    }
    const r = result.rows[0];
    res.json({
      id: r.id,
      name: r.name,
      fileName: r.file_name,
      base64: r.content_base64,
      uploadedAt: r.uploaded_at,
      uploadedBy: r.uploaded_by,
    });
  } catch (err) {
    console.error('[settings:templates:word:get]', err);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

// DELETE /api/settings/templates/word/:id
router.delete('/templates/word/:id', requireAdmin, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    await pool.query(`DELETE FROM word_templates WHERE id = $1`, [req.params.id]);
    res.json({ ok: true });
  } catch (err) {
    console.error('[settings:templates:word:delete]', err);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

// POST /api/settings/templates/word/chunk — upload em chunks (cada chunk fica em
// app_settings como staging; no último chunk monta o base64 e insere uma nova linha
// em word_templates com o nome escolhido pelo usuário).
router.post('/templates/word/chunk', requireAdmin, async (req: AuthRequest, res: Response): Promise<void> => {
  const { sessionId, chunkIndex, totalChunks, name, fileName, data } = req.body;
  if (!sessionId || chunkIndex === undefined || !totalChunks || !data || !name) {
    res.status(400).json({ error: 'Campos obrigatórios: sessionId, chunkIndex, totalChunks, name, data' });
    return;
  }
  try {
    const chunkKey = `_wtchunk_${sessionId}_${chunkIndex}`;
    await pool.query(
      `INSERT INTO app_settings (key, value, label)
       VALUES ($1, $2, 'upload-chunk')
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
      [chunkKey, data]
    );

    if (Number(chunkIndex) < Number(totalChunks) - 1) {
      res.json({ done: false });
      return;
    }

    const keys = Array.from({ length: Number(totalChunks) }, (_, i) => `_wtchunk_${sessionId}_${i}`);
    const result = await pool.query(`SELECT key, value FROM app_settings WHERE key = ANY($1)`, [keys]);
    const sorted = keys.map(k => {
      const row = result.rows.find(r => r.key === k);
      if (!row) throw new Error(`Chunk faltando: ${k}`);
      return row.value as string;
    });
    const assembled = sorted.join('');

    const inserted = await pool.query(
      `INSERT INTO word_templates (name, file_name, content_base64, uploaded_by)
       VALUES ($1, $2, $3, $4) RETURNING id`,
      [name, fileName ?? name, assembled, req.user?.email ?? '']
    );
    await pool.query(`DELETE FROM app_settings WHERE key = ANY($1)`, [keys]);

    res.json({ done: true, id: inserted.rows[0].id });
  } catch (err) {
    console.error('[settings:templates:word:chunk]', err);
    res.status(500).json({ error: 'Erro ao processar chunk' });
  }
});

// ── Chunked template upload (shared helper, usado pelo template PPTX único) ───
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
