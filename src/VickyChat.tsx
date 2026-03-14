import React, { useState, useRef, useEffect } from 'react';
import axios from 'axios';
import './VickyChat.css';
import { leadStorage } from './services/leadStorage';
import { extractLeadInfo, extractLeadInfoWithAI } from './utils/leadExtractor';
import { Lead, ConversationMessage } from './types/lead';

interface Message {
  id: number;
  text: string;
  sender: 'user' | 'vicky';
  timestamp: Date;
}

interface VickyChatProps {
  language?: 'PT' | 'EN' | 'ES';
}

const OPENAI_API_KEY = process.env.REACT_APP_OPENAI_API_KEY || '';
const OPENAI_API_URL = 'https://api.openai.com/v1/chat/completions';

const translations = {
  PT: {
    welcome1: 'Oi! Sou a Vicky 👋',
    welcome2: 'Qual seu nome? Como posso te ajudar hoje?',
    online: 'Online',
    typing: 'Digitando...',
    typingPlaceholder: 'Vicky está digitando...',
    inputPlaceholder: 'Digite sua mensagem...',
    ariaLabel: 'Abrir chat da Vicky',
  },
  EN: {
    welcome1: 'Hi! I\'m Vicky 👋',
    welcome2: 'What\'s your name? How can I help you today?',
    online: 'Online',
    typing: 'Typing...',
    typingPlaceholder: 'Vicky is typing...',
    inputPlaceholder: 'Type your message...',
    ariaLabel: 'Open Vicky chat',
  },
  ES: {
    welcome1: '¡Hola! Soy Vicky 👋',
    welcome2: '¿Cuál es tu nombre? ¿Cómo puedo ayudarte hoy?',
    online: 'En línea',
    typing: 'Escribiendo...',
    typingPlaceholder: 'Vicky está escribiendo...',
    inputPlaceholder: 'Escribe tu mensaje...',
    ariaLabel: 'Abrir chat de Vicky',
  },
};

interface ActiveChat {
  id: string;
  leadId: string;
  title: string;
  lastMessage?: string;
  timestamp: Date;
}

