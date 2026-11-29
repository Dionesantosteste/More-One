# 🛠️ Comandos Úteis - One More

## 📦 Instalação e Setup

```bash
# Instalar dependências
npm install

# Instalar dependências (alternativa)
yarn install

# Limpar cache e reinstalar
rm -rf node_modules package-lock.json
npm install
```

---

## 🚀 Desenvolvimento

### Iniciar o Projeto

```bash
# Iniciar servidor de desenvolvimento
npm start

# Iniciar com cache limpo
npx expo start --clear

# Iniciar em modo tunnel (para testar fora da rede local)
npx expo start --tunnel

# Iniciar apenas iOS
npm run ios

# Iniciar apenas Android
npm run android

# Iniciar web (experimental)
npm run web
```

### Modo de Desenvolvimento

```bash
# Modo desenvolvimento com hot reload
npm start

# Modo produção (para testar performance)
npx expo start --no-dev --minify

# Ver logs detalhados
npx expo start --dev-client
```

---

## 🔧 Manutenção

### Limpar Cache

```bash
# Limpar cache do Expo
npx expo start --clear

# Limpar cache do Metro
npx react-native start --reset-cache

# Limpar tudo
rm -rf node_modules .expo .expo-shared
npm install
```

### Atualizar Dependências

```bash
# Verificar atualizações disponíveis
npm outdated

# Atualizar todas as dependências
npm update

# Atualizar Expo SDK
npx expo upgrade

# Atualizar dependência específica
npm install [package]@latest
```

---

## 📱 Build e Deploy

### EAS Build

```bash
# Instalar EAS CLI globalmente
npm install -g eas-cli

# Login no Expo
eas login

# Configurar EAS Build
eas build:configure

# Build de desenvolvimento (iOS)
eas build --platform ios --profile development

# Build de desenvolvimento (Android)
eas build --platform android --profile development

# Build de preview (APK para teste)
eas build --platform android --profile preview

# Build de produção (iOS)
eas build --platform ios --profile production

# Build de produção (Android AAB)
eas build --platform android --profile production

# Build para ambas as plataformas
eas build --platform all --profile production

# Build com cache limpo
eas build --platform [ios|android] --clear-cache

# Ver status dos builds
eas build:list
```

### Submit para Lojas

```bash
# Submit para App Store
eas submit --platform ios

# Submit para Google Play
eas submit --platform android

# Submit com arquivo específico
eas submit --platform ios --path ./build.ipa
eas submit --platform android --path ./build.aab
```

---

## 🧪 Testes

### Executar Testes (quando implementados)

```bash
# Executar todos os testes
npm test

# Executar testes em modo watch
npm test -- --watch

# Executar testes com coverage
npm test -- --coverage

# Executar testes específicos
npm test -- HabitCard

# Executar testes E2E
npm run test:e2e
```

---

## 🔍 Debug e Diagnóstico

### Logs e Debugging

```bash
# Ver logs do iOS
npx react-native log-ios

# Ver logs do Android
npx react-native log-android

# Abrir React Native Debugger
# (instale primeiro: brew install --cask react-native-debugger)
open "rndebugger://set-debugger-loc?host=localhost&port=8081"

# Inspecionar bundle
npx expo export --dump-sourcemap

# Ver informações do projeto
npx expo doctor

# Diagnosticar problemas
npx expo-doctor
```

### Performance

```bash
# Analisar tamanho do bundle
npx expo export --dump-sourcemap
npx source-map-explorer bundle.js bundle.js.map

# Profile de performance
npx react-native run-android --variant=release
npx react-native run-ios --configuration Release
```

---

## 🗄️ Firebase

### Firestore

```bash
# Instalar Firebase CLI
npm install -g firebase-tools

# Login no Firebase
firebase login

# Inicializar projeto
firebase init

# Deploy de regras do Firestore
firebase deploy --only firestore:rules

# Deploy de índices
firebase deploy --only firestore:indexes

# Emulador local
firebase emulators:start
```

---

## 📊 Analytics e Monitoramento

```bash
# Ver analytics do Expo
eas analytics

# Ver crashes
eas crash-reports

# Ver uso de recursos
eas usage
```

---

## 🔐 Segurança

### Verificar Vulnerabilidades

```bash
# Audit de segurança
npm audit

# Corrigir vulnerabilidades automaticamente
npm audit fix

# Corrigir com breaking changes
npm audit fix --force
```

---

## 📝 Git e Versionamento

### Commits

```bash
# Status
git status

# Adicionar arquivos
git add .

# Commit
git commit -m "feat: adiciona nova funcionalidade"

# Push
git push origin main

# Pull
git pull origin main
```

### Versionamento

