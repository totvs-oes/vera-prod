// API URL construction
// - Development: uses Vite proxy (/api -> http://localhost:3001)
// - Production (Docker): uses relative URLs, nginx proxies /api to backend
// - Production (Vercel): uses VITE_API_URL env variable (if set at build time)

import { enrichFromInputs } from './estimate-metrics';

export const apiUrl = (path: string): string => {
  // Try to get API base from import.meta.env (set at build time for Vercel)
  const apiBase = (import.meta.env as any).VITE_API_URL;
  
  // If not set, use relative URLs (works in Docker with nginx proxy)
  if (!apiBase) {
    return path;
  }
  
  return `${apiBase}${path}`;
};

function getToken(): string {
  return localStorage.getItem('auth_token') ?? '';
}

// Congela as métricas derivadas (ROI, payback, FTE, MRR…) no momento do salvamento, junto do
// payload da estimativa. Assim os números param de ser recalculados a cada leitura — a camada
// analítica lê o valor armazenado (auditável, estável no tempo). Calculado aqui, em um único
// ponto, porque todo save de estimativa passa por apiSaveEstimate/apiUpdateEstimate. Só roda
// quando o payload tem a cara de inputs da calculadora; nunca bloqueia o save se der erro.
function withMetricsSnapshot(data: Record<string, unknown>): Record<string, unknown> {
  if (typeof data?.type === 'string' && 'custoMedioRPA' in data) {
    try {
      return { ...data, metricsSnapshot: enrichFromInputs(data, data.type as string) };
    } catch {
      return data;
    }
  }
  return data;
}

export async function apiSaveEstimate(data: Record<string, unknown>): Promise<{ id: string }> {
  const res = await fetch(apiUrl('/api/estimates'), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${getToken()}`,
    },
    body: JSON.stringify(withMetricsSnapshot(data)),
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
    body: JSON.stringify(withMetricsSnapshot(data)),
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

export async function apiSetEstimateAtivo(id: string, ativo: boolean): Promise<void> {
  const res = await fetch(apiUrl(`/api/estimates/${id}/ativo`), {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${getToken()}`,
    },
    body: JSON.stringify({ ativo }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error ?? 'Erro ao atualizar status da estimativa');
  }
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

// ── Template chunked upload (shared) ─────────────────────────────────────────
// Splits base64 into 3 MB chunks to stay under Vercel's 4.5 MB request limit.

const CHUNK_SIZE = 3 * 1024 * 1024; // 3 MB in chars (base64 chars ≈ bytes)

async function uploadInChunks(
  endpoint: string,
  extraFields: Record<string, unknown>,
  base64: string,
  onProgress?: (pct: number) => void,
): Promise<any> {
  const sessionId = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const totalChunks = Math.ceil(base64.length / CHUNK_SIZE);
  let lastResponse: any = null;

  for (let i = 0; i < totalChunks; i++) {
    const data = base64.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE);
    const res = await fetch(apiUrl(endpoint), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${getToken()}` },
      body: JSON.stringify({ sessionId, chunkIndex: i, totalChunks, data, ...extraFields }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error ?? 'Erro ao enviar chunk');
    }
    lastResponse = await res.json();
    onProgress?.(Math.round(((i + 1) / totalChunks) * 100));
  }
  return lastResponse;
}

// ── Word Templates (múltiplos, nomeados pelo usuário) ────────────────────────

export interface WordTemplateInfo {
  id: number;
  name: string;
  fileName: string;
  size: number;
  uploadedAt: string | null;
  uploadedBy: string | null;
}

export async function apiListWordTemplates(): Promise<WordTemplateInfo[]> {
  const res = await fetch(apiUrl('/api/settings/templates/word'), {
    headers: { Authorization: `Bearer ${getToken()}` },
  });
  if (!res.ok) throw new Error('Erro ao buscar templates');
  return res.json();
}

export async function apiGetWordTemplate(id: number): Promise<{ id: number; name: string; fileName: string; base64: string; uploadedAt: string | null; uploadedBy: string | null }> {
  const res = await fetch(apiUrl(`/api/settings/templates/word/${id}`), {
    headers: { Authorization: `Bearer ${getToken()}` },
  });
  if (!res.ok) throw new Error('Erro ao buscar template');
  return res.json();
}

export async function apiUploadWordTemplate(name: string, fileName: string, base64: string, onProgress?: (pct: number) => void): Promise<{ id: number }> {
  const result = await uploadInChunks('/api/settings/templates/word/chunk', { name, fileName }, base64, onProgress);
  return { id: result.id };
}

export async function apiDeleteWordTemplate(id: number): Promise<void> {
  const res = await fetch(apiUrl(`/api/settings/templates/word/${id}`), {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${getToken()}` },
  });
  if (!res.ok) throw new Error('Erro ao remover template');
}

