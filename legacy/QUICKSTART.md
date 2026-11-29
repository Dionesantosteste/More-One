# 🚀 Início Rápido - One More

## ⚡ Começar em 3 Passos

### 1. Instalar Dependências

```bash
cd app-habit-tacker
npm install
```

### 2. Iniciar o Projeto

```bash
npm start
```

### 3. Abrir no Dispositivo

- **Instale o Expo Go** no seu celular (App Store ou Google Play)
- **Escaneie o QR Code** que aparece no terminal
- Pronto! O app vai abrir no seu dispositivo

---

## 📱 Testando o App

### Primeira Vez

1. O app vai mostrar o **onboarding** (3 telas)
2. Depois, a tela de **login/cadastro**
3. Crie uma conta com email e senha
4. Comece a adicionar seus hábitos!

### Funcionalidades para Testar

#### ✅ Hábitos
- Toque no **+** para adicionar um hábito
- Toque no **círculo** para marcar como concluído
- **Pressione e segure** um hábito para ver opções (editar, pular, excluir)

#### 🎯 Metas
- Vá para a aba **Metas**
- Adicione uma meta com prazo
- Marque como concluída quando alcançar

#### 📊 Estatísticas
- Veja seus gráficos de progresso
- Acompanhe suas sequências
- Visualize taxas de conclusão

#### 👤 Perfil
- Veja seu resumo geral
- Faça logout quando quiser

---

## 🔥 Comandos Úteis

```bash
# Iniciar o projeto
npm start

# Limpar cache e reiniciar
npx expo start --clear

# Executar no iOS (Mac apenas)
npm run ios

# Executar no Android
npm run android

# Ver logs
npx expo start --dev-client
```

---

## 🎨 Personalizando

### Mudar Nome do App

Edite `app.json`:
```json
{
  "expo": {
    "name": "Seu Nome Aqui"
  }
}
```

### Mudar Cores

Edite os estilos nos componentes:
- `#BB86FC` - Roxo principal
- `#03DAC6` - Ciano (accent)
- `#121212` - Fundo escuro
- `#1E1E1E` - Superfície

### Adicionar Ícone

Substitua:
- `icon-192.png`
- `icon-512.png`

---

## 🐛 Problemas Comuns

### "Module not found"
```bash
rm -rf node_modules
npm install
npx expo start --clear
```

### "Unable to resolve module"
```bash
npx expo start --clear
```

### App não conecta
- Verifique se está na mesma rede Wi-Fi
- Desative VPN se estiver usando
- Reinicie o Expo Go

### Erro no Firebase
- O Firebase já está configurado!
- Se quiser usar seu próprio, edite `firebaseConfig.ts`

---

## 📦 Próximos Passos

### Para Desenvolvimento
1. Explore o código em `app/` e `components/`
2. Adicione novas funcionalidades
3. Personalize o design

### Para Publicar
1. Leia o `SETUP.md` completo
2. Configure seu próprio Firebase (recomendado)
3. Atualize ícones e informações
4. Faça build com EAS

---

## 📚 Estrutura Rápida

```
app/
├── (tabs)/          # Telas principais
│   ├── index.tsx    # Hábitos
│   ├── goals.tsx    # Metas
│   ├── stats.tsx    # Estatísticas
│   └── profile.tsx  # Perfil
├── onboarding.tsx   # Primeira vez
└── auth.tsx         # Login/Cadastro

components/          # Componentes reutilizáveis
├── Button.tsx
├── HabitCard.tsx
└── GoalCard.tsx
```

---

## 💡 Dicas

1. **Use o Expo Go** para testar rapidamente
2. **Pressione 'r'** no terminal para recarregar
3. **Shake o dispositivo** para abrir o menu de debug
4. **Hot Reload** está ativado - mudanças aparecem automaticamente

---

## 🎯 Recursos

- [Documentação Expo](https://docs.expo.dev/)
- [React Native Docs](https://reactnative.dev/)
- [Firebase Docs](https://firebase.google.com/docs)

---

**Pronto para começar? Execute `npm start` e divirta-se! 🎉**
