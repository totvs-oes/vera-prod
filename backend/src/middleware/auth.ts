import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';

export interface AuthRequest extends Request {
  user?: { id: string; email: string; role: string; status: string };
}

export const authenticate = (req: AuthRequest, res: Response, next: NextFunction): void => {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Token não fornecido' });
    return;
  }

  const token = authHeader.split(' ')[1];
  try {
    // Só aceita HS256: recusa alg "none" e troca de algoritmo; token vencido também é recusado.
    const decoded = jwt.verify(token, process.env.JWT_SECRET!, { algorithms: ['HS256'] }) as {
      id: string;
      email: string;
      role: string;
      status: string;
    };
    req.user = decoded;
    next();
  } catch {
    res.status(401).json({ error: 'Token inválido ou expirado' });
  }
};

export const requireAdmin = (req: AuthRequest, res: Response, next: NextFunction): void => {
  if (req.user?.role !== 'admin') {
    res.status(403).json({ error: 'Acesso negado: apenas administradores' });
    return;
  }
  next();
};

export const requireApproved = (req: AuthRequest, res: Response, next: NextFunction): void => {
  if (req.user?.status !== 'approved') {
    res.status(403).json({ error: 'Conta ainda não aprovada pelo administrador' });
    return;
  }
  next();
};
