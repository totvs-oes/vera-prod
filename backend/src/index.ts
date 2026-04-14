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

dotenv.config();

const app = express();

app.use(
  cors({
    origin: process.env.FRONTEND_URL || 'http://localhost:8080',
    credentials: true,
  })
);

app.use(express.json());

app.use('/api/auth', authRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/estimates', estimatesRoutes);
app.use('/api/lookup', lookupRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/business-cases', businessCasesRoutes);
app.use('/api/ai-chat', aiChatRoutes);

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Diagnóstico temporário — remover após confirmar vars
app.get('/api/debug-env', (_req, res) => {
  res.json({
    AI_API_URL: process.env.AI_API_URL ? '✓ definida' : '✗ ausente',
    AI_API_KEY: process.env.AI_API_KEY ? '✓ definida' : '✗ ausente',
    FRONTEND_URL: process.env.FRONTEND_URL ?? 'não definida',
    NODE_ENV: process.env.NODE_ENV ?? 'não definido',
  });
});

// Sobe servidor local apenas fora do Vercel
if (process.env.VERCEL !== '1') {
  const PORT = process.env.PORT || 3001;
  app.listen(PORT, () => {
    console.log(`Servidor rodando na porta ${PORT}`);
  });
}

export default app;
