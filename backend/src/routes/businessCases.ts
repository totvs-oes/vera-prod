import { Response } from 'express';
import { Router } from '../utils/asyncRouter';
import { pool } from '../db';
import { authenticate, requireApproved, AuthRequest } from '../middleware/auth';

const router = Router();

router.use(authenticate, requireApproved);

// Mapeia uma linha do banco para o formato SavedBusinessCase do frontend
function rowToCase(r: any) {
  return {
    id: r.id,
    savedAt: r.saved_at,
    clientName: r.client_name,
    clientId: r.client_id != null ? String(r.client_id) : null,
    responsibleName: r.responsible_name,
    createdBy: r.created_by,
    createdByName: r.created_by_name,
    perpetuityGrowth: parseFloat(r.perpetuity_growth),
    premises: {
      clientName: r.client_name,
      responsibleName: r.responsible_name,
      startYear: r.start_year,
      startMonth: r.start_month,
      terminationCost: parseFloat(r.termination_cost),
      terminationFteThreshold: parseFloat(r.termination_fte_threshold),
      wacc: parseFloat(r.wacc),
      taxRate: parseFloat(r.tax_rate),
      meritocracy: (r.meritocracy as string[]).map(Number),
      salaryInflation: (r.salary_inflation as string[]).map(Number),
      otherExpensesInflation: (r.other_expenses_inflation as string[]).map(Number),
      backofficeGrowth: (r.backoffice_growth as string[]).map(Number),
      consultingProjects: r.consulting_projects ?? [],
    },
    automations: r.automations ?? [],
    recurringCosts: r.recurring_costs ?? [],
  };
}

// Resolve o client_id pelo nome exato (case-insensitive) de um cliente ativo, SEM criar
// cliente novo — mantém a FK do business case preenchida já no salvamento. Retorna null se não
// houver cliente ou se o nome casar com mais de um (deixa o backfill/edição manual decidir).
async function lookupClientIdByName(name?: string | null): Promise<number | null> {
  const n = name?.trim();
  if (!n) return null;
  const r = await pool.query(
    `SELECT client_id FROM clients
     WHERE LOWER(client_name) = LOWER($1) AND is_active = true
     ORDER BY client_id LIMIT 1`,
    [n]
  );
  return r.rows.length > 0 ? Number(r.rows[0].client_id) : null;
}

// Extrai os valores do payload para os parâmetros do INSERT/UPDATE
function extractParams(body: any) {
  const p = body.premises ?? {};
  return [
    body.clientName ?? '',
    body.responsibleName ?? '',
    p.startYear ?? 0,
    p.startMonth ?? 1,
    p.terminationCost ?? 0,
    p.terminationFteThreshold ?? 0,
    p.wacc ?? 0.15,
    p.taxRate ?? 0.31,
    body.perpetuityGrowth ?? 0.02,
    p.meritocracy ?? [],
    p.salaryInflation ?? [],
    p.otherExpensesInflation ?? [],
    p.backofficeGrowth ?? [],
    JSON.stringify(p.consultingProjects ?? []),
    JSON.stringify(body.automations ?? []),
    JSON.stringify(body.recurringCosts ?? []),
  ];
}

// GET — listar todos
router.get('/', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const result = await pool.query(
      `SELECT bc.*, u.name AS created_by_name
       FROM business_cases bc
       JOIN users u ON u.id = bc.created_by
       ORDER BY bc.saved_at DESC`
    );
    res.json(result.rows.map(rowToCase));
  } catch (err) {
    console.error('[business_cases:get]', err);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

// POST — criar
router.post('/', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const params = extractParams(req.body);
    const clientId = await lookupClientIdByName(req.body.clientName);
    const result = await pool.query(
      `INSERT INTO business_cases (
        client_name, responsible_name,
        start_year, start_month,
        termination_cost, termination_fte_threshold,
        wacc, tax_rate, perpetuity_growth,
        meritocracy, salary_inflation, other_expenses_inflation, backoffice_growth,
        consulting_projects, automations, recurring_costs,
        created_by, client_id
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8, $9,
        $10, $11, $12, $13, $14, $15, $16,
        $17, $18
      ) RETURNING id, saved_at`,
      [...params, req.user!.id, clientId]
    );
    res.status(201).json({ id: result.rows[0].id, savedAt: result.rows[0].saved_at });
  } catch (err) {
    console.error('[business_cases:post]', err);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

// PUT — atualizar (criador ou admin)
router.put('/:id', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const existing = await pool.query('SELECT created_by FROM business_cases WHERE id = $1', [id]);
    if (existing.rows.length === 0) { res.status(404).json({ error: 'Business case não encontrado' }); return; }
    const isOwner = existing.rows[0].created_by === req.user!.id;
    const isAdmin = req.user!.role === 'admin';
    if (!isOwner && !isAdmin) { res.status(403).json({ error: 'Sem permissão para editar este business case' }); return; }

    const params = extractParams(req.body);
    const clientId = await lookupClientIdByName(req.body.clientName);
    const result = await pool.query(
      `UPDATE business_cases SET
        client_name = $1, responsible_name = $2,
        start_year = $3, start_month = $4,
        termination_cost = $5, termination_fte_threshold = $6,
        wacc = $7, tax_rate = $8, perpetuity_growth = $9,
        meritocracy = $10, salary_inflation = $11, other_expenses_inflation = $12, backoffice_growth = $13,
        consulting_projects = $14, automations = $15, recurring_costs = $16,
        client_id = $17,
        saved_at = NOW(), updated_at = NOW()
       WHERE id = $18
       RETURNING id, saved_at`,
      [...params, clientId, id]
    );
    res.json({ id: result.rows[0].id, savedAt: result.rows[0].saved_at });
  } catch (err) {
    console.error('[business_cases:put]', err);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

// DELETE — excluir (criador ou admin)
router.delete('/:id', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const existing = await pool.query('SELECT created_by FROM business_cases WHERE id = $1', [id]);
    if (existing.rows.length === 0) { res.status(404).json({ error: 'Business case não encontrado' }); return; }
    const isOwner = existing.rows[0].created_by === req.user!.id;
    const isAdmin = req.user!.role === 'admin';
    if (!isOwner && !isAdmin) { res.status(403).json({ error: 'Sem permissão para excluir este business case' }); return; }

    await pool.query('DELETE FROM business_cases WHERE id = $1', [id]);
    res.json({ message: 'Business case excluído com sucesso' });
  } catch (err) {
    console.error('[business_cases:delete]', err);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

export default router;
