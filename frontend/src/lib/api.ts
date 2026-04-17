// Em desenvolvimento: usa proxy do Vite (URL relativa)
// Em produção (Vercel): usa VITE_API_URL apontando para o backend
export const apiUrl = (path: string): string =>
  `${import.meta.env.VITE_API_URL ?? ''}${path}`;

function getToken(): string {
  return localStorage.getItem('auth_token') ?? '';
}

export async function apiSaveEstimate(data: Record<string, unknown>): Promise<{ id: string }> {
  const res = await fetch(apiUrl('/api/estimates'), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${getToken()}`,
    },
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error ?? 'Erro ao salvar estimativa');
  }
  return res.json();
}

export async function apiUpdateEstimate(id: string, data: Record<string, unknown>): Promise<void> {
  const res = await fetch(apiUrl(`/api/estimates/${id}`), {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${getToken()}`,
    },
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error ?? 'Erro ao atualizar estimativa');
  }
}

export async function apiGetEstimates(): Promise<any[]> {
  const res = await fetch(apiUrl('/api/estimates'), {
    headers: { Authorization: `Bearer ${getToken()}` },
  });
  if (!res.ok) throw new Error('Erro ao buscar estimativas');
  return res.json();
}

export async function apiGetClientEstimates(clientId: string): Promise<any[]> {
  const res = await fetch(apiUrl(`/api/estimates?clientId=${clientId}`), {
    headers: { Authorization: `Bearer ${getToken()}` },
  });
  if (!res.ok) throw new Error('Erro ao buscar estimativas do cliente');
  return res.json();
}

export async function apiDeleteEstimate(id: string): Promise<void> {
  const res = await fetch(apiUrl(`/api/estimates/${id}`), {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${getToken()}` },
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error ?? 'Erro ao excluir estimativa');
  }
}

// ── Settings ──────────────────────────────────────────────────────────────────

export interface AppSetting {
  key: string;
  value: string;
  label: string;
}

export async function apiGetSettings(): Promise<AppSetting[]> {
  const res = await fetch(apiUrl('/api/settings'), {
    headers: { Authorization: `Bearer ${getToken()}` },
  });
  if (!res.ok) throw new Error('Erro ao buscar configurações');
  return res.json();
}

export async function apiUpdateSetting(key: string, value: string): Promise<AppSetting> {
  const res = await fetch(apiUrl(`/api/settings/${encodeURIComponent(key)}`), {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${getToken()}`,
    },
    body: JSON.stringify({ value }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error ?? 'Erro ao salvar configuração');
  }
  return res.json();
}

// ── Word Template ─────────────────────────────────────────────────────────────