```bash
# Incrementar versão patch (1.0.0 -> 1.0.1)
npm version patch

# Incrementar versão minor (1.0.0 -> 1.1.0)
npm version minor

# Incrementar versão major (1.0.0 -> 2.0.0)
npm version major

# Versão específica
npm version 1.2.3
```

---

## 🎨 Formatação e Linting

```bash
# Formatar código (se configurado)
npm run format

# Lint (se configurado)
npm run lint

# Lint e fix
npm run lint:fix
```

---

## 📱 Dispositivos e Simuladores

### iOS

```bash
# Listar simuladores disponíveis
xcrun simctl list devices

# Abrir simulador
open -a Simulator

# Instalar app em simulador específico
npx react-native run-ios --simulator="iPhone 14 Pro"

# Resetar simulador
xcrun simctl erase all
```

### Android

```bash
# Listar emuladores
emulator -list-avds

# Iniciar emulador
emulator -avd Pixel_4_API_30

# Listar dispositivos conectados
adb devices

# Instalar APK
adb install app-release.apk

# Limpar dados do app
adb shell pm clear com.onemore.habittracker

# Ver logs
adb logcat
```

---

## 🔄 Expo Updates (OTA)

```bash
# Publicar update OTA
eas update --branch production --message "Fix: corrige bug crítico"

# Publicar para branch específico
eas update --branch preview

# Ver updates publicados
eas update:list

# Rollback de update
eas update:rollback
```

---

## 📦 Assets e Recursos

### Ícones e Splash

```bash
# Gerar ícones adaptativos
npx expo-optimize

# Gerar splash screen
# (configure em app.json e o Expo gera automaticamente)
```

---

## 🌐 Internacionalização (futuro)

```bash
# Instalar i18n
npm install i18next react-i18next

# Extrair strings para tradução
# (comando depende da biblioteca escolhida)
```

---

## 💾 Backup

### Backup de Dados

```bash
# Backup do código
git push origin main

# Backup do Firebase (via console)
# https://console.firebase.google.com/

# Exportar dados do Firestore
firebase firestore:export gs://[BUCKET_NAME]/[EXPORT_PATH]
```

---

## 🚨 Troubleshooting

### Problemas Comuns

```bash
# Erro: "Unable to resolve module"
npx expo start --clear
rm -rf node_modules && npm install

# Erro: "Command not found: expo"
npm install -g expo-cli

# Erro: Metro bundler não inicia
killall node
npx expo start --clear

# Erro: iOS build falha
cd ios && pod install && cd ..

# Erro: Android build falha
cd android && ./gradlew clean && cd ..

# Erro: Firebase não conecta
# Verifique firebaseConfig.ts e regras do Firestore

# Erro: "Expo Go não abre o app"
# Verifique se está na mesma rede Wi-Fi
# Desative VPN se estiver usando
```

---

## 📚 Documentação

```bash
# Abrir documentação do Expo
npx expo docs

# Abrir documentação do React Native
open https://reactnative.dev/docs/getting-started

# Abrir documentação do Firebase
open https://firebase.google.com/docs
```

---

## 🎯 Atalhos Úteis

### Durante `npm start`

- **`a`** - Abrir no Android
- **`i`** - Abrir no iOS
- **`w`** - Abrir no web
- **`r`** - Reload app
- **`m`** - Toggle menu
- **`?`** - Ver todos os comandos

### No Dispositivo (Expo Go)

- **Shake** - Abrir menu de desenvolvimento
- **Três dedos** - Abrir menu (iOS)
- **Cmd+D** - Menu (iOS Simulator)
- **Cmd+M** - Menu (Android Emulator)

---

## 🔗 Links Rápidos

```bash
# Expo Dashboard
open https://expo.dev/

# Firebase Console
open https://console.firebase.google.com/

# App Store Connect
open https://appstoreconnect.apple.com/

# Google Play Console
open https://play.google.com/console/

# GitHub
open https://github.com/
```

---

## 💡 Dicas

1. **Use `--clear` quando algo estranho acontecer**
2. **Mantenha o Expo CLI atualizado**: `npm install -g expo-cli@latest`
3. **Use EAS Build para produção**, não `expo build`
4. **Teste em dispositivos reais** antes de publicar
5. **Faça backup** antes de updates grandes
6. **Use Git** para controle de versão
7. **Documente mudanças** no CHANGELOG.md
8. **Teste em iOS e Android** sempre

---

## 🆘 Ajuda

```bash
# Ajuda do Expo CLI
npx expo --help

# Ajuda do EAS CLI
eas --help

# Ajuda de comando específico
npx expo start --help
eas build --help

# Versão instalada
npx expo --version
eas --version
```

---

**Salve este arquivo para referência rápida! 📌**
