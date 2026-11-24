import { Request, Response } from 'express';
import { Router } from '../utils/asyncRouter';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import rateLimit from 'express-rate-limit';
import { pool } from '../db';
import { authenticate, AuthRequest } from '../middleware/auth';

const router = Router();

// Limita tentativas nas rotas públicas de auth (força bruta de senha / spam de cadastro)
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Muitas tentativas. Tente novamente em alguns minutos.' },
});

// No login só contam as falhas: vários usuários atrás do mesmo IP (rede corporativa) não se bloqueiam
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Muitas tentativas. Tente novamente em alguns minutos.' },
});

// Cadastro
router.post('/register', authLimiter, async (req: Request, res: Response): Promise<void> => {
  try {
    const { name, email, password } = req.body;

    if (!name || !email || !password) {
      res.status(400).json({ error: 'Nome, email e senha são obrigatórios' });
      return;
    }

    if (password.length < 6) {
      res.status(400).json({ error: 'A senha deve ter pelo menos 6 caracteres' });
      return;
    }

    const existing = await pool.query('SELECT id FROM users WHERE email = $1', [email]);
    if (existing.rows.length > 0) {
      res.status(409).json({ error: 'Este email já está cadastrado' });
      return;
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const result = await pool.query(
      `INSERT INTO users (name, email, password_hash)
       VALUES ($1, $2, $3)
       RETURNING id, name, email, status, role, created_at`,
      [name.trim(), email.toLowerCase().trim(), passwordHash]
    );

    res.status(201).json({
      message: 'Cadastro realizado com sucesso! Aguarde a aprovação do administrador.',
      user: result.rows[0],
    });
  } catch (err) {
    console.error('[register]', err);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

// Login
router.post('/login', loginLimiter, async (req: Request, res: Response): Promise<void> => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      res.status(400).json({ error: 'Email e senha são obrigatórios' });
      return;
    }

    const result = await pool.query('SELECT * FROM users WHERE email = $1', [
      email.toLowerCase().trim(),
    ]);
    const user = result.rows[0];

    if (!user) {
      res.status(401).json({ error: 'Email ou senha incorretos' });
      return;
    }

    const validPassword = await bcrypt.compare(password, user.password_hash);
    if (!validPassword) {
      res.status(401).json({ error: 'Email ou senha incorretos' });
      return;
    }

    if (user.status === 'rejected') {
      res.status(403).json({ error: 'Seu acesso foi negado pelo administrador. Entre em contato para mais informações.' });
      return;
    }

    if (user.status === 'inactive') {
      res.status(403).json({ error: 'Sua conta está desativada. Entre em contato com o administrador.' });
      return;
    }

    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role, status: user.status },
      process.env.JWT_SECRET!,
      { expiresIn: '7d' }
    );

    let permissions: any[] = [];
    if (user.role !== 'admin' && user.role_id) {
      const permsRes = await pool.query('SELECT * FROM role_permissions WHERE role_id=$1', [user.role_id]);
      permissions = permsRes.rows.map(p => ({
        screen: p.screen, canRead: p.can_read, canWrite: p.can_write,
        canEdit: p.can_edit, canDelete: p.can_delete,
      }));
    }

    res.json({
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        status: user.status,
        role: user.role,
        role_id: user.role_id ?? null,
        must_change_password: user.must_change_password ?? false,
        permissions,
      },
    });
  } catch (err) {
    console.error('[login]', err);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

// Reset de senha desativado: a versão anterior trocava a senha de qualquer email e devolvia a nova
// senha na resposta, permitindo tomada de conta por quem soubesse o email. Enquanto não existir um
// fluxo real de reset por email, a redefinição é feita por um admin. Mantido como 410 para não
// reabrir o endpoint por engano.
router.post('/forgot-password', authLimiter, (_req: Request, res: Response): void => {
  res.status(410).json({
    error: 'Recuperação de senha indisponível. Procure um administrador para redefinir sua senha.',
  });
});

// Troca de senha
router.post('/change-password', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { newPassword } = req.body;

    if (!newPassword || newPassword.length < 6) {
      res.status(400).json({ error: 'A senha deve ter pelo menos 6 caracteres' });
      return;
    }

    const passwordHash = await bcrypt.hash(newPassword, 12);

    await pool.query(
      'UPDATE users SET password_hash = $1, must_change_password = FALSE WHERE id = $2',
      [passwordHash, req.user!.id]
    );

    res.json({ message: 'Senha alterada com sucesso' });
  } catch (err) {
    console.error('[change-password]', err);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

// Dados do usuário logado
router.get('/me', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const result = await pool.query(
      'SELECT id, name, email, status, role, role_id, created_at FROM users WHERE id = $1',
      [req.user!.id]
    );

    if (result.rows.length === 0) {
      res.status(404).json({ error: 'Usuário não encontrado' });
      return;
    }

    const u = result.rows[0];
    let permissions: any[] = [];
    if (u.role !== 'admin' && u.role_id) {
      const permsRes = await pool.query('SELECT * FROM role_permissions WHERE role_id=$1', [u.role_id]);
      permissions = permsRes.rows.map(p => ({
        screen: p.screen, canRead: p.can_read, canWrite: p.can_write,
        canEdit: p.can_edit, canDelete: p.can_delete,
      }));
    }

    res.json({ ...u, permissions });
  } catch (err) {
    console.error('[me]', err);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

export default router;
