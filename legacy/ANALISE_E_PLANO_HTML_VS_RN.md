# Análise: HTML (Web) vs React Native – O que falta

Documento de varredura e plano para equiparar o app React Native à versão web (HTML). **Nenhuma implementação** – apenas análise e plano.

---

## 1. Resumo executivo

| Aspecto | HTML (Web) | React Native (atual) |
|--------|------------|----------------------|
| **Telas principais** | 10+ screens | 4 tabs + auth + onboarding |
| **Navegação** | Bottom nav (5 itens) + FAB | 4 tabs |
| **Autenticação** | Email + Google | Apenas email/senha |
| **Hábitos** | 5 frequências + livros + lembrete + vínculo com meta | 4 frequências, sem livros/lembrete/vínculo |
| **Metas** | 4 tipos (projeto, diário, persistente, dias específicos) + detalhe + trackers | Apenas nome + prazo + concluída |
| **Progresso** | Mini-calendário, calendário 28 dias, taxa conclusão | Gráficos e cards de estatísticas |
| **Extras** | Falha, revisão semanal, câmera, export, notificações, reward badge | Não existem |

---

## 2. Telas / fluxos no HTML que não existem no RN

### 2.1 Telas inteiras

| ID no HTML | Nome | Descrição | Prioridade sugerida |
|------------|------|-----------|----------------------|
| `dashboard` | Dashboard “Hoje” | Data atual, mini-calendário, cards de stats (tarefas, sequência, %), lista de hábitos do dia, reward badge, botão adicionar | Alta – é o “Hoje” completo |
| `create-habit` | Criar hábito (tela full) | Número do hábito, nome, frequência, meta (dias/livros), livro atual, **horário lembrete**, identidade | Média – hoje temos modal; pode ser tela ou manter modal |
| `progress` | Progresso | Taxa de conclusão, “X de Y dias”, barra, **calendário últimos 28 dias**, progresso por hábito | Alta – equivalente à tab Estatísticas, mas com calendário |
| `create-meta` | Criar meta (tela full) | Nome, objetivo, motivo, prazo, **tipo** (projeto/diário/persistente/dias específicos), campos por tipo | Alta – metas no RN são muito mais simples |
| `meta-detail` | Detalhe da meta | Nome, objetivo, motivo, % completo, barra, valor atual / dias restantes, **trackers vinculados**, histórico, previsão, Voltar/Excluir | Alta |
| `failure` | Falha consciente | “Você falhou hoje”, texto motivacional, checkboxes (falta tempo, cansaço, esqueci), “Ajustar hábito” / “Continuar amanhã” | Média |
| `weekly-review` | Revisão semanal | “Revisão semanal”, % da semana, lista de hábitos da semana, “Continuar jornada” | Baixa |
| `settings` | Configurações | Lista de hábitos para editar, lista de metas para editar, **ativar lembretes**, **Exportar dados** | Média (parte existe em Perfil) |

### 2.2 Modais / overlays no HTML que não existem no RN

| Modal | Função | Prioridade |
|-------|--------|------------|
| **create-meta-modal** | Criar meta em 2 passos: escolher tipo (projeto, hábito diário, persistente, dias específicos) → nome, prazo, etapas/subtarefas conforme tipo | Alta |
| **camera-modal** | Câmera + upload de foto, overlay com nome do hábito e progresso (ex.: 45%, 108/240), data; depois compartilhar/baixar | Baixa |
| **details-modal** | Detalhes genéricos (usado para hábito/meta) | Média |
| **confirm-modal** | Confirmação genérica (ex.: excluir) | Já temos Alert; pode padronizar |

---

## 3. Autenticação

| Recurso | HTML | RN |
|---------|------|----|
| Email/senha | Sim | Sim |
| Login com Google | Sim | **Não** |
| Persistência (AsyncStorage) | Implícito (web) | Sim (compat) |

**Plano:** Adicionar Login com Google no RN (ex.: `@react-native-google-signin/google-signin` ou equivalente Expo/React Native).

---

## 4. Modelo de dados

### 4.1 Hábitos

| Campo / conceito | HTML | RN |
|------------------|------|----|
| id, name, identity, frequency, createdAt | Sim | Sim |
| goal (número) | Sim (dias ou livros) | Sim (só dias) |
| **goalType** | `'days'` \| `'books'` | **Não** |
| **reminderTime** | Sim (string tipo "09:00") | **Não** |
| **metaId** | Sim (vínculo com meta) | **Não** |
| Completions | `completions[habitId-dateKey]` | `habit.completedDates[]` |
| **Livros (books)** | `appState.books[habitId]` array de { title, startDate, completed } | **Não** |
| skippedDates | Implícito (pular) | Sim |

