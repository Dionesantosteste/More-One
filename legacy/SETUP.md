# 🔧 Guia de Configuração - One More

## 1️⃣ Configuração do Firebase

### Criar Projeto Firebase

1. Acesse [Firebase Console](https://console.firebase.google.com/)
2. Clique em "Adicionar projeto"
3. Nomeie o projeto (ex: "one-more-habit-tracker")
4. Desative o Google Analytics (opcional)
5. Clique em "Criar projeto"

### Configurar Authentication

1. No menu lateral, clique em "Authentication"
2. Clique em "Começar"
3. Ative o provedor "E-mail/senha"
4. Salve as alterações

### Configurar Firestore Database

1. No menu lateral, clique em "Firestore Database"
2. Clique em "Criar banco de dados"
3. Selecione "Iniciar no modo de produção"
4. Escolha a localização (ex: southamerica-east1 para São Paulo)
5. Clique em "Ativar"

### Configurar Regras de Segurança do Firestore

1. Na aba "Regras", substitua o conteúdo por:

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    // Permitir acesso apenas ao próprio usuário
    match /users/{userId} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
    }
  }
}
```

2. Clique em "Publicar"

### Obter Credenciais do Firebase

1. Clique no ícone de engrenagem ao lado de "Visão geral do projeto"
2. Selecione "Configurações do projeto"
3. Role até "Seus aplicativos"
4. Clique no ícone da web `</>`
5. Registre o app com um apelido (ex: "One More Web")
6. Copie as credenciais do `firebaseConfig`

### Configurar no Projeto

1. Renomeie o arquivo `firebaseConfig.example.ts` para `firebaseConfig.ts`
2. Cole suas credenciais:

```typescript
export const firebaseConfig = {
  apiKey: "SUA_API_KEY_AQUI",
  authDomain: "seu-projeto.firebaseapp.com",
  projectId: "seu-projeto",
  storageBucket: "seu-projeto.appspot.com",
  messagingSenderId: "123456789",
  appId: "1:123456789:web:abcdef123456"
};
```

## 2️⃣ Instalação do Projeto

### Pré-requisitos

- Node.js 18 ou superior
- npm ou yarn
- Git

### Instalar Dependências

```bash
cd app-habit-tacker
npm install
```

## 3️⃣ Executar o Projeto

### Modo Desenvolvimento

```bash
npm start
```

Isso abrirá o Expo Dev Tools no navegador.

### Executar no iOS (Mac apenas)

```bash
npm run ios
```

Ou pressione `i` no terminal após `npm start`

### Executar no Android

```bash
npm run android
```

Ou pressione `a` no terminal após `npm start`

### Executar no Dispositivo Físico

1. Instale o app "Expo Go" na App Store ou Google Play
2. Execute `npm start`
3. Escaneie o QR Code com:
   - iOS: App Câmera nativo
   - Android: App Expo Go

## 4️⃣ Preparar para Publicação

### Instalar EAS CLI

```bash
npm install -g eas-cli
```

### Login no Expo

```bash
eas login
```

### Configurar EAS Build

```bash
eas build:configure
```

### Atualizar app.json

1. Altere o `slug` para um nome único
2. Atualize `ios.bundleIdentifier` (ex: com.seudominio.onemore)
3. Atualize `android.package` (ex: com.seudominio.onemore)
4. Adicione seu `projectId` do Expo em `extra.eas.projectId`

Para obter o projectId:
```bash
eas project:info
```

### Substituir Ícones

Substitua os arquivos:
- `icon-192.png` (192x192px)
- `icon-512.png` (512x512px)

Ou crie um ícone adaptativo completo seguindo a [documentação do Expo](https://docs.expo.dev/develop/user-interface/app-icons/).

## 5️⃣ Build para Android

### Build de Teste (APK)

```bash
eas build --platform android --profile preview
```

### Build para Produção (AAB)

```bash
eas build --platform android --profile production
```

### Publicar na Google Play

1. Acesse [Google Play Console](https://play.google.com/console)
2. Crie um novo aplicativo
3. Preencha as informações obrigatórias
4. Faça upload do AAB gerado
5. Preencha os formulários de conteúdo
6. Envie para revisão

## 6️⃣ Build para iOS

### Pré-requisitos

- Conta Apple Developer ($99/ano)
- Certificados e perfis de provisionamento

### Build para Produção

```bash
eas build --platform ios --profile production
```

### Publicar na App Store

1. Acesse [App Store Connect](https://appstoreconnect.apple.com/)
2. Crie um novo app
3. Preencha as informações obrigatórias
4. O build será automaticamente enviado após a conclusão
5. Selecione o build no App Store Connect
6. Preencha os formulários de conteúdo
7. Envie para revisão

## 7️⃣ Testes

### Testar no Dispositivo

1. **Android**: Baixe o APK gerado e instale
2. **iOS**: Use TestFlight para distribuir para testadores

### TestFlight (iOS)

```bash
eas submit --platform ios
```

## 8️⃣ Troubleshooting

### Erro: "Firebase not configured"

- Verifique se o arquivo `firebaseConfig.ts` existe
- Confirme que as credenciais estão corretas

### Erro: "Module not found"

```bash
npm install
npx expo start --clear
```

### Erro no Build

```bash
eas build --platform [android|ios] --clear-cache
```

### App não conecta ao Firebase

- Verifique as regras de segurança do Firestore
- Confirme que Authentication está ativado
- Verifique a conexão com a internet

## 9️⃣ Recursos Úteis

- [Documentação Expo](https://docs.expo.dev/)
- [Documentação Firebase](https://firebase.google.com/docs)
- [Documentação React Native](https://reactnative.dev/)
- [EAS Build](https://docs.expo.dev/build/introduction/)
- [Expo Router](https://docs.expo.dev/router/introduction/)

## 🔟 Checklist de Publicação

### Antes de Publicar

- [ ] Testado em dispositivos iOS e Android
- [ ] Firebase configurado corretamente
- [ ] Ícones e splash screen atualizados
- [ ] Versão e build number incrementados
- [ ] Descrição e screenshots preparados
- [ ] Política de privacidade criada (obrigatório)
- [ ] Termos de uso criados (recomendado)

### Informações Necessárias

- Nome do app
- Descrição curta (80 caracteres)
- Descrição completa
- Screenshots (mínimo 2 por plataforma)
- Categoria
- Palavras-chave (iOS)
- Classificação etária
- Email de contato

### Políticas Obrigatórias

Crie documentos para:
1. Política de Privacidade
2. Termos de Uso (opcional, mas recomendado)

Hospede em um site público e adicione os links no app.json:

```json
{
  "expo": {
    "privacy": "https://seusite.com/privacy",
    "termsOfService": "https://seusite.com/terms"
  }
}
```

---

## 💡 Dicas

1. **Teste muito antes de publicar**: Use TestFlight (iOS) e testes internos (Android)
2. **Versioning**: Sempre incremente a versão ao fazer updates
3. **Backup**: Mantenha backup das credenciais e certificados
4. **Monitoramento**: Configure Firebase Analytics para acompanhar o uso
5. **Feedback**: Adicione um canal de feedback no app

## 🆘 Suporte

Se encontrar problemas:
1. Verifique a documentação oficial
2. Procure no Stack Overflow
3. Consulte os fóruns do Expo
4. Revise os logs de erro cuidadosamente

---

Boa sorte com a publicação! 🚀
