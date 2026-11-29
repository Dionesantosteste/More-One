# Segurança e Avisos de Depreciação

## Resumo

Após `npm install`, é normal ver **avisos de depreciação** e **vulnerabilidades**. Este guia explica o que fazer.

---

## O que já foi feito

### Overrides no `package.json`

Foram adicionados **overrides** para forçar versões mais seguras de dependências transitivas:

- **tar** → `^7.5.7` (corrige vulnerabilidades **high**: path overwrite, symlink poisoning, hardlink traversal – GHSA-8qq5, GHSA-r6q2, GHSA-34x7)
- **undici** → `^6.23.0` (corrige vulnerabilidades **moderate** nas dependências do Firebase: valores insuficientemente aleatórios, DoS, decompressão sem limite)
- **@xmldom/xmldom** → `^0.8.10` (versão 0.7.x não é mais suportada)

Assim você corrige as vulnerabilidades **sem** precisar de `npm audit fix --force` nem subir para Expo 54 (breaking change).

---

## Como corrigir vulnerabilidades

### 1. Correção automática (recomendado)

```bash
npm audit fix
```

Corrige vulnerabilidades que **não exigem** mudanças que quebram compatibilidade.

### 2. Ver o relatório completo

```bash
npm audit
```

Mostra detalhes de cada vulnerabilidade (pacote, severidade, versão afetada).

### 3. Correção forçada (cuidado)

```bash
npm audit fix --force
```

Pode atualizar pacotes de forma que quebre o projeto. Use só se souber o que está fazendo e teste bem depois.

### 4. Scripts no projeto

```bash
npm run audit        # Ver vulnerabilidades
npm run audit:fix    # Aplicar correções seguras
```

---

## Sobre os avisos de depreciação

Muitos avisos vêm de **dependências transitivas** do Expo/React Native (você não instala esses pacotes diretamente). Em geral:

| Aviso | Origem | O que fazer |
|-------|--------|-------------|
| **inflight** | Dependência antiga (ex.: glob) | Ignorar por enquanto; depende de atualização do ecossistema Expo. |
| **@babel/plugin-proposal-*** | Babel (já parte do padrão JS) | Ignorar; o preset do Expo cuida disso. |
| **rimraf** | Ferramentas de build | Ignorar até o Expo atualizar suas dependências. |
| **glob** | Diversos pacotes | Ignorar; override para glob 10+ pode quebrar o build. |
| **@xmldom/xmldom** | Alguma lib que usa XML | Já tratado com override para 0.8.x. |
| **tar** | Pacotes que manipulam arquivos | Já tratado com override para 6.2.2+. |

Ou seja: os avisos de depreciação não impedem o app de funcionar. Eles indicam que, no futuro, o Expo e as libs que ele usa devem atualizar essas dependências.

---

## Depois de alterar dependências

Sempre que mudar `package.json` ou rodar `npm audit fix`:

```bash
rm -rf node_modules package-lock.json
npm install
npm start
```

Assim você garante um install limpo e que o app ainda inicia.

---

## Quando se preocupar

- **Moderate/High no `npm audit`**: tente `npm audit fix` primeiro. Se sobrar algo, avalie caso a caso (pacote, uso no projeto, impacto).
- **Crítica**: priorize. Se `npm audit fix` não resolver, considere atualizar o Expo ou a lib afetada quando houver versão estável.

Para produção, o ideal é:

1. Rodar `npm audit` e `npm run audit:fix` com frequência.
2. Manter Expo e dependências diretas atualizadas dentro do que a documentação do Expo recomenda.

---

## Resumo prático

1. **Overrides** já melhoram `tar` e `@xmldom/xmldom`.
2. Rode **`npm run audit:fix`** (ou `npm audit fix`) após cada `npm install` se quiser manter o projeto mais seguro.
3. **Avisos de depreciação** podem ser ignorados por enquanto; são comuns em projetos Expo.
4. Só use **`npm audit fix --force`** se estiver disposto a testar bem e reverter se algo quebrar.

Se depois de `npm audit fix` ainda aparecerem vulnerabilidades, você pode compartilhar a saída de `npm audit` para analisarmos quais pacotes ainda precisam de atenção.

---

## Se o override do `tar` quebrar o build

O override `tar@^7.5.7` pode, em teoria, incompatibilidade com alguma ferramenta do Expo 52. Se após `rm -rf node_modules package-lock.json && npm install` o projeto não iniciar ou o build falhar:

1. **Reverter só o tar** no `package.json`: troque `"tar": "^7.5.7"` por `"tar": "^6.2.2"` (mitiga parte do risco, mas o audit continuará apontando high para tar).
2. **Ou** planejar upgrade para **Expo 54**, que já usa versões corrigidas (`npm audit fix --force` instala expo@54.x – é breaking change, exige testes).