export async function apiGetWordTemplate(): Promise<{ name: string; base64: string } | null> {
  const res = await fetch(apiUrl('/api/settings/template/word'), {
    headers: { Authorization: `Bearer ${getToken()}` },
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error('Erro ao buscar template');
  return res.json();
}

export async function apiUploadWordTemplate(name: string, base64: string): Promise<void> {
  const res = await fetch(apiUrl('/api/settings/template/word'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${getToken()}` },
    body: JSON.stringify({ name, base64 }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error ?? 'Erro ao salvar template');
  }
}

export async function apiDeleteWordTemplate(): Promise<void> {
  const res = await fetch(apiUrl('/api/settings/template/word'), {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${getToken()}` },
  });
  if (!res.ok) throw new Error('Erro ao remover template');
}

// ── Clients Admin ─────────────────────────────────────────────────────────────

export interface ClientAdmin {
  id: string;
  name: string;
  cnpj: string | null;
  nomeFantasia: string | null;
  isActive: boolean;
  createdAt: string;
  contactsCount: number;
}

export async function apiGetAllClients(q = ''): Promise<ClientAdmin[]> {
  const res = await fetch(apiUrl(`/api/clients/all?q=${encodeURIComponent(q)}`), {
    headers: { Authorization: `Bearer ${getToken()}` },
  });
  if (!res.ok) throw new Error('Erro ao buscar clientes');
  return res.json();
}

export async function apiCreateClient(data: { name: string; cnpj?: string; nomeFantasia?: string; contacts?: { nome: string; email: string; area: string }[] }): Promise<{ id: string; name: string }> {
  const res = await fetch(apiUrl('/api/clients'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${getToken()}` },
    body: JSON.stringify(data),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error ?? 'Erro ao criar cliente');
  return json;
}

export async function apiUpdateClient(id: string, data: { name: string; cnpj?: string; nomeFantasia?: string; contacts?: { nome: string; email: string; area: string }[] }): Promise<void> {
  const res = await fetch(apiUrl(`/api/clients/${id}`), {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${getToken()}` },
    body: JSON.stringify(data),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error ?? 'Erro ao atualizar cliente');
}

export async function apiDeleteClient(id: string): Promise<void> {
  const res = await fetch(apiUrl(`/api/clients/${id}`), {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${getToken()}` },
  });
  if (!res.ok) throw new Error('Erro ao remover cliente');
}

// ── Lookup ────────────────────────────────────────────────────────────────────

export interface LookupItem {
  id: string;
  type: string;
  label: string;
  ord: number;
  active: boolean;
  created_at: string;
}

export async function apiGetLookup(type: string): Promise<LookupItem[]> {
  const res = await fetch(apiUrl(`/api/lookup?type=${encodeURIComponent(type)}`), {
    headers: { Authorization: `Bearer ${getToken()}` },
  });
  if (!res.ok) throw new Error('Erro ao buscar cadastros');
  return res.json();
}

export async function apiCreateLookup(type: string, label: string): Promise<LookupItem> {
  const res = await fetch(apiUrl('/api/lookup'), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${getToken()}`,
    },
    body: JSON.stringify({ type, label }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error ?? 'Erro ao cadastrar item');
  }
  return res.json();
}

export async function apiDeleteLookup(id: string): Promise<void> {
  const res = await fetch(apiUrl(`/api/lookup/${id}`), {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${getToken()}` },
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error ?? 'Erro ao excluir item');
  }
}

// ── Business Cases ─────────────────────────────────────────────────────────────

export async function apiGetBusinessCases(): Promise<any[]> {
  const res = await fetch(apiUrl('/api/business-cases'), {
    headers: { Authorization: `Bearer ${getToken()}` },
  });
  if (!res.ok) throw new Error('Erro ao buscar business cases');
  return res.json();
}

export async function apiCreateBusinessCase(data: Record<string, unknown>): Promise<{ id: string; savedAt: string }> {
  const res = await fetch(apiUrl('/api/business-cases'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${getToken()}` },
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error ?? 'Erro ao salvar business case');
  }
  return res.json();
}

export async function apiUpdateBusinessCase(id: string, data: Record<string, unknown>): Promise<{ id: string; savedAt: string }> {
  const res = await fetch(apiUrl(`/api/business-cases/${id}`), {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${getToken()}` },
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error ?? 'Erro ao atualizar business case');
  }
  return res.json();
}

// ── AI Chat ───────────────────────────────────────────────────────────────────

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface AIChatOptions {
  messages: ChatMessage[];
  model?: string;
  temperature?: number;
  max_tokens?: number;
}

export interface AIChatResponse {
  choices: { message: { role: string; content: string } }[];
}

export async function apiAIChat(options: AIChatOptions): Promise<AIChatResponse> {
  const res = await fetch(apiUrl('/api/ai-chat'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${getToken()}` },
    body: JSON.stringify(options),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error ?? 'Erro ao chamar API de IA');
  }
  return res.json();
}

// ── Clients ───────────────────────────────────────────────────────────────────

export async function apiSearchClients(q: string): Promise<any[]> {
  const res = await fetch(apiUrl(`/api/clients?q=${encodeURIComponent(q)}`), {
    headers: { Authorization: `Bearer ${getToken()}` },
  });
  if (!res.ok) throw new Error('Erro ao buscar clientes');
  return res.json();
}

export async function apiGetClient(id: string): Promise<{ id: string; name: string; cnpj: string | null; nomeFantasia: string | null; contacts: ClientContact[] }> {
  const res = await fetch(apiUrl(`/api/clients/${encodeURIComponent(id)}`), {
    headers: { Authorization: `Bearer ${getToken()}` },
  });
  if (!res.ok) throw new Error('Erro ao buscar cliente');
  return res.json();
}