// ── Proposal Premises ─────────────────────────────────────────────────────────

export async function apiGetPremises(): Promise<string[]> {
  const settings = await apiGetSettings();
  const row = settings.find(s => s.key === 'proposal_premises');
  if (!row?.value) return [];
  try { return JSON.parse(row.value); } catch { return []; }
}

export async function apiSavePremises(premises: string[]): Promise<void> {
  await apiUpdateSetting('proposal_premises', JSON.stringify(premises));
}

// ── Clients Admin ─────────────────────────────────────────────────────────────

export interface ClientAdmin {
  id: string;
  name: string;
  cnpj: string | null;
  nomeFantasia: string | null;
  segmento: string | null;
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

export async function apiCreateClient(data: { name: string; cnpj?: string; nomeFantasia?: string; segmento?: string; contacts?: { nome: string; email: string; area: string }[] }): Promise<{ id: string; name: string }> {
  const res = await fetch(apiUrl('/api/clients'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${getToken()}` },
    body: JSON.stringify(data),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error ?? 'Erro ao criar cliente');
  return json;
}

export async function apiUpdateClient(id: string, data: { name: string; cnpj?: string; nomeFantasia?: string; segmento?: string; contacts?: { nome: string; email: string; area: string }[] }): Promise<void> {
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

export async function apiGetClient(id: string): Promise<{ id: string; name: string; cnpj: string | null; nomeFantasia: string | null; segmento: string | null; contacts: ClientContact[] }> {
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

export async function apiCreatePipelineColumn(data: { name: string; color?: string; description?: string; blockKey: string }): Promise<any> {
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

export interface MeetingEvent {
  id: string;
  cardId: string;
  date: string; // yyyy-MM-dd
  comment?: string | null;
  clientName: string;
  nomeFantasia?: string | null;
  temperature: string;
  technology: string;
  responsible?: string | null;
  nextStep?: string | null;
  notes?: string | null;
  fastAssessmentResponsible?: string | null;
}

export async function apiGetAllMeetingHistory(): Promise<MeetingEvent[]> {
  const res = await fetch(apiUrl('/api/pipeline/history/meetings'), {
    headers: { Authorization: `Bearer ${getToken()}` },
  });
  if (!res.ok) throw new Error('Erro ao buscar reuniões');
  return res.json();
}

export interface MovedHistoryEntry {
  cardId: string;
  oldValue: string;
  newValue: string;
  createdAt: string;
}

export async function apiGetPipelineMovedHistory(): Promise<MovedHistoryEntry[]> {
  const res = await fetch(apiUrl('/api/pipeline/history/moved'), {
    headers: { Authorization: `Bearer ${getToken()}` },
  });
  if (!res.ok) throw new Error('Erro ao buscar histórico de movimentação');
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

export interface ClientComment {
  id: string;
  clientName: string;
  userId: string;
  userName: string;
  text: string;
  createdAt: string;
}

export async function apiGetClientComments(clientName: string): Promise<ClientComment[]> {
  const res = await fetch(apiUrl(`/api/client-comments/${encodeURIComponent(clientName)}`), {
    headers: { Authorization: `Bearer ${getToken()}` },
  });
  if (!res.ok) throw new Error('Erro ao buscar comentários');
  return res.json();
}

export async function apiAddClientComment(clientName: string, text: string): Promise<ClientComment> {
  const res = await fetch(apiUrl(`/api/client-comments/${encodeURIComponent(clientName)}`), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${getToken()}` },
    body: JSON.stringify({ text }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error ?? 'Erro ao salvar comentário');
  }
  return res.json();
}

export async function apiDeleteClientComment(commentId: string): Promise<void> {
  const res = await fetch(apiUrl(`/api/client-comments/${commentId}`), {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${getToken()}` },
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error ?? 'Erro ao excluir comentário');
  }
}

export interface PlatformUser {
  id: string;
  name: string;
  email: string;
}

export async function apiGetUsers(): Promise<PlatformUser[]> {
  const res = await fetch(apiUrl('/api/users'), {
    headers: { Authorization: `Bearer ${getToken()}` },
  });
  if (!res.ok) throw new Error('Erro ao buscar usuários');
  return res.json();
}

// ── Roles (RBAC) ──────────────────────────────────────────────────────────────

import type { Role, ScreenPermission } from '@/types/permissions';
import type { CustomIndicator, CustomIndicatorConfig } from '@/types/customIndicator';
import type { AnalyticsCatalog, QuerySpec, QueryResult, Exploration } from '@/types/analytics';
import type { PresentationTemplate, PresentationTemplatePayload } from '@/types/presentation';
export type { Role, ScreenPermission };

export async function apiGetRoles(): Promise<Role[]> {
  const res = await fetch(apiUrl('/api/roles'), { headers: { Authorization: `Bearer ${getToken()}` } });
  if (!res.ok) throw new Error('Erro ao buscar papéis');
  return res.json();
}

export async function apiCreateRole(data: { name: string; description?: string }): Promise<Role> {
  const res = await fetch(apiUrl('/api/roles'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${getToken()}` },
    body: JSON.stringify(data),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error ?? 'Erro ao criar papel');
  return json;
}

export async function apiUpdateRole(id: string, data: { name: string; description?: string }): Promise<void> {
  const res = await fetch(apiUrl(`/api/roles/${id}`), {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${getToken()}` },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error('Erro ao atualizar papel');
}

export async function apiDeleteRole(id: string): Promise<void> {
  const res = await fetch(apiUrl(`/api/roles/${id}`), {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${getToken()}` },
  });
  if (!res.ok) throw new Error('Erro ao excluir papel');
}

