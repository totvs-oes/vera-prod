import { Response } from 'express';
import { Router } from '../utils/asyncRouter';
import { requireScreen } from '../utils/permissions';
import { pool } from '../db';
import { authenticate, requireApproved, AuthRequest } from '../middleware/auth';

const router = Router();
router.use(authenticate, requireApproved);

// GET /api/clients?q=termo — busca por nome ou CNPJ (combobox, limit 30)
router.get('/', async (req: AuthRequest, res: Response): Promise<void> => {
  const q = String(req.query.q ?? '').trim();
  const digits = q.replace(/\D/g, '');
  const result = await pool.query(
    `SELECT client_id AS id, client_name AS name, cnpj, COALESCE(nome_fantasia, '') AS nome_fantasia
     FROM clients
     WHERE is_active = true
       AND ($1 = '' OR client_name ILIKE $2 OR ($3 != '' AND cnpj LIKE $4)
            OR COALESCE(nome_fantasia, '') ILIKE $2)
     ORDER BY client_name ASC LIMIT 30`,
    [q, `%${q}%`, digits, `${digits}%`]
  );
  res.json(result.rows.map(r => ({
    id: String(r.id),
    name: r.name,
    cnpj: r.cnpj ? r.cnpj.trim() : null,
    nomeFantasia: r.nome_fantasia || null,
  })));
});

// GET /api/clients/all — lista todos (admin, sem limite)
router.get('/all', requireScreen('clientes', 'canRead'), async (req: AuthRequest, res: Response): Promise<void> => {
  const q = String(req.query.q ?? '').trim();
  const digits = q.replace(/\D/g, '');
  const result = await pool.query(
    `SELECT c.client_id AS id, c.client_name AS name, c.cnpj,
            COALESCE(c.nome_fantasia, '') AS nome_fantasia,
            COALESCE(c.segmento, '') AS segmento,
            c.is_active,
            c.created_at,
            COUNT(cc.id) AS contacts_count
     FROM clients c
     LEFT JOIN client_contacts cc ON cc.client_id = c.client_id
     WHERE ($1 = '' OR c.client_name ILIKE $2 OR ($3 != '' AND c.cnpj LIKE $4)
            OR COALESCE(c.nome_fantasia, '') ILIKE $2)
     GROUP BY c.client_id
     ORDER BY c.client_name ASC`,
    [q, `%${q}%`, digits, `${digits}%`]
  );
  res.json(result.rows.map(r => ({
    id: String(r.id),
    name: r.name,
    cnpj: r.cnpj ? r.cnpj.trim() : null,
    nomeFantasia: r.nome_fantasia || null,
    segmento: r.segmento || null,
    isActive: r.is_active,
    createdAt: r.created_at,
    contactsCount: Number(r.contacts_count),
  })));
});

// POST /api/clients — cria novo cliente
router.post('/', requireScreen('clientes', 'canWrite'), async (req: AuthRequest, res: Response): Promise<void> => {
  const { name, cnpj, nomeFantasia, segmento, contacts } = req.body;
  const cleanName = name?.trim();
  if (!cleanName) { res.status(400).json({ error: 'Nome é obrigatório.' }); return; }

  const cleanCnpj = cnpj?.replace(/\D/g, '') || null;
  const cleanNomeFantasia = nomeFantasia?.trim() || '';
  const cleanSegmento = segmento?.trim() || null;

  // Verifica se já existe
  const existing = await pool.query(
    `SELECT client_id AS id, client_name AS name, cnpj, COALESCE(nome_fantasia, '') AS nome_fantasia
     FROM clients
     WHERE LOWER(client_name) = LOWER($1) AND is_active = true LIMIT 1`,
    [cleanName]
  );
  if (existing.rows.length > 0) {
    const r = existing.rows[0];
    res.json({ id: String(r.id), name: r.name, cnpj: r.cnpj?.trim() ?? null, nomeFantasia: r.nome_fantasia || null });
    return;
  }

  const crypto = await import('crypto');
  const code = 'CLI' + crypto.randomBytes(4).toString('hex').toUpperCase();
  const result = await pool.query(
    'INSERT INTO clients (client_name, client_code, cnpj, nome_fantasia, segmento) VALUES ($1, $2, $3, $4, $5) RETURNING client_id AS id, client_name AS name, cnpj, nome_fantasia',
    [cleanName, code, cleanCnpj, cleanNomeFantasia, cleanSegmento]
  );
  const r = result.rows[0];
  const newId = Number(r.id);

  if (Array.isArray(contacts) && contacts.length > 0) {
    for (const c of contacts) {
      if (!c?.nome?.trim()) continue;
      await pool.query(
        'INSERT INTO client_contacts (client_id, nome, email, area) VALUES ($1, $2, $3, $4)',
        [newId, c.nome.trim(), c.email?.trim() ?? '', c.area?.trim() ?? '']
      );
    }
  }

  res.status(201).json({ id: String(newId), name: r.name, cnpj: r.cnpj?.trim() ?? null, nomeFantasia: r.nome_fantasia || null });
});

