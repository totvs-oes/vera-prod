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
      `UPDATE app_settings SET value = $1 WHERE key = $2 RETURNING *`,
      [String(value).trim(), key]
    );
    if (result.rows.length === 0) {
      res.status(404).json({ error: 'Configuração não encontrada' });
      return;
    }
    res.json(result.rows[0]);
  } catch (err) {
    console.error('[settings:put]', err);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

// ── Word template (base64 stored in app_settings) ────────────────────────────

const TEMPLATE_KEY = 'proposal_word_template';
const TEMPLATE_NAME_KEY = 'proposal_word_template_name';

// GET /api/settings/template/word — returns { name, base64 } or 404
router.get('/template/word', async (_req: AuthRequest, res: Response): Promise<void> => {
  try {
    const result = await pool.query(
      `SELECT key, value FROM app_settings WHERE key = ANY($1)`,
      [[TEMPLATE_KEY, TEMPLATE_NAME_KEY]]
    );
    const map: Record<string, string> = {};
    for (const row of result.rows) map[row.key] = row.value;

    if (!map[TEMPLATE_KEY]) {
      res.status(404).json({ error: 'Nenhum template configurado' });
      return;
    }
    res.json({ name: map[TEMPLATE_NAME_KEY] ?? 'template.docx', base64: map[TEMPLATE_KEY] });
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

export default router;