export interface ClientContact {
  nome: string;
  email: string;
  area: string;
}

export async function apiLookupCNPJ(cnpj: string): Promise<any> {
  const digits = cnpj.replace(/\D/g, '');
  const res = await fetch(apiUrl(`/api/clients/cnpj/${digits}`), {
    headers: { Authorization: `Bearer ${getToken()}` },
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error ?? 'CNPJ não encontrado');
  }
  return res.json();
}

export async function apiCreateClient(data: { name: string; cnpj?: string; nomeFantasia?: string; contacts?: ClientContact[] }): Promise<{ id: string; name: string; cnpj: string | null; nomeFantasia: string | null }> {
  const res = await fetch(apiUrl('/api/clients'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${getToken()}` },
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error ?? 'Erro ao salvar cliente');
  }
  return res.json();
}

// ── Pipeline ──────────────────────────────────────────────────────────────────

export async function apiGetPipelineColumns(): Promise<any[]> {
  const res = await fetch(apiUrl('/api/pipeline/columns'), {
    headers: { Authorization: `Bearer ${getToken()}` },
  });
  if (!res.ok) throw new Error('Erro ao buscar colunas do pipeline');
  return res.json();
}

export async function apiGetPipelineCards(): Promise<any[]> {
  const res = await fetch(apiUrl('/api/pipeline/cards'), {
    headers: { Authorization: `Bearer ${getToken()}` },
  });
  if (!res.ok) throw new Error('Erro ao buscar cards do pipeline');
  return res.json();
}

export async function apiCreatePipelineCard(data: Record<string, unknown>): Promise<any> {
  const res = await fetch(apiUrl('/api/pipeline/cards'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${getToken()}` },
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error ?? 'Erro ao criar card');
  }
  return res.json();
}

export async function apiUpdatePipelineCard(id: string, data: Record<string, unknown>): Promise<any> {
  const res = await fetch(apiUrl(`/api/pipeline/cards/${id}`), {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${getToken()}` },
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error ?? 'Erro ao atualizar card');
  }
  return res.json();
}

export async function apiCreatePipelineColumn(data: { name: string; color?: string; description?: string }): Promise<any> {
  const res = await fetch(apiUrl('/api/pipeline/columns'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${getToken()}` },
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error ?? 'Erro ao criar coluna');
  }
  return res.json();
}

export async function apiUpdatePipelineColumn(id: string, data: Record<string, unknown>): Promise<any> {
  const res = await fetch(apiUrl(`/api/pipeline/columns/${id}`), {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${getToken()}` },
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error ?? 'Erro ao atualizar coluna');
  }
  return res.json();
}

export async function apiDeletePipelineColumn(id: string): Promise<void> {
  const res = await fetch(apiUrl(`/api/pipeline/columns/${id}`), {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${getToken()}` },
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error ?? 'Erro ao excluir coluna');
  }
}

export async function apiDeletePipelineCard(id: string): Promise<void> {
  const res = await fetch(apiUrl(`/api/pipeline/cards/${id}`), {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${getToken()}` },
  });
  if (!res.ok) throw new Error('Erro ao excluir card');
}

export async function apiGetPipelineHistory(cardId: string): Promise<any[]> {
  const res = await fetch(apiUrl(`/api/pipeline/cards/${cardId}/history`), {
    headers: { Authorization: `Bearer ${getToken()}` },
  });
  if (!res.ok) throw new Error('Erro ao buscar histórico');
  return res.json();
}

export async function apiDeletePipelineHistory(historyId: string): Promise<void> {
  const res = await fetch(apiUrl(`/api/pipeline/history/${historyId}`), {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${getToken()}` },
  });
  if (!res.ok) throw new Error('Erro ao excluir histórico');
}

export async function apiAddPipelineHistory(cardId: string, data: { action?: string; detail: string }): Promise<void> {
  const res = await fetch(apiUrl(`/api/pipeline/cards/${cardId}/history`), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${getToken()}` },
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error ?? 'Erro ao registrar histórico');
  }
}

export async function apiDeleteBusinessCase(id: string): Promise<void> {
  const res = await fetch(apiUrl(`/api/business-cases/${id}`), {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${getToken()}` },
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error ?? 'Erro ao excluir business case');
  }
}