export async function apiSaveRolePermissions(roleId: string, permissions: ScreenPermission[]): Promise<void> {
  const res = await fetch(apiUrl(`/api/roles/${roleId}/permissions`), {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${getToken()}` },
    body: JSON.stringify({ permissions }),
  });
  if (!res.ok) throw new Error('Erro ao salvar permissões');
}

export async function apiAssignUserRole(userId: string, roleId: string | null): Promise<void> {
  const res = await fetch(apiUrl(`/api/admin/users/${userId}/role-assignment`), {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${getToken()}` },
    body: JSON.stringify({ roleId }),
  });
  if (!res.ok) throw new Error('Erro ao atribuir papel');
}

// ── indicadores customizados ────────────────────────────────────────────────

export async function apiGetCustomIndicators(): Promise<CustomIndicator[]> {
  const res = await fetch(apiUrl('/api/custom-indicators'), {
    headers: { Authorization: `Bearer ${getToken()}` },
  });
  if (!res.ok) throw new Error('Erro ao buscar indicadores');
  return res.json();
}

export interface CustomIndicatorPayload {
  name: string;
  icon: string;
  color: string;
  config: CustomIndicatorConfig;
  shared?: boolean;
}

export async function apiCreateCustomIndicator(data: CustomIndicatorPayload): Promise<CustomIndicator> {
  const res = await fetch(apiUrl('/api/custom-indicators'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${getToken()}` },
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error ?? 'Erro ao criar indicador');
  }
  return res.json();
}

export async function apiUpdateCustomIndicator(id: string, data: Partial<CustomIndicatorPayload> & { position?: number }): Promise<CustomIndicator> {
  const res = await fetch(apiUrl(`/api/custom-indicators/${id}`), {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${getToken()}` },
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error ?? 'Erro ao atualizar indicador');
  }
  return res.json();
}

