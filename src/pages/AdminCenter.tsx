import React, { useState, useEffect } from 'react';
import { leadStorage } from '../services/leadStorage';
import { Lead, ConversationMessage } from '../types/lead';
import './AdminCenter.css';

const AdminCenter: React.FC = () => {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState<Lead['qualificationStatus'] | 'all'>('all');
  const [filterType, setFilterType] = useState<'all' | 'unread' | 'favorites' | 'groups'>('all');
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [password, setPassword] = useState('');
  const [notes, setNotes] = useState('');
  const [isSideMenuOpen, setIsSideMenuOpen] = useState(false);
  const [isStatusMenuOpen, setIsStatusMenuOpen] = useState(false);
  const [messageInput, setMessageInput] = useState('');
  const [timeRemaining, setTimeRemaining] = useState<number>(0);

  useEffect(() => {
    loadLeads();
    // Verifica autenticação salva
    const auth = localStorage.getItem('admin_authenticated');
    if (auth === 'true') {
      setIsAuthenticated(true);
    }

    // Recarrega leads periodicamente para detectar novos
    const interval = setInterval(() => {
      loadLeads();
    }, 2000); // Recarrega a cada 2 segundos

    // Escuta eventos de storage para detectar mudanças
    const handleStorageChange = () => {
      loadLeads();
    };
    window.addEventListener('storage', handleStorageChange);

    return () => {
      clearInterval(interval);
      window.removeEventListener('storage', handleStorageChange);
    };
  }, []);

  const loadLeads = () => {
    const allLeads = leadStorage.getAllLeads();
    setLeads(allLeads);
  };

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    // Senha simples - em produção usar autenticação real
    if (password === 'admin123') {
      setIsAuthenticated(true);
      localStorage.setItem('admin_authenticated', 'true');
      setPassword('');
    } else {
      alert('Senha incorreta');
    }
  };

  
  
  const getStatusIcon = (status: Lead['qualificationStatus']) => {
    switch (status) {
      case 'quente': 
        return (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#ff6b35" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.011 1.227-5.426a9.006 9.006 0 0 1 2.522 3.173 5.373 5.373 0 0 0 .5 3.253 2.5 2.5 0 0 0 4.75 0 2.5 2.5 0 0 0 .5-3.253A9.006 9.006 0 0 1 22 17a9 9 0 1 1-13.5-13.5 10.032 10.032 0 0 0 0 11z" />
          </svg>
        );
      case 'morno': 
        return (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#ffd700" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
          </svg>
        );
      case 'frio': 
        return (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#4fc3f7" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <line x1="2" y1="12" x2="22" y2="12"></line>
            <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path>
          </svg>
        );
      case 'não qualificado': 
        return (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#ef5350" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="10"></circle>
            <line x1="15" y1="9" x2="9" y2="15"></line>
            <line x1="9" y1="9" x2="15" y2="15"></line>
          </svg>
        );
      default: 
        return (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#8696a0" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="10"></circle>
            <line x1="12" y1="8" x2="12" y2="12"></line>
            <line x1="12" y1="16" x2="12.01" y2="16"></line>
          </svg>
        );
    }
  };


  

  const handleLogout = () => {
    setIsAuthenticated(false);
    localStorage.removeItem('admin_authenticated');
    setSelectedLead(null);
  };

  const handleUpdateStatus = (leadId: string, status: Lead['qualificationStatus']) => {
    leadStorage.updateQualificationStatus(leadId, status);
    loadLeads();
    if (selectedLead && selectedLead.id === leadId) {
      setSelectedLead({ ...selectedLead, qualificationStatus: status });
    }
  };

  const handleSaveNotes = () => {
    if (selectedLead) {
      leadStorage.updateLeadInfo(selectedLead.id, { notes });
      loadLeads();
      if (selectedLead) {
        setSelectedLead({ ...selectedLead, notes });
      }
      alert('Notas salvas!');
    }
  };

  const getDaysRemaining = (lead: Lead): number => {
    const now = new Date();
    const lastContact = new Date(lead.lastContactAt);
    const daysSinceLastContact = Math.floor((now.getTime() - lastContact.getTime()) / (1000 * 60 * 60 * 24));
    const daysRemaining = 7 - daysSinceLastContact;
    return Math.max(0, daysRemaining);
  };

  const canSendMessage = (lead: Lead): boolean => {
    return getDaysRemaining(lead) > 0;
  };

  const getTimeUntilAIResume = (lead: Lead): number => {
    if (!lead.isHumanActive || !lead.lastHumanMessageAt) return 0;
    const now = new Date();
    const lastHumanMessage = new Date(lead.lastHumanMessageAt);
    const minutesSinceLastHuman = (now.getTime() - lastHumanMessage.getTime()) / (1000 * 60);
    const timeoutMinutes = 5;
    const remainingMinutes = timeoutMinutes - minutesSinceLastHuman;
    return Math.max(0, Math.ceil(remainingMinutes * 60)); // Retorna em segundos
  };

  const handleSendMessage = () => {
    if (!selectedLead || !messageInput.trim()) return;

    if (!canSendMessage(selectedLead)) {
      alert('Não é possível enviar mensagens após 7 dias da última interação.');
      return;
    }

    const adminMessage: ConversationMessage = {
      id: `msg_${Date.now()}_admin_${Math.random().toString(36).substr(2, 9)}`,
      sender: 'agent',
      text: messageInput.trim(),
      timestamp: new Date()
    };

    leadStorage.addMessageToLead(selectedLead.id, adminMessage);
    // Marca o chat como assumido por humano
    leadStorage.setHumanTakeover(selectedLead.id, 'Admin');
    
    setMessageInput('');
    loadLeads();
    
    // Atualiza o lead selecionado
    const updatedLead = leadStorage.getLeadById(selectedLead.id);
    if (updatedLead) {
      setSelectedLead(updatedLead);
    }
  };

  const filteredLeads = leads.filter(lead => {
    // Mostra apenas leads que têm nome E telefone informados
    if (!lead.name || !lead.phone) {
      return false;
    }
    
    const matchesSearch = searchTerm === '' || 
      lead.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      lead.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      lead.phone?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      lead.company?.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesStatus = filterStatus === 'all' || lead.qualificationStatus === filterStatus;
    
    return matchesSearch && matchesStatus;
  }).sort((a, b) => {
    // Ordena por data de último contato (mais recente primeiro)
    return new Date(b.lastContactAt).getTime() - new Date(a.lastContactAt).getTime();
  });

  const getStatusColor = (status: Lead['qualificationStatus']) => {
    switch (status) {
      case 'quente': return '#ff4444';
      case 'morno': return '#ffaa00';
      case 'frio': return '#4488ff';
      case 'não qualificado': return '#888888';
      default: return '#cccccc';
    }
  };

  const getStatusLabel = (status: Lead['qualificationStatus']) => {
    switch (status) {
      case 'quente': return 'Quente';
      case 'morno': return 'Morno';
      case 'frio': return 'Frio';
      case 'não qualificado': return 'Não Qualificado';
      default: return status;
    }
  };

  const getTimeAgo = (date: Date): string => {
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (minutes < 1) return 'Agora';
    if (minutes < 60) return `${minutes}m`;
    if (hours < 24) return `${hours}h`;
    if (days < 7) return `${days}d`;
    return date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
  };

  if (!isAuthenticated) {
    return (
      <div className="admin-login">
        <div className="admin-login-box">
          <h1>Admin Center</h1>
          <form onSubmit={handleLogin}>
            <input
              type="password"
              placeholder="Senha"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <button type="submit">Entrar</button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="admin-center">
      <div className="admin-container">
        <div className="admin-header">
          <div className="admin-header-logo">
            <img src="https://p.vgomes.com.br/logo02.png" alt="Logo" className="logo-image" />
          </div>
          <div className="admin-header-actions">
            <div className="admin-header-action active">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
              </svg>
            </div>
          </div>
          <div className="admin-header-profile">
            <button className="admin-logout-btn" onClick={handleLogout} title="Sair">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                <polyline points="16 17 21 12 16 7" />
                <line x1="21" y1="12" x2="9" y2="12" />
              </svg>
            </button>
          </div>
        </div>

        <div className="admin-content-wrapper">
          <div className="admin-content">
        <div className="admin-chats-panel">
          <div className="chats-header">
            <h2>chats</h2>
            <div className="chats-search">
              <input
                type="text"
                placeholder="Buscar conversas..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="chats-search-input"
              />
            </div>
            <div className="chats-filters">
              <button
                className={`filter-btn ${filterType === 'all' ? 'active' : ''}`}
                onClick={() => setFilterType('all')}
              >
                Todos
              </button>
              <button
                className={`filter-btn ${filterType === 'unread' ? 'active' : ''}`}
                onClick={() => setFilterType('unread')}
              >
                Não lidos
              </button>
              <button
                className={`filter-btn ${filterType === 'favorites' ? 'active' : ''}`}
                onClick={() => setFilterType('favorites')}
              >
                Favoritos
              </button>
            </div>
          </div>

          <div className="chats-list">
            {filteredLeads.length === 0 ? (
              <div className="no-chats">
                <p>Nenhuma conversa encontrada</p>
              </div>
            ) : (
              filteredLeads
                .sort((a, b) => new Date(b.lastContactAt).getTime() - new Date(a.lastContactAt).getTime())
                .map(lead => {
                  const lastMessage = lead.conversationHistory[lead.conversationHistory.length - 1];
                  const lastMessageText = lastMessage?.text || 'Sem mensagens';
                  const truncatedMessage = lastMessageText.length > 50 
                    ? lastMessageText.substring(0, 50) + '...' 
                    : lastMessageText;
                  
                  const timeAgo = getTimeAgo(new Date(lead.lastContactAt));
                  
                  return (
                    <div
                      key={lead.id}
                      className={`chat-item ${selectedLead?.id === lead.id ? 'selected' : ''}`}
                      onClick={() => {
                        setSelectedLead(lead);
                        setNotes(lead.notes || '');
                        setIsSideMenuOpen(false);
                      }}
                    >
                      <div className="chat-avatar">
                        {lead.name ? lead.name.charAt(0).toUpperCase() : '?'}
                      </div>
                      <div className="chat-content">
                        <div className="chat-header">
                          <div className="chat-name">{lead.name || lead.email || lead.phone || 'Sem nome'}</div>
                          <div className="chat-time">{timeAgo}</div>
                        </div>
                        <div className="chat-preview">
                          <span className="chat-message">{truncatedMessage}</span>
                          {lead.qualificationStatus === 'quente' && (
                            <span className="chat-badge hot">{getStatusIcon("quente")}</span>
                          )}
                          {lead.qualificationStatus === 'morno' && (
                            <span className="chat-badge warm">{getStatusIcon("morno")}</span>
                          )}
                        </div>
                        {lead.email && (
                          <div className="chat-meta">
                            <span className="chat-email">{lead.email}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })
            )}
          </div>
        </div>

        <div className="admin-main">
          {selectedLead ? (
            <div className="lead-details">
              {/* Header da conversa com informações (estilo WhatsApp) */}
              <div className="chat-header-details">
                <div className="chat-header-top">
                  <div className="chat-header-avatar">
                    {selectedLead.name ? selectedLead.name.charAt(0).toUpperCase() : '?'}
                  </div>
                  <div className="chat-header-info">
                    <h2>{selectedLead.name || selectedLead.email || selectedLead.phone || 'Lead sem nome'}</h2>
                                        <div className="chat-header-meta">
                      <span className="meta-badge">{selectedLead.phone || 'Sem telefone'}</span>
                      {selectedLead.email && <span className="meta-badge">{selectedLead.email}</span>}
                      {getDaysRemaining(selectedLead) > 0 && (
                        <span className="meta-badge days-remaining active">
                          {getDaysRemaining(selectedLead)} {getDaysRemaining(selectedLead) === 1 ? 'dia restante' : 'dias restantes'}
                        </span>
                      )}
                      {getDaysRemaining(selectedLead) === 0 && (
                        <span className="meta-badge days-remaining expired">Período expirado</span>
                      )}
                    </div>
                  </div>
                  <div className="chat-header-actions">
                    <select
                      value={selectedLead.qualificationStatus}
                      onChange={(e) => handleUpdateStatus(selectedLead.id, e.target.value as Lead['qualificationStatus'])}
                      className="status-select-header"
                    >
                      <option value="quente">🔥 Quente</option>
                      <option value="morno">⭐ Morno</option>
                      <option value="frio">❄️ Frio</option>
                      <option value="não qualificado">❌ Não Qualificado</option>
                    </select>
                    <button 
                      className="menu-toggle-btn"
                      onClick={() => setIsSideMenuOpen(!isSideMenuOpen)}
                      aria-label="Menu"
                    >
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <circle cx="12" cy="5" r="1" />
                        <circle cx="12" cy="12" r="1" />
                        <circle cx="12" cy="19" r="1" />
                      </svg>
                    </button>
                  </div>
                </div>
              </div>

              {/* Side Menu */}
              <div className={`side-menu-overlay ${isSideMenuOpen ? 'open' : ''}`} onClick={() => setIsSideMenuOpen(false)}></div>
              <div className={`side-menu ${isSideMenuOpen ? 'open' : ''}`}>
                <div className="side-menu-header">
                  <h3>Opções do Chat</h3>
                  <button className="side-menu-close" onClick={() => setIsSideMenuOpen(false)}>×</button>
                </div>
                <div className="side-menu-content">
                  <div className="side-menu-section">
                    <h4>Foto do Perfil</h4>
                    <div className="profile-photo-option">
                      <div className="profile-photo-preview">
                        {selectedLead.name ? selectedLead.name.charAt(0).toUpperCase() : '?'}
                      </div>
                      <button className="change-photo-btn">
                        <input type="file" accept="image/*" id="profile-photo-input" style={{ display: 'none' }} />
                        <label htmlFor="profile-photo-input">Alterar Foto</label>
                      </button>
                    </div>
                  </div>

                  <div className="side-menu-section">
                    <h4>Informações do Lead</h4>
                    <div className="header-field-group">
                      <div className="header-field">
                        <label>Email:</label>
                        <input
                          type="email"
                          value={selectedLead.email || ''}
                          onChange={(e) => {
                            const updated = { ...selectedLead, email: e.target.value };
                            setSelectedLead(updated);
                            leadStorage.updateLeadInfo(selectedLead.id, { email: e.target.value });
                            loadLeads();
                          }}
                          placeholder="email@exemplo.com"
                        />
                      </div>
                      <div className="header-field">
                        <label>Telefone:</label>
                        <input
                          type="tel"
                          value={selectedLead.phone || ''}
                          onChange={(e) => {
                            const updated = { ...selectedLead, phone: e.target.value };
                            setSelectedLead(updated);
                            leadStorage.updateLeadInfo(selectedLead.id, { phone: e.target.value });
                            loadLeads();
                          }}
                          placeholder="(00) 00000-0000"
                        />
                      </div>
                    </div>
                    <div className="header-field-group">
                      <div className="header-field">
                        <label>Empresa:</label>
                        <input
                          type="text"
                          value={selectedLead.company || ''}
                          onChange={(e) => {
                            const updated = { ...selectedLead, company: e.target.value };
                            setSelectedLead(updated);
                            leadStorage.updateLeadInfo(selectedLead.id, { company: e.target.value });
                            loadLeads();
                          }}
                          placeholder="Nome da empresa"
                        />
                      </div>
                      <div className="header-field">
                        <label>Orçamento:</label>
                        <input
                          type="text"
                          value={selectedLead.budget || ''}
                          onChange={(e) => {
                            const updated = { ...selectedLead, budget: e.target.value };
                            setSelectedLead(updated);
                            leadStorage.updateLeadInfo(selectedLead.id, { budget: e.target.value });
                            loadLeads();
                          }}
                          placeholder="R$ 0,00"
                        />
                      </div>
                    </div>
                    <div className="header-field-group">
                      <div className="header-field notes-field">
                        <label>Notas:</label>
                        <div className="notes-input-wrapper">
                          <textarea
                            value={notes}
                            onChange={(e) => setNotes(e.target.value)}
                            placeholder="Adicione notas sobre este lead..."
                            rows={3}
                          />
                        </div>
                        <button onClick={handleSaveNotes} className="save-notes-btn-header">Salvar Notas</button>
                      </div>
                    </div>
                  </div>

                  <div className="side-menu-section">
                    <h4>Ações</h4>
                    <button 
                      className="delete-chat-btn"
                      onClick={() => {
                        if (window.confirm('Tem certeza que deseja excluir este chat? Esta ação não pode ser desfeita.')) {
                          leadStorage.deleteLead(selectedLead.id);
                          setSelectedLead(null);
                          setIsSideMenuOpen(false);
                          loadLeads();
                        }
                      }}
                    >
                      🗑️ Excluir Chat
                    </button>
                  </div>
                </div>
              </div>

              {/* Área de mensagens (estilo WhatsApp) */}
              <div className="conversation-section">
                <div className="conversation-messages">
                  {selectedLead.conversationHistory.length === 0 ? (
                    <div className="no-messages">Nenhuma mensagem ainda</div>
                  ) : (
                    // Remove mensagens duplicadas usando Map com base no texto, timestamp e sender
                    Array.from(
                      new Map(
                        selectedLead.conversationHistory.map(msg => [
                          `${msg.text}_${new Date(msg.timestamp).getTime()}_${msg.sender}`,
                          msg
                        ])
                      ).values()
                    ).map((msg, index) => {
                      // Determina a classe CSS baseada no sender
                      const messageClass = msg.sender === 'agent' ? 'agent' : msg.sender === 'vicky' ? 'vicky' : 'user';
                      return (
                        <div key={`${msg.id}_${index}`} className={`message ${messageClass}`}>
                          <div className="message-bubble">
                            <div className="message-text">{msg.text}</div>
                            <div className="message-time">
                              {new Date(msg.timestamp).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
                {/* Input de mensagem */}
                <div className="conversation-input-container">
                  <div className="conversation-input-wrapper">
                    <button className="input-attach-btn" disabled={!canSendMessage(selectedLead)}>
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48" />
                      </svg>
                    </button>
                    <input
                      type="text"
                      className="conversation-input"
                      placeholder={canSendMessage(selectedLead) ? "Type a message" : "Período de 7 dias expirado"}
                      value={messageInput}
                      onChange={(e) => setMessageInput(e.target.value)}
                      onKeyPress={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                          e.preventDefault();
                          handleSendMessage();
                        }
                      }}
                      disabled={!canSendMessage(selectedLead)}
                    />
                    
                    <button 
                      className="input-send-btn" 
                      onClick={handleSendMessage}
                      disabled={!canSendMessage(selectedLead) || !messageInput.trim()}
                      title="Enviar"
                    >
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <line x1="22" y1="2" x2="11" y2="13" />
                        <polygon points="22 2 15 22 11 13 2 9 22 2" />
                      </svg>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="no-selection">
              <p>Selecione um lead para ver os detalhes</p>
            </div>
          )}
        </div>
      </div>
        </div>
      </div>
    </div>
  );;
};

export default AdminCenter;

