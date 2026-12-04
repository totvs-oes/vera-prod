import { Response } from 'express';
import { Router } from '../utils/asyncRouter';
import { pool } from '../db';
import { authenticate, requireApproved, requireAdmin, AuthRequest } from '../middleware/auth';

const router = Router();

router.use(authenticate, requireApproved);

// Configurações da IA (prompt de sistema, modelo, limites) só são lidas pelo backend
// (routes/aiChat.ts) e pela tela de Cadastros, que é só de admin.
const chaveRestrita = (key: string) => key.startsWith('ai_');

// Listar configurações (não-admin não recebe as chaves restritas)
router.get('/', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const result = await pool.query(`SELECT key, value, label FROM app_settings ORDER BY key`);
    const isAdmin = req.user?.role === 'admin';
    res.json(isAdmin ? result.rows : result.rows.filter((r: { key: string }) => !chaveRestrita(r.key)));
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

export default router;