**Plano:**  
- Estender tipo `Habit`: `goalType?`, `reminderTime?`, `metaId?`.  
- Se fizer “livros lidos”: estrutura `books` por habitId (ou array em Habit).  
- Manter `completedDates`/`skippedDates`; se precisar de formato igual ao web, fazer adapter na persistência.

### 4.2 Metas (Goals)

| Campo / conceito | HTML | RN |
|------------------|------|----|
| id, name, deadline, completed | Sim | Sim (como Goal) |
| **objetivo** | Ex.: “Perder 10kg” | **Não** |
| **motivo** | Ex.: “Melhorar saúde” | **Não** |
| **tipo** | projeto \| habito-diario \| persistente \| dias-especificos | **Não** |
| **trackersIds** | IDs dos hábitos vinculados | **Não** |
| **metadata** | valorAlvo, valorAtual, totalPaginas, paginasLidas, subtarefas, dias, etc. | **Não** |
| **subtarefas** (projeto) | Array de etapas com conclusão | **Não** |
| **concluida** | Sim | Sim (como completed) |
| **prazo** | dataFim | deadline |

**Plano:**  
- Novo tipo (ex.: `Meta`) ou estender `Goal`: `objetivo`, `motivo`, `tipo`, `trackersIds`, `metadata`, `subtarefas` (para tipo projeto).  
- Persistência: ajustar Firestore (estrutura de metas) e `UserProfile` (metas completas).

### 4.3 Estado global / Firebase (HTML)

- `appState`: habits, completions, books, metas, selectedDate, currentHabitIndex, totalHabitsToCreate, currentMetaType, currentPeriod.
- Firebase: `users/{uid}/data/state` com habits, completions, books, metas, selectedDate.

**Plano:**  
- RN já usa `userProfile.habits` e `userProfile.goals`; alinhar nomes e campos às metas ricas e a “completions” se quiser compatibilidade com web.  
- `selectedDate` pode ser estado local na tela “Hoje” (dashboard).  
- books: só necessário se implementar “livros lidos”.

---

## 5. Funcionalidades por área

### 5.1 Dashboard / “Hoje”

| Recurso | HTML | RN |
|---------|------|----|
| Data atual + dia da semana | Sim | Parcial (só na tab Hábitos) |
| **Mini-calendário** (mês) | Sim, com seleção de dia e indicador de dias com conclusões | **Não** |
| **Seleção de data** | Sim (ver hábitos de outro dia) | **Não** |
| Cards: total tarefas, sequência, % do dia | Sim | Não (só lista) |
| **Reward badge** | “X dias seguidos!” ou “Completou todos hoje!” | **Não** |
| Lista de hábitos do dia | Sim | Sim |
| **Metas do dia** | Metas com tarefas/subtarefas (ex.: projeto) para hoje | **Não** (só lista de metas simples) |
| Botão adicionar hábito | Sim | Sim |
| **Mensagem de sucesso** (toast) ao completar | Sim | **Não** |

**Plano:**  
- Tela/tab “Hoje” ou “Dashboard”: header (data + dia da semana), mini-calendário, 3 cards (tarefas, sequência, %), reward badge condicional, lista de hábitos + metas do dia, FAB/botão adicionar.  
- Estado de “data selecionada” e filtro de hábitos/metas por essa data.  
- Toast ou feedback ao marcar “todos concluídos” ou aumentar sequência.

### 5.2 Hábitos

| Recurso | HTML | RN |
|---------|------|----|
| Frequência: diário, seg-sex, fins-semana, dias totais | Sim | Sim |
| Frequência **livros lidos** | Sim | **Não** |
| Meta numérica (dias ou livros) | Sim | Só dias |
| **Livro atual** (para tipo livros) | Sim | **Não** |
| **Horário do lembrete** | Sim | **Não** |
| Identidade (“Esse hábito me aproxima de quem?”) | Sim | Sim |
| **Vincular hábito a uma meta (metaId)** | Sim | **Não** |
| Editar / Excluir / Pular hoje | Sim (context menu) | Sim (context menu) |
| Exibir livros lidos (X/12) no card | Sim | **Não** |

**Plano:**  
- Opção “Livros lidos” + meta (ex.: 12) + livro atual; estrutura `books` no hábito ou no userProfile.  
- Campo `reminderTime` e depois integração com notificações locais.  
- Ao criar/editar hábito, opção “Vincular à meta” (metaId).  
- Card do hábito: se goalType books, mostrar “X/Y livros”.

