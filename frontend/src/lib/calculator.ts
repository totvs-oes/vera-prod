export interface CalculatorInputs {
  productType: string;
  screens: number;
  integrations: number;
  hasAuth: boolean;
  dbComplexity: string;
  designComplexity: string;
  users: number;
  dataVolume: string;
  hasTesting: boolean;
}

export interface HoursBreakdown {
  frontend: number;
  backend: number;
  database: number;
  integrations: number;
  auth: number;
  testing: number;
  infrastructure: number;
  design: number;
  total: number;
}

const PRODUCT_TYPE_MULTIPLIER: Record<string, number> = {
  landing: 0.5,
  webapp: 1,
  ecommerce: 1.4,
  saas: 1.6,
  mobile: 1.3,
};

const DB_COMPLEXITY_HOURS: Record<string, number> = {
  none: 0,
  simple: 16,
  medium: 40,
  complex: 80,
};

const DESIGN_COMPLEXITY_HOURS: Record<string, number> = {
  basic: 8,
  moderate: 24,
  custom: 48,
  premium: 80,
};

const DATA_VOLUME_MULTIPLIER: Record<string, number> = {
  small: 1,
  medium: 1.2,
  large: 1.5,
  massive: 2,
};

export function calculateHours(inputs: CalculatorInputs): HoursBreakdown {
  const typeMultiplier = PRODUCT_TYPE_MULTIPLIER[inputs.productType] ?? 1;
  const volumeMultiplier = DATA_VOLUME_MULTIPLIER[inputs.dataVolume] ?? 1;

  const frontend = Math.round(inputs.screens * 8 * typeMultiplier);
  const backend = Math.round(inputs.screens * 4 * typeMultiplier * volumeMultiplier);
  const database = Math.round((DB_COMPLEXITY_HOURS[inputs.dbComplexity] ?? 0) * volumeMultiplier);
  const integrations = inputs.integrations * 16;
  const auth = inputs.hasAuth ? 24 : 0;
  const design = DESIGN_COMPLEXITY_HOURS[inputs.designComplexity] ?? 24;
  const infrastructure = Math.round(
    (inputs.users > 10000 ? 40 : inputs.users > 1000 ? 24 : 8) * volumeMultiplier
  );
  const subtotal = frontend + backend + database + integrations + auth + design + infrastructure;
  const testing = inputs.hasTesting ? Math.round(subtotal * 0.25) : 0;
  const total = subtotal + testing;

  return { frontend, backend, database, integrations, auth, testing, infrastructure, design, total };
}

export const PRODUCT_TYPES = [
  { value: "landing", label: "Landing Page" },
  { value: "webapp", label: "Web App" },
  { value: "ecommerce", label: "E-commerce" },
  { value: "saas", label: "SaaS" },
  { value: "mobile", label: "App Mobile" },
];

export const DB_OPTIONS = [
  { value: "none", label: "Nenhum" },
  { value: "simple", label: "Simples (CRUD básico)" },
  { value: "medium", label: "Médio (relações, queries)" },
  { value: "complex", label: "Complexo (analytics, search)" },
];

export const DESIGN_OPTIONS = [
  { value: "basic", label: "Básico (template)" },
  { value: "moderate", label: "Moderado (customizado)" },
  { value: "custom", label: "Personalizado (UI única)" },
  { value: "premium", label: "Premium (motion/micro)" },
];

export const VOLUME_OPTIONS = [
  { value: "small", label: "< 1GB" },
  { value: "medium", label: "1-10GB" },
  { value: "large", label: "10-100GB" },
  { value: "massive", label: "> 100GB" },
];
