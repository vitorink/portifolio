export interface Lead {
  id: string;
  name?: string;
  email?: string;
  phone?: string;
  company?: string;
  jobTitle?: string;
  budget?: string; // Orçamento informado pelo cliente
  language: 'PT' | 'EN' | 'ES';
  qualificationStatus: 'quente' | 'morno' | 'frio' | 'não qualificado';
  conversationHistory: ConversationMessage[];
  firstContactAt: Date;
  lastContactAt: Date;
  notes?: string;
  tags?: string[];
  source: 'vicky-chat';
  isHumanActive?: boolean; // Se o chat está sendo gerenciado por um humano
  humanTakeoverAt?: Date; // Quando o humano assumiu o chat
  lastHumanMessageAt?: Date; // Última mensagem enviada por um humano
  humanTakeoverUser?: string; // Nome do usuário que assumiu (ex: "Admin")
}

export interface ConversationMessage {
  id: string;
  sender: 'user' | 'vicky' | 'agent';
  text: string;
  timestamp: Date;
}

export interface LeadQualificationCriteria {
  hasBudget?: boolean;
  hasTimeline?: boolean;
  projectType?: string;
  needsMatch?: boolean;
}