### 5.3 Metas

| Recurso | HTML | RN |
|---------|------|----|
| Lista de metas | Sim | Sim |
| **Abas de período** (Hoje, Semana, Mês, Ano) | Sim | **Não** |
| **Tipos de meta** | Projeto, Hábito diário, Persistente, Dias específicos | **Não** (uma só “meta simples”) |
| **Projeto** | Nome, prazo, etapas (ex.: 8 vídeos), subtarefas, auto-dividir | **Não** |
| **Hábito diário** | Duração em dias | **Não** |
| **Persistente** | Repetir (ex.: mensal), dia do mês (1–31) | **Não** |
| **Dias específicos** | Dias da semana, duração em dias | **Não** |
| **Modal criar meta em 2 passos** | Tipo → campos do tipo | **Não** |
| **Tela de detalhe da meta** | Progresso, trackers, histórico, previsão | **Não** |
| **Trackers vinculados** | Hábitos que “alimentam” a meta | **Não** |
| **Micro-hábito automático** | Botão “Criar micro-hábito a partir da meta” | **Não** |
| Excluir / Editar meta | Sim | Sim (editar básico) |

**Plano:**  
- Redesenhar “Metas” no RN: abas Hoje/Semana/Mês/Ano.  
- Modelo de meta rico: tipo + campos (objetivo, motivo, prazo, metadata, subtarefas para projeto, etc.).  
- Tela “Criar meta”: passo 1 = escolher tipo; passo 2 = formulário por tipo.  
- Tela “Detalhe da meta”: progresso, barra, valor atual/dias restantes, lista de trackers, histórico, previsão (opcional), Voltar/Excluir.  
- Vincular hábitos a metas (metaId no hábito, trackersIds na meta).  
- Opcional: “Criar micro-hábito” a partir de uma meta.

### 5.4 Progresso / Estatísticas

| Recurso | HTML | RN |
|---------|------|----|
| Taxa de conclusão geral | Sim (“X%”, “X de Y dias”) | Sim (cards) |
| Barra de progresso geral | Sim | Sim (por hábito) |
| **Calendário últimos 28 dias** | Grid com marcação por dia | **Não** |
| **Progresso por hábito** (lista) | Sim | Sim (detalhes por hábito) |
| Gráfico de atividade semanal | Não | Sim |
| Top 5 hábitos | Não | Sim |

**Plano:**  
- Manter gráficos atuais e adicionar **calendário de 28 dias** (estilo heatmap ou grid com cores por %).  
- Reaproveitar “Estatísticas” como tela de Progresso completa.

### 5.5 Configurações / Perfil

| Recurso | HTML | RN |
|---------|------|----|
| Lista de hábitos (para editar) | Sim | Não (edição só pelo contexto no Hábitos) |
| Lista de metas (para editar) | Sim | Não (edição só na tab Metas) |
| **Ativar lembretes** | Checkbox | **Não** |
| **Exportar dados** | Botão (exportar dados) | **Não** |
| Sair | Não (auth separado) | Sim |

**Plano:**  
- Em Perfil ou “Configurações”: lista de hábitos e de metas com link para edição.  
- Toggle “Lembretes” (persistir preferência e usar para notificações futuras).  
- Botão “Exportar dados” (JSON ou CSV: hábitos, metas, conclusões).

### 5.6 Extras no HTML

| Recurso | HTML | RN |
|---------|------|----|
| **Tela de falha** (“Você falhou hoje”) | Sim, com motivos e ações | **Não** |
| **Revisão semanal** | Tela com % da semana e hábitos | **Não** |
| **Câmera / compartilhar progresso** | Modal câmera + overlay + compartilhar | **Não** |
| **Mensagem de sucesso** (toast) | Sim | **Não** |
| **Context menu** (editar, pular, excluir) | Sim | Sim |
| **Confirmação antes de excluir** | Modal | Alert |

**Plano:**  
- Falha: tela ou modal exibido quando o usuário “reconhece falha” (ex.: botão “Falhei hoje”); motivos opcionais; ações “Ajustar hábito” / “Continuar amanhã”.  
- Revisão semanal: tela ou modal no início da semana com % e lista da semana anterior.  
- Câmera: baixa prioridade; depois usar `expo-camera` + overlay + share.  
- Toast de sucesso: componente global (ex.: “Você fez o combinado com você”) ao completar todos ou marcar conclusão.  
- Manter confirmação de exclusão (Alert ou modal reutilizável).

---

## 6. Navegação

- **HTML:** Bottom nav com 5 itens (Hoje, Metas, Progresso, Adicionar, Config) + FAB “+” em Metas.  
- **RN:** 4 tabs (Hábitos, Metas, Estatísticas, Perfil).

