import { Router, Response } from 'express';
import { pool } from '../db';
import { authenticate, requireApproved, AuthRequest } from '../middleware/auth';

const router = Router();

router.use(authenticate, requireApproved);

// Listar todos os business cases
router.get('/', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const result = await pool.query(
      `SELECT bc.id, bc.client_name, bc.responsible_name, bc.data, bc.saved_at, bc.updated_at,
              u.name AS created_by_name, bc.created_by
       FROM business_cases bc
       JOIN users u ON u.id = bc.created_by
       ORDER BY bc.saved_at DESC`
    );
    const rows = result.rows.map(r => ({
      id: r.id,
      savedAt: r.saved_at,
      clientName: r.client_name,
      responsibleName: r.responsible_name,
      createdBy: r.created_by,
      createdByName: r.created_by_name,
      ...r.data,
    }));
    res.json(rows);
  } catch (err) {
    console.error('[business_cases:get]', err);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

// Criar business case
router.post('/', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { clientName, responsibleName, premises, automations, recurringCosts, perpetuityGrowth } = req.body;
    const data = { premises, automations, recurringCosts, perpetuityGrowth };

    const result = await pool.query(
      `INSERT INTO business_cases (client_name, responsible_name, data, created_by)
       VALUES ($1, $2, $3, $4)
       RETURNING id, saved_at`,
      [clientName ?? '', responsibleName ?? '', JSON.stringify(data), req.user!.id]
    );

    res.status(201).json({
      id: result.rows[0].id,
      savedAt: result.rows[0].saved_at,
    });
  } catch (err) {
    console.error('[business_cases:post]', err);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

// Atualizar business case (criador ou admin)
router.put('/:id', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;

    const existing = await pool.query('SELECT created_by FROM business_cases WHERE id = $1', [id]);
    if (existing.rows.length === 0) {
      res.status(404).json({ error: 'Business case não encontrado' });
      return;
    }
    const isOwner = existing.rows[0].created_by === req.user!.id;
    const isAdmin = req.user!.role === 'admin';
    if (!isOwner && !isAdmin) {
      res.status(403).json({ error: 'Apenas o criador ou um admin pode editar este business case' });
      return;
    }

    const { clientName, responsibleName, premises, automations, recurringCosts, perpetuityGrowth } = req.body;
    const data = { premises, automations, recurringCosts, perpetuityGrowth };

    const result = await pool.query(
      `UPDATE business_cases
       SET client_name = $1, responsible_name = $2, data = $3, saved_at = NOW(), updated_at = NOW()
       WHERE id = $4
       RETURNING id, saved_at`,
      [clientName ?? '', responsibleName ?? '', JSON.stringify(data), id]
    );

    res.json({
      id: result.rows[0].id,
      savedAt: result.rows[0].saved_at,
    });
  } catch (err) {
    console.error('[business_cases:put]', err);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

// Deletar business case (criador ou admin)
router.delete('/:id', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;

    const existing = await pool.query('SELECT created_by FROM business_cases WHERE id = $1', [id]);
    if (existing.rows.length === 0) {
      res.status(404).json({ error: 'Business case não encontrado' });
      return;
    }
    const isOwner = existing.rows[0].created_by === req.user!.id;
    const isAdmin = req.user!.role === 'admin';
    if (!isOwner && !isAdmin) {
      res.status(403).json({ error: 'Apenas o criador ou um admin pode excluir este business case' });
      return;
    }

    await pool.query('DELETE FROM business_cases WHERE id = $1', [id]);
    res.json({ message: 'Business case excluído com sucesso' });
  } catch (err) {
    console.error('[business_cases:delete]', err);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

export default router;
