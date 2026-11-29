# 📱 Guia de Publicação - Apple Store & Google Play

## 🎯 Checklist Antes de Publicar

- [ ] App testado em iOS e Android
- [ ] Ícones atualizados (512x512px)
- [ ] Screenshots preparados
- [ ] Descrição escrita
- [ ] Política de Privacidade criada
- [ ] Conta Apple Developer ($99/ano) OU Google Play ($25 único)

---

## 🍎 APPLE STORE (iOS)

### Pré-requisitos

1. **Conta Apple Developer**
   - Acesse: https://developer.apple.com/
   - Custo: $99/ano
   - Tempo de aprovação: 1-3 dias

2. **Instalar EAS CLI**
```bash
npm install -g eas-cli
eas login
```

### Passo a Passo

#### 1. Atualizar Configurações

Edite `app.json`:
```json
{
  "expo": {
    "name": "One More",
    "slug": "one-more-habit-tracker",
    "version": "1.0.0",
    "ios": {
      "bundleIdentifier": "com.seudominio.onemore",
      "buildNumber": "1.0.0",
      "supportsTablet": true
    }
  }
}
```

#### 2. Criar Build

```bash
eas build --platform ios --profile production
```

Aguarde 15-30 minutos. O build será enviado automaticamente para o App Store Connect.

#### 3. Configurar no App Store Connect

1. Acesse: https://appstoreconnect.apple.com/
2. Clique em "Meus Apps" → "+" → "Novo App"
3. Preencha:
   - **Nome**: One More
   - **Idioma principal**: Português (Brasil)
   - **Bundle ID**: Selecione o que você configurou
   - **SKU**: onemore-habit-tracker
   - **Acesso**: Acesso total

#### 4. Informações do App

**Categoria**: Saúde e fitness

**Descrição** (exemplo):
```
One More é seu companheiro perfeito para construir hábitos duradouros.

RECURSOS:
• Rastreie seus hábitos diários
• Defina metas com prazos
• Visualize seu progresso com gráficos
• Acompanhe sequências de dias consecutivos
• Sincronização automática na nuvem

SIMPLES E EFICAZ:
Interface limpa e intuitiva que torna o rastreamento de hábitos fácil e motivador.

PRIVACIDADE:
Seus dados são seguros e privados, armazenados com criptografia.

Comece hoje a transformar sua vida, um hábito de cada vez!
```

**Palavras-chave**:
```
hábitos, rotina, produtividade, metas, objetivos, saúde, bem-estar, tracking, rastreador, disciplina
```

#### 5. Screenshots

Tamanhos necessários:
- **iPhone 6.7"**: 1290 x 2796 px (obrigatório)
- **iPhone 6.5"**: 1242 x 2688 px (obrigatório)
- **iPad Pro 12.9"**: 2048 x 2732 px (opcional)

Mínimo: 2 screenshots por tamanho

#### 6. Informações Adicionais

- **Classificação etária**: 4+
- **Política de Privacidade**: URL obrigatória
- **Informações de contato**: Seu email
- **Notas de revisão**: Instruções para o revisor (opcional)

#### 7. Enviar para Revisão

1. Selecione o build que foi enviado
2. Preencha todas as informações obrigatórias
3. Clique em "Enviar para Revisão"
4. Aguarde 1-3 dias para aprovação

---

## 🤖 GOOGLE PLAY (Android)

### Pré-requisitos

1. **Conta Google Play Console**
   - Acesse: https://play.google.com/console
   - Custo: $25 (pagamento único)
   - Tempo de aprovação: 1-7 dias

2. **EAS CLI instalado**
```bash
npm install -g eas-cli
eas login
```

### Passo a Passo

#### 1. Atualizar Configurações

Edite `app.json`:
```json
{
  "expo": {
    "name": "One More",
    "slug": "one-more-habit-tracker",
    "version": "1.0.0",
    "android": {
      "package": "com.seudominio.onemore",
      "versionCode": 1,
      "adaptiveIcon": {
        "foregroundImage": "./icon-512.png",
        "backgroundColor": "#121212"
      }
    }
  }
}
```

#### 2. Criar Build (AAB)

```bash
eas build --platform android --profile production
```

Aguarde 15-30 minutos. Baixe o arquivo `.aab` gerado.

#### 3. Criar App no Google Play Console

1. Acesse: https://play.google.com/console
2. Clique em "Criar app"
3. Preencha:
   - **Nome do app**: One More
   - **Idioma padrão**: Português (Brasil)
   - **App ou jogo**: App
   - **Gratuito ou pago**: Gratuito

#### 4. Configurar Ficha da Loja

**Descrição curta** (80 caracteres):
```
Rastreie hábitos, alcance metas e transforme sua rotina
```

