import { Router, Response } from 'express';
import { authenticate, requireApproved, AuthRequest } from '../middleware/auth';

const router = Router();

router.use(authenticate, requireApproved);

interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

interface ChatRequest {
  messages: ChatMessage[];
  model?: string;
  temperature?: number;
  max_tokens?: number;
}

router.post('/', async (req: AuthRequest, res: Response): Promise<void> => {
  const apiUrl = process.env.AI_API_URL;
  const apiKey = process.env.AI_API_KEY;

  if (!apiUrl || !apiKey) {
    res.status(503).json({ error: 'Serviço de IA não configurado no servidor.' });
    return;
  }

  const { messages, model = 'gpt-4o', temperature = 0, max_tokens = 512 }: ChatRequest = req.body;

  if (!messages || !Array.isArray(messages) || messages.length === 0) {
    res.status(400).json({ error: 'O campo "messages" é obrigatório.' });
    return;
  }

  try {
    const response = await fetch(`${apiUrl}/v1/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages,
        temperature,
        max_tokens,
        top_p: 1,
        presence_penalty: 0,
        frequency_penalty: 0,
        stop: [],
      }),
    });

    if (!response.ok) {
      const err = await response.text();
      console.error('[ai-chat] upstream error', response.status, err);
      res.status(502).json({ error: 'Erro na resposta da API de IA.' });
      return;
    }

    const data = await response.json();
    res.json(data);
  } catch (err) {
    console.error('[ai-chat]', err);
    res.status(500).json({ error: 'Erro ao conectar com a API de IA.' });
  }
});

export default router;
