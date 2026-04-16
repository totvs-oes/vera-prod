import { Router, Response } from 'express';
import https from 'https';
import http from 'http';
import { pool } from '../db';
import { authenticate, requireApproved, AuthRequest } from '../middleware/auth';

const router = Router();
router.use(authenticate, requireApproved);

function httpGet(url: string): Promise<{ status: number; body: string }> {
  return new Promise((resolve, reject) => {
    const parsed = new URL(url);
    const lib = parsed.protocol === 'https:' ? https : http;
    lib.get(
      {
        hostname: parsed.hostname,
        port: parsed.port || (parsed.protocol === 'https:' ? 443 : 80),
        path: parsed.pathname + parsed.search,
        headers: { 'User-Agent': 'calculadora-viabilidade/1.0' },
      },
      (res) => {
        let data = '';
        res.on('data', (chunk) => { data += chunk; });
        res.on('end', () => resolve({ status: res.statusCode ?? 0, body: data }));
      }
    ).on('error', reject);
  });
}

// GET /api/clients?q=termo — busca por nome ou CNPJ
router.get('/', async (req: AuthRequest, res: Response): Promise<void> => {
  const q = String(req.query.q ?? '').trim();
  const digits = q.replace(/\D/g, '');
  const result = await pool.query(
    `SELECT c.client_id AS id, c.client_name AS name, c.cnpj,
            COALESCE(ce.nome_fantasia, '') AS nome_fantasia
     FROM clients c
     LEFT JOIN client_extra ce ON ce.client_id = c.client_id
     WHERE c.is_active = true
       AND ($1 = '' OR c.client_name ILIKE $2 OR ($3 != '' AND c.cnpj LIKE $4)
            OR COALESCE(ce.nome_fantasia, '') ILIKE $2)
     ORDER BY c.client_name ASC LIMIT 30`,
    [q, `%${q}%`, digits, `${digits}%`]
  );
  res.json(result.rows.map(r => ({
    id: String(r.id),
    name: r.name,
    cnpj: r.cnpj ? r.cnpj.trim() : null,
    nomeFantasia: r.nome_fantasia || null,
  })));
});

// POST /api/clients — cria novo cliente
router.post('/', async (req: AuthRequest, res: Response): Promise<void> => {
  const { name, cnpj, nomeFantasia, contacts } = req.body;
  const cleanName = name?.trim();
  if (!cleanName) { res.status(400).json({ error: 'Nome é obrigatório.' }); return; }

  const cleanCnpj = cnpj?.replace(/\D/g, '') || null;
  const cleanNomeFantasia = nomeFantasia?.trim() || '';

  // Verifica se já existe
  const existing = await pool.query(
    `SELECT c.client_id AS id, c.client_name AS name, c.cnpj,
            COALESCE(ce.nome_fantasia, '') AS nome_fantasia
     FROM clients c
     LEFT JOIN client_extra ce ON ce.client_id = c.client_id
     WHERE LOWER(c.client_name) = LOWER($1) AND c.is_active = true LIMIT 1`,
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
    'INSERT INTO clients (client_name, client_code, cnpj) VALUES ($1, $2, $3) RETURNING client_id AS id, client_name AS name, cnpj',
    [cleanName, code, cleanCnpj]
  );
  const r = result.rows[0];
  const newId = Number(r.id);

  // Salva nome_fantasia
  if (cleanNomeFantasia) {
    await pool.query(
      'INSERT INTO client_extra (client_id, nome_fantasia) VALUES ($1, $2) ON CONFLICT (client_id) DO UPDATE SET nome_fantasia = $2, updated_at = NOW()',
      [newId, cleanNomeFantasia]
    );
  }

  // Salva contatos
  if (Array.isArray(contacts) && contacts.length > 0) {
    for (const c of contacts) {
      if (!c?.nome?.trim()) continue;
      await pool.query(
        'INSERT INTO client_contacts (client_id, nome, email, area) VALUES ($1, $2, $3, $4)',
        [newId, c.nome.trim(), c.email?.trim() ?? '', c.area?.trim() ?? '']
      );
    }
  }

  res.status(201).json({ id: String(newId), name: r.name, cnpj: r.cnpj?.trim() ?? null, nomeFantasia: cleanNomeFantasia || null });
});

// GET /api/clients/:id — busca cliente por ID (retorna contatos)
router.get('/:id', async (req: AuthRequest, res: Response): Promise<void> => {
  const id = Number(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: 'ID inválido.' }); return; }
  const [clientRes, contactsRes] = await Promise.all([
    pool.query(
      `SELECT c.client_id AS id, c.client_name AS name, c.cnpj,
              COALESCE(ce.nome_fantasia, '') AS nome_fantasia
       FROM clients c
       LEFT JOIN client_extra ce ON ce.client_id = c.client_id
       WHERE c.client_id = $1`, [id]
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
    contacts: contactsRes.rows,
  });
});

// GET /api/clients/cnpj/:cnpj — consulta CNPJ (banco local primeiro, depois API pública)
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

  // Consulta API pública
  try {
    const response = await httpGet(`https://brasilapi.com.br/api/cnpj/v1/${digits}`);
    if (response.status !== 200) {
      res.status(404).json({ error: 'CNPJ não encontrado na base pública.' });
      return;
    }
    const data = JSON.parse(response.body);
    const name: string = (data.nome_fantasia?.trim() || data.razao_social?.trim()) ?? '';
    if (!name) {
      res.status(404).json({ error: 'Razão social não encontrada.' });
      return;
    }

    res.json({
      cnpj: digits,
      name,
      razaoSocial: data.razao_social ?? '',
      nomeFantasia: data.nome_fantasia ?? '',
    });
  } catch (err) {
    console.error('[clients] cnpj lookup error', err);
    res.status(502).json({ error: 'Erro ao consultar CNPJ. Tente novamente.' });
  }
});

export default router;
