import AppLayout from '@/components/AppLayout';
import {
  Accordion, AccordionContent, AccordionItem, AccordionTrigger,
} from '@/components/ui/accordion';
import { Badge } from '@/components/ui/badge';
import {
  Kanban, LayoutDashboard, CalendarDays, Building2,
  Briefcase, FileOutput, HelpCircle, Search,
} from 'lucide-react';
import { useState, useMemo } from 'react';

interface FaqItem {
  q: string;
  a: string;
}

interface FaqCategory {
  id: string;
  label: string;
  icon: React.ElementType;
  color: string;
  items: FaqItem[];
}

const FAQ: FaqCategory[] = [
  {
    id: 'pipeline',
    label: 'Pipeline',
    icon: Kanban,
    color: 'bg-indigo-500/10 text-indigo-600 border-indigo-200',
    items: [
      {
        q: 'Como adiciono um novo card no Pipeline?',
        a: 'Clique no botão "+" no topo de qualquer coluna do Kanban ou use o botão "Novo Card" no cabeçalho da página. Preencha os campos obrigatórios (Cliente e Responsável) e salve.',
      },
      {
        q: 'Como movo um card entre colunas?',
        a: 'Arraste e solte o card diretamente para a coluna desejada. Você também pode abrir o card e alterar a coluna pelo campo "Coluna" no formulário de edição.',
      },
      {
        q: 'O que significa o card estar "Bloqueado"?',
        a: 'Um card bloqueado indica que há um impedimento que está pausando o avanço daquela oportunidade. Ao bloquear, é necessário informar o motivo. O card fica visualmente marcado com um ícone de cadeado.',
      },
      {
        q: 'Como exporto o Pipeline para Excel?',
        a: 'Clique no botão "Exportar" no cabeçalho da página de Pipeline. O arquivo gerado contém três abas: Pipeline (todos os cards), Especificações Funcionais e Contatos dos clientes.',
      },
      {
        q: 'O que é o Score Total?',
        a: 'O Score Total é calculado com base em três critérios: Potencial Financeiro, Probabilidade de Conversão e Urgência. Cada critério é pontuado de 1 a 5, e o score final é a média ponderada exibida em percentual.',
      },
      {
        q: 'Como funciona o filtro por temperatura?',
        a: '"Quente" são oportunidades com alta chance de fechamento em breve. "Morno" são oportunidades em andamento. "Frio" são oportunidades com menor engajamento ou prazo mais longo.',
      },
    ],
  },
  {
    id: 'calculadora',
    label: 'Calculadora de Viabilidade',
    icon: LayoutDashboard,
    color: 'bg-violet-500/10 text-violet-600 border-violet-200',
    items: [
      {
        q: 'O que é a Calculadora de Viabilidade?',
        a: 'É uma ferramenta para estimar o retorno financeiro de uma automação. Você informa dados como horas economizadas, custo da mão de obra e investimento esperado, e a calculadora projeta o ROI e o payback do projeto.',
      },
      {
        q: 'Como salvo um cálculo para consultar depois?',
        a: 'Após preencher os campos e calcular, clique em "Salvar". O cálculo ficará disponível na aba "Salvos" e pode ser acessado a qualquer momento.',
      },
      {
        q: 'Posso editar um cálculo salvo?',
        a: 'Sim. Na aba "Salvos", clique no ícone de edição ao lado do cálculo desejado. As permissões de edição e exclusão dependem do seu perfil de acesso.',
      },
    ],
  },
  {
    id: 'reunioes',
    label: 'Reuniões',
    icon: CalendarDays,
    color: 'bg-emerald-500/10 text-emerald-600 border-emerald-200',
    items: [
      {
        q: 'Como registro uma reunião?',
        a: 'As reuniões são registradas pelo campo "Data da Próxima Reunião" dentro do card do Pipeline. Ao salvar, a reunião aparece automaticamente na página de Reuniões.',
      },
      {
        q: 'Como visualizo reuniões por semana ou mês?',
        a: 'Na página de Reuniões, use os botões de visualização no topo para alternar entre Mensal e Semanal. Clique em um evento para ver os detalhes da oportunidade.',
      },
    ],
  },
  {
    id: 'painel',
    label: 'Painel Executivo',
    icon: Building2,
    color: 'bg-sky-500/10 text-sky-600 border-sky-200',
    items: [
      {
        q: 'O que é o Painel Executivo?',
        a: 'É uma visão consolidada por cliente, mostrando todas as automações relacionadas, status, responsáveis e métricas de resultado. Ideal para apresentações e acompanhamento gerencial.',
      },
      {
        q: 'Como filtro por cliente no Painel Executivo?',
        a: 'Use o campo de busca ou o seletor de cliente no topo da página. Você pode buscar pelo nome da empresa ou nome fantasia.',
      },
    ],
  },
  {
    id: 'business_case',
    label: 'Business Case',
    icon: Briefcase,
    color: 'bg-amber-500/10 text-amber-600 border-amber-200',
    items: [
      {
        q: 'O que é o Business Case?',
        a: 'É um documento estruturado que consolida as informações de viabilidade, especificações e retorno esperado de uma automação para apresentação ao cliente ou à liderança.',
      },
      {
        q: 'Como gero um Business Case?',
        a: 'Selecione o cliente e a automação desejada na página de Business Case, revise as informações pré-preenchidas e exporte em PDF ou compartilhe o link.',
      },
    ],
  },
  {
    id: 'propostas',
    label: 'Propostas',
    icon: FileOutput,
    color: 'bg-rose-500/10 text-rose-600 border-rose-200',
    items: [
      {
        q: 'Como crio uma nova proposta?',
        a: 'Na página de Propostas, clique em "Nova Proposta", selecione o cliente e preencha as informações de escopo, valor e prazo. A proposta pode ser salva como rascunho ou enviada.',
      },
      {
        q: 'Posso vincular uma proposta a um card do Pipeline?',
        a: 'Sim. Ao criar ou editar uma proposta, você pode associá-la a um card existente no Pipeline para manter o histórico centralizado.',
      },
    ],
  },
  {
    id: 'geral',
    label: 'Geral',
    icon: HelpCircle,
    color: 'bg-gray-500/10 text-gray-600 border-gray-200',
    items: [
      {
        q: 'Como altero minha senha?',
        a: 'Clique no seu nome/avatar no rodapé da barra lateral e selecione "Alterar Senha". Você precisará informar a senha atual e a nova senha.',
      },
      {
        q: 'Não consigo acessar uma funcionalidade, o que faço?',
        a: 'O acesso a cada módulo é controlado pelo administrador do sistema. Entre em contato com o admin para solicitar a permissão necessária.',
      },
      {
        q: 'Os dados são salvos em tempo real?',
        a: 'Sim. Todas as alterações feitas nos cards, cálculos e registros são salvas automaticamente ao confirmar a edição. Não há necessidade de um botão global de "Salvar".',
      },
    ],
  },
];

