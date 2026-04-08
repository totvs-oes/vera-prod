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
