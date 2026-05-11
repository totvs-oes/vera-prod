import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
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
import { runMigrations } from './migrate';
dotenv.config();

const app = express();

app.use(
  cors({
    origin: process.env.FRONTEND_URL || 'http://localhost:8080',
    credentials: true,
  })
);

app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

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
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Sobe servidor local apenas fora do Vercel
if (process.env.VERCEL !== '1') {
  const PORT = process.env.PORT || 3001;
  runMigrations()
    .then(() => app.listen(PORT, () => console.log(`Servidor rodando na porta ${PORT}`)))
    .catch(err => { console.error('Migration failed:', err); process.exit(1); });
}

export default app;