**Descrição completa**:
```
One More é seu companheiro perfeito para construir hábitos duradouros e alcançar seus objetivos.

✨ RECURSOS PRINCIPAIS:
• Rastreamento de hábitos diário, semanal ou personalizado
• Definição de metas com prazos
• Estatísticas detalhadas e gráficos de progresso
• Sequências de dias consecutivos
• Sincronização automática na nuvem
• Interface moderna com tema escuro

🎯 POR QUE ONE MORE?
• Simples e intuitivo de usar
• Foco em identidade: conecte hábitos com quem você quer ser
• Visualize seu progresso de forma clara
• Sem anúncios ou distrações

📊 ACOMPANHE SEU PROGRESSO:
• Veja gráficos de atividade semanal
• Monitore suas taxas de conclusão
• Celebre suas sequências
• Identifique padrões e melhore

🔒 PRIVACIDADE:
Seus dados são privados e seguros, armazenados com criptografia no Firebase.

Comece hoje a transformar sua vida, um hábito de cada vez!
```

#### 5. Assets Gráficos

**Ícone do app**:
- 512 x 512 px (PNG)

**Imagem de recursos**:
- 1024 x 500 px (JPG ou PNG)

**Screenshots**:
- Mínimo: 2 screenshots
- Tamanho: 16:9 ou 9:16
- Resolução mínima: 320px no lado menor

#### 6. Categorização

- **Categoria**: Saúde e fitness
- **Tags**: Hábitos, Produtividade, Saúde
- **Classificação de conteúdo**: Preencher questionário (geralmente LIVRE)

#### 7. Fazer Upload do AAB

1. Vá em "Produção" → "Criar nova versão"
2. Faça upload do arquivo `.aab`
3. Preencha as "Notas da versão":
```
Versão inicial do One More!

• Rastreamento de hábitos
• Sistema de metas
• Estatísticas e gráficos
• Sincronização na nuvem
```

#### 8. Política de Privacidade

URL obrigatória. Exemplo de conteúdo:

```
POLÍTICA DE PRIVACIDADE - ONE MORE

Última atualização: [DATA]

1. INFORMAÇÕES QUE COLETAMOS
- Email e senha (para autenticação)
- Dados de hábitos e metas (armazenados no Firebase)

2. COMO USAMOS
- Para fornecer funcionalidades do app
- Para sincronizar seus dados entre dispositivos

3. SEGURANÇA
- Dados criptografados
- Armazenamento seguro no Firebase

4. COMPARTILHAMENTO
- Não compartilhamos seus dados com terceiros

5. SEUS DIREITOS
- Você pode excluir sua conta a qualquer momento

6. CONTATO
[SEU EMAIL]
```

Hospede em: GitHub Pages, Notion, ou qualquer site público.

#### 9. Revisar e Publicar

1. Complete todos os itens obrigatórios
2. Revise as informações
3. Clique em "Enviar para revisão"
4. Aguarde 1-7 dias para aprovação

---

## 🔄 Atualizações Futuras

### iOS

1. Incremente a versão em `app.json`:
```json
{
  "version": "1.0.1",
  "ios": {
    "buildNumber": "1.0.1"
  }
}
```

2. Crie novo build:
```bash
eas build --platform ios --profile production
```

3. No App Store Connect, crie nova versão e selecione o novo build

### Android

1. Incremente a versão em `app.json`:
```json
{
  "version": "1.0.1",
  "android": {
    "versionCode": 2
  }
}
```

2. Crie novo build:
```bash
eas build --platform android --profile production
```

3. No Google Play Console, crie nova versão e faça upload do AAB

---

## 📊 Monitoramento

### Após Publicação

1. **App Store Connect**:
   - Veja downloads e avaliações
   - Responda reviews
   - Monitore crashes

2. **Google Play Console**:
   - Veja estatísticas
   - Responda avaliações
   - Monitore ANRs e crashes

3. **Firebase Analytics** (opcional):
```bash
npm install @react-native-firebase/analytics
```

---

## 💰 Custos

| Item | Apple | Google |
|------|-------|--------|
| Conta Developer | $99/ano | $25 único |
| Firebase | Grátis* | Grátis* |
| Hospedagem | Grátis** | Grátis** |

\* Plano gratuito suficiente para começar
\** GitHub Pages, Vercel, ou Netlify

---

## ⏱️ Timeline Estimado

1. **Preparação**: 1-2 dias
   - Screenshots, descrições, ícones

2. **Build**: 30 minutos
   - Tempo de compilação no EAS

3. **Configuração nas lojas**: 2-4 horas
   - Primeira vez demora mais

4. **Revisão**:
   - Apple: 1-3 dias
   - Google: 1-7 dias

**Total**: ~1 semana até estar nas lojas

---

## 🎉 Após Aprovação

1. **Compartilhe** o link do app
2. **Peça reviews** para amigos e família
3. **Monitore** feedback dos usuários
4. **Planeje** próximas atualizações

---

## 🆘 Problemas Comuns

### Build Falha
```bash
eas build --platform [ios|android] --clear-cache
```

### Rejeição por Privacidade
- Adicione política de privacidade válida
- Explique uso de dados nas notas de revisão

### Rejeição por Bugs
- Teste extensivamente antes de enviar
- Forneça conta de teste se necessário

### Demora na Revisão
- Normal, especialmente no Google Play
- Seja paciente e aguarde

---

## 📞 Suporte

- **Apple**: https://developer.apple.com/support/
- **Google**: https://support.google.com/googleplay/android-developer
- **Expo**: https://docs.expo.dev/

---

**Boa sorte com a publicação! 🚀**

Lembre-se: a primeira publicação é sempre a mais trabalhosa. Depois fica muito mais fácil!