export default function Ajuda() {
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    if (!q) return FAQ;
    return FAQ.map(cat => ({
      ...cat,
      items: cat.items.filter(
        item => item.q.toLowerCase().includes(q) || item.a.toLowerCase().includes(q)
      ),
    })).filter(cat => cat.items.length > 0);
  }, [search]);

  const totalItems = FAQ.reduce((acc, c) => acc + c.items.length, 0);

  return (
    <AppLayout>
      <div className="max-w-3xl mx-auto px-4 py-8 space-y-8">
        {/* Header */}
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight">Central de Ajuda</h1>
          <p className="text-muted-foreground text-sm">
            {totalItems} perguntas frequentes sobre as funcionalidades do sistema.
          </p>
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input
            type="text"
            placeholder="Buscar pergunta..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2.5 text-sm border rounded-lg bg-background focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </div>

        {/* Categories */}
        {filtered.length === 0 ? (
          <p className="text-center text-muted-foreground text-sm py-12">
            Nenhuma pergunta encontrada para "<strong>{search}</strong>".
          </p>
        ) : (
          <div className="space-y-6">
            {filtered.map(cat => {
              const Icon = cat.icon;
              return (
                <div key={cat.id} className="rounded-xl border bg-card shadow-sm overflow-hidden">
                  {/* Category header */}
                  <div className="flex items-center gap-3 px-5 py-4 border-b bg-muted/30">
                    <span className={`inline-flex items-center justify-center w-8 h-8 rounded-lg border ${cat.color}`}>
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="font-semibold text-sm">{cat.label}</span>
                    <Badge variant="secondary" className="ml-auto text-xs">
                      {cat.items.length}
                    </Badge>
                  </div>

                  {/* Questions */}
                  <Accordion type="multiple" className="divide-y">
                    {cat.items.map((item, idx) => (
                      <AccordionItem key={idx} value={`${cat.id}-${idx}`} className="border-0">
                        <AccordionTrigger className="px-5 py-3.5 text-sm font-medium text-left hover:no-underline hover:bg-muted/40 transition-colors">
                          {item.q}
                        </AccordionTrigger>
                        <AccordionContent className="px-5 pb-4 text-sm text-muted-foreground leading-relaxed">
                          {item.a}
                        </AccordionContent>
                      </AccordionItem>
                    ))}
                  </Accordion>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
