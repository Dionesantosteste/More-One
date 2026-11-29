/**
 * Catálogo MVP de Jornadas (~10).
 * Dias longos (21/30) usam prompts rotativos quando o seed não lista o dia.
 */

import type { Journey, JourneyDayTemplate } from '../../types/journey';
import { BIBLE_365_DAYS, buildBible365Days } from './bible365';

function daysFromPrompts(
  prompts: Array<{ title: string; prompt: string; verseOrQuote?: string }>,
): JourneyDayTemplate[] {
  return prompts.map((p, i) => ({
    day: i + 1,
    title: p.title,
    prompt: p.prompt,
    verseOrQuote: p.verseOrQuote,
  }));
}

/** Gera N dias com o mesmo prompt base (programas longos no MVP). */
function repeatDay(durationDays: number, title: string, prompt: string): JourneyDayTemplate[] {
  return Array.from({ length: durationDays }, (_, i) => ({
    day: i + 1,
    title: `${title} · dia ${i + 1}`,
    prompt,
  }));
}

export const JOURNEY_CATALOG: Journey[] = [
  {
    id: 'gratidao-7',
    slug: '7-dias-de-gratidao',
    title: '7 Dias de Gratidão',
    tagline: 'Reconhecer o que já é bom.',
    category: 'mind',
    difficulty: 1,
    durationDays: 7,
    objective: 'Desenvolver o hábito de reconhecer coisas boas.',
    rules: ['Faça a prática diariamente', 'Um registro honesto vale mais que uma lista longa'],
    habits: [{ title: 'Registrar gratidão', kind: 'reflection' }],
    days: daysFromPrompts([
      { title: 'Três coisas boas', prompt: 'Liste 3 coisas boas que aconteceram hoje.' },
      { title: 'Agradecer alguém', prompt: 'Agradeça alguém — mensagem, voz ou presencial.' },
      { title: 'O simples', prompt: 'Registre algo simples que normalmente passa despercebido.' },
      { title: 'Aprendizado', prompt: 'Escreva sobre uma dificuldade que trouxe aprendizado.' },
      { title: 'Pessoas', prompt: 'Liste 3 pessoas importantes e por quê.' },
      { title: 'Memória', prompt: 'Relembre um momento feliz e descreva-o em 3 frases.' },
      { title: 'Carta para você', prompt: 'Escreva uma carta de gratidão para você mesmo.' },
    ]),
    shareCopy: {
      startedHook: 'Comecei 7 dias de gratidão. Vem comigo?',
      progressHook: 'Dias escolhendo ver o que já é bom.',
      completedHook: '7 dias de gratidão concluídos.',
    },
    theme: { accentKey: 'mind', iconKey: 'heart-outline' },
    active: true,
    featuredOrder: 1,
  },
  {
    id: 'procrastinar-7',
    slug: '7-dias-sem-procrastinar',
    title: '7 Dias Sem Procrastinar',
    tagline: 'Agir antes de sentir vontade.',
    category: 'mind',
    difficulty: 1,
    durationDays: 7,
    objective: 'Começar a agir antes de sentir vontade.',
    rules: ['Escolha uma tarefa importante por dia e conclua', 'Pequeno e feito > grande e adiado'],
    habits: [{ title: 'Uma prioridade do dia', kind: 'boolean' }],
    days: daysFromPrompts([
      { title: 'A adiada', prompt: 'Escolha uma tarefa que você está adiando e execute hoje.' },
      { title: 'A chata', prompt: 'Faça a tarefa que você menos quer fazer — só ela.' },
      { title: '5 minutos', prompt: 'Comece algo grande com só 5 minutos. Depois decida se continua.' },
      { title: 'Antes do celular', prompt: 'Conclua a prioridade do dia antes de abrir redes.' },
      { title: 'Pedido externo', prompt: 'Entregue algo que alguém está esperando de você.' },
      { title: 'Casa ou admin', prompt: 'Resolva uma pendência doméstica ou administrativa.' },
      { title: 'Fechar o ciclo', prompt: 'Termine algo que está 80% pronto há tempo.' },
    ]),
    shareCopy: {
      startedHook: '7 dias sem procrastinar. Quem vem?',
      progressHook: 'dias escolhendo fazer em vez de adiar.',
      completedHook: '7 dias sem procrastinar — concluído.',
    },
    theme: { accentKey: 'mind', iconKey: 'flash-outline' },
    active: true,
    featuredOrder: 2,
  },
  {
    id: 'com-deus-7',
    slug: '7-dias-com-deus',
    title: '7 Dias com Deus',
    tagline: 'Uma conexão diária simples.',
    category: 'faith',
    difficulty: 1,
    durationDays: 7,
    objective: 'Criar uma rotina diária de conexão com Deus.',
    rules: ['Leitura + oração todos os dias', 'Sem pressão por perfeição — presença importa'],
    habits: [
      { title: 'Leitura bíblica', kind: 'boolean' },
      { title: 'Oração', kind: 'duration', dailyTarget: 5, unit: 'min' },
    ],
    days: daysFromPrompts([
      {
        title: 'Salmo 1',
        prompt: 'Leia o Salmo 1 e ore a partir do que tocou você.',
        verseOrQuote: 'Salmo 1',
      },
      {
        title: 'Salmo 23',
        prompt: 'Leia o Salmo 23. Onde você precisa de pastoreio hoje?',
        verseOrQuote: 'Salmo 23',
      },
      {
        title: 'Salmo 27',
        prompt: 'Leia o Salmo 27. Nomeie um medo e entregue em oração.',
        verseOrQuote: 'Salmo 27',
      },
      {
        title: 'Salmo 46',
        prompt: 'Leia o Salmo 46. Fique 1 minuto em silêncio depois.',
        verseOrQuote: 'Salmo 46',
      },
      {
        title: 'Salmo 91',
        prompt: 'Leia o Salmo 91. Ore por proteção sobre alguém.',
        verseOrQuote: 'Salmo 91',
      },
      {
        title: 'Salmo 121',
        prompt: 'Leia o Salmo 121. De onde vem o seu socorro hoje?',
        verseOrQuote: 'Salmo 121',
      },
      {
        title: 'Salmo 139',
        prompt: 'Leia o Salmo 139. Agradeça por ser conhecido por Deus.',
        verseOrQuote: 'Salmo 139',
      },
    ]),
    shareCopy: {
      startedHook: 'Comecei 7 dias com Deus. Vem comigo?',
      progressHook: 'dias buscando estar mais perto de Deus.',
      completedHook: '7 dias com Deus concluídos.',
    },
    theme: { accentKey: 'faith', iconKey: 'book-outline' },
    active: true,
    featuredOrder: 3,
  },
  {
    id: 'oracao-21',
    slug: '21-dias-de-oracao',
    title: '21 Dias de Oração',
    tagline: 'Dez minutos. Todo dia.',
    category: 'faith',
    difficulty: 2,
    durationDays: 21,
    objective: 'Desenvolver uma rotina consistente de oração.',
    rules: ['10 minutos de oração por dia', 'Um tema por dia — família, saúde, decisões…'],
    habits: [{ title: 'Oração 10 min', kind: 'duration', dailyTarget: 10, unit: 'min' }],
    days: repeatDay(
      21,
      'Oração',
      'Ore 10 minutos. Escolha um tema: família, saúde, trabalho, decisões, medo, futuro, gratidão ou perdão.',
    ),
    shareCopy: {
      startedHook: '21 dias de oração. Quem vem comigo?',
      progressHook: 'dias de oração consistente.',
      completedHook: '21 dias de oração concluídos.',
    },
    theme: { accentKey: 'faith', iconKey: 'leaf-outline' },
    active: true,
    featuredOrder: 4,
  },
  {
    id: 'biblia-365',
    slug: 'biblia-em-1-ano',
    title: 'Bíblia em 1 Ano',
    tagline: 'Toda a Escritura, um dia de cada vez.',
    category: 'faith',
    difficulty: 3,
    durationDays: BIBLE_365_DAYS,
    objective: 'Ler a Bíblia completa em 365 dias (~3–4 capítulos por dia).',
    rules: [
      'Leia a porção do dia (ordem canônica, 66 livros)',
      'Se atrasar, retome no dia atual — não precisa “zerar”',
      'Anote um verso ou ideia quando puder',
    ],
    habits: [{ title: 'Leitura bíblica do dia', kind: 'boolean' }],
    days: buildBible365Days(),
    shareCopy: {
      startedHook: 'Comecei a ler a Bíblia em 1 ano. Vem comigo?',
      progressHook: 'dias lendo a Bíblia, um capítulo de cada vez.',
      completedHook: 'Li a Bíblia em 1 ano. Glória a Deus.',
    },
    theme: { accentKey: 'faith', iconKey: 'book-outline' },
    active: true,
    featuredOrder: 5,
  },
  {
    id: 'procrastinar-21',
    slug: '21-dias-sem-procrastinacao',
    title: '21 Dias Sem Procrastinação',
    tagline: 'Uma prioridade. Um bloco de foco.',
    category: 'mind',
    difficulty: 2,
    durationDays: 21,
    objective: 'Criar uma rotina de execução.',
    rules: ['Defina 1 prioridade', 'Resolva diariamente uma tarefa que você está evitando'],
    habits: [
      { title: 'Prioridade do dia', kind: 'boolean' },
      { title: 'Bloco de foco', kind: 'duration', dailyTarget: 25, unit: 'min' },
    ],
    days: repeatDay(
      21,
      'Execução',
      'Escolha UMA coisa que você está adiando e faça hoje. Depois registre como se sentiu.',
    ),
    shareCopy: {
      startedHook: '21 dias sem procrastinar. Vem?',
      progressHook: 'dias escolhendo fazer em vez de adiar.',
      completedHook: '21 dias sem procrastinação — concluído.',
    },
    theme: { accentKey: 'mind', iconKey: 'flash-outline' },
    active: true,
  },
  {
    id: 'detox-21',
    slug: '21-dias-de-detox-digital',
    title: '21 Dias de Detox Digital',
    tagline: 'Menos tela, mais presença.',
    category: 'mind',
    difficulty: 2,
    durationDays: 21,
    objective: 'Reduzir o uso impulsivo do celular.',
    rules: [
      'Sem redes após as 21h (ou janela que você definir)',
      'Check-in diário honesto',
      'Um momento sem tela de manhã',
    ],
    habits: [
      { title: 'Manhã sem tela (10 min)', kind: 'boolean' },
      { title: 'Sem redes após 21h', kind: 'boolean' },
    ],
    days: repeatDay(
      21,
      'Detox',
      'Cumpriu a manhã sem tela e o limite noturno? Registre o que você fez no tempo recuperado.',
    ),
    shareCopy: {
      startedHook: '21 dias de detox digital. Quem topa?',
      progressHook: 'dias com menos distração.',
      completedHook: '21 dias de detox digital concluídos.',
    },
    theme: { accentKey: 'mind', iconKey: 'phone-portrait-outline' },
    active: true,
    featuredOrder: 7,
  },
  {
    id: 'casamento-21',
    slug: '21-dias-casamento-melhor',
    title: '21 Dias para um Casamento Melhor',
    tagline: 'Uma atitude de amor por dia.',
    category: 'relationships',
    difficulty: 2,
    durationDays: 21,
    objective: 'Fortalecer a relação com ações concretas.',
    rules: ['Uma ação positiva por dia', 'Sem cobrança pública do parceiro — foque em você'],
    habits: [{ title: 'Atitude de amor', kind: 'boolean' }],
    days: repeatDay(
      21,
      'Cuidar',
      'Faça uma coisa hoje que faça seu parceiro se sentir amado (mensagem, ajuda, tempo, elogio).',
    ),
    shareCopy: {
      startedHook: '21 dias cuidando do nosso relacionamento.',
      progressHook: 'dias escolhendo cuidar da relação.',
      completedHook: '21 dias para um casamento melhor — concluído.',
    },
    theme: { accentKey: 'relationships', iconKey: 'heart-outline' },
    active: true,
  },
  {
    id: 'leitura-30',
    slug: '30-dias-de-leitura',
    title: '30 Dias de Leitura',
    tagline: 'Páginas todo dia.',
    category: 'mind',
    difficulty: 2,
    durationDays: 30,
    objective: 'Criar o hábito de ler com consistência.',
    rules: ['Pelo menos 10 páginas por dia', 'Anote uma ideia aprendida'],
    habits: [{ title: 'Ler 10 páginas', kind: 'quantity', dailyTarget: 10, unit: 'páginas' }],
    days: repeatDay(
      30,
      'Leitura',
      'Leia pelo menos 10 páginas e registre uma ideia que valeu a pena.',
    ),
    shareCopy: {
      startedHook: '30 dias de leitura. Vem comigo?',
      progressHook: 'dias colocando conhecimento na rotina.',
      completedHook: '30 dias de leitura concluídos.',
    },
    theme: { accentKey: 'mind', iconKey: 'library-outline' },
    active: true,
    featuredOrder: 6,
  },
  {
    id: 'economizar-30',
    slug: '30-dias-para-economizar',
    title: '30 Dias para Economizar',
    tagline: 'Escolher gastar melhor.',
    category: 'money',
    difficulty: 2,
    durationDays: 30,
    objective: 'Criar consciência e uma economia diária.',
    rules: ['Registre gastos do dia', 'Encontre uma economia (mesmo pequena)'],
    habits: [
      { title: 'Registrar gastos', kind: 'boolean' },
      { title: 'Uma economia do dia', kind: 'boolean' },
    ],
    days: repeatDay(
      30,
      'Dinheiro',
      'Registre o que gastou hoje e nomeie uma economia (não comprou, cotou melhor, cozinhou…).',
    ),
    shareCopy: {
      startedHook: '30 dias escolhendo gastar melhor.',
      progressHook: 'dias escolhendo gastar melhor.',
      completedHook: '30 dias para economizar — concluído.',
    },
    theme: { accentKey: 'money', iconKey: 'wallet-outline' },
    active: true,
  },
  {
    id: 'disciplina-30',
    slug: '30-dias-de-disciplina',
    title: '30 Dias de Disciplina',
    tagline: 'Corpo, mente e presença.',
    category: 'body',
    difficulty: 2,
    durationDays: 30,
    objective: 'Construir consistência em movimento, leitura e redução de distração.',
    rules: [
      'Movimente-se todos os dias (mesmo 10 min)',
      'Leia um pouco',
      'Reduza uma distração digital',
    ],
    habits: [
      { title: 'Movimento', kind: 'duration', dailyTarget: 20, unit: 'min' },
      { title: 'Leitura', kind: 'quantity', dailyTarget: 5, unit: 'páginas' },
      { title: 'Menos distração', kind: 'boolean' },
    ],
    days: repeatDay(
      30,
      'Disciplina',
      'Cumpriu movimento, leitura e o compromisso digital? Como foi o dia mais difícil?',
    ),
    shareCopy: {
      startedHook: 'Entrei nos 30 dias de disciplina. Quem vem comigo?',
      progressHook: 'dias de disciplina.',
      completedHook: '30 dias de disciplina — eu consegui.',
    },
    theme: { accentKey: 'body', iconKey: 'barbell-outline' },
    active: true,
    featuredOrder: 0,
  },
];

/** Labels de UI — `mind` aparece como Disciplina (código interno permanece mind). */
export const JOURNEY_CATEGORY_LABEL: Record<Journey['category'], string> = {
  faith: 'Fé',
  mind: 'Disciplina',
  body: 'Corpo',
  money: 'Dinheiro',
  relationships: 'Relacionamentos',
  life: 'Vida',
  transformation: 'Transformação',
};

export const JOURNEY_DIFFICULTY_LABEL: Record<Journey['difficulty'], string> = {
  1: 'Fácil',
  2: 'Intermediário',
  3: 'Transformador',
};