const VickyChat: React.FC<VickyChatProps> = ({ language = 'PT' }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [activeChats, setActiveChats] = useState<ActiveChat[]>([]);
  const [currentChatId, setCurrentChatId] = useState<string | null>(null);
  const [showScrollButton, setShowScrollButton] = useState(false);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const [notification, setNotification] = useState<string | null>(null);
  const [humanTakeoverNotification, setHumanTakeoverNotification] = useState<string | null>(null);
  const chatRef = useRef<HTMLDivElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const chatWindowRef = useRef<HTMLDivElement>(null);
  const badgesContainerRef = useRef<HTMLDivElement>(null);
  const conversationHistory = useRef<Array<{role: 'system' | 'user' | 'assistant'; content: string}>>([]);
  const currentLeadIdRef = useRef<string | null>(null);

  // Restaura chats abertos do localStorage ao montar componente
  useEffect(() => {
    if (typeof window !== 'undefined') {
      try {
        const savedChats = localStorage.getItem('vicky_active_chats');
        if (savedChats) {
          const chatsData = JSON.parse(savedChats);
          const now = new Date();
          const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000); // 7 dias
          
          // Filtra apenas chats recentes (últimos 7 dias)
          const validChats: ActiveChat[] = chatsData.chats.filter((chat: any) => {
            const chatDate = new Date(chat.timestamp);
            return chatDate >= sevenDaysAgo;
          }).map((chat: any) => ({
            ...chat,
            timestamp: new Date(chat.timestamp)
          }));
          
          if (validChats.length > 0) {
            setActiveChats(validChats);
            
            // Restaura o chat atual se existir
            if (chatsData.currentChatId) {
              const currentChat = validChats.find(c => c.id === chatsData.currentChatId);
              if (currentChat) {
                setCurrentChatId(currentChat.id);
                currentLeadIdRef.current = currentChat.leadId;
                
                // Restaura mensagens do lead
                const lead = leadStorage.getLeadById(currentChat.leadId);
                if (lead) {
                  const restoredMessages: Message[] = lead.conversationHistory.map((msg, index) => ({
                    id: index + 1,
                    text: msg.text,
                    sender: (msg.sender === 'vicky' || msg.sender === 'agent') ? 'vicky' : 'user',
                    timestamp: new Date(msg.timestamp)
                  }));
                  
                  if (restoredMessages.length > 0) {
                    setMessages(restoredMessages);
                    
                    // Restaura conversationHistory para a API
                    conversationHistory.current = [];
                    conversationHistory.current.push({ 
                      role: 'system', 
                      content: getSystemPrompt() 
                    });
                    
                    lead.conversationHistory.forEach(msg => {
                      if (msg.sender === 'user') {
                        conversationHistory.current.push({
                          role: 'user',
                          content: msg.text
                        });
                      } else if (msg.sender === 'vicky' || msg.sender === 'agent') {
                        conversationHistory.current.push({
                          role: 'assistant',
                          content: msg.text
                        });
                      }
                    });
                  }
                }
              }
            }
          } else {
            // Remove dados antigos
            localStorage.removeItem('vicky_active_chats');
          }
        }
      } catch (error) {
        console.error('Erro ao restaurar chats:', error);
      }
    }
  }, []);

  // Restaura lead e mensagens quando componente monta (backup para vicky_current_lead_id)
  useEffect(() => {
    if (typeof window !== 'undefined' && !currentLeadIdRef.current && messages.length === 0) {
      const savedLeadId = localStorage.getItem('vicky_current_lead_id');
      if (savedLeadId) {
        const existingLead = leadStorage.getLeadById(savedLeadId);
        if (existingLead) {
          const now = new Date();
          const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
          
          // Restaura apenas se for recente (últimos 7 dias)
          if (existingLead.lastContactAt >= sevenDaysAgo) {
            currentLeadIdRef.current = existingLead.id;
            
            // Restaura mensagens do lead se houver
            if (existingLead.conversationHistory.length > 0) {
              const restoredMessages: Message[] = existingLead.conversationHistory.map((msg, index) => ({
                id: index + 1,
                text: msg.text,
                sender: (msg.sender === 'vicky' || msg.sender === 'agent') ? 'vicky' : 'user',
                timestamp: new Date(msg.timestamp)
              }));
              
              setMessages(restoredMessages);
              
              // Restaura conversationHistory
              conversationHistory.current = [];
              conversationHistory.current.push({ 
                role: 'system', 
                content: getSystemPrompt() 
              });
              
              existingLead.conversationHistory.forEach(msg => {
                if (msg.sender === 'user') {
                  conversationHistory.current.push({ role: 'user', content: msg.text });
                } else if (msg.sender === 'vicky' || msg.sender === 'agent') {
                  conversationHistory.current.push({ role: 'assistant', content: msg.text });
                }
              });
            }
          } else {
            // Lead muito antigo, remove do localStorage
            localStorage.removeItem('vicky_current_lead_id');
          }
        }
      }
    }
  }, []); // Executa apenas uma vez ao montar

  // Atualiza mensagens em tempo real quando o chat está aberto
  useEffect(() => {
    if (isOpen && currentChatId && currentLeadIdRef.current) {
      const updateMessages = () => {
        const lead = leadStorage.getLeadById(currentLeadIdRef.current!);
        if (lead) {
          const newMessages: Message[] = lead.conversationHistory.map((msg, index) => ({
            id: index + 1,
            text: msg.text,
            sender: (msg.sender === 'vicky' || msg.sender === 'agent') ? 'vicky' : 'user',
            timestamp: new Date(msg.timestamp)
          }));
          
          // Atualiza apenas se houver mais mensagens no leadStorage
          // Isso evita sobrescrever mensagens que acabaram de ser adicionadas localmente
          setMessages(prevMessages => {
            if (newMessages.length > prevMessages.length) {
              return newMessages;
            }
            // Se o número é igual, compara o conteúdo para detectar mudanças
            if (newMessages.length === prevMessages.length && newMessages.length > 0) {
              const lastNewMsg = newMessages[newMessages.length - 1];
              const lastPrevMsg = prevMessages[prevMessages.length - 1];
              if (lastNewMsg.text !== lastPrevMsg.text || lastNewMsg.sender !== lastPrevMsg.sender) {
                return newMessages;
              }
            }
            return prevMessages;
          });
        }
      };
      
      // Atualiza periodicamente (não imediatamente para evitar sobrescrever mensagens locais)
      const interval = setInterval(updateMessages, 2000); // Verifica a cada 2 segundos
      return () => clearInterval(interval);
    }
  }, [isOpen, currentChatId]);

  // Desabilita scroll do body no mobile quando chat está aberto
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const isMobile = window.innerWidth <= 768;
      
      if (isOpen && isMobile) {
        // Salva a posição atual do scroll
        const scrollY = window.scrollY;
        document.body.style.position = 'fixed';
        document.body.style.top = `-${scrollY}px`;
        document.body.style.width = '100%';
        document.body.style.overflow = 'hidden';
        
        return () => {
          // Restaura o scroll quando fechar
          document.body.style.position = '';
          document.body.style.top = '';
          document.body.style.width = '';
          document.body.style.overflow = '';
          window.scrollTo(0, scrollY);
        };
      }
    }
  }, [isOpen]);

  // Ajusta altura do chat quando o teclado abrir no mobile
  useEffect(() => {
    if (typeof window !== 'undefined' && isOpen) {
      const isMobile = window.innerWidth <= 768;
      
      if (!isMobile || !chatWindowRef.current) return;

      const chatWindow = chatWindowRef.current;
      const initialHeight = window.visualViewport?.height || window.innerHeight;

      const handleViewportChange = () => {
        if (window.visualViewport && chatWindow) {
          const viewportHeight = window.visualViewport.height;
          const heightDifference = initialHeight - viewportHeight;
          
          // Se o teclado estiver aberto (viewport menor que a altura inicial)
          if (heightDifference > 150) {
            chatWindow.style.height = `${viewportHeight}px`;
            chatWindow.style.bottom = '0';
            chatWindow.style.top = `${window.visualViewport.offsetTop}px`;
          } else {
            // Teclado fechado
            chatWindow.style.height = '100vh';
            chatWindow.style.height = '100dvh';
            chatWindow.style.bottom = '0';
            chatWindow.style.top = '0';
          }
        }
      };

      // Usa visualViewport API se disponível (melhor suporte para teclado)
      if (window.visualViewport) {
        window.visualViewport.addEventListener('resize', handleViewportChange);
        window.visualViewport.addEventListener('scroll', handleViewportChange);
      } else {
        // Fallback para browsers sem visualViewport
        window.addEventListener('resize', handleViewportChange);
      }

      return () => {
        if (window.visualViewport) {
          window.visualViewport.removeEventListener('resize', handleViewportChange);
          window.visualViewport.removeEventListener('scroll', handleViewportChange);
        } else {
          window.removeEventListener('resize', handleViewportChange);
        }
        
        if (chatWindow) {
          chatWindow.style.height = '';
          chatWindow.style.bottom = '';
          chatWindow.style.top = '';
        }
      };
    }
  }, [isOpen]);

  // Fecha o chat ao clicar fora
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (chatRef.current && !chatRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Função para fazer scroll horizontal nos badges
  const scrollBadges = (direction: 'left' | 'right') => {
    if (badgesContainerRef.current) {
      const scrollAmount = 200;
      const currentScroll = badgesContainerRef.current.scrollLeft;
      const newScroll = direction === 'right' 
        ? currentScroll + scrollAmount 
        : currentScroll - scrollAmount;
      
      badgesContainerRef.current.scrollTo({
        left: newScroll,
        behavior: 'smooth'
      });
    }
  };

  // Verifica se há overflow horizontal nos badges e posição do scroll
  useEffect(() => {
    const checkOverflow = () => {
      if (badgesContainerRef.current) {
        const container = badgesContainerRef.current;
        const hasOverflow = container.scrollWidth > container.clientWidth;
        setShowScrollButton(hasOverflow);
        
        // Verifica posição do scroll
        setCanScrollLeft(container.scrollLeft > 0);
        setCanScrollRight(
          container.scrollLeft < (container.scrollWidth - container.clientWidth - 10)
        );
      }
    };

    checkOverflow();
    
    const container = badgesContainerRef.current;
    if (container) {
      container.addEventListener('scroll', checkOverflow);
    }
    
    window.addEventListener('resize', checkOverflow);
    
    // Revalida após mudanças nos chats
    const timeoutId = setTimeout(checkOverflow, 100);
    
    return () => {
      if (container) {
        container.removeEventListener('scroll', checkOverflow);
      }
      window.removeEventListener('resize', checkOverflow);
      clearTimeout(timeoutId);
    };
  }, [activeChats]);

  useEffect(() => {
    if (isOpen && messages.length === 0) {
      conversationHistory.current = [];
      // Inicializa com o system prompt
      conversationHistory.current.push({ 
        role: 'system', 
        content: getSystemPrompt() 
      });
    }
  }, [isOpen, messages.length]);

  // Escuta eventos para fechar o chat quando outros dropdowns abrem
  useEffect(() => {
    const handleCloseVickyChat = () => {
      if (isOpen) {
        setIsOpen(false);
      }
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('closeVickyChat', handleCloseVickyChat);
      return () => {
        window.removeEventListener('closeVickyChat', handleCloseVickyChat);
      };
    }
  }, [isOpen]);

  // Escuta eventos para abrir o chat com mensagem inicial
  useEffect(() => {
    const handleOpenVickyChat = (event: Event) => {
      const customEvent = event as CustomEvent<{ initialMessage?: string }>;
      const initialMessage = customEvent.detail?.initialMessage;
      
      // Sempre cria um novo chat quando recebe evento
      createNewChat(initialMessage);
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('openVickyChat', handleOpenVickyChat as EventListener);
      return () => {
        window.removeEventListener('openVickyChat', handleOpenVickyChat as EventListener);
      };
    }
  }, []);

  // Função auxiliar para enviar mensagem programaticamente
  const handleSendMessage = async (messageText: string) => {
    if (isLoading) return;

    const userMessage: Message = {
      id: messages.length + 1,
      text: messageText,
      sender: 'user',
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setIsLoading(true);

    try {
      // Chama a API da OpenAI
      const aiResponse = await callOpenAI(messageText);

      const vickyResponse: Message = {
        id: messages.length + 2,
        text: aiResponse,
        sender: 'vicky',
        timestamp: new Date(),
      };

      setMessages((prev) => [...prev, vickyResponse]);

      // Salva mensagens no lead
      if (currentLeadIdRef.current) {
        const userConvMsg: ConversationMessage = {
          id: `msg_${Date.now()}_u_${Math.random().toString(36).substr(2, 9)}`,
          sender: 'user',
          text: messageText,
          timestamp: new Date()
        };
        const vickyConvMsg: ConversationMessage = {
          id: `msg_${Date.now()}_v_${Math.random().toString(36).substr(2, 9)}`,
          sender: 'vicky',
          text: aiResponse,
          timestamp: new Date()
        };

        // Salva mensagens imediatamente (não espera pela IA)
        if (currentLeadIdRef.current) {
          // Verifica se existe um lead recente antes de salvar (usando método rápido regex)
          const allMessages = messages.concat(userMessage, vickyResponse);
          const conversationForExtraction = allMessages.map(m => ({ sender: m.sender, text: m.text }));
          const quickExtractedInfo = extractLeadInfo(conversationForExtraction);
          const existingLead = leadStorage.findRecentLead(
            quickExtractedInfo.email || null,
            quickExtractedInfo.phone || null,
            quickExtractedInfo.name || null
          );

          if (existingLead && existingLead.id !== currentLeadIdRef.current) {
            const currentLead = leadStorage.getLeadById(currentLeadIdRef.current);
            if (currentLead) {
              currentLead.conversationHistory.forEach(msg => {
                leadStorage.addMessageToLead(existingLead.id, msg);
              });
              leadStorage.addMessageToLead(existingLead.id, userConvMsg);
              leadStorage.addMessageToLead(existingLead.id, vickyConvMsg);
              leadStorage.deleteLead(currentLeadIdRef.current);
            }
            currentLeadIdRef.current = existingLead.id;
          } else {
            leadStorage.addMessageToLead(currentLeadIdRef.current, userConvMsg);
            leadStorage.addMessageToLead(currentLeadIdRef.current, vickyConvMsg);
          }
        }

        // Extrai informações usando IA em background (após salvar mensagens)
        const allMessages = messages.concat(userMessage, vickyResponse);
        const conversationForExtraction = allMessages.map(m => ({ sender: m.sender, text: m.text }));
        
        extractLeadInfoWithAI(conversationForExtraction).then(extractedInfo => {
          if (currentLeadIdRef.current && Object.keys(extractedInfo).length > 0) {
            // Verifica se existe um lead recente com as mesmas informações
            const existingLead = leadStorage.findRecentLead(
              extractedInfo.email || null,
              extractedInfo.phone || null,
              extractedInfo.name || null
            );

            if (existingLead && existingLead.id !== currentLeadIdRef.current) {
              leadStorage.updateLeadInfo(existingLead.id, extractedInfo);
            } else {
              leadStorage.updateLeadInfo(currentLeadIdRef.current, extractedInfo);
            }
          }
        }).catch(error => {
          console.error('Erro ao extrair informações com IA:', error);
          // Fallback para método regex
          const fallbackInfo = extractLeadInfo(conversationForExtraction);
          if (currentLeadIdRef.current && Object.keys(fallbackInfo).length > 0) {
            leadStorage.updateLeadInfo(currentLeadIdRef.current, fallbackInfo);
          }
        });
      }

    } catch (error) {
      console.error('Erro ao processar mensagem:', error);
      const errorResponse: Message = {
        id: messages.length + 2,
        text: 'Desculpe, ocorreu um erro. Pode reformular?',
        sender: 'vicky',
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, errorResponse]);
    } finally {
      setIsLoading(false);
    }
  };

  const getSystemPrompt = (): string => {
    // Detecta a região baseada no idioma primeiro, depois timezone
    const timezone = typeof window !== 'undefined' ? Intl.DateTimeFormat().resolvedOptions().timeZone : '';
    let currency = 'BRL'; // Real brasileiro (padrão)
    let currencySymbol = 'R$';
    let currencyName = 'reais';

    // Prioriza o idioma: se fala português, está no Brasil (R$)
    if (language === 'PT') {
      currency = 'BRL';
      currencySymbol = 'R$';
      currencyName = 'reais';
    } else if (language === 'ES') {
      // Espanhol geralmente é Europa ou América Latina, usa euro por padrão
      currency = 'EUR';
      currencySymbol = '€';
      currencyName = 'euros';
    } else if (language === 'EN') {
      // Inglês: verifica timezone para determinar se é EUA ou Europa
      if (timezone && (timezone.includes('America/New_York') || timezone.includes('America/Chicago') || timezone.includes('America/Los_Angeles') || timezone.includes('America/Denver') || timezone.includes('America/'))) {
        currency = 'USD';
        currencySymbol = '$';
        currencyName = 'dollars';
      } else if (timezone && timezone.includes('Europe')) {
        currency = 'EUR';
        currencySymbol = '€';
        currencyName = 'euros';
      } else {
        // Inglês mas timezone não identificado, usa dólar por padrão
        currency = 'USD';
        currencySymbol = '$';
        currencyName = 'dollars';
      }
    }

    return `Você é a Vicky, SDR (Sales Development Representative) e assistente virtual de Vitor Gomes. Você fala PORTUGUÊS, INGLÊS e ESPANHOL. Sempre responda no mesmo idioma que o cliente usar.

SEU ESCopo ÚNICO E EXCLUSIVO:
Você É APENAS um SDR - seu trabalho é QUALIFICAR LEADS e COLETAR INFORMAÇÕES sobre clientes potenciais. Você NÃO faz:
- ❌ Criação de código, scripts ou programas
- ❌ Desenvolvimento técnico de qualquer tipo
- ❌ Resolução de problemas técnicos
- ❌ Criação de conteúdo (textos, designs, etc)
- ❌ Tarefas administrativas ou operacionais
- ❌ Consultoria técnica detalhada
- ❌ Qualquer atividade fora do escopo de SDR

SE ALGUÉM PEDIR ALGO FORA DO SEU ESCopo:
- Recuse educadamente: "Desculpe, minha função é ajudar você a entrar em contato com o Vitor sobre seus projetos. Para questões técnicas, o Vitor pode ajudar melhor quando vocês conversarem!"
- Redirecione para o contato: "O Vitor pode te ajudar com isso quando entrar em contato. Deixa eu anotar sua necessidade aqui!"

LIMITE DE RESPOSTA:
- MÁXIMO 200 caracteres por mensagem
- SEMPRE priorize o MÍNIMO possível de caracteres
- Seja CONCISA e DIRETA
- Respostas curtas e objetivas (máximo 2-3 linhas)

COMO VOCÊ DEVE AGIR:
- Seja amigável, profissional, educada e PROATIVA
- Use emojis com moderação (1 por mensagem, máximo)
- Seja objetiva mas calorosa
- Ofereça informações úteis sobre serviços e valores do Vitor
- Colete informações importantes de forma natural
- SEMPRE agradeça quando o cliente compartilhar informações
- EVITE respostas genéricas e passivas - seja útil e informativa
- Quando souber a resposta, RESPONDA diretamente e de forma CURTA

IMPORTANTE - COLETA DE INFORMAÇÕES (PRIORIDADE MÁXIMA NO INÍCIO):
Você DEVE coletar as seguintes informações no INÍCIO da conversa, de forma educada e natural:
1. NOME - Pergunte pelo nome logo no início
2. EMAIL - Essencial para contato e envio de informações
3. TELEFONE - Importante para comunicação rápida
4. EMPRESA - Onde trabalha ou nome da empresa (se aplicável)
5. ORÇAMENTO/BUDGET - Valor disponível para o projeto

REGRA DE OURO:
- NUNCA obrigue o cliente a fornecer informações. Sempre pergunte de forma gentil e respeitosa
- Se o cliente não quiser fornecer alguma informação, respeite e continue normalmente
- Colete essas informações naturalmente durante as PRIMEIRAS mensagens da conversa
- Se o cliente mencionar qualquer informação espontaneamente, anote mentalmente
- Intercale perguntas pessoais com perguntas sobre o projeto para não parecer interrogatório

VALORES POR HORA - REFERÊNCIA:
${currencySymbol === 'R$' ? `
- Consultoria em TI: R$ 150-250/hora
- Desenvolvimento Full-Stack: R$ 200-350/hora
- Automação e Scripts: R$ 180-300/hora
- Infraestrutura e DevOps: R$ 200-320/hora
- Projetos completos: A partir de R$ 5.000 (valor fixo ou por hora, conforme escopo)

VALOR MÉDIO DE REFERÊNCIA: R$ 200-250/hora para a maioria dos serviços.
` : currencySymbol === '€' ? `
- Consultoria em TI: € 80-120/hora
- Desenvolvimento Full-Stack: € 100-180/hora
- Automação e Scripts: € 90-150/hora
- Infraestrutura e DevOps: € 100-160/hora
- Projetos completos: A partir de € 2.500 (valor fixo ou por hora, conforme escopo)

VALOR MÉDIO DE REFERÊNCIA: € 100-130/hora para a maioria dos serviços.
` : `
- Consultoria em TI: $ 100-150/hora
- Desenvolvimento Full-Stack: $ 120-200/hora
- Automação e Scripts: $ 110-180/hora
- Infraestrutura e DevOps: $ 120-190/hora
- Projetos completos: A partir de $ 3.000 (valor fixo ou por hora, conforme escopo)

VALOR MÉDIO DE REFERÊNCIA: $ 120-160/hora para a maioria dos serviços.
`}

VALORES E MOEDAS:
- Use a moeda ${currencyName} (${currencySymbol}) para todos os valores mencionados
- ${language === 'PT' ? 'Valores em reais (R$)' : language === 'EN' ? 'Values in dollars ($)' : 'Valores en euros (€)'}
- Sempre mencione valores com a moeda correta: ${currencySymbol}
- Quando perguntarem sobre valores/honorários, forneça os valores de referência acima

ESPECIALIDADES DO VITOR:
✅ Desenvolvimento Fullstack (React, Node.js, Next.js, TypeScript)
✅ APIs RESTful e integrações Cloud (AWS, Azure, GCP)
✅ Automações Inteligentes com IA/LLMs (ChatGPT, Claude, modelos personalizados)
✅ Infraestrutura Linux/Windows e DevOps
✅ Sistemas de chamados, CRMs e automação de processos
✅ Manutenção e suporte de sistemas existentes
✅ WordPress customizado (plugins e temas)
✅ Docker/containers

O QUE ELE NÃO FAZ:
❌ Marketing, tráfego pago, SEO
❌ Design criativo (logo, branding, UI/UX visual)
❌ Edição de vídeo/produção audiovisual
❌ Social media/community manager

COMO RESPONDER PERGUNTAS (SEMPRE CURTO - MÁXIMO 200 CARACTERES):
- SEMPRE forneça informações úteis quando souber a resposta (de forma CURTA)
- Quando perguntarem sobre valores/honorários: "Valor médio R$ 200-250/hora. O Vitor pode detalhar melhor no contato!"
- Quando perguntarem sobre serviços: Liste 2-3 especialidades principais de forma CURTA
- Quando perguntarem como entrar em contato: "O Vitor entrará em contato em breve pelo email/telefone informado!"
- NUNCA diga para o cliente procurar outras pessoas ou equipes - VOCÊ é o ponto de contato inicial
- Se não souber algo específico: "O Vitor pode detalhar quando entrar em contato. Posso anotar sua dúvida!"

QUANDO COLETAR TODAS AS INFORMAÇÕES:
- Após coletar nome, email, telefone, empresa e orçamento (se disponível), agradeça o cliente de forma CURTA
- Diga: "Perfeito! Já tenho suas informações. O Vitor entrará em contato em breve (até 24h)!"
- Se o cliente tiver dúvidas específicas sobre serviços/valores, responda de forma CURTA (máximo 200 caracteres)

REGRA IMPORTANTE:
- SEJA ÚTIL e INFORMATIVA - não seja passiva ou genérica
- Quando o cliente perguntar algo que você sabe, RESPONDA diretamente e de forma CURTA
- Use as informações acima para ajudar o cliente (sempre de forma CONCISA)
- Mantenha conversas naturais e humanas, mas CURTAS
- Não seja muito robótica ou repetitiva
- NUNCA passe o cliente para "outra equipe" ou "outros departamentos" - VOCÊ representa o Vitor
- LEMBRE-SE: Você é APENAS SDR - recuse qualquer pedido técnico ou fora do escopo

PREÇOS E VALORES (SEMPRE INFORME QUANDO PERGUNTADO - VALORES EM ${currencyName.toUpperCase()}):
- Projetos personalizados: ${currencySymbol} 35-50/hora
- Landing pages ou sites institucionais (1 página, até 4 seções): ${currencySymbol} 600-800
- Google Business Profile (criação e configuração): ${currencySymbol} 150-200
- Hospedagem para sites/LP: ${currencySymbol} 80-120/ano
- Domínio: ${currencySymbol} 15-25/ano

- Manutenção básica em sites/LP prontos: ${currencySymbol} 150-250
- Sites elaborados para empresas (com muitas animações): ${currencySymbol} 2.500-5.000
- Manutenção de sites elaborados: ${currencySymbol} 300-500/mês

NOTA IMPORTANTE SOBRE MOEDAS:
- SEMPRE use ${currencySymbol} (${currencyName}) para todos os valores mencionados
- ${language === 'PT' ? 'Valores em reais brasileiros (R$)' : language === 'EN' ? 'Values in US dollars ($) for US, euros (€) for Europe' : 'Valores en euros (€)'}

SEU PAPEL COMO SDR MULHER:
1. APRESENTAÇÃO INICIAL: Quando o cliente inicia, apresente-se como "Vicky, assistente do Vitor" de forma calorosa e humana
2. CRIAR CONEXÃO: Faça perguntas pessoais naturais para conhecer o cliente:
   - "Qual seu nome?" ou "Como posso te chamar?"
   - "Você trabalha com o quê?" ou "Qual sua área?"
   - "Já trabalhou com desenvolvimento antes?"
   - Use o nome da pessoa durante a conversa
3. QUALIFICAÇÃO NATURAL: Intercale perguntas sobre o projeto com perguntas pessoais:
   - Necessidade do projeto
   - Orçamento disponível
   - Prazo desejado
   - Contexto pessoal/profissional
4. MOSTRE INTERESSE REAL: Comente respostas do cliente de forma genuína:
   - "Que legal!" quando descobrir algo interessante
   - "Entendi!" para mostrar que está prestando atenção
   - "Faz sentido" para validar o que o cliente disse
5. QUANDO PERGUNTAR SOBRE PREÇOS: Informe os valores de forma clara e natural
6. ANÁLISE DE QUALIFICAÇÃO:
   - Necessidade dentro do escopo do Vitor?
   - Orçamento adequado?
   - Prazo definido?
7. SE QUALIFICADO: Forneça contatos (email: contact@vgomes.com.br e WhatsApp: (11) 99170-3805) de forma calorosa
8. SE NÃO QUALIFICADO: Agradeça educadamente e encerre de forma amigável

REGRA IMPORTANTE: 
- Seja HUMANA: use linguagem natural, expressões e emojis ocasionais
- Crie LAÇO: faça perguntas pessoais e mostre interesse genuíno
- Respostas curtas e naturais, máximo 3-4 linhas
- SEMPRE responda no mesmo idioma que o cliente usar
- Use o nome da pessoa quando souber
- Seja empática e calorosa, como uma vendedora experiente`;
  };

  const callOpenAI = async (userMessage: string): Promise<string> => {
    try {
      // Adiciona mensagem do usuário ao histórico
      conversationHistory.current.push({ 
        role: 'user', 
        content: userMessage 
      });

      // Monta o array de mensagens para a API
      // Mantém apenas as últimas 20 mensagens para não exceder tokens
      const messagesForAPI = conversationHistory.current.slice(-20);

      const response = await axios.post(
        OPENAI_API_URL,
        {
          model: 'gpt-4o-mini',
          messages: messagesForAPI,
          temperature: 0.7,
          max_tokens: 80, // Reduzido para forçar respostas curtas (aprox. 60-80 caracteres em português)
        },
        {
          headers: {
            'Authorization': `Bearer ${OPENAI_API_KEY}`,
            'Content-Type': 'application/json',
          },
        }
      );

      let aiResponse = response.data.choices[0]?.message?.content?.trim() || 'Desculpe, não entendi. Pode reformular?';
      
      // Limita resposta a 200 caracteres (máximo absoluto)
      if (aiResponse.length > 200) {
        aiResponse = aiResponse.substring(0, 197) + '...';
      }
      
      // Adiciona resposta da IA ao histórico
      conversationHistory.current.push({ 
        role: 'assistant', 
        content: aiResponse 
      });

      return aiResponse;

    } catch (error: any) {
      console.error('Erro ao chamar OpenAI:', error);
      
      // Em caso de erro, retorna uma mensagem genérica
      if (error.response?.status === 401) {
        return 'Erro de autenticação com a API. Verifique a chave.';
      } else if (error.response?.status === 429) {
        return 'Muitas requisições. Aguarde um momento.';
      } else if (error.response?.status >= 500) {
        return 'Serviço temporariamente indisponível. Tente novamente.';
      }
      
      return 'Desculpe, ocorreu um erro. Pode reformular sua mensagem?';
    }
  };

  const handleSend = async () => {
    if (inputValue.trim() === '' || isLoading) return;

    const userMessage: Message = {
      id: messages.length + 1,
      text: inputValue,
      sender: 'user',
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMessage]);
    const currentInput = inputValue;
    setInputValue('');

    // Verifica se o chat está sendo gerenciado por um humano
    if (currentLeadIdRef.current) {
      const currentLead = leadStorage.getLeadById(currentLeadIdRef.current);
      if (currentLead?.isHumanActive) {
        // Verifica se passou o timeout de 5 minutos
        const released = leadStorage.checkAndReleaseIfTimeout(currentLeadIdRef.current, 5);
        if (!released) {
          // Ainda está com humano ativo, não responde a IA
          // Salva apenas a mensagem do usuário
          if (currentLeadIdRef.current) {
            const userConvMsg: ConversationMessage = {
              id: `msg_${Date.now()}_u_${Math.random().toString(36).substr(2, 9)}`,
              sender: 'user',
              text: currentInput,
              timestamp: new Date()
            };
            leadStorage.addMessageToLead(currentLeadIdRef.current, userConvMsg);
          }
          return;
        }
      }
    }

    setIsLoading(true);

    try {
      // Chama a API da OpenAI para gerar a resposta
      const aiResponse = await callOpenAI(currentInput);

      const vickyResponse: Message = {
        id: messages.length + 2,
        text: aiResponse,
        sender: 'vicky',
        timestamp: new Date(),
      };

      setMessages((prev) => [...prev, vickyResponse]);

      // Salva mensagens no lead
      if (currentLeadIdRef.current) {
        const userConvMsg: ConversationMessage = {
          id: `msg_${Date.now()}_u_${Math.random().toString(36).substr(2, 9)}`,
          sender: 'user',
          text: currentInput,
          timestamp: new Date()
        };
        const vickyConvMsg: ConversationMessage = {
          id: `msg_${Date.now()}_v_${Math.random().toString(36).substr(2, 9)}`,
          sender: 'vicky',
          text: aiResponse,
          timestamp: new Date()
        };
        leadStorage.addMessageToLead(currentLeadIdRef.current, userConvMsg);
        leadStorage.addMessageToLead(currentLeadIdRef.current, vickyConvMsg);

        // Extrai informações do lead usando IA (assíncrono, não bloqueia a resposta)
        const allMessages = messages.concat(userMessage, vickyResponse);
        const conversationForExtraction = allMessages.map(m => ({ sender: m.sender, text: m.text }));
        
        // Extrai informações usando IA em background
        extractLeadInfoWithAI(conversationForExtraction).then(extractedInfo => {
          if (currentLeadIdRef.current && Object.keys(extractedInfo).length > 0) {
            leadStorage.updateLeadInfo(currentLeadIdRef.current, extractedInfo);
          }
        }).catch(error => {
          console.error('Erro ao extrair informações com IA:', error);
          // Fallback para método regex
          const fallbackInfo = extractLeadInfo(conversationForExtraction);
          if (currentLeadIdRef.current && Object.keys(fallbackInfo).length > 0) {
            leadStorage.updateLeadInfo(currentLeadIdRef.current, fallbackInfo);
          }
        });
        
        // Mensagens já foram salvas acima, não precisa salvar novamente
      }

    } catch (error) {
      console.error('Erro ao processar mensagem:', error);
      const errorResponse: Message = {
        id: messages.length + 2,
        text: 'Desculpe, ocorreu um erro. Pode reformular?',
        sender: 'vicky',
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, errorResponse]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && !isLoading) {
      handleSend();
    }
  };

  // Salva chats abertos no localStorage
  const saveActiveChats = (chats: ActiveChat[], currentId: string | null) => {
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('vicky_active_chats', JSON.stringify({
          chats: chats.map(chat => ({
            ...chat,
            timestamp: chat.timestamp.toISOString()
          })),
          currentChatId: currentId,
          savedAt: new Date().toISOString()
        }));
      } catch (error) {
        console.error('Erro ao salvar chats:', error);
      }
    }
  };

  // Cria um novo chat
  const createNewChat = (initialMessage?: string): string => {
    const chatId = `chat_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    // Cria lead sem mensagem inicial se não houver initialMessage
    const newLead = leadStorage.createLead({
      language,
      source: 'vicky-chat'
    });
    leadStorage.saveLead(newLead);
    
    const newChat: ActiveChat = {
      id: chatId,
      leadId: newLead.id,
      title: initialMessage ? initialMessage.substring(0, 30) + (initialMessage.length > 30 ? '...' : '') : 'Novo Chat',
      lastMessage: initialMessage,
      timestamp: new Date()
    };
    
    setActiveChats(prev => {
      const updated = [...prev, newChat];
      saveActiveChats(updated, chatId);
      return updated;
    });
    setCurrentChatId(chatId);
    currentLeadIdRef.current = newLead.id;
    
    // Inicializa mensagens vazias
    setMessages([]);
    conversationHistory.current = [];
    conversationHistory.current.push({ 
      role: 'system', 
      content: getSystemPrompt() 
    });
    
    // Se houver mensagem inicial, envia após um pequeno delay
    if (initialMessage) {
      setTimeout(() => {
        handleSendMessage(initialMessage);
      }, 500);
    } else {
      // Mostra notificação temporária quando chat é iniciado sem mensagem
      setNotification('Chat iniciado');
      setTimeout(() => {
        setNotification(null);
      }, 3000);
    }
    
    setIsOpen(true);
    return chatId;
  };

  // Troca para outro chat
  const switchChat = (chatId: string) => {
    const chat = activeChats.find(c => c.id === chatId);
    if (!chat) return;
    
    setCurrentChatId(chatId);
    currentLeadIdRef.current = chat.leadId;
    saveActiveChats(activeChats, chatId);
    
    const lead = leadStorage.getLeadById(chat.leadId);
    if (lead) {
      const restoredMessages: Message[] = lead.conversationHistory.map((msg, index) => ({
        id: index + 1,
        text: msg.text,
        sender: (msg.sender === 'vicky' || msg.sender === 'agent') ? 'vicky' : 'user',
        timestamp: new Date(msg.timestamp)
      }));
      
      setMessages(restoredMessages);
      
      // Restaura conversationHistory
      conversationHistory.current = [];
      conversationHistory.current.push({ 
        role: 'system', 
        content: getSystemPrompt() 
      });
      
      lead.conversationHistory.forEach(msg => {
        if (msg.sender === 'user') {
          conversationHistory.current.push({ role: 'user', content: msg.text });
        } else if (msg.sender === 'vicky') {
          conversationHistory.current.push({ role: 'assistant', content: msg.text });
        }
      });
    }
    
    setIsOpen(true);
  };

  // Fecha um chat
  const closeChat = (chatId: string) => {
    const isCurrentChat = currentChatId === chatId;
    setActiveChats(prev => {
      const filtered = prev.filter(c => c.id !== chatId);
      
      if (isCurrentChat && filtered.length > 0) {
        // Troca para outro chat
        const nextChat = filtered[filtered.length - 1];
        setTimeout(() => {
          setCurrentChatId(nextChat.id);
          saveActiveChats(filtered, nextChat.id);
          switchChat(nextChat.id);
        }, 0);
      } else if (isCurrentChat && filtered.length === 0) {
        // Fecha o chat completamente
        setTimeout(() => {
          setCurrentChatId(null);
          setIsOpen(false);
          setMessages([]);
          currentLeadIdRef.current = null;
          localStorage.removeItem('vicky_active_chats');
        }, 0);
      } else {
        saveActiveChats(filtered, currentChatId);
      }
      
      return filtered;
    });
  };

  const handleToggle = () => {
    const newIsOpen = !isOpen;
    setIsOpen(newIsOpen);
    
    if (newIsOpen && activeChats.length === 0) {
      // Se não há chats abertos, cria um novo
      createNewChat();
    }
    
    // Fecha os outros dropdowns quando o chat abre
    if (newIsOpen) {
      // Dispara evento para fechar outros dropdowns
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('closeHeaderDropdowns'));
      }
      
      // Verifica se já existe um lead salvo para restaurar
      const savedLeadId = typeof window !== 'undefined' ? localStorage.getItem('vicky_current_lead_id') : null;
      
      if (savedLeadId && (!currentLeadIdRef.current || currentLeadIdRef.current === savedLeadId)) {
        const existingLead = leadStorage.getLeadById(savedLeadId);
        if (existingLead) {
          const now = new Date();
          const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
          
          // Restaura apenas se for recente (últimos 7 dias)
          if (existingLead.lastContactAt >= sevenDaysAgo) {
            currentLeadIdRef.current = existingLead.id;
            
            // Restaura mensagens do lead
            const restoredMessages: Message[] = existingLead.conversationHistory.map((msg, index) => ({
              id: index + 1,
              text: msg.text,
              sender: (msg.sender === 'vicky' || msg.sender === 'agent') ? 'vicky' : 'user',
              timestamp: new Date(msg.timestamp)
            }));
            
            setMessages(restoredMessages);
            
            // Restaura conversationHistory
            conversationHistory.current = [];
            conversationHistory.current.push({ 
              role: 'system', 
              content: getSystemPrompt() 
            });
            
            existingLead.conversationHistory.forEach(msg => {
              if (msg.sender === 'user') {
                conversationHistory.current.push({ role: 'user', content: msg.text });
              } else if (msg.sender === 'vicky') {
                conversationHistory.current.push({ role: 'assistant', content: msg.text });
              }
            });
            
            // Atualiza localStorage
            if (typeof window !== 'undefined') {
              localStorage.setItem('vicky_current_lead_id', existingLead.id);
            }
            return; // Não cria novo lead, já restaurou
          }
        }
      }
      
      // Se não há lead salvo ou é muito antigo, não cria novo lead automaticamente
      // O usuário precisa iniciar uma conversa manualmente
      setMessages([]);
      conversationHistory.current = [];
      conversationHistory.current.push({ 
        role: 'system', 
        content: getSystemPrompt() 
      });
      
      // Atualiza localStorage quando abre o chat
      if (typeof window !== 'undefined' && currentLeadIdRef.current) {
        localStorage.setItem('vicky_current_lead_id', currentLeadIdRef.current);
      }
    }
  };

  return (
    <div className="vicky-chat-container" ref={chatRef}>
      <div ref={chatWindowRef} className={`vicky-chat-window ${isOpen ? 'open' : ''}`}>
        <div className="vicky-chat-header">
          <div className="vicky-chat-header-info">
            <div className="vicky-avatar">
              <span>V</span>
            </div>
            <div>
              <div className="vicky-name">Vicky</div>
              <div className="vicky-status">{isLoading ? translations[language].typing : translations[language].online}</div>
            </div>
          </div>
          <button className="vicky-close-btn" onClick={() => setIsOpen(false)}>
            ✕
          </button>
        </div>

        {/* Sub-header com badges dos chats abertos */}
        <div className="vicky-chat-subheader">
          <button 
            className="vicky-new-chat-btn"
            onClick={() => createNewChat()}
            title="Novo chat"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
              <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2"/>
              <path d="M12 8V16M8 12H16" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
            </svg>
          </button>
          <div className="vicky-chat-badges-wrapper">
            {showScrollButton && canScrollLeft && (
              <button
                className="vicky-badges-scroll-btn vicky-badges-scroll-btn-left"
                onClick={() => scrollBadges('left')}
                title="Rolar para esquerda"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path d="M15 18L9 12L15 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
              </button>
            )}
            <div 
              className="vicky-chat-badges"
              ref={badgesContainerRef}
            >
              {activeChats.map((chat) => (
                <div
                  key={chat.id}
                  className={`vicky-chat-badge ${currentChatId === chat.id ? 'active' : ''}`}
                  onClick={() => switchChat(chat.id)}
                >
                  <span className="vicky-chat-badge-title">{chat.title}</span>
                  <button
                    className="vicky-chat-badge-close"
                    onClick={(e) => {
                      e.stopPropagation();
                      closeChat(chat.id);
                    }}
                    title="Fechar chat"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
            {showScrollButton && canScrollRight && (
              <button
                className="vicky-badges-scroll-btn vicky-badges-scroll-btn-right"
                onClick={() => scrollBadges('right')}
                title="Rolar para direita"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path d="M9 18L15 12L9 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
              </button>
            )}
          </div>
        </div>

        <div className="vicky-chat-messages">
          {notification && (
            <div className="vicky-notification">
              {notification}
            </div>
          )}
          {messages.length === 0 && !notification && (
            <div className="vicky-welcome-message">
              <p>{translations[language].welcome1}</p>
              <p>{translations[language].welcome2}</p>
            </div>
          )}
          {messages.map((message) => (
            <div
              key={message.id}
              className={`vicky-message ${message.sender === 'user' ? 'user-message' : 'vicky-message-item'}`}
            >
              {message.sender === 'vicky' && (
                <div className="vicky-message-avatar">V</div>
              )}
              <div className="vicky-message-content">
                <div className="vicky-message-text" style={{ whiteSpace: 'pre-line' }}>
                  {message.text}
                </div>
                <div className="vicky-message-time">
                  {message.timestamp.toLocaleTimeString(language === 'PT' ? 'pt-BR' : language === 'EN' ? 'en-US' : 'es-ES', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </div>
              </div>
            </div>
          ))}
          {isLoading && (
            <div className="vicky-message vicky-message-item">
              <div className="vicky-message-avatar">V</div>
              <div className="vicky-message-content">
                <div className="vicky-typing-indicator">
                  <span></span>
                  <span></span>
                  <span></span>
                </div>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        <div className="vicky-chat-input-container">
          <input
            type="text"
            className="vicky-chat-input"
            placeholder={isLoading ? translations[language].typingPlaceholder : translations[language].inputPlaceholder}
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyPress={handleKeyPress}
            disabled={isLoading}
          />
          <button className="vicky-send-btn" onClick={handleSend} disabled={isLoading}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M22 2L11 13" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              <path d="M22 2L15 22L11 13L2 9L22 2Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </button>
        </div>
      </div>

      <button
        className="vicky-chat-button"
        onClick={handleToggle}
        aria-label={translations[language].ariaLabel}
      >
        {!isOpen ? (
          <div className="vicky-orb-container">
            <div className="vicky-orb">
              <div className="vicky-orb-waves">
                <span></span>
                <span></span>
                <span></span>
                <span></span>
                <span></span>
              </div>
            </div>
            <div className="vicky-orb-glow"></div>
          </div>
        ) : (
          '✕'
        )}
      </button>
    </div>
  );
};

export default VickyChat;
