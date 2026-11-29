# One More 2.0

App de hábitos, metas e desafios (iOS/Android) — reformulação da versão 1.0.12 que está na App Store
(`com.onemore.habittracker`). Mesmo app, mesmo projeto EAS e mesmo Firebase (`one-more-b750e`);
os dados começam do zero nas coleções `om2_*` (as da 1.x não são lidas).

## O que tem

| Aba / tela | O que faz |
| --- | --- |
| **Hoje** | Anel do dia, check-in em um toque (**+1**), desafio do dia, tarefas com horário, botão **+** do assistente |
| **Metas** | Metas viram sistemas de hábitos, com ritmo (adiantado / no ritmo / atrás) e redistribuição de leitura |
| **Desafios** | Catálogo (Gratidão, Com Deus, Oração, Bíblia em 1 ano, Detox, Disciplina…) e desafios em andamento |
| **Juntos** | Casal pareado por código/QR: progresso do outro, incentivo, metas a dois, tarefas da casa |
| **Progresso** | Sequência, calendário de calor, taxa por hábito e insight (Pro) do dia em que você mais falha |
| **Assistente** | Chat que cria meta, hábito, desafio ou tarefa perguntando só o que falta |
| **Compartilhar** | Story 9:16 do dia/desafio (escuro, limão ou foto) |
| **Pro** | Paywall RevenueCat: anual com teste de 7 dias e mensal |

O protótipo aprovado está em `prototipo/` (canvas publicado como artifact).

## Rodar

```bash
npm install
eas env:pull production   # cria .env.local com o Firebase (ou copie .env.example para .env)
npx expo start
```

Login com Apple, câmera, RevenueCat e lembretes precisam de **development build** (não rodam no Expo Go):

```bash
eas build --profile development --platform ios
```

## Assistente

- **Motor local** (`src/lib/assistant/local.ts`): funciona offline e entende leitura bíblica, “N vezes”,
  juntar dinheiro, desafios do catálogo ou personalizados, hábitos e tarefas com data/hora.
- **IA** (`functions/src/index.ts`): Cloud Function `assistant` com Claude (`claude-opus-5-5`). A IA só escolhe
  parâmetros; **todas as contas** (capítulos por dia, feriados, vezes por semana, valor por depósito) são feitas
  por código compartilhado (`src/lib/planner.ts`, `src/lib/assistant/drafts.ts`), copiado para as Functions no build.
- Ligue a IA com `EXPO_PUBLIC_ASSISTANT_REMOTE=1` depois do deploy. Se ela falhar, o app cai no motor local.

## Deploy do backend

```bash
firebase use one-more-b750e
firebase functions:secrets:set ANTHROPIC_API_KEY
firebase deploy --only firestore:rules,functions:onemore2
```

`ASSISTANT_DAILY_LIMIT` (padrão 40) limita as rodadas de IA por usuário por dia.

## Assinaturas (RevenueCat)

1. Crie o entitlement **`pro`** e uma offering padrão com pacotes **Anual** (com teste de 7 dias) e **Mensal**.
2. Cadastre `EXPO_PUBLIC_REVENUECAT_IOS_KEY` nas Environment variables do EAS (production).

Plano grátis: 3 hábitos, 1 meta, desafios básicos e assistente local. `EXPO_PUBLIC_FORCE_PRO=1` libera o Pro em testes.

## Publicar

`app.json`: versão **2.0.0**, build iOS **1.0.13** (a última enviada foi 1.0.12).

```bash
eas build --profile production --platform ios
eas submit --platform ios
```

## Testes

```bash
npx vitest run            # planos, feriados, tarefas e assistente local
npm --prefix functions test   # ferramentas da IA
npx tsc --noEmit && npx expo lint
```

## Estrutura

```
src/app/          rotas (Expo Router)
src/components/   UI compartilhada (ícones, botões, cartões, anel)
src/lib/          datas, feriados, planos, lembretes, compras, assistente
src/state/app.tsx dados do Firestore + ações (check-in, metas, casal…)
src/data/         catálogo de desafios e plano da Bíblia
functions/        Cloud Function do assistente (Claude)
legacy/           código recuperado da 1.0.12 (referência)
prototipo/        protótipo de design aprovado
```
