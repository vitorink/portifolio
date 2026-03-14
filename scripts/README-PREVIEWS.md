# Geração de Screenshots dos Projetos

Este diretório contém scripts para gerar screenshots/previews dos sites do portfólio que são exibidos nos cards do carrossel.

## ⚡ Otimização: Apenas Primeira Seção

Os scripts foram otimizados para capturar **apenas a primeira seção** (header + hero) de cada site:
- ✅ **Muito mais rápido**: Não espera todo o site carregar
- ✅ **Menos travamentos**: Timeout reduzido e espera apenas pelo DOM
- ✅ **Foco no essencial**: Header e hero são o que importa no preview
- ✅ **Menor tamanho**: Arquivos PNG menores

## Por que usar screenshots em cache?

- **Performance**: Evita carregar múltiplos iframes simultaneamente
- **Velocidade**: Preview instantâneo dos sites
- **Economia de recursos**: Reduz carga no navegador e nos servidores dos sites

## Métodos disponíveis

### 1. Usando Docker (Recomendado)

Este método resolve todos os problemas de dependências automaticamente:

```bash
npm run generate-previews:docker
```

Ou manualmente:

```bash
bash scripts/generate-previews-docker.sh
```

### 2. Usando API de Screenshot (Mais simples)

Requere uma conta gratuita em um serviço de screenshot:

**Opção A: ScreenshotOne (100 screenshots/mês grátis)**
1. Crie conta em https://screenshotone.com
2. Obtenha sua chave API
3. Configure: `export SCREENSHOT_API_KEY=sua_chave`
4. Execute: `npm run generate-previews:api`

**Opção B: HTML/CSS to Image (grátis)**
1. Crie conta em https://htmlcsstoimage.com
2. Edite `scripts/generate-previews-api.js` com suas credenciais
3. Execute: `npm run generate-previews:api`

### 3. Local com Puppeteer (Requere dependências)

Se você tem Chrome instalado localmente:

```bash
# Instalar dependências do sistema (Ubuntu/Debian)
sudo apt-get update
sudo apt-get install -y \
  chromium-browser \
  libatk-1.0-0 \
  libatk-bridge-2.0-0 \
  libcups2 \
  libdrm2 \
  libxkbcommon0 \
  libxcomposite1 \
  libxdamage1 \
  libxfixes3 \
  libxrandr2 \
  libgbm1 \
  libasound2

# Gerar screenshots
npm run generate-previews
```

## Estrutura dos arquivos

Os screenshots são salvos em: `public/previews/`

```
public/previews/
├── vickyai.png
├── megapvc.png
├── ivetintas.png
├── certificadodigital.png
└── ispe.png
```

## Atualização periódica

Para manter os screenshots atualizados, você pode:

1. **Cron Job** (recomendado):
```bash
# Adicionar ao crontab (executa diariamente às 3h da manhã)
0 3 * * * cd /root/portfolio && npm run generate-previews:docker
```

2. **GitHub Actions** (se o código estiver no GitHub):
```yaml
name: Update Screenshots
on:
  schedule:
    - cron: '0 3 * * *' # Diariamente às 3h
  workflow_dispatch: # Permitir execução manual

jobs:
  generate:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
      - run: npm install
      - run: npm run generate-previews:docker
      - uses: actions/upload-artifact@v3
        with:
          name: screenshots
          path: public/previews/
```

3. **Manual**: Execute quando fizer atualizações nos sites dos projetos

## Troubleshooting

### Erro: "cannot open shared libraries"
→ Use o método Docker: `npm run generate-previews:docker`

### Erro: "Failed to launch browser"
→ Instale as dependências do sistema ou use Docker/API

### Screenshots não aparecem no site
→ Verifique se os arquivos estão em `public/previews/` e têm os nomes corretos:
- vickyai.png
- megapvc.png
- ivetintas.png
- certificadodigital.png
- ispe.png

### Como funciona a otimização de primeira seção?

O script usa estratégias para capturar apenas o necessário:

1. **`waitUntil: 'domcontentloaded'`**: Espera apenas o DOM, não todos os recursos
2. **Timeout reduzido**: 15s em vez de 30s
3. **Espera pelo header**: Tenta encontrar header/nav (mas não falha se não existir)
4. **Delay mínimo**: Apenas 1s para CSS renderizar
5. **Viewport fixo**: Captura exatamente 1280x720px (tamanho do card)
6. **`fullPage: false`**: Não captura página inteira, só o visível

Isso resulta em:
- ⚡ **3-5x mais rápido** que capturar página completa
- 💾 **Arquivos menores** (menos dados = menos processamento)
- 🚫 **Menos travamentos** (timeout menor = falha mais rápida se houver problema)

### Preciso de screenshots em diferentes resoluções?
Edite `scripts/generate-previews.js` e ajuste:
```javascript
await page.setViewport({
  width: 1920,  // Largura desejada
  height: 1080, // Altura desejada
  deviceScaleFactor: 2 // Para retina displays
});
```

### Quero capturar mais do site (não só header + hero)?
Edite `scripts/generate-previews.js` e altere:
```javascript
// Para capturar mais conteúdo, aumente a altura do viewport:
await page.setViewport({
  width: 1280,
  height: 1440, // Altura maior para capturar mais seções
  deviceScaleFactor: 1
});

// E ajuste o clip do screenshot:
clip: {
  x: 0,
  y: 0,
  width: 1280,
  height: 1440 // Mesma altura do viewport
}
```

