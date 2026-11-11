import { describe, it, expect } from "vitest";
import { buildAIViabilityPDF } from "./ai-viability-pdf";
import { calculateAI, DEFAULT_AI_INPUTS, AIInputs } from "./ai-calculator";

const inputs: AIInputs = {
  ...DEFAULT_AI_INPUTS,
  cliente: "Cliente Teste",
  nomeAgente: "Agente Teste",
  nivelRaciocinio: "decisorio",
  entradaDados: "digital_estruturado",
  estabilidadeProcesso: "nenhuma",
  estabilidadeSistemas: "nenhuma",
  frequencia: "mensal",
  volumeTransacoes: 1000,
  tempoMedioTransacao: 10,
  qtdColaboradores: 3,
  custoTotalMensal: 30000,
  cargaHorariaDiaria: 8,
  mediaDiasMes: 22,
  percentualDigital: 100,
  custoMedioRPA: 98765.43,
  custoImplantacao: 123456.78,
};

describe("buildAIViabilityPDF", () => {
  it("não inclui Valor Recorrente, Custo de Implantação nem Payback", () => {
    const results = calculateAI(inputs);
    const out = buildAIViabilityPDF(inputs, results).output();

    expect(out).toContain("Cliente Teste");
    expect(out).toContain("Estimativa de Retorno Anual");
    expect(out).not.toContain("98.765,43");
    expect(out).not.toContain("123.456,78");
    expect(out).not.toContain("Payback");
    expect(out).not.toMatch(/Recorrente/i);
    expect(out).not.toMatch(/Implanta/i);
  });

  it("não inclui a Memória de Cálculo", () => {
    const out = buildAIViabilityPDF(inputs, calculateAI(inputs)).output();
    expect(out).not.toContain("Divisor de Frequ");
    expect(out).not.toContain("Score de Viabilidade");
  });
});
