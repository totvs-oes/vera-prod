import express, { NextFunction, Request, Response } from 'express';

// Express 4 não captura erro de handler `async`: a promise rejeitada fica sem tratamento e o
// Node 22 encerra o processo, derrubando a API para todos. Este Router embrulha cada handler
// (e middleware) para encaminhar a rejeição a `next(err)`, onde o middleware de erro global
// (index.ts) responde 500/400. Rotas que já têm try/catch continuam funcionando igual.

type AnyHandler = (...args: any[]) => unknown;

function wrap(fn: unknown): unknown {
  if (Array.isArray(fn)) return fn.map(wrap);
  // Caminhos (string/RegExp), sub-routers e error handlers (4 args) passam intactos.
  if (typeof fn !== 'function' || fn.length === 4 || (fn as { stack?: unknown }).stack) return fn;
  const handler = fn as AnyHandler;
  return function wrapped(req: Request, res: Response, next: NextFunction) {
    try {
      const out = handler(req, res, next);
      if (out && typeof (out as Promise<unknown>).then === 'function') {
        (out as Promise<unknown>).catch(next);
      }
    } catch (err) {
      next(err);
    }
  };
}

const METHODS = ['get', 'post', 'put', 'patch', 'delete', 'all', 'use'] as const;

export function Router(options?: express.RouterOptions): express.Router {
  const router = express.Router(options);
  for (const m of METHODS) {
    const original = (router as any)[m].bind(router);
    (router as any)[m] = (...args: unknown[]) => original(...args.map(wrap));
  }
  return router;
}
