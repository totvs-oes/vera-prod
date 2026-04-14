import { Router, Response } from 'express';
import https from 'https';
import http from 'http';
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

function httpRequest(url: string, options: { method: string; headers: Record<string, string>; body: string }): Promise<{ status: number; body: string }> {
  return new Promise((resolve, reject) => {
    const parsed = new URL(url);
    const lib = parsed.protocol === 'https:' ? https : http;

    const req = lib.request(
      {
        hostname: parsed.hostname,
        port: parsed.port || (parsed.protocol === 'https:' ? 443 : 80),
        path: parsed.pathname + parsed.search,
        method: options.method,
        headers: options.headers,
      },
      (res) => {
        let data = '';
        res.on('data', chunk => { data += chunk; });
        res.on('end', () => resolve({ status: res.statusCode ?? 0, body: data }));
      }
    );

    req.on('error', reject);
    req.write(options.body);
    req.end();
  });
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

  const body = JSON.stringify({
    model,
    messages,
    temperature,
    max_tokens,
    top_p: 1,
    presence_penalty: 0,
    frequency_penalty: 0,
    stop: [],
  });

  try {
    const response = await httpRequest(`${apiUrl}/v1/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
        'Content-Length': Buffer.byteLength(body).toString(),
      },
      body,
    });

    if (response.status < 200 || response.status >= 300) {
      console.error('[ai-chat] upstream error', response.status, response.body);
      res.status(502).json({ error: 'Erro na resposta da API de IA.', detail: response.body });
      return;
    }

    const data = JSON.parse(response.body);
    res.json(data);
  } catch (err) {
    console.error('[ai-chat]', err);
    res.status(500).json({ error: 'Erro ao conectar com a API de IA.' });
  }
});

export default router;
