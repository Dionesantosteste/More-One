import { TemplateBundle } from '../types';

/** Prazo em YYYY-MM-DD a N dias a partir de hoje */
function prazoEmDias(dias: number): string {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + dias);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export const TEMPLATE_BUNDLES: TemplateBundle[] = [
  {
    id: 'tpl_saude_01',
    title: 'Vida Saudável',
    category: 'saúde',
    description: 'Transforme seu corpo e energia em 21 dias.',
    iconName: 'fitness',
    color: '#03DAC6',
    premium: false,
    challengeLabel: 'Desafio 21 Dias de Disciplina',
    habits: [
      { name: 'Beber 2L de água', identity: 'Eu sou hidratado', frequency: 'diario' },
      { name: 'Caminhar 20 min', identity: 'Eu sou ativo', frequency: 'diario' },
      { name: 'Dormir antes das 23h', identity: 'Eu descanso bem', frequency: 'diario' },
    ],
    metas: [
      {
        nome: 'Perder peso',
        tipo: 'quantitativa',
        unidade: 'kg',
        alvo: 3,
        progresso: 0,
        prazo: prazoEmDias(90),
      },
    ],
  },
  {
    id: 'tpl_leitura_01',
    title: 'Leitor Voraz',
    category: 'leitura',
    description: 'Crie o hábito da leitura e termine livros esquecidos.',
    iconName: 'book',
    color: '#BB86FC',
    premium: false,
    chipLabel: 'Ler',
    challengeLabel: '30 Dias de Leitura',
    habits: [
      { name: 'Ler 10 páginas', identity: 'Eu sou um leitor assíduo', frequency: 'diario' },
    ],
    metas: [
      {
        nome: 'Minha Biblioteca 2026',
        tipo: 'quantitativa',
        unidade: 'livros',
        alvo: 12,
        progresso: 0,
        prazo: prazoEmDias(365),
      },
    ],
    todos: [{ text: 'Separar o livro atual' }],
  },
  {
    id: 'tpl_espirito_01',
    title: 'Paz Interior',
    category: 'espiritualidade',
    description: 'Desconecte-se do caos e conecte-se com você mesmo.',
    iconName: 'leaf',
    color: '#CF6679',
    premium: false,
    challengeLabel: '21 Dias de Oração',
    habits: [
      { name: 'Oração Diária', identity: 'Eu cultivo minha fé', frequency: 'diario' },
      { name: 'Ler 1 cap da Bíblia', identity: 'Eu busco sabedoria', frequency: 'diario' },
    ],
    metas: [],
  },
  {
    id: 'tpl_prod_01',
    title: 'Foco Extremo',
    category: 'produtividade',
    description: 'Pare de procrastinar e execute como os mestres.',
    iconName: 'rocket',
    color: '#FFB74D',
    premium: false,
    chipLabel: 'Foco',
    habits: [
      { name: 'Planejar o dia', identity: 'Eu domino meu tempo', frequency: 'seg-sex' },
      { name: 'Revisar Metas', identity: 'Eu tenho clareza', frequency: 'seg-sex' },
    ],
    metas: [
      {
        nome: 'Concluir Projetos Chave',
        tipo: 'quantitativa',
        unidade: 'projetos',
        alvo: 3,
        progresso: 0,
        prazo: prazoEmDias(180),
      },
    ],
    todos: [{ text: 'Limpar a mesa por 5 min' }],
  },
  {
    id: 'tpl_correr_01',
    title: 'Começar a Correr',
    category: 'saúde',
    description: 'Plano suave de 21 dias para criar o hábito de correr.',
    iconName: 'walk',
    color: '#4CAF50',
    premium: false,
    chipLabel: 'Correr',
    challengeLabel: '21 Dias Correndo',
    habits: [
      { name: 'Correr 10 min', identity: 'Eu sou um corredor consistente', frequency: 'diario' },
    ],
    metas: [
      {
        nome: 'Correr todos os dias',
        tipo: 'habito-diario',
        duracao: 21,
        diasCompletos: 0,
        prazo: prazoEmDias(21),
        objetivo: 'Criar o hábito com passos pequenos',
      },
    ],
    todos: [
      { text: 'Separar o tênis na noite anterior' },
      { text: 'Escolher um horário fixo' },
      { text: 'Definir uma rota curta' },
    ],
  },
  {
    id: 'tpl_agua_01',
    title: 'Hidratação',
    category: 'saúde',
    description: 'Beba água todos os dias e acompanhe o volume.',
    iconName: 'water',
    color: '#29B6F6',
    premium: false,
    chipLabel: 'Água',
    habits: [
      { name: 'Beber água', identity: 'Eu cuido do meu corpo', frequency: 'diario' },
    ],
    metas: [
      {
        nome: 'Beber 2L por dia',
        tipo: 'quantitativa',
        unidade: 'ml',
        alvo: 60000,
        alvoDiario: 2000,
        incrementoPorClique: 250,
        progresso: 0,
        prazo: prazoEmDias(30),
      },
    ],
    todos: [{ text: 'Separar uma garrafa para o dia' }],
  },
  {
    id: 'tpl_meditar_01',
    title: 'Meditação Leve',
    category: 'bem-estar',
    description: 'Comece com 5 minutos por dia durante 14 dias.',
    iconName: 'moon',
    color: '#7C4DFF',
    premium: false,
    chipLabel: 'Meditar',
    habits: [
      { name: 'Meditar 5 min', identity: 'Eu cultivo presença', frequency: 'diario' },
    ],
    metas: [
      {
        nome: 'Meditar 14 dias',
        tipo: 'habito-diario',
        duracao: 14,
        diasCompletos: 0,
        prazo: prazoEmDias(14),
      },
    ],
    todos: [
      { text: 'Escolher um lugar calmo' },
      { text: 'Definir horário (manhã ou noite)' },
    ],
  },
  {
    id: 'tpl_academia_01',
    title: 'Academia',
    category: 'saúde',
    description: 'Treinos em dias fixos para criar consistência.',
    iconName: 'barbell',
    color: '#FF7043',
    premium: false,
    chipLabel: 'Academia',
    habits: [
      { name: 'Treinar', identity: 'Eu sou disciplinado', frequency: 'dias-totais', goal: 12, goalType: 'days' },
    ],
    metas: [
      {
        nome: 'Treinar 3x na semana',
        tipo: 'dias-especificos',
        dias: [1, 3, 5],
        duracao: 12,
        diasCompletos: 0,
        prazo: prazoEmDias(42),
      },
    ],
    todos: [
      { text: 'Separar a roupa de treino' },
      { text: 'Agendar os 3 dias na agenda' },
    ],
  },
  {
    id: 'tpl_estudar_01',
    title: 'Estudar Todo Dia',
    category: 'estudo',
    description: 'Bloco curto de foco diário para avançar nos estudos.',
    iconName: 'school',
    color: '#26A69A',
    premium: false,
    chipLabel: 'Estudar',
    habits: [
      { name: 'Estudar 25 min', identity: 'Eu aprendo todos os dias', frequency: 'diario' },
    ],
    metas: [
      {
        nome: '21 dias de estudo',
        tipo: 'habito-diario',
        duracao: 21,
        diasCompletos: 0,
        prazo: prazoEmDias(21),
      },
    ],
    todos: [
      { text: 'Separar o material de hoje' },
      { text: 'Desligar notificações por 25 min' },
    ],
  },
  {
    id: 'tpl_economia_01',
    title: 'Economizar',
    category: 'finanças',
    description: 'Meta de poupança com check-ins semanais.',
    iconName: 'wallet',
    color: '#66BB6A',
    premium: false,
    chipLabel: 'Economizar',
    habits: [
      { name: 'Revisar gastos do dia', identity: 'Eu cuido do meu dinheiro', frequency: 'diario' },
    ],
    metas: [
      {
        nome: 'Guardar R$ 500',
        tipo: 'quantitativa',
        unidade: 'R$',
        alvo: 500,
        incrementoPorClique: 50,
        progresso: 0,
        prazo: prazoEmDias(90),
      },
      {
        nome: 'Revisão semanal de finanças',
        tipo: 'persistente',
        repeticao: 'semanal',
        diaSemana: 0,
        persisteAteCompletar: false,
        prazo: prazoEmDias(365),
      },
    ],
    todos: [{ text: 'Abrir/conferir a conta de poupança' }],
  },
];

/** Bundles com chipLabel — usados no “Começar rápido” */
export function getQuickPlanBundles(): TemplateBundle[] {
  return TEMPLATE_BUNDLES.filter((b) => !!b.chipLabel);
}

/** Sugestões que só preenchem o input de tarefa (não gravam sozinhas) */
export const TODO_SUGGESTION_CHIPS: string[] = [
  'Separar tênis',
  'Definir horário',
  'Comprar garrafa',
  'Separar livro',
  'Limpar mesa 5 min',
  'Preparar roupa de treino',
];