**Plano:**  
- Alinhar conceito: “Hoje” (dashboard com mini-calendário e lista do dia), “Metas”, “Progresso” (estatísticas + calendário 28 dias), “Perfil” (ou “Config”).  
- “Adicionar hábito” pode ser FAB na tab Hoje ou botão no header; “Adicionar meta” na tab Metas.  
- Considerar 5ª tab “Config” ou manter Config dentro de Perfil.

---

## 7. Ordem sugerida de implementação (plano)

### Fase 1 – Dados e metas ricas (base)
1. Estender tipos: **Meta** (objetivo, motivo, tipo, trackersIds, metadata, subtarefas).  
2. Estender **Habit**: reminderTime, metaId, goalType, e, se fizer livros, books.  
3. Ajustar Firestore e AuthContext/updateUserProfile para salvar/carregar metas e hábitos completos.

### Fase 2 – Dashboard “Hoje”
4. Tela/tab **Hoje**: data, mini-calendário, 3 cards (tarefas, sequência, %), reward badge, lista do dia.  
5. **Mini-calendário**: seleção de data + indicador de dias com conclusões.  
6. **Mensagem de sucesso** (toast) ao completar todos ou bater sequência.

### Fase 3 – Metas completas
7. **Criar meta**: fluxo em 2 passos (tipo → formulário por tipo).  
8. **Tipos de meta**: projeto (etapas/subtarefas), hábito diário, persistente, dias específicos.  
9. **Tela detalhe da meta**: progresso, trackers, histórico, Voltar/Excluir.  
10. **Vincular hábitos a metas** (metaId, trackersIds) e exibir na lista do dia.

### Fase 4 – Hábitos avançados
11. **Lembretes**: campo reminderTime + (depois) notificações locais.  
12. **Livros lidos**: frequência “livros”, meta (ex.: 12), livro atual, lista de livros.  
13. **Abas de período** na tela Metas (Hoje, Semana, Mês, Ano).

### Fase 5 – Progresso e configurações
14. **Calendário últimos 28 dias** na tela Progresso/Estatísticas.  
15. **Exportar dados** em Config/Perfil.  
16. **Ativar lembretes** (toggle em Config/Perfil).  
17. Lista de hábitos e metas em Config para acesso rápido à edição.

### Fase 6 – Extras
18. **Tela “Falha consciente”** (motivos + ações).  
19. **Revisão semanal** (tela ou modal).  
20. **Login com Google**.  
21. **Câmera / compartilhar progresso** (opcional).

---

## 8. Checklist de gap (resumo)

- [ ] Login com Google  
- [ ] Hábito: reminderTime  
- [ ] Hábito: goalType “livros” + books  
- [ ] Hábito: metaId (vínculo com meta)  
- [ ] Meta: objetivo, motivo, tipo  
- [ ] Meta: projeto (etapas, subtarefas)  
- [ ] Meta: habito-diario, persistente, dias-especificos  
- [ ] Meta: trackersIds, metadata  
- [ ] Tela detalhe da meta  
- [ ] Modal/tela criar meta em 2 passos  
- [ ] Abas Hoje/Semana/Mês/Ano em Metas  
- [ ] Dashboard “Hoje” com mini-calendário e cards  
- [ ] Mini-calendário com seleção de data  
- [ ] Reward badge (sequência / todos completos)  
- [ ] Toast de sucesso  
- [ ] Calendário 28 dias em Progresso  
- [ ] Tela Falha consciente  
- [ ] Revisão semanal  
- [ ] Config: listar hábitos e metas para edição  
- [ ] Config: ativar lembretes  
- [ ] Config: exportar dados  
- [ ] Câmera / compartilhar (opcional)  

---

## 9. Observações técnicas

- **Firestore:** No HTML os dados vão em `users/{uid}/data/state` (habits, completions, books, metas, selectedDate). No RN usa-se `users/{uid}` com habits e goals. Decidir um modelo único (ex.: subcoleção `data/state` ou campos no documento do usuário) para facilitar futura sincronização web/mobile.  
- **Compatibilidade web:** Se no futuro a mesma base (Firestore) for usada pela versão web, os tipos e regras de segurança devem ser compatíveis com ambos (Habit/Meta ricos, completions/books se aplicável).  
- **Performance:** Mini-calendário, calendário 28 dias e listas grandes (hábitos/metas) podem precisar de virtualização ou paginação se o número de itens crescer.

---

**Documento apenas de análise e plano – nenhuma alteração de código foi feita.**
