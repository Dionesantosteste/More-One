# Checklist PR — Lembrete de tarefa (Fase 1)

Parse de horário no texto + notificação local.  
**Não inclui** AlarmKit, som “até Parar”, nem religar o plugin `expo-notifications` no `app.json`.

Referência: análise de riscos (R1–R13) e plano atualizado pós-1.0.10.

---

## Princípios (não negociáveis)

- [ ] Só mudanças JS/TS — **sem** `prebuild --clean` e **sem** adicionar plugin `expo-notifications` no `app.json`
- [ ] Manter `./plugins/withStripPushEntitlement.js` ativo
- [ ] `createTask` / concluir tarefa **nunca** falham por causa de notificação (try/catch best-effort)
- [ ] Não alterar a API pública de `scheduleHabitReminder` / fluxo de hábitos além do necessário
- [ ] Feature flag `ENABLE_TASK_TIME_REMINDERS` (default `true` em dev; fácil desligar se precisar)

---

## Definição de pronto (DoD)

### Código

- [ ] Existe `utils/parseTaskText.ts` com regex estrita (`HH:mm` / `HHhmm`, minutos 00–59)
- [ ] Testes unitários do parser (ou tabela de casos no PR se ainda não houver runner de testes)
- [ ] `handleAddTask` em `app/(tabs)/index.tsx` e `app/goal/[id].tsx` usam o parser e passam `time` quando houver
- [ ] Após criar: se flag on + `time` → `ensureNotificationPermissions` + `scheduleTaskReminder` (try/catch)
- [ ] Ao completar / apagar: `cancelTaskReminder` (try/catch)
- [ ] Permissão pedida no máximo na **primeira** tarefa com horário da sessão (ou equivalente); se denied, tarefa ainda é salva com `time`
- [ ] UI da Hoje continua mostrando `task.time` quando existir
- [ ] Placeholder / hint curto no input (ex. “tarefa 15:30”)

### Build / assinatura

- [ ] `app.json`: **sem** plugin `expo-notifications`
- [ ] Entitlements iOS **sem** `aps-environment` (strip intacto)
- [ ] Diff do PR **não** mexe em `ios/**` salvo se for estritamente necessário e revisado
- [ ] Smoke no device/TestFlight do build atual (módulo EXNotifications já linkado)

### Regressão

- [ ] Criar tarefa **sem** horário continua funcionando
- [ ] Criar meta com lembrete de hábito (08:00 / 12:00 / 20:00) continua agendando
- [ ] Toggle de tarefa / etapas de projeto continua funcionando
- [ ] App abre sem crash (`setupNotificationHandler` no `_layout`)

---

## Casos de teste

### Parser (`parseTaskText`)

| # | Input | title esperado | time esperado |
|---|---|---|---|
| P1 | `ir ao medico 15:30` | `ir ao medico` | `15:30` |
| P2 | `Ir ao médico 15h30` | `Ir ao médico` | `15:30` |
| P3 | `9:05 café` | `café` | `09:05` *(ou `9:05` — documentar escolha)* |
| P4 | `comprar pão` | `comprar pão` | `undefined` |
| P5 | `meta 2:1` | `meta 2:1` | `undefined` *(minutos inválidos)* |
| P6 | `reunião 25:00` | `reunião 25:00` | `undefined` |
| P7 | `call 15:30 e 16:00` | título sem o **primeiro** horário | `15:30` |
| P8 | `  15:30  ` | `''` ou rejeitar no UI | `15:30` |
| P9 | `treino 8:00` | `treino` | `08:00` ou `8:00` |

### Fluxo Hoje

| # | Passos | Esperado |
|---|---|---|
| H1 | Digitar `comprar leite` → adicionar | Tarefa criada, sem badge de hora, sem notificação |
| H2 | Digitar `medico 15:30` → adicionar (permissão undetermined) | Pede permissão; se aceitar, agenda; badge `15:30` |
| H3 | Negar permissão → criar outra com horário | Tarefa salva com `time`; não agenda; não spamma diálogo |
| H4 | Criar com horário **já passado** hoje | Tarefa salva; `scheduleTaskReminder` no-op (log); app não quebra |
| H5 | Completar tarefa com horário | Marca concluída; cancela notificação; UI ok mesmo se cancel falhar |
| H6 | Pull-to-refresh / reler lista | `time` persiste do Firestore |

### Fluxo meta / etapas (`goal/[id]`)

| # | Passos | Esperado |
|---|---|---|
| G1 | Adicionar etapa `revisar PR 14:00` | Cria com `goalId` + `time`; tenta agendar |
| G2 | Completar etapa | Progresso da meta ok + cancel best-effort |

### Regressão hábitos / perfil

| # | Passos | Esperado |
|---|---|---|
| R1 | Criar meta com hábito + lembrete 08:00 | `scheduleHabitReminder` como hoje |
| R2 | Perfil → status de notificação | Não regressa; “Ativar” ainda pede permissão |
| R3 | Abrir app em foreground quando notificação dispara | Handler mostra alerta/banner |

### Build (antes de merge / submit)

| # | Check | Esperado |
|---|---|---|
| B1 | Grep PR: sem `expo-notifications` em `app.json` plugins | OK |
| B2 | `OneMore.entitlements` sem `aps-environment` | OK |
| B3 | Criar tarefa sem hora no device | OK |
| B4 | Criar com hora + conceder permissão | Notificação aparece na lista agendada (debug) ou dispara no horário de teste |
| B5 | Assinatura EAS (se for build novo) | Sucesso sem erro de Push entitlement |

---

## Ordem de implementação no PR (commits sugeridos)

1. **feat:** `parseTaskText` + testes/casos
2. **feat:** passar `time` no `createTask` (sem schedule) — validar UI
3. **feat:** `scheduleTaskReminder` / `cancelTaskReminder` + flag + try/catch
4. **chore:** hint no placeholder; revisão DoD

Se algo falhar em produção/TestFlight: desligar `ENABLE_TASK_TIME_REMINDERS` (JS) sem rebuild nativo, se o binário já incluir o flag.

---

## Explicitamente fora deste PR

- AlarmKit / “tocar até Parar”
- Som custom do app (pode ser PR seguinte, ainda Fase 1.x)
- Religar config plugin `expo-notifications`
- Regenerar provisioning com Push
- Editar horário depois de criar
- NLP (`amanhã às três`)
- Reagendar hábitos ao ativar permissão no Perfil (Fase 1.5)

---

## Sign-off

| Papel | Check |
|---|---|
| Dev | DoD código + casos P/H/G |
| Dev | Diff sem risco P0 (plugins / ios) |
| QA / dono | Smoke device B3–B4 |
| Submit | B1–B2–B5 se houver build EAS |
