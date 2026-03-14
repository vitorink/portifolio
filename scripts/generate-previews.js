const puppeteer = require('puppeteer');
const fs = require('fs');
const path = require('path');

const projects = [
  {
    id: 'vickyai',
    url: 'https://vickyai.dev/',
    name: 'Vicky AI'
  },
  {
    id: 'megapvc',
    url: 'https://megapvc.com.br/',
    name: 'Mega PVC'
  },
  {
    id: 'ivetintas',
    url: 'https://ivetintas.com.br/',
    name: 'IVE Tintas'
  },
  {
    id: 'certificadodigital',
    url: 'https://certificadodigital.secovi.com.br/',
    name: 'Certificado Digital Secovi-SP'
  },
  {
    id: 'ispe',
    url: 'https://www.ispe.com.br/',
    name: 'InCyber - ISPE'
  }
];

const outputDir = path.join(__dirname, '../public/previews');

// Garante que o diretório existe
if (!fs.existsSync(outputDir)) {
  fs.mkdirSync(outputDir, { recursive: true });
}

async function generateScreenshot(project) {
  let browser = null;
  try {
    console.log(`📸 Gerando screenshot de ${project.name}...`);
    
    browser = await puppeteer.launch({
      headless: true,
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-accelerated-2d-canvas',
        '--disable-gpu'
      ]
    });

    const page = await browser.newPage();
    
    // Configura o viewport para desktop (1280x720 = tamanho do card)
    await page.setViewport({
      width: 1280,
      height: 720,
      deviceScaleFactor: 1
    });

    // Navega para a página e espera apenas o DOM carregar (muito mais rápido)
    await page.goto(project.url, {
      waitUntil: 'domcontentloaded', // Apenas DOM, não espera todas as imagens/recursos
      timeout: 15000 // Timeout menor
    });

    // Tenta esperar pelo header/nav (mas não falha se não existir)
    try {
      await page.waitForSelector('header, nav, .header, .navbar, [role="banner"]', { timeout: 3000 });
    } catch (e) {
      // Header não encontrado, continua mesmo assim
    }

    // Espera mínimo para CSS e layout renderizarem (header e hero geralmente carregam rápido)
    await page.waitForTimeout(1000);

    // Gera o screenshot APENAS do viewport visível (primeira seção com header)
    // Não usa fullPage para capturar só o que está visível
    const screenshotPath = path.join(outputDir, `${project.id}.png`);
    await page.screenshot({
      path: screenshotPath,
      fullPage: false, // Apenas viewport visível (hero + header)
      type: 'png',
      quality: 85, // Qualidade reduzida levemente para menor tamanho
      clip: {
        x: 0,
        y: 0,
        width: 1280,
        height: 720
      }
    });

    console.log(`✅ Screenshot de ${project.name} salvo em: ${screenshotPath}`);
    
    await browser.close();
    return screenshotPath;
  } catch (error) {
    console.error(`❌ Erro ao gerar screenshot de ${project.name}:`, error.message);
    if (browser) {
      await browser.close();
    }
    throw error;
  }
}

async function generateAllPreviews() {
  console.log('🚀 Iniciando geração de screenshots...\n');
  
  const startTime = Date.now();
  
  for (const project of projects) {
    try {
      await generateScreenshot(project);
      // Pequeno delay entre screenshots para não sobrecarregar
      await new Promise(resolve => setTimeout(resolve, 1000));
    } catch (error) {
      console.error(`Erro ao processar ${project.name}:`, error);
    }
  }
  
  const endTime = Date.now();
  const duration = ((endTime - startTime) / 1000).toFixed(2);
  
  console.log(`\n✨ Concluído! Todos os screenshots foram gerados em ${duration}s`);
  console.log(`📁 Screenshots salvos em: ${outputDir}`);
}

// Executa o script
generateAllPreviews().catch(error => {
  console.error('Erro fatal:', error);
  process.exit(1);
});

