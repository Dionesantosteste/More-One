# Atualização para Expo SDK 54

O projeto foi atualizado de **Expo SDK 52** para **Expo SDK 54**.

## Alterações realizadas

### package.json

| Pacote | Antes (SDK 52) | Depois (SDK 54) |
|--------|----------------|-----------------|
| expo | ~52.0.0 | ~54.0.0 |
| expo-router | ~4.0.0 | ~6.0.22 |
| react | 18.3.1 | 19.1.0 |
| react-native | 0.76.5 | 0.81.1 |
| react-native-safe-area-context | 4.12.0 | ~5.6.0 |
| react-native-screens | ~4.2.0 | ~5.0.0 |
| @types/react | ~18.3.12 | ~19.0.0 |

### app.json

- O Expo SDK 54 define automaticamente `compileSdkVersion` e `targetSdkVersion` no build (36 para Android). Não é necessário alterar o `app.json`.

### Node.js

- **Exigido**: Node.js **>= 20.19.0** (configurado em `engines` no `package.json`).

## Como aplicar a atualização

1. **Node.js**: use Node 20.19.x ou superior.
   ```bash
   node -v   # deve ser v20.19.x ou maior
   ```

2. **Limpar e reinstalar dependências**:
   ```bash
   rm -rf node_modules package-lock.json
   npm install
   ```

3. **Ajustar versões com o Expo** (recomendado):
   ```bash
   npx expo install --fix
   ```
   Isso alinha todas as dependências do Expo ao SDK 54.

4. **Subir o app**:
   ```bash
   npm start
   ```

## Requisitos do SDK 54

- **React Native**: 0.81.x  
- **React**: 19.1.x  
- **Android**: compileSdkVersion 36, targetSdkVersion 36  
- **iOS**: Xcode 16.1+, iOS 15.1+  
- **Node.js**: 20.19.x  

## Possíveis erros e soluções

### Erro de tipos do React

Se aparecer erro de tipo com `@types/react`:

```bash
npm install @types/react@~19.0.0 --save-dev
```

### Erro no expo-router

O expo-router 6 mantém a mesma estrutura de pastas e uso de `Stack` e `Tabs`. Se algo quebrar, confira a [documentação do Expo Router](https://docs.expo.dev/router/introduction/).

### Pacote incompatível

Se algum pacote (ex.: `react-native-chart-kit`, `@react-native-community/datetimepicker`) falhar com RN 0.81:

1. Verifique no [React Native Directory](https://reactnative.directory/) se há versão compatível.
2. Rode `npx expo install --fix` para tentar versões compatíveis.
3. Se não houver suporte, considere trocar por outra biblioteca ou aguardar atualização.

### Build iOS/Android

Para gerar build nativo após a atualização:

```bash
npx expo prebuild --clean
```

Depois use EAS Build ou build local como antes.

## Referências

- [Expo SDK 54 – Documentação](https://docs.expo.dev/versions/v54.0.0/)
- [Changelog SDK 54](https://expo.dev/changelog/sdk-54)
- [Guia de upgrade do Expo](https://docs.expo.dev/workflow/upgrading-expo-sdk-walkthrough/)
