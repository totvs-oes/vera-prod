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
import { runMigrations } from './migrations';
dotenv.config();

// Aplica migrations versionadas (schema + views + backfills seguros) uma vez no boot.
runMigrations().catch((err) => console.error('[migrations] erro no boot', err));

const app = express();
// Não anunciar o framework no header X-Powered-By.
app.disable('x-powered-by');

// Segredo fraco/de exemplo deixa o JWT forjável. Não derruba o servidor (o segredo de produção
// vem dos secrets do deploy), mas registra o problema em todo boot.
if ((process.env.JWT_SECRET ?? '').length < 32) {
  console.error('[seguranca] JWT_SECRET ausente ou com menos de 32 caracteres — troque por um segredo forte.');
}

// Atrás do nginx: usa o IP do X-Forwarded-For (necessário para o rate limit por IP)
app.set('trust proxy', 1);

// CORS: em produção o front e a API ficam na mesma origem (nginx faz proxy de /api), então
// nenhuma origem externa é liberada, a não ser as listadas em FRONTEND_URL (separadas por vírgula).
// O token vai no header Authorization, não em cookie — por isso credentials fica desligado.
const origensPermitidas = (process.env.FRONTEND_URL ?? '').split(',').map(o => o.trim()).filter(Boolean);
app.use(
  cors({
    origin: process.env.NODE_ENV === 'production'
      ? (origensPermitidas.length > 0 ? origensPermitidas : false)
      : (origensPermitidas.length > 0 ? origensPermitidas : ['http://localhost:3001', 'http://localhost:8080', 'http://localhost:5173']),
    credentials: false,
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
