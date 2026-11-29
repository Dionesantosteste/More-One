# Plano — Jornadas One More

Substitui o plano anterior de **Provas estilo Iron Man** (restrição + fail/restart + medalha).

Nova direção (ref. [chat compartilhado](https://chatgpt.com/share/6a77a1d9-b47c-83e9-b24b-419594ce1d71)): o One More vira o lugar onde a pessoa **entra em jornadas de transformação** — biblioteca de programas com começo, meio e fim, tarefas do dia, e compartilhamento social nativo.

**Slogan de produto:** *“Eu não quero só criar hábitos. Quero mudar algo na minha vida nos próximos X dias.”*

---

## 1. Mudança de conceito

| Antes (Provas Iron Man) | Agora (Jornadas) |
|---|---|
| Restrição (“sem X por N dias”) | Transformação (“fazer / construir por N dias”) |
| Fail duro / restart (75 Hard) | Consistência com perdão: *“Não deixe uma falha destruir o progresso”* |
| Medalha como fim | História pública: **ENTREI → MEIO → QUASE LÁ → CONSEGUI** |
| Catálogo pequeno de provas | Biblioteca por categoria + dificuldade |
| Escudo/bloqueador no roadmap cedo | Share orgânico primeiro; escudo só se digital e depois |

**O que permanece útil do plano antigo**

- Domínio separado de `Goal` (programa ≠ meta avulsa)
- Tab **Progresso** como hub
- **Hoje** como execução do dia
- Reuso de `share.tsx` / stories
- Feature flag + schema v2 top-level
- Programas compostos ainda podem *orquestrar* Habits/Goals

**O que sai do centro**

- Medalha Iron Man como herói do MVP
- `failMode: restart` como padrão
- Escudo de app na fase inicial
- Foco em porn/açúcar como catálogo principal

---

## 2. Visão de produto

O One More deixa de ser só tracker de metas/hábitos e passa a ser:

> **Sistema operacional pessoal de evolução** — a pessoa escolhe uma jornada, cumpre o dia, vê progresso e compartilha a evolução.

### Camadas

1. **Biblioteca de Jornadas** — catálogo curado (não lista infinita na home)
2. **Execução diária** — hábitos recorrentes + tarefa do dia (conteúdo que muda)
3. **Progresso com graça** — streak/calendário; falha não zera a jornada
4. **Share nativo** — 6 tipos de card (aquisição orgânica)
5. **Pós-jornada** — hábito construído pode continuar como sistema permanente

### Níveis de dificuldade (vitrine)

| Nível | Papel | Exemplos |
|---|---|---|
| **1 · Fácil** | Primeiras vitórias (7 dias) | Gratidão, Sem procrastinar, 7 Dias com Deus |
| **2 · Intermediário** | 14–30 dias, mais hábitos | Detox digital, Oração 21d, Economizar |
| **3 · Transformador** | 40–75+ dias / multi-pilar | Propósito 40d, 75 Dias de Evolução, E MORE 75 |

Não colocar os 50 programas na home de uma vez. Começar com **8–12** bem feitos.

---

## 3. Encaixe no app atual

### Tabs

| Tab | Papel |
|---|---|
| **Hoje** | Dia da jornada ativa: hábitos + tarefa do dia + CTA share pós-check-in |
| **Metas** | Metas avulsas (v2) — continua existindo |
| **Progresso** | Hub: jornada ativa + biblioteca (“Em alta”, categorias) |
| **Perfil** | Jornadas concluídas, conquistas leves, identidade |

### Relação com o domínio v2

```
Program (jornada do catálogo)
  └── ProgramRun (inscrição do usuário)
        ├── Habits / Goals ligados (pilares recorrentes)
        ├── DayPlan[dayIndex] → Task do dia (conteúdo)
        └── ShareEvents (ENTREI, 25%, 50%, …)
```

Ao **iniciar** uma jornada, o app pode criar Goals/Systems/Habits necessários (já temos `checkIn`, `HabitLog`, tasks).  
A **tarefa do dia** encaixa bem em `Task` com `date` + texto do seed, ou em coleção `programDayLogs`.

**Regra MVP:** 1 jornada ativa por vez (clareza).

---

## 4. Modelo de dados (rascunho)

```ts
type ProgramCategory =
  | 'featured'
  | 'faith'
  | 'mind'
  | 'body'
  | 'money'
  | 'relationships'
  | 'life'
  | 'transformation';

type ProgramDifficulty = 1 | 2 | 3;

interface ProgramHabitTemplate {
  title: string;
  kind: 'boolean' | 'quantity' | 'duration' | 'reflection';
  dailyTarget?: number;
  unit?: string;
}

interface ProgramDayTemplate {
  day: number; // 1..durationDays
  title: string;
  prompt: string; // tarefa / reflexão do dia
  verseOrQuote?: string; // fé / motivação
}

interface Program {
  id: string;
  slug: string;
  title: string; // "30 Dias de Disciplina"
  tagline: string;
  category: ProgramCategory;
  difficulty: ProgramDifficulty;
  durationDays: number;
  objective: string;
  rules: string[];
  habits: ProgramHabitTemplate[];
  days: ProgramDayTemplate[]; // pode ser gerado / parcial no MVP
  shareCopy: {
    startedHook: string;
    progressHook: string;
    completedHook: string;
  };
  theme: {
    accentKey: string; // identidade visual por programa
    iconKey: string;
  };
  active: boolean;
  featuredOrder?: number;
}

type ProgramRunStatus = 'active' | 'completed' | 'abandoned';

interface ProgramRun {
  id: string;
  uid: string;
  programId: string;
  status: ProgramRunStatus;
  startedAt: string;
  currentDay: number; // 1..duration (avança com dia completo)
  completedDays: number;
  skippedOrMissedDays: number;
  linkedHabitIds: string[];
  linkedGoalIds: string[];
  // soft fail: não zera; registra e segue
  lastMissedAt?: string;
  completedAt?: string;
  shareUnlocked: Array<
    'started' | 'day_3' | 'day_7' | 'p25' | 'p50' | 'p75' | 'last_7' | 'completed'
  >;
}
```

### Política de falha (anti–75 Hard)

- Dia incompleto → marca miss, **não** reinicia do dia 1
- Progresso = `completedDays / durationDays` (ou calendário de presença)
- Copy: *“Você começou uma jornada. Não deixe uma falha destruir seu progresso.”*
- Opcional depois: “modo Hard” em programas específicos (ex.: E MORE 75)

---

## 5. Biblioteca inicial (não shipar 50 de uma vez)

### MVP vitrine (sugestão ~10)

| Programa | Dias | Categoria | Diff |
|---|---|---|---|
| 7 Dias de Gratidão | 7 | mind | 1 |
| 7 Dias Sem Procrastinar | 7 | mind | 1 |
| 7 Dias com Deus | 7 | faith | 1 |
| 21 Dias de Oração | 21 | faith | 2 |
| 21 Dias Sem Procrastinação | 21 | mind | 2 |
| 21 Dias de Detox Digital | 21 | mind | 2 |
| 21 Dias para um Casamento Melhor | 21 | relationships | 2 |
| 30 Dias de Leitura | 30 | mind | 2 |
| 30 Dias para Economizar | 30 | money | 2 |
| 30 Dias de Disciplina | 30 | body | 2 |

### Biblioteca completa (seed futuro — 50 do chat)

**Fácil / entrada:** Gratidão, Sem Procrastinar, Organização, Sem Reclamar, Leitura 7d, Com Deus 7d…  
**Fé:** Oração 21d, Bíblia 30d, Gratidão a Deus, Propósito 40d…  
**Mente:** Foco 30d, Detox Digital, Manhã Poderosa…  
**Corpo:** Movimento 7/21, Disciplina 30d, Sono, Alimentação…  
**Dinheiro:** Organização financeira, Sem compras, Economizar, Sair do vermelho…  
**Relacionamentos:** Amor 7d, Casamento 21d, Família, Sem celular no casal, Gentileza…  
**Vida:** Casa organizada, Minimalismo, Rotina, Destralhe digital…  
**Transformação:** Imparável 30d, 60d, 75d Evolução, 100d, 365d, E MORE 75…

Catalogar em JSON (`constants/programs/*.json` ou Firestore `programs`) com o schema acima.

### UI da biblioteca (Progresso)

- **Em alta** — 4–6 featured
- Categorias: Fé · Mente · Corpo · Dinheiro · Relacionamentos · Vida
- Filtro por duração (7 / 21 / 30+)

---

## 6. Share nativo (prioridade de crescimento)

Cada jornada gera cards automáticos. Eventos:

```
PROGRAM_STARTED → DAY_3 → DAY_7 → 25% → 50% → 75% → LAST_7_DAYS → COMPLETED
```

### 6 tipos de card

| # | Momento | Função | Exemplo de gancho |
|---|---|---|---|
| 1 | **Entrei** | Anúncio + convite | “EU ENTREI NO DESAFIO — Quem vem comigo?” |
| 2 | **Estou no desafio** | Prova social recorrente | “DIA 7/30 — Ainda não desisti” |
| 3 | **Meu progresso** | Stats reais (hábitos ok) | barras por pilar |
| 4 | **Metade** | Marco psicológico | “Cheguei na metade” |
| 5 | **Última semana** | Empurrão social | “Faltam 7 dias” |
| 6 | **Eu consegui** | Conquista + próximo | “30 dias depois, eu consegui” |

### Fluxo no app (pós dia completo)

```
Concluiu o dia
  → “Dia X concluído”
  → “Quer compartilhar sua evolução?”
  → Gerar Story (share.tsx)
  → Instagram / WhatsApp / Salvar
  → Próximo dia
```

Share = **recompensa**, não obrigação. Copy e métricas **por programa** (fé ≠ dinheiro ≠ casamento).  
Identidade visual por jornada + assinatura **One More** no rodapé (“Comece sua evolução”).

Reaproveitar pipeline atual de `share.tsx` / overlays; adicionar templates por `shareUnlocked`.

---

## 7. UX das telas

### Progresso — hub

1. Card da **jornada ativa** (dia X/Y, % , CTA “Continuar”)
2. Seção **Em alta**
3. Grid/lista por categoria
4. (Abaixo) ritmo das metas avulsas — se ainda fizer sentido

### Detalhe da jornada

- Objetivo, duração, dificuldade, regras
- Hábitos que serão criados
- Preview dos primeiros dias / “como funciona”
- CTA **Começar jornada** → libera card “Entrei”

### Hoje (com jornada ativa)

- Bloco **Jornada**: Dia X/Y
- Check-ins dos hábitos do programa
- **Tarefa do dia** (prompt específico D12…)
- Ao completar tudo do dia → celebração leve + offer share

### Conclusão

- Tela “Eu consegui”
- Oferta: **manter hábitos** como sistema permanente (vira Goal/Habit solto)
- Sugerir próxima jornada da mesma categoria

### Perfil

- Jornadas concluídas (coleção)
- Conquistas leves (opcional na fase 3)
- Sem cemitério de badges genéricos no MVP

---

## 8. Fases de implementação

### Fase 0 — Alinhamento (1–2 dias)

- [ ] Adotar nome **Jornadas** (UI) / `program` (código)
- [ ] Confirmar soft-fail como padrão
- [ ] Escolher 8–12 programas do MVP
- [ ] Definir se fé/casamento ficam no mesmo app ou “packs” filtráveis

### Fase 1 — Fundação (4–6 dias)

- [ ] `ENABLE_PROGRAMS` em `featureFlags.ts`
- [ ] Tipos `Program` / `ProgramRun`
- [ ] Seed JSON dos programas MVP (com `days[]` pelo menos nos de 7 dias)
- [ ] Services: list, start, completeDay, missDay, abandon, complete
- [ ] Ao start: criar habits/goals ligados quando necessário

### Fase 2 — Biblioteca + execução (5–8 dias)

- [ ] Hub em `progress.tsx`
- [ ] `app/program/[id].tsx` + `app/program/run/[id].tsx`
- [ ] Card + tarefa do dia na `index` (Hoje)
- [ ] Calendário simples da jornada (dias ok / miss)

### Fase 3 — Share viral (5–7 dias) ← **diferencial**

- [ ] Motor de eventos (`shareUnlocked`)
- [ ] 6 templates de card (começando por Entrei / Progresso / Consegui)
- [ ] Copy por programa (`shareCopy` + overrides)
- [ ] Prompt pós-check-in do dia
- [ ] Deep link / texto “Conheça o One More” no rodapé do story

### Fase 4 — Conteúdo e profundidade (contínuo)

- [ ] Expandir seed (21d / 30d com tarefas dia a dia)
- [ ] Categorias + “Em alta”
- [ ] Pós-jornada: “continuar hábitos”
- [ ] Mais programas da lista de 50

### Fase 5 — Engajamento (só depois do loop share)

- [ ] Sequência / pontos leves (sem virar Habitica)
- [ ] Conquistas por jornada concluída (não XP genérico)
- [ ] Desafios em grupo / convite (opcional)
- [ ] Modo Hard opcional em jornadas específicas
- [ ] Escudo de app só em detox digital (opcional, nativo pesado)

---

## 9. O que *não* fazer no MVP

- Os 50 programas completos com 365 tarefas
- Restart estilo 75 Hard como padrão
- XP / níveis / ranking global
- Bloqueador de app
- Feed social interno
- Misturar jornada com criação genérica do FAB de meta

---

## 10. Métricas

| Métrica | Por quê |
|---|---|
| Start rate (viu biblioteca → iniciou) | Atração do catálogo |
| D1 complete | Fricção do primeiro dia |
| Share rate no “Entrei” e no “Dia completo” | Motor de crescimento |
| Completion 7d / 21d / 30d | Qualidade do desenho |
| % que inicia 2ª jornada | Habit do produto |
| % que “continua hábitos” pós-conclusão | Ponte jornada → sistema |

---

## 11. Critério de MVP shippable

Usuário:

1. Abre **Progresso** → escolhe **7 Dias de Gratidão**
2. Vê objetivo/regras → **Começar**
3. Compartilha card **Entrei** (opcional)
4. Na **Hoje**, cumpre hábitos + tarefa do dia
5. Recebe convite para compartilhar progresso
6. No dia 7, vê **Eu consegui** + opção de manter o hábito

Sem medalha Iron Man, sem bloqueador, sem 50 programas.

---

## 12. Mapa mental (uma frase)

> **Jornada = conteúdo + hábitos + calendário + share.**  
> Meta avulsa continua para quem quer montar o próprio sistema.  
> Jornada é o caminho pronto para quem quer mudar algo nos próximos X dias.

---

## 13. Checklist de kickoff

- [x] Flag `ENABLE_JOURNEYS` (código: Journey — distinto de Program social)
- [x] Tipos + seed MVP (~10) + services + rules Firestore
- [x] Hub Progresso + detalhe + run + card na Hoje
- [ ] Cards Entrei / Progresso / Consegui no `share`
- [ ] TestFlight interno → medir share + completion 7d

> **Nota:** no código usamos `Journey` / `journeyRuns` porque `Program` já existe (meta compartilhada com convite). Na UI o nome é **Jornadas**.
