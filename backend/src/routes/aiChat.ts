import { Response } from 'express';
import { Router } from '../utils/asyncRouter';
import https from 'https';
import http from 'http';
import { pool } from '../db';
import { authenticate, requireApproved, AuthRequest } from '../middleware/auth';

const router = Router();

router.use(authenticate, requireApproved);

interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

interface ChatRequest {
  messages: ChatMessage[];
}

// Configuração da IA vem do banco (tela de Cadastros, só admin) — nunca do navegador.
interface AIConfig { systemPrompt: string; model: string; temperature: number; maxTokens: number }

async function lerConfigIA(): Promise<AIConfig> {
  const { rows } = await pool.query(
    `SELECT key, value FROM app_settings WHERE key IN ('ai_system_prompt','ai_model','ai_temperature','ai_max_tokens')`
  );
  const v = Object.fromEntries(rows.map((r: { key: string; value: string }) => [r.key, r.value]));
  const temp = parseFloat(v.ai_temperature ?? '0');
  const max = parseInt(v.ai_max_tokens ?? '512', 10);
  return {
    systemPrompt: (v.ai_system_prompt ?? '').trim() || 'Você é uma assistente virtual.',
    model: (v.ai_model ?? '').trim() || 'gpt-4o',
    temperature: Number.isFinite(temp) ? Math.min(Math.max(temp, 0), 2) : 0,
    maxTokens: Number.isFinite(max) ? Math.min(Math.max(max, 1), 4096) : 512,
  };
}