// Helpers para consulta de CNPJ em APIs públicas externas

interface CNPJResult { name: string; razaoSocial: string; nomeFantasia: string }

async function fetchJSON(url: string, timeoutMs: number): Promise<any> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const fetchRes = await fetch(url, {
      headers: { 'User-Agent': 'calculadora-viabilidade/1.0', 'Accept': 'application/json' },
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!fetchRes.ok) throw new Error(`http:${fetchRes.status}`);
    return fetchRes.json();
  } catch (err) {
    clearTimeout(timer);
    throw err;
  }
}

async function lookupBrasilAPI(digits: string): Promise<CNPJResult> {
  const d = await fetchJSON(`https://brasilapi.com.br/api/cnpj/v1/${digits}`, 12000);
  const razaoSocial = d.razao_social?.trim() ?? '';
  const nomeFantasia = d.nome_fantasia?.trim() ?? '';
  const name = razaoSocial || nomeFantasia;
  if (!name) throw new Error('brasilapi:noname');
  return { name, razaoSocial, nomeFantasia };
}

async function lookupCNPJws(digits: string): Promise<CNPJResult> {
  const d = await fetchJSON(`https://publica.cnpj.ws/cnpj/${digits}`, 12000);
  const razaoSocial = d.razao_social?.trim() ?? '';
  const nomeFantasia = d.estabelecimento?.nome_fantasia?.trim() ?? '';
  const name = razaoSocial || nomeFantasia;
  if (!name) throw new Error('cnpjws:noname');
  return { name, razaoSocial, nomeFantasia };
}

// GET /api/clients/cnpj/:cnpj — consulta CNPJ (banco local primeiro, depois APIs externas em paralelo)
// IMPORTANTE: esta rota deve ficar ANTES de /:id para não ser interceptada pelo param genérico
router.get('/cnpj/:cnpj', async (req: AuthRequest, res: Response): Promise<void> => {
  const digits = req.params.cnpj.replace(/\D/g, '');
  if (digits.length !== 14) {
    res.status(400).json({ error: 'CNPJ inválido. Informe 14 dígitos.' });
    return;
  }

  // Verifica se já existe na tabela local
  const existing = await pool.query(
    'SELECT client_id AS id, client_name AS name, cnpj FROM clients WHERE cnpj = $1 AND is_active = true',
    [digits]
  );
  if (existing.rows.length > 0) {
    const r = existing.rows[0];
    res.json({ id: String(r.id), name: r.name, cnpj: r.cnpj?.trim() ?? digits, cached: true });
    return;
  }

  // Consulta BrasilAPI e cnpj.ws em paralelo — retorna o primeiro que responder com sucesso
  try {
    const result = await Promise.any([
      lookupBrasilAPI(digits),
      lookupCNPJws(digits),
    ]);
    res.json({ cnpj: digits, name: result.name, razaoSocial: result.razaoSocial, nomeFantasia: result.nomeFantasia });
  } catch (err: any) {
    // AggregateError = ambas falharam
    const msgs: string[] = (err?.errors ?? [err]).map((e: any) => e?.message ?? '');
    const isTimeout = msgs.some(m => m === 'AbortError' || m.includes('abort'));
    console.error('[clients] cnpj lookup failed:', msgs.join(' | '));
    const msg = isTimeout
      ? 'Tempo limite excedido ao consultar CNPJ. Tente novamente.'
      : 'CNPJ não encontrado nas bases públicas. Verifique o número e tente novamente.';
    res.status(502).json({ error: msg });
  }
});

