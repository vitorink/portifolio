import { Lead, ConversationMessage } from '../types/lead';

// Simula um banco de dados usando localStorage (pode ser migrado para backend real depois)
const STORAGE_KEY = 'vicky_leads';
const CONVERSATIONS_KEY = 'vicky_conversations';

export const leadStorage = {
  // Salva ou atualiza um lead
  saveLead: (lead: Lead): void => {
    try {
      const leads = leadStorage.getAllLeads();
      const existingIndex = leads.findIndex(l => l.id === lead.id);
      
      if (existingIndex >= 0) {
        leads[existingIndex] = lead;
      } else {
        leads.push(lead);
      }
      
      localStorage.setItem(STORAGE_KEY, JSON.stringify(leads));
    } catch (error) {
      console.error('Erro ao salvar lead:', error);
    }
  },

  // Obtém todos os leads
  getAllLeads: (): Lead[] => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (!stored) return [];
      
      const leads = JSON.parse(stored);
      // Converte strings de data para objetos Date
      return leads.map((lead: any) => ({
        ...lead,
        firstContactAt: new Date(lead.firstContactAt),
        lastContactAt: new Date(lead.lastContactAt),
        humanTakeoverAt: lead.humanTakeoverAt ? new Date(lead.humanTakeoverAt) : undefined,
        lastHumanMessageAt: lead.lastHumanMessageAt ? new Date(lead.lastHumanMessageAt) : undefined,
        conversationHistory: lead.conversationHistory.map((msg: any) => ({
          ...msg,
          timestamp: new Date(msg.timestamp)
        }))
      }));
    } catch (error) {
      console.error('Erro ao carregar leads:', error);
      return [];
    }
  },

  // Obtém um lead por ID
  getLeadById: (id: string): Lead | null => {
    const leads = leadStorage.getAllLeads();
    return leads.find(lead => lead.id === id) || null;
  },

  // Cria um novo lead vazio
  createLead: (options: { language: 'PT' | 'EN' | 'ES'; source?: 'vicky-chat' }): Lead => {
    const leadId = `lead_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    return {
      id: leadId,
      language: options.language,
      qualificationStatus: 'frio',
      conversationHistory: [],
      firstContactAt: new Date(),
      lastContactAt: new Date(),
      source: 'vicky-chat'
    };
  },

  // Cria um novo lead a partir de uma mensagem inicial
  createLeadFromMessage: (message: ConversationMessage, language: 'PT' | 'EN' | 'ES'): Lead => {
    const leadId = `lead_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    return {
      id: leadId,
      language,
      qualificationStatus: 'frio',
      conversationHistory: [message],
      firstContactAt: new Date(),
      lastContactAt: new Date(),
      source: 'vicky-chat'
    };
  },

  // Adiciona mensagem a um lead existente
  addMessageToLead: (leadId: string, message: ConversationMessage): void => {
    try {
      const leads = leadStorage.getAllLeads();
      const index = leads.findIndex(lead => lead.id === leadId);
      if (index === -1) return;

      leads[index].conversationHistory.push(message);
      leads[index].lastContactAt = new Date();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(leads));
    } catch (error) {
      console.error('Erro ao adicionar mensagem ao lead:', error);
    }
  },

  // Atualiza informações do lead (nome, email, etc.)
  updateLeadInfo: (leadId: string, updates: Partial<Lead>): void => {
    try {
      const leads = leadStorage.getAllLeads();
      const index = leads.findIndex(lead => lead.id === leadId);
      if (index === -1) return;

      leads[index] = { ...leads[index], ...updates, lastContactAt: new Date() };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(leads));
    } catch (error) {
      console.error('Erro ao atualizar informações do lead:', error);
    }
  },

  // Atualiza status de qualificação
  updateQualificationStatus: (leadId: string, status: Lead['qualificationStatus']): void => {
    leadStorage.updateLeadInfo(leadId, { qualificationStatus: status });
  },

  // Filtra leads por status
  getLeadsByStatus: (status: Lead['qualificationStatus']): Lead[] => {
    const leads = leadStorage.getAllLeads();
    return leads.filter(lead => lead.qualificationStatus === status);
  },

  // Busca leads por termo
  searchLeads: (searchTerm: string): Lead[] => {
    const leads = leadStorage.getAllLeads();
    const term = searchTerm.toLowerCase();
    
    return leads.filter(lead => 
      lead.name?.toLowerCase().includes(term) ||
      lead.email?.toLowerCase().includes(term) ||
      lead.phone?.toLowerCase().includes(term) ||
      lead.company?.toLowerCase().includes(term) ||
      lead.conversationHistory.some(msg => msg.text.toLowerCase().includes(term))
    );
  },

  // Deleta um lead
  deleteLead: (id: string): void => {
    try {
      const leads = leadStorage.getAllLeads();
      const filteredLeads = leads.filter(lead => lead.id !== id);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(filteredLeads));
    } catch (error) {
      console.error('Erro ao deletar lead:', error);
    }
  },

  // Busca lead existente por email, telefone ou nome (dentro de 7 semanas)
  findRecentLead: (email?: string | null, phone?: string | null, name?: string | null): Lead | null => {
    const leads = leadStorage.getAllLeads();
    const now = new Date();
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000); // 7 dias atrás

    // Busca por email (mais confiável)
    if (email) {
      const emailLead = leads.find(lead => 
        lead.email && lead.email.toLowerCase() === email.toLowerCase() &&
        lead.lastContactAt >= sevenDaysAgo
      );
      if (emailLead) return emailLead;
    }

    // Busca por telefone (sem formatação para comparação)
    if (phone) {
      const normalizedPhone = phone.replace(/\D/g, ''); // Remove tudo que não é dígito
      const phoneLead = leads.find(lead => {
        if (!lead.phone) return false;
        const leadPhone = lead.phone.replace(/\D/g, '');
        return leadPhone === normalizedPhone && lead.lastContactAt >= sevenDaysAgo;
      });
      if (phoneLead) return phoneLead;
    }

    // Busca por nome (menos confiável, só se não encontrou por email/telefone)
    if (name && !email && !phone) {
      const normalizedName = name.toLowerCase().trim();
      const nameLead = leads.find(lead => {
        if (!lead.name) return false;
        const leadName = lead.name.toLowerCase().trim();
        // Compara nome completo ou primeiros nomes (para casos como "João Silva" vs "João")
        return (leadName === normalizedName || 
                leadName.startsWith(normalizedName) || 
                normalizedName.startsWith(leadName)) &&
               lead.lastContactAt >= sevenDaysAgo;
      });
      if (nameLead) return nameLead;
    }

    return null;
  },

  setHumanTakeover: (leadId: string, userName: string = 'Admin') => {
    const leads = leadStorage.getAllLeads();
    const index = leads.findIndex(l => l.id === leadId);
    if (index !== -1) {
      leads[index] = {
        ...leads[index],
        isHumanActive: true,
        humanTakeoverAt: new Date(),
        lastHumanMessageAt: new Date(),
        humanTakeoverUser: userName
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(leads));
    }
  },

  releaseHumanTakeover: (leadId: string) => {
    const leads = leadStorage.getAllLeads();
    const index = leads.findIndex(l => l.id === leadId);
    if (index !== -1) {
      leads[index] = {
        ...leads[index],
        isHumanActive: false
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(leads));
    }
  },

  updateLastHumanMessage: (leadId: string) => {
    const leads = leadStorage.getAllLeads();
    const index = leads.findIndex(l => l.id === leadId);
    if (index !== -1) {
      leads[index] = {
        ...leads[index],
        lastHumanMessageAt: new Date(),
        isHumanActive: true
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(leads));
    }
  },

  checkAndReleaseIfTimeout: (leadId: string, timeoutMinutes: number = 5): boolean => {
    const leads = leadStorage.getAllLeads();
    const index = leads.findIndex(l => l.id === leadId);
    if (index !== -1 && leads[index].isHumanActive) {
      const lastHumanMessageAt = leads[index].lastHumanMessageAt;
      if (!lastHumanMessageAt) return false;
      
      const now = new Date();
      const lastHumanMessage = lastHumanMessageAt instanceof Date ? lastHumanMessageAt : new Date(lastHumanMessageAt);
      const minutesSinceLastHuman = (now.getTime() - lastHumanMessage.getTime()) / (1000 * 60);
      
      if (minutesSinceLastHuman >= timeoutMinutes) {
        leads[index] = {
          ...leads[index],
          isHumanActive: false
        };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(leads));
        return true; // IA reassumiu
      }
    }
    return false; // Ainda está com humano ou não estava com humano
  }
};

