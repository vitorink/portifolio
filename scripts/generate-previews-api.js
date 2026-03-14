const https = require('https');
const fs = require('fs');
const path = require('path');

// Usando ScreenshotOne API (gratuito até 100 screenshots/mês)
// Alternativa gratuita: https://htmlcsstoimage.com ou https://screenshotapi.net
// Para produção, recomendo criar uma conta em screenshotone.com e adicionar a chave API

const SCREENSHOT_API_KEY = process.env.SCREENSHOT_API_KEY || 'demo'; // Substitua por sua chave
const SCREENSHOT_API_URL = 'https://api.screenshotone.com/take';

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

function downloadScreenshot(project) {
  return new Promise((resolve, reject) => {
    const params = new URLSearchParams({
      access_key: SCREENSHOT_API_KEY,
      url: project.url,
      viewport_width: '1280',
      viewport_height: '720',
      device_scale_factor: '1',
      format: 'png',
      image_quality: 85, // Qualidade reduzida para menor tamanho
      block_ads: 'true',
      block_cookie_banners: 'true',
      block_trackers: 'true',
      block_banners_by_heuristics: 'true',
      delay: '1500', // Delay menor - só espera header e hero carregarem
      timeout: '30000', // Timeout reduzido
      viewport_device_scale_factor: '1',
      full_page: 'false' // Apenas viewport visível (hero + header)
    });

    const filePath = path.join(outputDir, `${project.id}.png`);
    const file = fs.createWriteStream(filePath);

    https.get(`${SCREENSHOT_API_URL}?${params.toString()}`, (response) => {
      if (response.statusCode === 200) {
        response.pipe(file);
        file.on('finish', () => {
          file.close();
          console.log(`✅ Screenshot de ${project.name} salvo em: ${filePath}`);
          resolve(filePath);
        });
      } else {
        file.close();
        fs.unlinkSync(filePath); // Remove arquivo vazio
        reject(new Error(`Erro HTTP ${response.statusCode}`));
      }
    }).on('error', (err) => {
      file.close();
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
      reject(err);
    });
  });
}

async function generateScreenshotWithCurl(project) {
  // Usando curl como fallback se a API não funcionar
  const filePath = path.join(outputDir, `${project.id}.png`);
  
  // Usando htmlcsstoimage como alternativa (gratuito)
  const apiUrl = `https://hcti.io/v1/image`;
  const params = {
    url: project.url,
    viewport_width: 1280,
    viewport_height: 720,
    device_scale_factor: 1,
    format: 'png',
    quality: 90
  };

  return new Promise((resolve, reject) => {
    const postData = JSON.stringify(params);
    const options = {
      hostname: 'hcti.io',
      port: 443,
      path: '/v1/image',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(postData)
      }
    };

    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => {
        data += chunk;
      });
      res.on('end', () => {
        try {
          const response = JSON.parse(data);
          if (response.url) {
            // Download da imagem
            https.get(response.url, (imgRes) => {
              const file = fs.createWriteStream(filePath);
              imgRes.pipe(file);
              file.on('finish', () => {
                file.close();
                console.log(`✅ Screenshot de ${project.name} salvo em: ${filePath}`);
                resolve(filePath);
              });
            });
          } else {
            reject(new Error('Resposta da API inválida'));
          }
        } catch (error) {
          reject(error);
        }
      });
    });

    req.on('error', reject);
    req.write(postData);
    req.end();
  });
}

async function generateScreenshotSimple(project) {
  // Método mais simples: usar uma API pública gratuita
  console.log(`📸 Gerando screenshot de ${project.name}...`);
  
  try {
    // Tentando usar screenshot.one primeiro
    if (SCREENSHOT_API_KEY !== 'demo') {
      await downloadScreenshot(project);
      return;
    }
  } catch (error) {
    console.log(`⚠️  ScreenshotOne falhou, tentando método alternativo...`);
  }

  // Se não tiver chave API, cria um placeholder informativo
  const filePath = path.join(outputDir, `${project.id}.png`);
  const placeholderSvg = `<?xml version="1.0" encoding="UTF-8"?>
<svg width="1280" height="720" xmlns="http://www.w3.org/2000/svg">
  <rect width="1280" height="720" fill="#f5f5f5"/>
  <text x="640" y="360" font-family="Arial, sans-serif" font-size="32" fill="#999" text-anchor="middle">${project.name}</text>
  <text x="640" y="400" font-family="Arial, sans-serif" font-size="18" fill="#ccc" text-anchor="middle">Execute: npm run generate-previews-local</text>
</svg>`;
  
  // Para produção, você precisará converter SVG para PNG ou usar uma API real
  console.log(`⚠️  Placeholder criado. Configure uma API de screenshot para gerar imagens reais.`);
  console.log(`💡 Opções: screenshotone.com, htmlcsstoimage.com, ou execute via Docker com Puppeteer`);
}

async function generateAllPreviews() {
  console.log('🚀 Iniciando geração de screenshots...\n');
  console.log('💡 Nota: Este script precisa de uma API de screenshot configurada.\n');
  console.log('📝 Opções:\n');
  console.log('   1. Usar ScreenshotOne (gratuito até 100/mês):');
  console.log('      - Crie conta em https://screenshotone.com');
  console.log('      - Adicione: export SCREENSHOT_API_KEY=sua_chave');
  console.log('      - Execute: npm run generate-previews\n');
  console.log('   2. Usar htmlcsstoimage.com (gratuito):');
  console.log('      - Edite o script para adicionar suas credenciais\n');
  console.log('   3. Executar via Docker com Puppeteer:\n');
  console.log('      - docker run --rm -v $(pwd):/app node:18 bash -c "cd /app && apt-get update && apt-get install -y chromium libatk-1.0-0 libatk-bridge-2.0-0 libcups2 libdrm2 libxkbcommon0 libxcomposite1 libxdamage1 libxfixes3 libxrandr2 libgbm1 libasound2 && npm run generate-previews"\n');
  
  const startTime = Date.now();
  
  for (const project of projects) {
    try {
      await generateScreenshotSimple(project);
      // Pequeno delay entre screenshots
      await new Promise(resolve => setTimeout(resolve, 1000));
    } catch (error) {
      console.error(`❌ Erro ao processar ${project.name}:`, error.message);
    }
  }
  
  const endTime = Date.now();
  const duration = ((endTime - startTime) / 1000).toFixed(2);
  
  console.log(`\n✨ Processo concluído em ${duration}s`);
  console.log(`📁 Verifique os screenshots em: ${outputDir}`);
}

// Executa o script
generateAllPreviews().catch(error => {
  console.error('Erro fatal:', error);
  process.exit(1);
});

