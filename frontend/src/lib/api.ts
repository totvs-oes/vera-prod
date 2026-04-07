// Em desenvolvimento: usa proxy do Vite (URL relativa)
// Em produção (Vercel): usa VITE_API_URL apontando para o backend
export const apiUrl = (path: string): string =>
  `${import.meta.env.VITE_API_URL ?? ''}${path}`;
