# One More - Rastreador de Hábitos

Um aplicativo mobile moderno para rastreamento de hábitos, construído com React Native e Expo.

## 🚀 Características

- ✅ **Rastreamento de Hábitos**: Crie e acompanhe seus hábitos diários
- 🎯 **Metas**: Defina e alcance metas com prazos
- 📊 **Estatísticas**: Visualize seu progresso com gráficos e métricas
- 🔥 **Sequências**: Acompanhe suas sequências de dias consecutivos
- 🌙 **Tema Dark**: Interface moderna com tema escuro
- 🔐 **Autenticação**: Login seguro com Firebase
- ☁️ **Sincronização**: Dados salvos na nuvem com Firestore

## 📱 Funcionalidades

### Hábitos
- Adicionar novos hábitos com identidade pessoal
- Frequências personalizáveis (diário, seg-sex, fins de semana, meta de dias)
- Marcar como concluído ou pular dias
- Editar e excluir hábitos
- Visualizar sequências e taxas de conclusão

### Metas
- Criar metas com prazos
- Marcar metas como concluídas
- Visualizar metas ativas e concluídas
- Editar e excluir metas

### Estatísticas
- Resumo geral (total de hábitos, conclusões, sequências)
- Gráfico de atividade semanal
- Top 5 hábitos mais praticados
- Detalhes individuais de cada hábito com barras de progresso

### Perfil
- Visualizar informações da conta
- Resumo de estatísticas
- Configurações (em desenvolvimento)
- Sair da conta

## 🛠️ Tecnologias

- **React Native** - Framework mobile
- **Expo** - Plataforma de desenvolvimento
- **TypeScript** - Linguagem tipada
- **Firebase** - Backend (Auth + Firestore)
- **Expo Router** - Navegação
- **React Native Chart Kit** - Gráficos
- **date-fns** - Manipulação de datas

## 📦 Instalação

### Pré-requisitos

- Node.js 18+
- npm ou yarn
- Expo CLI
- Conta Firebase

### Passo a passo

1. Clone o repositório:
```bash
cd app-habit-tacker
```

2. Instale as dependências:
```bash
npm install
```

3. Configure o Firebase:
   - Crie um projeto no [Firebase Console](https://console.firebase.google.com/)
   - Ative Authentication (Email/Password)
   - Crie um banco Firestore
   - Copie as credenciais do Firebase

4. Configure as credenciais:
   - Renomeie `firebaseConfig.example.ts` para `firebaseConfig.ts`
   - Adicione suas credenciais do Firebase

5. Inicie o servidor de desenvolvimento:
```bash
npm start
```

6. Execute no dispositivo:
   - **iOS**: Pressione `i` ou escaneie o QR Code com o app Expo Go
   - **Android**: Pressione `a` ou escaneie o QR Code com o app Expo Go

## 🏗️ Build para Produção

### Android (Google Play)

```bash
# Instalar EAS CLI
npm install -g eas-cli

# Login no Expo
eas login

# Configurar projeto
eas build:configure

# Build APK para teste
eas build --platform android --profile preview

# Build AAB para produção
eas build --platform android --profile production
```

### iOS (App Store)

```bash
# Build para TestFlight/App Store
eas build --platform ios --profile production
```

### Configurações necessárias para publicação:

1. **app.json**: Atualize os identificadores únicos
   - `ios.bundleIdentifier`
   - `android.package`
   - `extra.eas.projectId`

2. **Ícones e Splash Screen**: Substitua os arquivos de ícone

3. **Privacidade**: Configure as permissões necessárias

## 📁 Estrutura do Projeto

```
app-habit-tacker/
├── app/                      # Telas do aplicativo
│   ├── (tabs)/              # Telas com navegação por tabs
│   │   ├── index.tsx        # Tela de hábitos
│   │   ├── goals.tsx        # Tela de metas
│   │   ├── stats.tsx        # Tela de estatísticas
│   │   └── profile.tsx      # Tela de perfil
│   ├── _layout.tsx          # Layout raiz
│   ├── index.tsx            # Splash/Loading
│   ├── onboarding.tsx       # Onboarding
│   └── auth.tsx             # Autenticação
├── components/              # Componentes reutilizáveis
│   ├── Button.tsx
│   ├── HabitCard.tsx
│   └── GoalCard.tsx
├── contexts/                # Contextos React
│   └── AuthContext.tsx
├── types/                   # Tipos TypeScript
│   └── index.ts
├── utils/                   # Utilitários
│   └── habitUtils.ts
├── firebaseConfig.ts        # Configuração Firebase
├── app.json                 # Configuração Expo
└── package.json
```

## 🔐 Segurança

- Nunca commite o arquivo `firebaseConfig.ts`
- Use variáveis de ambiente para produção
- Configure as regras de segurança do Firestore:

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{userId} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
    }
  }
}
```

## 📝 Regras do Firestore

Configure as seguintes regras no Firebase Console:

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    // Permitir leitura/escrita apenas para o próprio usuário
    match /users/{userId} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
    }
  }
}
```

## 🎨 Design

O aplicativo segue um design moderno com:
- Tema escuro (Dark Mode)
- Cores principais: Purple (#BB86FC) e Cyan (#03DAC6)
- Animações suaves e feedback háptico
- Interface intuitiva e minimalista

## 📄 Licença

Este projeto é privado e não possui licença de código aberto.

## 🤝 Contribuindo

Este é um projeto pessoal. Contribuições não são aceitas no momento.

## 📞 Suporte

Para dúvidas ou problemas, entre em contato através do email do desenvolvedor.

## 🚀 Próximos Passos

- [ ] Notificações push para lembretes
- [ ] Widget para tela inicial
- [ ] Compartilhamento de progresso
- [ ] Temas personalizáveis
- [ ] Backup e restauração
- [ ] Integração com Apple Health / Google Fit
- [ ] Modo offline completo
- [ ] Gamificação (conquistas e badges)

---

Desenvolvido com ❤️ usando React Native e Expo