// Monta a conversa enviada à API de IA: prompt de sistema do servidor + contexto do banco +
// histórico do usuário. Mensagens "system" vindas do navegador são descartadas.
export function montarMensagens(cliente: ChatMessage[], systemPrompt: string, dbContext: string): ChatMessage[] {
  const conversa = cliente
    .filter(m => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string');
  return [
    { role: 'system', content: systemPrompt },
    { role: 'user', content: `[CONTEXTO DO BANCO DE DADOS — use estes dados para embasar suas respostas]\n\n${dbContext}\n\n[FIM DO CONTEXTO]` },
    { role: 'assistant', content: 'Entendido. Analisei os dados disponíveis na plataforma e estou pronto para responder com base nessas informações.' },
    ...conversa,
  ];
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

async function buildDatabaseContext(): Promise<string> {
  const parts: string[] = [];

  try {
    // Estimativas RPA e IA
    const estimates = await pool.query(`
      SELECT
        type, nome, cliente, area, responsavel,
        frequencia, volume_transacoes, tempo_medio_transacao,
        qtd_colaboradores, custo_total_mensal, media_erros_humanos,
        carga_horaria_diaria, media_dias_mes,
        documentacao, homologacao, operacao_assistida, acrescimo_horas,
        margem_percentual, percentual_sustentacao,
        saved_at
      FROM estimates
      ORDER BY saved_at DESC
    `);

    if (estimates.rows.length > 0) {
      parts.push('## Estimativas cadastradas na plataforma\n');
      estimates.rows.forEach((e, i) => {
        parts.push(
          `### Estimativa ${i + 1} — ${e.type.toUpperCase()} | ${e.nome} | Cliente: ${e.cliente}\n` +
          `- Área: ${e.area} | Responsável: ${e.responsavel}\n` +
          `- Frequência: ${e.frequencia} | Volume de transações: ${e.volume_transacoes} | Tempo médio/transação: ${e.tempo_medio_transacao} min\n` +
          `- Qtd. colaboradores: ${e.qtd_colaboradores} | Custo total mensal: R$ ${Number(e.custo_total_mensal).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}\n` +
          `- Carga horária diária: ${e.carga_horaria_diaria}h | Média dias/mês: ${e.media_dias_mes} | Taxa de erros humanos: ${e.media_erros_humanos}%\n` +
          `- Esforço estimado (h): Documentação ${e.documentacao} | Homologação ${e.homologacao} | Op. Assistida ${e.operacao_assistida} | Acréscimo ${e.acrescimo_horas}\n` +
          `- Margem: ${e.margem_percentual}% | Sustentação: ${e.percentual_sustentacao}%\n` +
          `- Salvo em: ${new Date(e.saved_at).toLocaleDateString('pt-BR')}\n`
        );
      });
    } else {
      parts.push('## Estimativas: nenhuma cadastrada ainda.\n');
    }

    // Business Cases
    const bcs = await pool.query(`
      SELECT
        client_name, responsible_name,
        start_year, start_month,
        wacc, tax_rate, perpetuity_growth,
        termination_cost, termination_fte_threshold,
        automations, recurring_costs, consulting_projects,
        saved_at
      FROM business_cases
      ORDER BY saved_at DESC
    `);

    if (bcs.rows.length > 0) {
      parts.push('\n## Business Cases cadastrados na plataforma\n');
      bcs.rows.forEach((bc, i) => {
        const automations = bc.automations ?? [];
        const recurringCosts = bc.recurring_costs ?? [];
        const consulting = bc.consulting_projects ?? [];
        const totalMonthlyLicense = recurringCosts.reduce((s: number, r: any) => s + (Number(r.monthlyValue) * (r.quantity ?? 1)), 0);
        const totalConsulting = consulting.reduce((s: number, c: any) => s + Number(c.estimatedCost ?? 0), 0);

        parts.push(
          `### BC ${i + 1} — Cliente: ${bc.client_name} | Responsável: ${bc.responsible_name}\n` +
          `- Início: ${String(bc.start_month).padStart(2,'0')}/${bc.start_year}\n` +
          `- WACC: ${(Number(bc.wacc) * 100).toFixed(2)}% | IR/CSLL: ${(Number(bc.tax_rate) * 100).toFixed(2)}% | Crescimento perpetuidade: ${(Number(bc.perpetuity_growth) * 100).toFixed(2)}%\n` +
          `- Custo desligamento: R$ ${Number(bc.termination_cost).toLocaleString('pt-BR', { minimumFractionDigits: 2 })} | Threshold FTE: ${bc.termination_fte_threshold}\n` +
          `- Automações: ${automations.length} | Total custo mensal licenças: R$ ${totalMonthlyLicense.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}\n` +
          `- Custo total consultoria: R$ ${totalConsulting.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}\n`
        );

        if (automations.length > 0) {
          parts.push('  Automações incluídas:\n');
          automations.forEach((a: any) => {
            parts.push(
              `  - ${a.robotName || 'sem nome'} | Processo: ${a.process || '-'} | Go-Live: ${a.goLiveDate || 'não definido'} | % Automação: ${((a.automationCompression ?? 0) * 100).toFixed(1)}% | Custo mensal: R$ ${Number(a.totalMonthlyCost ?? 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}\n`
            );
          });
        }
        parts.push(`- Salvo em: ${new Date(bc.saved_at).toLocaleDateString('pt-BR')}\n`);
      });
    } else {
      parts.push('\n## Business Cases: nenhum cadastrado ainda.\n');
    }
  } catch (err) {
    console.error('[ai-chat] erro ao buscar contexto do banco:', err);
    parts.push('\n## Aviso: não foi possível carregar dados do banco nesta sessão.\n');
  }

  return parts.join('');
}

// Chama a API de IA com a conversa já montada e devolve a resposta ao cliente.
async function responderComIA(res: Response, messages: ChatMessage[], model: string, temperature: number, maxTokens: number): Promise<void> {
  const apiUrl = process.env.AI_API_URL;
  const apiKey = process.env.AI_API_KEY;
  if (!apiUrl || !apiKey) {
    res.status(503).json({ error: 'Serviço de IA não configurado no servidor.' });
    return;
  }

  const body = JSON.stringify({
    model,
    messages,
    temperature,
    max_tokens: maxTokens,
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
      res.status(502).json({ error: 'Erro na resposta da API de IA.' });
      return;
    }

    res.json(JSON.parse(response.body));
  } catch (err) {
    console.error('[ai-chat]', err);
    res.status(500).json({ error: 'Erro ao conectar com a API de IA.' });
  }
}

// Chat da plataforma: prompt e parâmetros vêm do banco; o navegador só manda o histórico.
router.post('/', async (req: AuthRequest, res: Response): Promise<void> => {
  const { messages }: ChatRequest = req.body;
  if (!messages || !Array.isArray(messages) || messages.length === 0) {
    res.status(400).json({ error: 'O campo "messages" é obrigatório.' });
    return;
  }
  const [config, dbContext] = await Promise.all([lerConfigIA(), buildDatabaseContext()]);
  await responderComIA(res, montarMensagens(messages, config.systemPrompt, dbContext), config.model, config.temperature, config.maxTokens);
});

// Formatação do passo a passo usada na geração de propostas. Tarefa fixa: o prompt fica aqui,
// sem contexto do banco; o navegador só manda o texto a formatar.
const PROMPT_FORMATAR_PASSOS =
  'Você formata descrições de processos empresariais. Receba o texto e retorne uma lista de passos numerados, um por linha, no formato "1. Passo\n2. Passo\n3. Passo". Retorne SOMENTE a lista, sem introdução ou comentários extras.';

router.post('/formatar-passos', async (req: AuthRequest, res: Response): Promise<void> => {
  const texto = typeof req.body?.texto === 'string' ? req.body.texto.slice(0, 20000) : '';
  if (!texto.trim()) {
    res.status(400).json({ error: 'O campo "texto" é obrigatório.' });
    return;
  }
  const config = await lerConfigIA();
  await responderComIA(res, [
    { role: 'system', content: PROMPT_FORMATAR_PASSOS },
    { role: 'user', content: texto },
  ], config.model, 0, 1024);
});

export default router;
