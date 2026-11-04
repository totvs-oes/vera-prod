export const SCREENS = [
  { key: 'home',             label: 'Home',                       readOnly: true  },
  { key: 'pipeline',         label: 'Pipeline',                   readOnly: false },
  { key: 'reunioes',         label: 'Reuniões',                   readOnly: true  },
  { key: 'calculadora',      label: 'Calculadora de Viabilidade', readOnly: false },
  { key: 'painel_executivo', label: 'Painel Executivo',           readOnly: false },
  { key: 'business_case',    label: 'Business Case',              readOnly: false },
  { key: 'propostas',        label: 'Propostas',                  readOnly: true  },
  { key: 'clientes',         label: 'Clientes',                   readOnly: false },
  { key: 'indicadores',      label: 'Meus Indicadores',           readOnly: false },
  { key: 'apresentacoes',    label: 'Apresentações',              readOnly: false },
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
