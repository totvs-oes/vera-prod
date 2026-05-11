export const SCREENS = [
  { key: 'home',             label: 'Home' },
  { key: 'pipeline',         label: 'Pipeline' },
  { key: 'reunioes',         label: 'Reuniões' },
  { key: 'calculadora',      label: 'Calculadora de Viabilidade' },
  { key: 'painel_executivo', label: 'Painel Executivo' },
  { key: 'business_case',    label: 'Business Case' },
  { key: 'propostas',        label: 'Propostas' },
  { key: 'clientes',         label: 'Clientes' },
] as const;

export type ScreenKey = typeof SCREENS[number]['key'];

export interface ScreenPermission {
  screen: string;
  canRead: boolean;
  canWrite: boolean;
  canEdit: boolean;
  canDelete: boolean;
}

export interface Role {
  id: string;
  name: string;
  description: string;
  permissions: ScreenPermission[];
}