export async function apiDeleteCustomIndicator(id: string): Promise<void> {
  const res = await fetch(apiUrl(`/api/custom-indicators/${id}`), {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${getToken()}` },
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error ?? 'Erro ao excluir indicador');
  }
}

// ── camada analítica (BI) ─────────────────────────────────────────────────────

export async function apiGetAnalyticsCatalog(): Promise<AnalyticsCatalog> {
  const res = await fetch(apiUrl('/api/analytics/catalog'), {
    headers: { Authorization: `Bearer ${getToken()}` },
  });
  if (!res.ok) throw new Error('Erro ao buscar o catálogo analítico');
  return res.json();
}

export async function apiRunAnalyticsQuery(spec: QuerySpec): Promise<QueryResult> {
  const res = await fetch(apiUrl('/api/analytics/query'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${getToken()}` },
    body: JSON.stringify(spec),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error ?? 'Erro ao executar a consulta');
  }
  return res.json();
}

export async function apiGetExplorations(): Promise<Exploration[]> {
  const res = await fetch(apiUrl('/api/analytics/explorations'), {
    headers: { Authorization: `Bearer ${getToken()}` },
  });
  if (!res.ok) throw new Error('Erro ao buscar explorações');
  return res.json();
}

export async function apiCreateExploration(data: { name: string; config: QuerySpec; shared?: boolean }): Promise<Exploration> {
  const res = await fetch(apiUrl('/api/analytics/explorations'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${getToken()}` },
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error ?? 'Erro ao salvar exploração');
  }
  return res.json();
}

export async function apiUpdateExploration(id: string, data: { name?: string; config?: QuerySpec; shared?: boolean }): Promise<Exploration> {
  const res = await fetch(apiUrl(`/api/analytics/explorations/${id}`), {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${getToken()}` },
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error ?? 'Erro ao atualizar exploração');
  }
  return res.json();
}

export async function apiDeleteExploration(id: string): Promise<void> {
  const res = await fetch(apiUrl(`/api/analytics/explorations/${id}`), {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${getToken()}` },
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error ?? 'Erro ao excluir exploração');
  }
}

// ── apresentações (deck web parametrizável) ───────────────────────────────────

export async function apiListPresentations(): Promise<PresentationTemplate[]> {
  const res = await fetch(apiUrl('/api/presentations'), { headers: { Authorization: `Bearer ${getToken()}` } });
  if (!res.ok) throw new Error('Erro ao buscar apresentações');
  return res.json();
}

export async function apiCreatePresentation(data: PresentationTemplatePayload): Promise<PresentationTemplate> {
  const res = await fetch(apiUrl('/api/presentations'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${getToken()}` },
    body: JSON.stringify(data),
  });
  if (!res.ok) { const err = await res.json().catch(() => ({})); throw new Error(err.error ?? 'Erro ao criar apresentação'); }
  return res.json();
}

export async function apiUpdatePresentation(id: string, data: Partial<PresentationTemplatePayload>): Promise<PresentationTemplate> {
  const res = await fetch(apiUrl(`/api/presentations/${id}`), {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${getToken()}` },
    body: JSON.stringify(data),
  });
  if (!res.ok) { const err = await res.json().catch(() => ({})); throw new Error(err.error ?? 'Erro ao atualizar apresentação'); }
  return res.json();
}

export async function apiDeletePresentation(id: string): Promise<void> {
  const res = await fetch(apiUrl(`/api/presentations/${id}`), {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${getToken()}` },
  });
  if (!res.ok) { const err = await res.json().catch(() => ({})); throw new Error(err.error ?? 'Erro ao excluir apresentação'); }
}

