import { Lead } from '../types/lead';
import axios from 'axios';

const OPENAI_API_KEY = process.env.REACT_APP_OPENAI_API_KEY || '';
const OPENAI_API_URL = 'https://api.openai.com/v1/chat/completions';

// Extrai informações do lead usando IA
export const extractLeadInfoWithAI = async (conversation: Array<{sender: string; text: string}>): Promise<Partial<Lead>> => {
  try {
    const conversationText = conversation
      .filter(m => m.sender === 'user')
      .map(m => m.text)
      .join('\n');

    if (!conversationText.trim()) {
      return {};
    }

    const prompt = `Analise a seguinte conversa e extraia APENAS as informações solicitadas. Responda APENAS com um JSON válido, sem texto adicional.

Conversa:
${conversationText}

Extraia as seguintes informações (se disponíveis):
- name: Nome completo da pessoa (apenas o nome, sem títulos ou cargos)
- email: Email da pessoa
- phone: Telefone da pessoa (apenas números e formatação básica)
- company: Nome da empresa onde trabalha (APENAS o nome da empresa, sem palavras como "trabalho na", "empresa", etc.)
- budget: Orçamento disponível mencionado (formato: "R$ 1000" ou "€ 500" ou "$ 2000")

Se alguma informação não estiver disponível, use null.

Responda APENAS com JSON no formato:
{
  "name": "Nome da Pessoa" ou null,
  "email": "email@exemplo.com" ou null,
  "phone": "11999999999" ou null,
  "company": "Nome da Empresa" ou null,
  "budget": "R$ 1000" ou null
}`;

    const response = await axios.post(
      OPENAI_API_URL,
      {
        model: 'gpt-4o-mini',
        messages: [
          {
            role: 'system',
            content: 'Você é um assistente especializado em extrair informações estruturadas de conversas. Sempre responda APENAS com JSON válido, sem texto adicional.'
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        temperature: 0.3,
        max_tokens: 200,
      },
      {
        headers: {
          'Authorization': `Bearer ${OPENAI_API_KEY}`,
          'Content-Type': 'application/json',
        },
      }
    );

    const aiResponse = response.data.choices[0]?.message?.content?.trim() || '{}';
    
    // Remove markdown code blocks se presente
    const cleanResponse = aiResponse.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
    
    const extracted = JSON.parse(cleanResponse);
    
    const result: Partial<Lead> = {};
    
    if (extracted.name && typeof extracted.name === 'string' && extracted.name !== 'null') {
      result.name = extracted.name.trim();
    }
    
    if (extracted.email && typeof extracted.email === 'string' && extracted.email !== 'null') {
      result.email = extracted.email.trim();
    }
    
    if (extracted.phone && typeof extracted.phone === 'string' && extracted.phone !== 'null') {
      result.phone = extracted.phone.trim();
    }
    
    if (extracted.company && typeof extracted.company === 'string' && extracted.company !== 'null') {
      result.company = extracted.company.trim();
    }
    
    if (extracted.budget && typeof extracted.budget === 'string' && extracted.budget !== 'null') {
      result.budget = extracted.budget.trim();
    }

    return result;
  } catch (error) {
    console.error('Erro ao extrair informações com IA:', error);
    // Fallback para método regex se IA falhar
    return extractLeadInfo(conversation);
  }
};

// Extrai informações do lead a partir das mensagens da conversa (método regex - fallback)
export const extractLeadInfo = (messages: Array<{sender: string; text: string}>): Partial<Lead> => {
  const info: Partial<Lead> = {};
  const fullText = messages.map(m => m.text).join(' ').toLowerCase();

  // Extrai email
  const emailRegex = /[\w\.-]+@[\w\.-]+\.\w+/gi;
  const emailMatch = fullText.match(emailRegex);
  if (emailMatch) {
    info.email = emailMatch[0];
  }

  // Extrai telefone (vários formatos)
  const phoneRegex = /(?:\+?\d{1,3}[\s-]?)?\(?\d{2,3}\)?[\s-]?\d{4,5}[\s-]?\d{4}/g;
  const phoneMatch = fullText.match(phoneRegex);
  if (phoneMatch) {
    info.phone = phoneMatch[0].replace(/\s+/g, '');
  }

  // Tenta identificar nome em todas as mensagens do usuário
  const userMessages = messages.filter(m => m.sender === 'user');
  if (userMessages.length > 0) {
    // Procura por padrões como "meu nome é", "sou o", "me chamo", etc.
    const namePatterns = [
      /(?:meu nome|my name|mi nombre)\s+(?:é|eh|e|is|es)\s+([A-ZÀ-ÿ][a-zà-ÿ]+(?:\s+[A-ZÀ-ÿ][a-zà-ÿ]+)*)/i,
      /(?:sou|i am|soy)\s+(?:o|a|the|el|la)\s+([A-ZÀ-ÿ][a-zà-ÿ]+(?:\s+[A-ZÀ-ÿ][a-zà-ÿ]+)*)/i,
      /(?:eu sou|i'm|soy)\s+([A-ZÀ-ÿ][a-zà-ÿ]+(?:\s+[A-ZÀ-ÿ][a-zà-ÿ]+)*)/i,
      /(?:me chamo|i'm called|me llamo)\s+([A-ZÀ-ÿ][a-zà-ÿ]+(?:\s+[A-ZÀ-ÿ][a-zà-ÿ]+)*)/i,
      /(?:pode me chamar|you can call me|puedes llamarme)\s+(?:de|of|de)?\s*([A-ZÀ-ÿ][a-zà-ÿ]+(?:\s+[A-ZÀ-ÿ][a-zà-ÿ]+)*)/i,
      /^([A-ZÀ-ÿ][a-zà-ÿ]+(?:\s+[A-ZÀ-ÿ][a-zà-ÿ]+){0,2})$/i // Nome isolado (máximo 3 palavras)
    ];

    // Procura em todas as mensagens do usuário
    for (const userMsg of userMessages) {
      const text = userMsg.text;
      for (const pattern of namePatterns) {
        const match = text.match(pattern);
        if (match) {
          const extractedName = match[match.length - 1].trim();
          // Valida se parece um nome (2-3 palavras, sem números, sem caracteres especiais exceto acentos)
          if (extractedName.length >= 2 && extractedName.length <= 50 && /^[A-ZÀ-ÿ][a-zà-ÿ]+(?:\s+[A-ZÀ-ÿ][a-zà-ÿ]+){0,2}$/.test(extractedName)) {
            info.name = extractedName.split(' ').map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()).join(' ');
            break;
          }
        }
      }
      if (info.name) break;
    }
  }

  // Tenta identificar empresa (mais específico para pegar só o nome)
  const companyPatterns = [
    /(?:trabalho|work|trabajo)\s+(?:na|no|em|at|in|en)\s+([A-ZÀ-ÿ][a-zA-ZÀ-ÿ0-9\s&.-]{1,40}?)(?:\s|,|\.|$)/i,
    /(?:sou|i'm|soy)\s+(?:da|do|de|from|de)\s+([A-ZÀ-ÿ][a-zA-ZÀ-ÿ0-9\s&.-]{1,40}?)(?:\s|,|\.|$)/i,
    /(?:minha|my|mi)\s+empresa\s+(?:é|eh|e|is|es)\s+([A-ZÀ-ÿ][a-zA-ZÀ-ÿ0-9\s&.-]{1,40}?)(?:\s|,|\.|$)/i,
    /empresa\s+(?:é|eh|e|is|es)\s+([A-ZÀ-ÿ][a-zA-ZÀ-ÿ0-9\s&.-]{1,40}?)(?:\s|,|\.|$)/i,
    /company\s+(?:is|name|es)\s+([A-ZÀ-ÿ][a-zA-ZÀ-ÿ0-9\s&.-]{1,40}?)(?:\s|,|\.|$)/i
  ];

  for (const pattern of companyPatterns) {
    const match = fullText.match(pattern);
    if (match && match[1]) {
      const companyName = match[1].trim();
      // Remove palavras comuns que podem ter sido capturadas
      const cleanName = companyName
        .replace(/\s+(e|and|y|o|a|da|do|de|the)\s+/gi, ' ')
        .replace(/\s+/g, ' ')
        .trim();
      
      // Valida que é um nome de empresa razoável (1-40 caracteres, sem muitos números)
      if (cleanName.length >= 2 && cleanName.length <= 40 && cleanName.match(/[a-zA-ZÀ-ÿ]/)) {
        info.company = cleanName;
        break;
      }
    }
  }

  // Tenta identificar orçamento/budget (mais específico)
  const budgetPatterns = [
    /(?:meu|tenho|disponível|budget|orçamento)\s+(?:de|é|eh|e|é de|é de|de|é|is)?\s*([R$€$]?\s*\d{1,3}(?:[.,]\d{3})*(?:[.,]\d{2})?)/gi,
    /(?:orçamento|budget|valor disponível|quanto posso|quanto tenho)\s*:?\s*([R$€$]?\s*\d{1,3}(?:[.,]\d{3})*(?:[.,]\d{2})?)/gi,
    /(?:investir|gastar|pagar|até|máximo|mínimo)\s+(?:de|é|eh|e)?\s*([R$€$]?\s*\d{1,3}(?:[.,]\d{3})*(?:[.,]\d{2})?)/gi,
    /([R$€$]\s*\d{1,3}(?:[.,]\d{3})*(?:[.,]\d{2})?)\s+(?:de|para|orçamento|budget)/gi
  ];

  const allMatches: string[] = [];
  for (const pattern of budgetPatterns) {
    const matches = fullText.match(pattern);
    if (matches && matches.length > 0) {
      allMatches.push(...matches);
    }
  }
  
  if (allMatches.length > 0) {
    // Processa todos os valores encontrados
    const values = allMatches.map(match => {
      // Remove símbolos de moeda e espaços, mantém apenas números
      let valueStr = match.replace(/[R$€$,\s]/g, '');
      // Se tiver ponto como separador de milhar, remove
      if (valueStr.includes('.') && valueStr.split('.')[valueStr.split('.').length - 1].length === 2) {
        // Tem decimais, mantém ponto mas remove pontos de milhar
        valueStr = valueStr.replace(/\.(?=\d{3})/g, '');
      } else {
        // Remove todos os pontos (são separadores de milhar)
        valueStr = valueStr.replace(/\./g, '');
      }
      // Substitui vírgula por ponto para parseFloat
      valueStr = valueStr.replace(',', '.');
      return parseFloat(valueStr);
    }).filter(v => !isNaN(v) && v > 0);
    
    if (values.length > 0) {
      // Pega o maior valor mencionado (geralmente é o orçamento)
      const maxValue = Math.max(...values);
      
      // Detecta a moeda usada (prioriza R$, depois $, depois €)
      let currency = '';
      const currencyMatch = allMatches.join(' ').match(/[R$€$]/);
      if (currencyMatch) {
        currency = currencyMatch[0] === 'R' ? 'R$' : currencyMatch[0];
      }
      
      // Formata o valor
      if (currency) {
        info.budget = `${currency} ${maxValue.toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
      } else {
        info.budget = maxValue.toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
      }
    }
  }

  // Determina qualificação baseada em palavras-chave
  const hotKeywords = ['orçamento', 'contratar', 'contrato', 'começar', 'quando', 'prazo', 'preço', 'quanto custa', 'quanto é'];
  const warmKeywords = ['interesse', 'gostaria', 'preciso', 'projeto', 'desenvolver'];
  
  const hasHotKeywords = hotKeywords.some(keyword => fullText.includes(keyword));
  const hasWarmKeywords = warmKeywords.some(keyword => fullText.includes(keyword));
  
  if (hasHotKeywords && (info.email || info.phone)) {
    info.qualificationStatus = 'quente';
  } else if (hasWarmKeywords || info.email || info.phone) {
    info.qualificationStatus = 'morno';
  }

  return info;
};

