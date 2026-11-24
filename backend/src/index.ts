import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import requestLogger from './middleware/requestLogger';
import authRoutes from './routes/auth';
import adminRoutes from './routes/admin';
import estimatesRoutes from './routes/estimates';
import lookupRoutes from './routes/lookup';
import settingsRoutes from './routes/settings';
import businessCasesRoutes from './routes/businessCases';
import aiChatRoutes from './routes/aiChat';
import pipelineRoutes from './routes/pipeline';
import clientsRoutes from './routes/clients';
import clientCommentsRoutes from './routes/clientComments';
import usersRoutes from './routes/users';
import rolesRoutes from './routes/roles';
import customIndicatorsRoutes from './routes/customIndicators';
import analyticsRoutes from './routes/analytics';
import presentationsRoutes from './routes/presentations';
import { runMigrations } from './migrations';
dotenv.config();

// Aplica migrations versionadas (schema + views + backfills seguros) uma vez no boot.
runMigrations().catch((err) => console.error('[migrations] erro no boot', err));

const app = express();

// Atrás do nginx: usa o IP do X-Forwarded-For (necessário para o rate limit por IP)
app.set('trust proxy', 1);

app.use(
  cors({
    origin: process.env.NODE_ENV === 'production' 
      ? 'http://localhost' 
      : (process.env.FRONTEND_URL || ['http://localhost:3001', 'http://localhost:8080', 'http://localhost:5173']),
    credentials: true,
  })
);

app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Log all incoming requests to file and console
app.use(requestLogger);

app.use('/api/auth', authRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/estimates', estimatesRoutes);
app.use('/api/lookup', lookupRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/business-cases', businessCasesRoutes);
app.use('/api/ai-chat', aiChatRoutes);
app.use('/api/pipeline', pipelineRoutes);
app.use('/api/clients', clientsRoutes);
app.use('/api/client-comments', clientCommentsRoutes);
app.use('/api/users', usersRoutes);
app.use('/api/roles', rolesRoutes);
app.use('/api/custom-indicators', customIndicatorsRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/presentations', presentationsRoutes);
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Serve frontend static files (when a build is available) and SPA fallback.
const isProduction = process.env.NODE_ENV === 'production';
const devFrontendPath = path.join(__dirname, '..', '..', 'frontend', 'dist');
const prodFrontendPath = path.join(__dirname, '..', 'public');
const staticPath = process.env.FRONTEND_BUILD_PATH || (isProduction ? prodFrontendPath : devFrontendPath);

app.use(express.static(staticPath));
app.get('*', (req, res) => {
  if (req.path.startsWith('/api')) return res.status(404).send('Not found');
  res.sendFile(path.join(staticPath, 'index.html'));
});

// Erro não tratado em qualquer rota (encaminhado pelo Router de utils/asyncRouter): responde em
// vez de derrubar o processo. Erros de formato do Postgres (uuid/número/data inválidos) viram 400.
const PG_INPUT_ERRORS = new Set(['22P02', '22007', '22008', '22003']);
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error(`[unhandled] ${req.method} ${req.originalUrl}`, err);
  if (res.headersSent) return next(err);
  if (err?.code && PG_INPUT_ERRORS.has(err.code)) {
    return res.status(400).json({ error: 'Parâmetro inválido.' });
  }
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'JSON inválido.' });
  }
  res.status(500).json({ error: 'Erro interno do servidor' });
});

// Rede de segurança para promises fora de rota (ex.: CREATE TABLE no boot): só registra.
process.on('unhandledRejection', (reason) => {
  console.error('[unhandledRejection]', reason);
});

// Sobe servidor local apenas fora do Vercel
if (process.env.VERCEL !== '1') {
  const PORT = process.env.PORT || 3001;
  app.listen(PORT, () => console.log(`Servidor rodando na porta ${PORT}`));
}

export default app;
