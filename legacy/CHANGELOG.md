# 📝 Changelog - One More

Todas as mudanças notáveis neste projeto serão documentadas neste arquivo.

O formato é baseado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.0.0/),
e este projeto adere ao [Semantic Versioning](https://semver.org/lang/pt-BR/).

---

## [1.0.0] - 2026-01-29

### 🎉 Lançamento Inicial

Primeira versão completa do One More - Rastreador de Hábitos.

### ✨ Adicionado

#### Autenticação
- Sistema completo de login e cadastro
- Integração com Firebase Authentication
- Persistência de sessão
- Logout seguro

#### Onboarding
- 3 telas de introdução
- Coleta de motivação do usuário
- Definição de frequência preferida
- Avaliação de compromisso
- Navegação com indicadores de progresso

#### Hábitos
- Criar novos hábitos com nome e identidade
- Editar hábitos existentes
- Excluir hábitos
- Marcar como concluído/não concluído
- Pular dias específicos
- 4 tipos de frequência:
  - Diário
  - Segunda a Sexta
  - Finais de Semana
  - Meta de dias totais
- Cálculo automático de sequências
- Taxa de conclusão em tempo real
- Menu de contexto (pressionar e segurar)
- Feedback háptico nas interações

#### Metas
- Criar metas com nome e prazo
- Editar metas existentes
- Excluir metas
- Marcar como concluída
- Separação entre metas ativas e concluídas
- Indicador de dias restantes
- Alerta visual para metas atrasadas
- Data de conclusão registrada

#### Estatísticas
- Cards de resumo geral:
  - Total de hábitos
  - Total de conclusões
  - Sequência média
  - Taxa média de conclusão
- Gráfico de linha: atividade semanal
- Gráfico de barras: top 5 hábitos
- Detalhes individuais por hábito:
  - Sequência atual
  - Total de conclusões
  - Taxa de conclusão
  - Barra de progresso visual

#### Perfil
- Exibição de informações do usuário
- Data de cadastro
- Resumo de estatísticas:
  - Total de conclusões
  - Total de hábitos
  - Total de metas
  - Metas concluídas
- Opções de configuração (placeholders)
- Botão de logout
- Versão do app

#### Design
- Tema dark moderno
- Paleta de cores vibrantes:
  - Primary: #BB86FC (Purple)
  - Accent: #03DAC6 (Cyan)
  - Background: #121212
  - Surface: #1E1E1E
- Animações suaves de transição
- Feedback visual em todas as interações
- Ícones consistentes (Ionicons)
- Layout responsivo
- Tipografia hierárquica

#### Técnico
- React Native 0.76.5
- Expo ~52.0.0
- TypeScript 5.3.3
- Expo Router para navegação
- Firebase Authentication
- Firestore Database
- Async Storage para cache local
- date-fns para manipulação de datas
- react-native-chart-kit para gráficos
- expo-linear-gradient para gradientes
- expo-haptics para feedback tátil

#### Documentação
- README.md completo
- QUICKSTART.md para início rápido
- SETUP.md com configuração detalhada
- PUBLISH.md com guia de publicação
- COMMANDS.md com comandos úteis
- FEATURES.md com roadmap
- PROJECT_SUMMARY.md com resumo executivo
- GETTING_STARTED.md com boas-vindas
- CHANGELOG.md (este arquivo)

#### Configuração
- package.json com todas as dependências
- app.json configurado para publicação
- eas.json para builds
- tsconfig.json para TypeScript
- babel.config.js
- metro.config.js
- .gitignore completo
- .npmrc para compatibilidade

---

## [Unreleased]

### 🔮 Planejado para Próximas Versões

#### v1.1.0 - Notificações e Widgets
- [ ] Notificações push para lembretes
- [ ] Widget de hábitos para tela inicial
- [ ] Widget de sequência atual
- [ ] Notificação de marcos alcançados

#### v1.2.0 - Gamificação
- [ ] Sistema de pontos/XP
- [ ] Níveis de usuário
- [ ] Conquistas e badges
- [ ] Desafios semanais

#### v1.3.0 - Personalização
- [ ] Temas personalizáveis
- [ ] Modo claro
- [ ] Cores por hábito
- [ ] Emojis para hábitos

#### v2.0.0 - Recursos Premium
- [ ] Hábitos ilimitados
- [ ] Análises avançadas
- [ ] Backup automático
- [ ] Recursos sociais

---

## Tipos de Mudanças

- **Adicionado** - para novas funcionalidades
- **Alterado** - para mudanças em funcionalidades existentes
- **Descontinuado** - para funcionalidades que serão removidas
- **Removido** - para funcionalidades removidas
- **Corrigido** - para correções de bugs
- **Segurança** - para correções de vulnerabilidades

---

## Versionamento

Este projeto usa [Semantic Versioning](https://semver.org/lang/pt-BR/):

- **MAJOR** (1.x.x) - Mudanças incompatíveis na API
- **MINOR** (x.1.x) - Novas funcionalidades compatíveis
- **PATCH** (x.x.1) - Correções de bugs compatíveis

---

## Links

- [Repositório](https://github.com/seu-usuario/one-more)
- [Issues](https://github.com/seu-usuario/one-more/issues)
- [Releases](https://github.com/seu-usuario/one-more/releases)

---

**Última atualização: 29 de Janeiro de 2026**