// GET /api/clients/:id — busca cliente por ID (retorna contatos)
router.get('/:id', async (req: AuthRequest, res: Response): Promise<void> => {
  const id = Number(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: 'ID inválido.' }); return; }
  const [clientRes, contactsRes] = await Promise.all([
    pool.query(
      `SELECT client_id AS id, client_name AS name, cnpj, COALESCE(nome_fantasia, '') AS nome_fantasia, COALESCE(segmento, '') AS segmento
       FROM clients WHERE client_id = $1`, [id]
    ),
    pool.query('SELECT nome, email, area FROM client_contacts WHERE client_id = $1 ORDER BY created_at ASC', [id]),
  ]);
  if (clientRes.rows.length === 0) { res.status(404).json({ error: 'Cliente não encontrado.' }); return; }
  const r = clientRes.rows[0];
  res.json({
    id: String(r.id),
    name: r.name,
    cnpj: r.cnpj ? r.cnpj.trim() : null,
    nomeFantasia: r.nome_fantasia || null,
    segmento: r.segmento || null,
    contacts: contactsRes.rows,
  });
});

// PUT /api/clients/:id — atualiza nome, nome fantasia, CNPJ e contatos (admin only)
router.put('/:id', requireScreen('clientes', 'canEdit'), async (req: AuthRequest, res: Response): Promise<void> => {
  const id = Number(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: 'ID inválido.' }); return; }

  const { name, cnpj, nomeFantasia, segmento, contacts } = req.body;
  const cleanName = name?.trim();
  if (!cleanName) { res.status(400).json({ error: 'Nome é obrigatório.' }); return; }

  const cleanCnpj = cnpj?.replace(/\D/g, '') || null;
  const cleanFantasia = nomeFantasia?.trim() || '';
  const cleanSegmento = segmento?.trim() || null;

  // Várias telas ainda casam o cliente pelo nome (Calculadora, Análise de Cliente, comentários),
  // então renomear precisa levar o nome novo junto para os registros vinculados — senão eles
  // ficam com o nome antigo e "somem" entre telas. Tudo numa transação.
  const db = await pool.connect();
  try {
    await db.query('BEGIN');
    const prev = await db.query(`SELECT client_name FROM clients WHERE client_id = $1 FOR UPDATE`, [id]);
    const oldName: string | undefined = prev.rows[0]?.client_name;

    await db.query(
      `UPDATE clients SET client_name = $1, cnpj = $2, nome_fantasia = $3, segmento = $4 WHERE client_id = $5`,
      [cleanName, cleanCnpj, cleanFantasia, cleanSegmento, id]
    );

    if (oldName !== undefined && oldName !== cleanName) {
      await db.query(`UPDATE estimates SET cliente = $1 WHERE client_id = $2`, [cleanName, id]);
      await db.query(`UPDATE pipeline_cards SET client_name = $1 WHERE client_id = $2`, [cleanName, id]);
      await db.query(`UPDATE business_cases SET client_name = $1 WHERE client_id = $2`, [cleanName, id]);
      await db.query(
        `UPDATE client_analysis_comments SET client_name = $1 WHERE client_name = $2`,
        [cleanName, oldName]
      );
    }
    await db.query('COMMIT');
  } catch (err) {
    await db.query('ROLLBACK').catch(() => {});
    console.error('[clients:put]', err);
    res.status(500).json({ error: 'Erro ao atualizar cliente.' });
    return;
  } finally {
    db.release();
  }

  if (Array.isArray(contacts)) {
    await pool.query(`DELETE FROM client_contacts WHERE client_id = $1`, [id]);
    for (const c of contacts) {
      if (!c?.nome?.trim()) continue;
      await pool.query(
        `INSERT INTO client_contacts (client_id, nome, email, area) VALUES ($1, $2, $3, $4)`,
        [id, c.nome.trim(), c.email?.trim() ?? '', c.area?.trim() ?? '']
      );
    }
  }

  res.json({ ok: true });
});

// DELETE /api/clients/:id — soft delete (admin only)
router.delete('/:id', requireScreen('clientes', 'canDelete'), async (req: AuthRequest, res: Response): Promise<void> => {
  const id = Number(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: 'ID inválido.' }); return; }
  await pool.query(`UPDATE clients SET is_active = false WHERE client_id = $1`, [id]);
  res.json({ ok: true });
});

export default router;
