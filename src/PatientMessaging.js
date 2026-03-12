// PatientMessaging.js — Interface de messagerie patient, version professionnelle v4 (Mobile Optimized)
import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import axios from 'axios';
import { API_BASE_URL } from './config';
import { useNotificationSound } from './useNotificationSound';

// ─── Constantes ────────────────────────────────────────────────────────────────
const API_BASE = `${API_BASE_URL}/messages`;
const POLLING_INTERVAL = 5000;
const TYPING_TIMEOUT = 2500;
const MAX_ATTACHMENT_SIZE_MB = 10;

// ─── Utilitaires ───────────────────────────────────────────────────────────────
const getToken = () => localStorage.getItem('token');

const getCurrentUserId = () => {
  try {
    const token = getToken();
    if (!token) return null;
    const payload = JSON.parse(atob(token.split('.')[1]));
    return payload.user?.id || payload.id || null;
  } catch {
    return null;
  }
};

const formatTime = (dateStr) => {
  if (!dateStr) return '';
  try {
    const date = new Date(dateStr);
    const now = new Date();
    const diffMs = now - date;
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    if (diffDays === 0) return date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
    if (diffDays === 1) return 'Hier';
    if (diffDays < 7) return date.toLocaleDateString('fr-FR', { weekday: 'short' });
    return date.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' });
  } catch {
    return '';
  }
};

const formatFullTime = (dateStr) => {
  if (!dateStr) return '';
  try {
    return new Date(dateStr).toLocaleString('fr-FR', {
      day: '2-digit', month: 'short', year: 'numeric',
      hour: '2-digit', minute: '2-digit'
    });
  } catch {
    return '';
  }
};

const formatFileSize = (bytes) => {
  if (!bytes) return '0 B';
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return `${parseFloat((bytes / Math.pow(1024, i)).toFixed(1))} ${sizes[i]}`;
};

const getInitials = (firstname, lastname) =>
  `${firstname?.charAt(0) || ''}${lastname?.charAt(0) || ''}`.toUpperCase() || '?';

const getInitialsSingle = (name = '') => {
  const parts = name.trim().split(/\s+/);
  return (parts[0]?.charAt(0) || '') + (parts[1]?.charAt(0) || '');
};

const getFileIcon = (type, name) => {
  if (type === 'image') return '🖼️';
  const ext = name?.split('.').pop()?.toLowerCase();
  const map = { pdf: '📄', doc: '📝', docx: '📝', xls: '📊', xlsx: '📊', zip: '🗜️', mp4: '🎬', mp3: '🎵' };
  return map[ext] || '📎';
};

const groupMessagesByDate = (messages) => {
  const groups = [];
  let currentDate = null;
  messages.forEach((msg) => {
    const msgDate = msg.createdAt ? new Date(msg.createdAt).toDateString() : 'unknown';
    if (msgDate !== currentDate) {
      currentDate = msgDate;
      groups.push({ type: 'separator', date: msg.createdAt, id: `sep-${msgDate}` });
    }
    groups.push({ type: 'message', data: msg, id: msg._id });
  });
  return groups;
};

const formatDateSeparator = (dateStr) => {
  if (!dateStr) return '';
  try {
    const date = new Date(dateStr);
    const now = new Date();
    const diffDays = Math.floor((now - date) / (1000 * 60 * 60 * 24));
    if (diffDays === 0) return "Aujourd'hui";
    if (diffDays === 1) return 'Hier';
    return date.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
  } catch {
    return '';
  }
};

// ─── HTTP helpers ──────────────────────────────────────────────────────────────
const apiGet = (path) =>
  axios.get(`${API_BASE}${path}`, { headers: { Authorization: `Bearer ${getToken()}` } });

const apiPost = (path, data, config = {}) =>
  axios.post(`${API_BASE}${path}`, data, {
    headers: { Authorization: `Bearer ${getToken()}`, 'Content-Type': 'application/json', ...config.headers },
    ...config
  });

const apiPut = (path, data) =>
  axios.put(`${API_BASE}${path}`, data, { headers: { Authorization: `Bearer ${getToken()}` } });

// ─── Composant MessageBubble ───────────────────────────────────────────────────
const MessageBubble = React.memo(({ message, isOwn, onReply, doctorName }) => {
  const [showActions, setShowActions] = useState(false);
  const [showTimestamp, setShowTimestamp] = useState(false);

  return (
    <div
      className={`pm-msg-row ${isOwn ? 'pm-msg-row--own' : 'pm-msg-row--other'}`}
      onMouseEnter={() => setShowActions(true)}
      onMouseLeave={() => { setShowActions(false); setShowTimestamp(false); }}
      onTouchStart={() => setShowActions(true)}
      onTouchEnd={() => setTimeout(() => setShowActions(false), 2000)}
    >
      {!isOwn && (
        <div className="pm-msg-avatar" title={doctorName}>
          {getInitialsSingle(doctorName).toUpperCase() || 'Dr'}
        </div>
      )}

      <div className="pm-msg-column">
        {message.replyTo && (
          <div className="pm-msg-reply-preview">
            <div className="pm-msg-reply-bar" />
            <div className="pm-msg-reply-content">
              <span className="pm-msg-reply-author">
                {message.replyTo.sender?._id === getCurrentUserId() ? 'Vous' : doctorName}
              </span>
              <span className="pm-msg-reply-text">
                {message.replyTo.content?.substring(0, 80) || 'Pièce jointe'}
                {(message.replyTo.content?.length || 0) > 80 ? '...' : ''}
              </span>
            </div>
          </div>
        )}

        <div className={`pm-msg-bubble ${isOwn ? 'pm-msg-bubble--own' : 'pm-msg-bubble--other'} ${message._isOptimistic ? 'pm-msg-bubble--pending' : ''}`}>
          {message.content && (
            <p className="pm-msg-text">{message.content}</p>
          )}

          {message.attachments?.length > 0 && (
            <div className="pm-msg-attachments">
              {message.attachments.map((att, i) => (
                <a
                  key={att._id || i}
                  href={att.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`pm-msg-attachment ${att.type === 'image' ? 'pm-msg-attachment--image' : ''}`}
                  onClick={(e) => e.stopPropagation()}
                >
                  {att.type === 'image' ? (
                    <img src={att.url} alt={att.originalName} className="pm-msg-attachment-img" loading="lazy" />
                  ) : (
                    <>
                      <span className="pm-msg-attachment-icon">{getFileIcon(att.type, att.originalName)}</span>
                      <div className="pm-msg-attachment-info">
                        <span className="pm-msg-attachment-name">{att.originalName}</span>
                        <span className="pm-msg-attachment-size">{formatFileSize(att.size)}</span>
                      </div>
                    </>
                  )}
                </a>
              ))}
            </div>
          )}

          <div className="pm-msg-meta" onClick={() => setShowTimestamp(p => !p)}>
            {message._isOptimistic && <span className="pm-msg-sending">⏳</span>}
            {!message._isOptimistic && (
              <span className="pm-msg-time" title={formatFullTime(message.createdAt)}>
                {formatTime(message.createdAt)}
              </span>
            )}
            {isOwn && !message._isOptimistic && (
              <span className={`pm-msg-status ${message.readBy?.length > 1 ? 'pm-msg-status--read' : ''}`}>
                {message.readBy?.length > 1 ? '✓✓' : '✓'}
              </span>
            )}
          </div>

          {showTimestamp && (
            <div className="pm-msg-full-ts">{formatFullTime(message.createdAt)}</div>
          )}
        </div>

        {showActions && (
          <div className={`pm-msg-actions ${isOwn ? 'pm-msg-actions--own' : 'pm-msg-actions--other'}`}>
            <button
              className="pm-msg-action-btn"
              onClick={() => onReply(message)}
              title="Répondre"
            >
              ↩
            </button>
          </div>
        )}
      </div>
    </div>
  );
}, (prevProps, nextProps) => {
  // Optimisation : ne rerendre que si le message change vraiment
  return prevProps.message._id === nextProps.message._id &&
         prevProps.message._isOptimistic === nextProps.message._isOptimistic &&
         prevProps.message.readBy?.length === nextProps.message.readBy?.length;
});

// ─── TypingIndicator ──────────────────────────────────────────────────────────
const TypingIndicator = ({ doctorName }) => (
  <div className="pm-typing">
    <div className="pm-typing-bubble">
      <span /><span /><span />
    </div>
    <span className="pm-typing-label">{doctorName} est en train d'écrire...</span>
  </div>
);

// ─── AttachmentPreview ────────────────────────────────────────────────────────
const AttachmentPreview = ({ files, onRemove }) => {
  if (!files.length) return null;
  return (
    <div className="pm-attach-bar">
      {files.map((f, i) => (
        <div key={`${f.name}-${i}`} className="pm-attach-chip">
          <span>{getFileIcon(null, f.name)}</span>
          <span className="pm-attach-chip-name">{f.name}</span>
          <span className="pm-attach-chip-size">({formatFileSize(f.size)})</span>
          <button className="pm-attach-chip-remove" onClick={() => onRemove(i)} title="Retirer">✕</button>
        </div>
      ))}
    </div>
  );
};

// ─── ReplyBar ─────────────────────────────────────────────────────────────────
const ReplyBar = ({ message, onCancel, currentUserId, doctorName }) => {
  if (!message) return null;
  const author = message.sender?._id === currentUserId ? 'Vous' : doctorName;
  return (
    <div className="pm-reply-bar">
      <div className="pm-reply-line" />
      <div className="pm-reply-content">
        <span className="pm-reply-author">{author}</span>
        <span className="pm-reply-text">
          {message.content?.substring(0, 80) || 'Pièce jointe'}
        </span>
      </div>
      <button className="pm-reply-cancel" onClick={onCancel}>✕</button>
    </div>
  );
};

// ─── EmptyChat ─────────────────────────────────────────────────────────────────
const EmptyChat = () => (
  <div className="pm-empty">
    <div className="pm-empty-icon">
      <svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="32" cy="20" r="12" stroke="currentColor" strokeWidth="1.5" fill="none" opacity="0.4" />
        <path d="M12 54c0-11 8.95-20 20-20s20 9 20 20" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" fill="none" opacity="0.4" />
        <circle cx="32" cy="20" r="5" fill="currentColor" opacity="0.2" />
      </svg>
    </div>
    <h3 className="pm-empty-title">Votre Espace Médical</h3>
    <p className="pm-empty-sub">
      Sélectionnez un médecin dans la liste pour consulter ou démarrer un échange sécurisé.
    </p>
    <div className="pm-empty-hints">
      <div className="pm-hint">🔒 <span>Messages chiffrés et confidentiels</span></div>
      <div className="pm-hint">📋 <span>Partagez vos résultats et ordonnances</span></div>
      <div className="pm-hint">❓ <span>Posez vos questions médicales</span></div>
    </div>
  </div>
);

// ─── NoDoctorState ────────────────────────────────────────────────────────────
const NoDoctorState = () => (
  <div className="pm-empty">
    <div className="pm-empty-icon" style={{ opacity: 0.4 }}>📭</div>
    <h3 className="pm-empty-title">Aucun médecin disponible</h3>
    <p className="pm-empty-sub">Vous n'avez pas encore de conversation médicale. Prenez rendez-vous pour commencer un échange.</p>
  </div>
);

// ─── MobileTabBar ─────────────────────────────────────────────────────────────
const MobileTabBar = ({ sidebarOpen, onTabChange, unreadCount }) => {
  return (
    <div className="pm-mobile-tabs">
      <button 
        className={`pm-tab ${!sidebarOpen ? 'pm-tab-active' : ''}`}
        onClick={() => onTabChange(false)}
      >
        💬 Messages {!sidebarOpen && unreadCount > 0 && `(${unreadCount})`}
      </button>
      <button 
        className={`pm-tab ${sidebarOpen ? 'pm-tab-active' : ''}`}
        onClick={() => onTabChange(true)}
      >
        👨‍⚕️ Médecins
      </button>
    </div>
  );
};

// ─── VoiceInputButton ─────────────────────────────────────────────────────────
const VoiceInputButton = ({ onVoiceInput }) => {
  const [isListening, setIsListening] = useState(false);
  
  const handleClick = () => {
    if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
      setIsListening(true);
      onVoiceInput();
      // Simuler la fin de l'écoute après 5 secondes
      setTimeout(() => setIsListening(false), 5000);
    } else {
      alert('La saisie vocale n\'est pas supportée par votre navigateur');
    }
  };
  
  return (
    <button
      className={`pm-input-btn pm-mic-btn ${isListening ? 'pm-mic-btn--listening' : ''}`}
      onClick={handleClick}
      title="Saisie vocale"
    >
      {isListening ? '🔴' : '🎤'}
    </button>
  );
};

// ─── Composant principal PatientMessaging ─────────────────────────────────────
const PatientMessaging = () => {
  // État conversations
  const [conversations, setConversations] = useState([]);
  const [selectedConv, setSelectedConv] = useState(null);
  const [messages, setMessages] = useState([]);

  // État UI
  const [isLoadingConvs, setIsLoadingConvs] = useState(true);
  const [isLoadingMsgs, setIsLoadingMsgs] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [theme, setTheme] = useState(() => localStorage.getItem('pm_theme') || 'light');
  const [searchTerm, setSearchTerm] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [isMobile, setIsMobile] = useState(window.innerWidth <= 768);
  const [touchStart, setTouchStart] = useState(null);
  const [keyboardVisible, setKeyboardVisible] = useState(false);

  // État message
  const [newMessage, setNewMessage] = useState('');
  const [attachments, setAttachments] = useState([]);
  const [replyTo, setReplyTo] = useState(null);
  const [isTypingLocal, setIsTypingLocal] = useState(false);

  // Notifications
  const [toasts, setToasts] = useState([]);
  const [connectionStatus, setConnectionStatus] = useState('connected');

  // Refs
  const messagesEndRef = useRef(null);
  const fileInputRef = useRef(null);
  const textareaRef = useRef(null);
  const typingTimeoutRef = useRef(null);
  const pollingRef = useRef(null);
  const prevConvMsgRef = useRef({});
  const currentUserIdRef = useRef(getCurrentUserId());
  const chatContainerRef = useRef(null);

  const { playSentSound, playReceivedSound, playErrorSound, toggleMute, isMuted } = useNotificationSound();

  // ── Détection mobile ────────────────────────────────────────────────────────
  useEffect(() => {
    const handleResize = () => {
      const mobile = window.innerWidth <= 768;
      setIsMobile(mobile);
      if (!mobile) setSidebarOpen(true);
    };
    
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // ── Détection clavier virtuel ───────────────────────────────────────────────
  useEffect(() => {
    const handleResize = () => {
      if (isMobile) {
        const isKeyboardOpen = window.innerHeight < 500;
        setKeyboardVisible(isKeyboardOpen);
        if (isKeyboardOpen) {
          setTimeout(() => scrollToBottom('auto'), 100);
        }
      }
    };
    
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [isMobile]);

  // ── Gestion du swipe ────────────────────────────────────────────────────────
  const handleTouchStart = (e) => {
    if (isMobile && !sidebarOpen) {
      setTouchStart(e.touches[0].clientX);
    }
  };

  const handleTouchMove = (e) => {
    if (touchStart && isMobile && !sidebarOpen) {
      const currentX = e.touches[0].clientX;
      const diff = currentX - touchStart;
      
      if (diff > 70) { // Swipe de gauche à droite
        setSidebarOpen(true);
        setTouchStart(null);
      }
    }
  };

  const handleTouchEnd = () => {
    setTouchStart(null);
  };

  // ── Toasts ──────────────────────────────────────────────────────────────────
  const addToast = useCallback((msg, type = 'info', duration = 3500) => {
    const id = Date.now();
    setToasts(p => [...p, { id, msg, type }]);
    setTimeout(() => setToasts(p => p.filter(t => t.id !== id)), duration);
  }, []);

  // ── Thème ───────────────────────────────────────────────────────────────────
  useEffect(() => {
    document.documentElement.setAttribute('data-pm-theme', theme);
    localStorage.setItem('pm_theme', theme);
  }, [theme]);

  // ── Scroll ──────────────────────────────────────────────────────────────────
  const scrollToBottom = useCallback((behavior = 'smooth') => {
    setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior }), 50);
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, scrollToBottom]);

  // ── Auto-resize textarea ────────────────────────────────────────────────────
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, isMobile ? 100 : 140)}px`;
  }, [newMessage, isMobile]);

  // ── API: Conversations ──────────────────────────────────────────────────────
  const fetchConversations = useCallback(async (silent = false) => {
    try {
      if (!silent) setIsLoadingConvs(true);
      const res = await apiGet('/conversations');
      const raw = Array.isArray(res.data) ? res.data : [];
      const data = raw.map(c => ({
        ...c,
        doctorId: c.user?._id || c.doctorId,
      }));
      setConversations(data);
      setConnectionStatus('connected');
    } catch (err) {
      console.error('fetchConversations:', err);
      setConnectionStatus('error');
      if (!silent) addToast('Erreur de connexion au serveur', 'error');
    } finally {
      if (!silent) setIsLoadingConvs(false);
    }
  }, [addToast]);

  // ── API: Messages ───────────────────────────────────────────────────────────
  const fetchMessages = useCallback(async (doctorId, silent = false) => {
    if (!doctorId) return;
    try {
      if (!silent) setIsLoadingMsgs(true);
      const res = await apiGet(`/conversation/${doctorId}`);
      const data = Array.isArray(res.data) ? res.data : res.data?.messages || [];

      const prev = prevConvMsgRef.current[doctorId] || 0;
      const newCount = data.length;
      if (silent && newCount > prev) {
        const newMsgs = data.slice(prev);
        const hasReceived = newMsgs.some(m => m.sender?._id !== currentUserIdRef.current);
        if (hasReceived) {
          playReceivedSound();
          const last = newMsgs.filter(m => m.sender?._id !== currentUserIdRef.current).pop();
          addToast(`Dr. ${selectedConv?.user?.lastname || ''}: ${last?.content?.substring(0, 40) || 'Pièce jointe'}`, 'received');
        }
      }
      prevConvMsgRef.current[doctorId] = newCount;

      setMessages(data);
      if (!silent) markAsRead(doctorId);
    } catch (err) {
      console.error('fetchMessages:', err);
      if (!silent) addToast('Impossible de charger les messages', 'error');
    } finally {
      if (!silent) setIsLoadingMsgs(false);
    }
  }, [playReceivedSound, addToast, selectedConv]);

  const markAsRead = useCallback(async (doctorId) => {
    try {
      await apiPut(`/mark-read/${doctorId}`, {});
      setConversations(prev =>
        prev.map(c => c.doctorId === doctorId ? { ...c, unreadCount: 0 } : c)
      );
    } catch {}
  }, []);

  // ── Polling ─────────────────────────────────────────────────────────────────
  useEffect(() => {
    fetchConversations();
  }, []);

  useEffect(() => {
    if (pollingRef.current) clearInterval(pollingRef.current);
    pollingRef.current = setInterval(() => {
      fetchConversations(true);
      if (selectedConv?.doctorId) {
        fetchMessages(selectedConv.doctorId, true);
      }
    }, POLLING_INTERVAL);
    return () => clearInterval(pollingRef.current);
  }, [selectedConv, fetchConversations, fetchMessages]);

  // ── Sélection conversation ──────────────────────────────────────────────────
  const handleSelectConversation = useCallback((conv) => {
    const doctorId = conv.doctorId || conv.user?._id;
    if (!doctorId) {
      addToast("Impossible d'identifier ce médecin", 'error');
      return;
    }
    setSelectedConv({ ...conv, doctorId });
    setMessages([]);
    setReplyTo(null);
    setNewMessage('');
    setAttachments([]);
    fetchMessages(doctorId, false);
    if (isMobile) setSidebarOpen(false);
  }, [fetchMessages, addToast, isMobile]);

  // ── Changement d'onglet mobile ──────────────────────────────────────────────
  const handleTabChange = useCallback((showSidebar) => {
    setSidebarOpen(showSidebar);
  }, []);

  // ── Saisie vocale ───────────────────────────────────────────────────────────
  const handleVoiceInput = useCallback(() => {
    if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      const recognition = new SpeechRecognition();
      recognition.lang = 'fr-FR';
      recognition.continuous = false;
      recognition.interimResults = false;
      
      recognition.onresult = (event) => {
        const transcript = event.results[0][0].transcript;
        setNewMessage(prev => prev + (prev ? ' ' : '') + transcript);
      };
      
      recognition.onerror = (event) => {
        console.error('Erreur de reconnaissance vocale:', event.error);
        addToast('Erreur de saisie vocale', 'error');
      };
      
      recognition.start();
    }
  }, [addToast]);

  // ── Envoi message ────────────────────────────────────────────────────────────
  const handleSend = useCallback(async (e) => {
    e?.preventDefault();
    if ((!newMessage.trim() && attachments.length === 0) || isSending) return;

    const receiverId = selectedConv?.doctorId;
    if (!receiverId) return;

    const optimisticId = `opt-${Date.now()}`;
    const optimisticMsg = {
      _id: optimisticId,
      _isOptimistic: true,
      content: newMessage.trim(),
      sender: { _id: currentUserIdRef.current },
      createdAt: new Date().toISOString(),
      attachments: [],
      readBy: [],
      replyTo: replyTo || null,
    };

    setMessages(prev => [...prev, optimisticMsg]);
    const msgText = newMessage.trim();
    const replyRef = replyTo;
    setNewMessage('');
    setReplyTo(null);
    const files = [...attachments];
    setAttachments([]);
    setIsSending(true);

    try {
      const uploadedAttachments = [];
      for (const file of files) {
        if (file.size > MAX_ATTACHMENT_SIZE_MB * 1024 * 1024) {
          addToast(`${file.name} dépasse ${MAX_ATTACHMENT_SIZE_MB}MB`, 'warning');
          continue;
        }
        const formData = new FormData();
        formData.append('attachment', file);
        const upRes = await axios.post(`${API_BASE}/upload`, formData, {
          headers: { Authorization: `Bearer ${getToken()}`, 'Content-Type': 'multipart/form-data' }
        });
        uploadedAttachments.push(upRes.data.file);
      }

      const res = await apiPost('/send', {
        receiverId,
        content: msgText,
        attachments: uploadedAttachments,
        replyTo: replyRef?._id || null,
      });

      const sentMsg = res.data?.message || res.data;
      setMessages(prev => prev.map(m => m._id === optimisticId ? sentMsg : m));
      playSentSound();
      fetchConversations(true);

    } catch (err) {
      console.error('handleSend:', err);
      setMessages(prev => prev.filter(m => m._id !== optimisticId));
      playErrorSound();
      addToast(err.response?.data?.msg || "Échec de l'envoi du message", 'error');
      setNewMessage(msgText);
      if (replyRef) setReplyTo(replyRef);
    } finally {
      setIsSending(false);
      textareaRef.current?.focus();
    }
  }, [newMessage, attachments, selectedConv, isSending, replyTo, playSentSound, playErrorSound, addToast, fetchConversations]);

  // ── Typing ──────────────────────────────────────────────────────────────────
  const handleTyping = useCallback(() => {
    setIsTypingLocal(true);
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => setIsTypingLocal(false), TYPING_TIMEOUT);
  }, []);

  // ── Keyboard ────────────────────────────────────────────────────────────────
  const handleKeyDown = useCallback((e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  }, [handleSend]);

  // ── Fichiers ─────────────────────────────────────────────────────────────────
  const handleFileSelect = (e) => {
    const files = Array.from(e.target.files || []);
    setAttachments(prev => [...prev, ...files]);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const removeAttachment = (index) =>
    setAttachments(prev => prev.filter((_, i) => i !== index));

  // ── Filtrage conversations ───────────────────────────────────────────────────
  const filteredConversations = useMemo(() => {
    return conversations.filter(c => {
      const name = `${c.user?.firstname || ''} ${c.user?.lastname || ''}`.toLowerCase();
      return name.includes(searchTerm.toLowerCase());
    });
  }, [conversations, searchTerm]);

  const totalUnread = useMemo(() =>
    conversations.reduce((sum, c) => sum + (c.unreadCount || 0), 0),
    [conversations]
  );

  const groupedMessages = useMemo(() => groupMessagesByDate(messages), [messages]);

  const quickEmojis = ['👍', '❤️', '😊', '🙏', '✅', '🤔', '😷', '💊'];

  const doctorName = selectedConv
    ? `Dr. ${selectedConv.user?.firstname || ''} ${selectedConv.user?.lastname || ''}`.trim()
    : '';

  // ─── Rendu ─────────────────────────────────────────────────────────────────
  return (
    <>
      <style>{`
        /* ===== Variables patient (bleu médical) ===== */
        [data-pm-theme="light"] {
          --pm-bg-sidebar: #ffffff;
          --pm-bg-sidebar-header: #1e40af;
          --pm-bg-chat: #eff6ff;
          --pm-bg-chat-header: #ffffff;
          --pm-bg-input: #ffffff;
          --pm-bg-msg-sent: #dbeafe;
          --pm-bg-msg-received: #ffffff;
          --pm-bg-hover: #f1f5f9;
          --pm-bg-selected: #dbeafe;
          --pm-bg-toast-info: #1e40af;
          --pm-bg-toast-error: #b91c1c;
          --pm-bg-toast-received: #1d4ed8;
          --pm-bg-toast-warning: #b45309;
          --pm-border: #e2e8f0;
          --pm-text-primary: #0f172a;
          --pm-text-secondary: #64748b;
          --pm-text-header: #ffffff;
          --pm-text-msg-sent: #1e3a8a;
          --pm-text-msg-received: #0f172a;
          --pm-accent: #2563eb;
          --pm-accent-hover: #1d4ed8;
          --pm-shadow: 0 1px 3px rgba(0,0,0,0.08);
          --pm-shadow-msg: 0 1px 2px rgba(0,0,0,0.07);
          --pm-radius: 12px;
          --pm-radius-msg: 18px;
          --pm-separator-bg: rgba(0,0,0,0.05);
          --pm-separator-text: #64748b;
          --pm-status-read: #2563eb;
          --pm-badge: #ef4444;
          --pm-reply-bar: #2563eb;
          --pm-reply-bg: rgba(37,99,235,0.07);
          --pm-action-bg: rgba(0,0,0,0.05);
          --pm-action-hover: rgba(0,0,0,0.12);
          --pm-doctor-avatar: linear-gradient(135deg, #1e40af, #3b82f6);
        }

        [data-pm-theme="dark"] {
          --pm-bg-sidebar: #0f172a;
          --pm-bg-sidebar-header: #1e3a8a;
          --pm-bg-chat: #0c1525;
          --pm-bg-chat-header: #1e293b;
          --pm-bg-input: #1e293b;
          --pm-bg-msg-sent: #1e3a8a;
          --pm-bg-msg-received: #1e293b;
          --pm-bg-hover: #1e293b;
          --pm-bg-selected: #1a2d5a;
          --pm-bg-toast-info: #1e40af;
          --pm-bg-toast-error: #b91c1c;
          --pm-bg-toast-received: #1d4ed8;
          --pm-bg-toast-warning: #92400e;
          --pm-border: #1e293b;
          --pm-text-primary: #f1f5f9;
          --pm-text-secondary: #94a3b8;
          --pm-text-header: #ffffff;
          --pm-text-msg-sent: #bfdbfe;
          --pm-text-msg-received: #e2e8f0;
          --pm-accent: #3b82f6;
          --pm-accent-hover: #2563eb;
          --pm-shadow: 0 1px 3px rgba(0,0,0,0.4);
          --pm-shadow-msg: 0 1px 4px rgba(0,0,0,0.3);
          --pm-radius: 12px;
          --pm-radius-msg: 18px;
          --pm-separator-bg: rgba(255,255,255,0.05);
          --pm-separator-text: #475569;
          --pm-status-read: #3b82f6;
          --pm-badge: #ef4444;
          --pm-reply-bar: #3b82f6;
          --pm-reply-bg: rgba(59,130,246,0.12);
          --pm-action-bg: rgba(255,255,255,0.06);
          --pm-action-hover: rgba(255,255,255,0.12);
          --pm-doctor-avatar: linear-gradient(135deg, #1e3a8a, #2563eb);
        }

        @keyframes pm-spin { to { transform: rotate(360deg); } }
        @keyframes pm-slide-in { from { opacity:0; transform:translateY(8px); } to { opacity:1; transform:translateY(0); } }
        @keyframes pm-fade-in { from { opacity:0; } to { opacity:1; } }
        @keyframes pm-bounce { 0%,80%,100%{transform:scale(0)}40%{transform:scale(1)} }
        @keyframes pm-toast-in { from { opacity:0; transform:translateX(100%); } to { opacity:1; transform:translateX(0); } }
        @keyframes pm-pulse { 0%,100%{opacity:1}50%{opacity:0.4} }

        /* ===== Layout ===== */
        .pm-root {
          position: relative;
          display: flex;
          height: 85vh;
          min-height: 500px;
          max-width: 1400px;
          margin: 0 auto;
          border-radius: var(--pm-radius);
          overflow: hidden;
          box-shadow: 0 8px 40px rgba(0,0,0,0.15);
          font-family: 'Segoe UI', system-ui, -apple-system, sans-serif;
          background: var(--pm-bg-chat);
        }

        /* ===== Sidebar ===== */
        .pm-sidebar {
          width: 340px;
          min-width: 260px;
          display: flex;
          flex-direction: column;
          background: var(--pm-bg-sidebar);
          border-right: 1px solid var(--pm-border);
          flex-shrink: 0;
          transition: width 0.25s ease, transform 0.25s ease;
          z-index: 100;
        }
        .pm-sidebar--collapsed { width: 0; min-width: 0; overflow: hidden; }

        .pm-sidebar-header {
          padding: 16px 20px;
          background: var(--pm-bg-sidebar-header);
          color: var(--pm-text-header);
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-shrink: 0;
        }

        .pm-sidebar-title-wrap {
          display: flex;
          align-items: center;
          gap: 10px;
        }

        .pm-patient-icon {
          width: 38px;
          height: 38px;
          border-radius: 50%;
          background: rgba(255,255,255,0.18);
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 1.2rem;
        }

        .pm-sidebar-title-text h3 {
          font-size: 0.98rem;
          font-weight: 700;
          margin: 0;
          letter-spacing: -0.01em;
        }
        .pm-sidebar-title-text p {
          font-size: 0.7rem;
          opacity: 0.7;
          margin: 1px 0 0;
        }

        .pm-header-btns { display: flex; gap: 6px; }

        .pm-icon-btn {
          width: 34px;
          height: 34px;
          border-radius: 50%;
          border: none;
          background: rgba(255,255,255,0.12);
          color: white;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 1rem;
          transition: background 0.2s;
        }
        .pm-icon-btn:hover { background: rgba(255,255,255,0.22); }
        .pm-icon-btn--muted { background: rgba(255,100,100,0.2); }

        .pm-search-wrap {
          padding: 12px 16px 8px;
          flex-shrink: 0;
        }

        .pm-search-input {
          width: 100%;
          padding: 9px 14px 9px 36px;
          border: 1px solid var(--pm-border);
          border-radius: 24px;
          background: var(--pm-bg-hover);
          color: var(--pm-text-primary);
          font-size: 0.88rem;
          outline: none;
          box-sizing: border-box;
          transition: border-color 0.2s, box-shadow 0.2s;
          background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='14' height='14' fill='%2364748b' viewBox='0 0 16 16'%3E%3Cpath d='M11.742 10.344a6.5 6.5 0 1 0-1.397 1.398h-.001c.03.04.062.078.098.115l3.85 3.85a1 1 0 0 0 1.415-1.414l-3.85-3.85a1.007 1.007 0 0 0-.115-.099zM12 6.5a5.5 5.5 0 1 1-11 0 5.5 5.5 0 0 1 11 0z'/%3E%3C/svg%3E");
          background-repeat: no-repeat;
          background-position: 12px center;
        }
        .pm-search-input:focus { border-color: var(--pm-accent); box-shadow: 0 0 0 3px rgba(37,99,235,0.12); }

        .pm-conv-label {
          padding: 4px 16px 8px;
          font-size: 0.72rem;
          font-weight: 600;
          color: var(--pm-text-secondary);
          text-transform: uppercase;
          letter-spacing: 0.08em;
          flex-shrink: 0;
        }

        .pm-conv-list {
          flex: 1;
          overflow-y: auto;
          scrollbar-width: thin;
          scrollbar-color: var(--pm-border) transparent;
        }
        .pm-conv-list::-webkit-scrollbar { width: 4px; }
        .pm-conv-list::-webkit-scrollbar-thumb { background: var(--pm-border); border-radius: 2px; }

        .pm-conv-item {
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 12px 16px;
          cursor: pointer;
          transition: background 0.15s;
          border-bottom: 1px solid var(--pm-border);
          animation: pm-fade-in 0.2s ease;
        }
        .pm-conv-item:hover { background: var(--pm-bg-hover); }
        .pm-conv-item--active { background: var(--pm-bg-selected); }

        .pm-doctor-avatar {
          width: 46px;
          height: 46px;
          border-radius: 50%;
          background: var(--pm-doctor-avatar);
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 0.85rem;
          font-weight: 700;
          color: white;
          flex-shrink: 0;
          position: relative;
          box-shadow: 0 2px 8px rgba(37,99,235,0.25);
        }

        .pm-conv-info { flex: 1; min-width: 0; }

        .pm-conv-name {
          font-size: 0.9rem;
          font-weight: 600;
          color: var(--pm-text-primary);
          margin: 0 0 3px;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .pm-conv-specialty {
          font-size: 0.74rem;
          color: var(--pm-accent);
          margin: 0 0 2px;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          font-weight: 500;
        }

        .pm-conv-preview {
          font-size: 0.78rem;
          color: var(--pm-text-secondary);
          margin: 0;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .pm-conv-preview--unread { color: var(--pm-text-primary); font-weight: 500; }

        .pm-conv-meta {
          display: flex;
          flex-direction: column;
          align-items: flex-end;
          gap: 5px;
          flex-shrink: 0;
        }

        .pm-conv-time { font-size: 0.72rem; color: var(--pm-text-secondary); }

        .pm-unread-badge {
          background: var(--pm-badge);
          color: white;
          font-size: 0.7rem;
          font-weight: 700;
          min-width: 20px;
          height: 20px;
          border-radius: 10px;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 0 5px;
        }

        .pm-conv-empty {
          padding: 40px 20px;
          text-align: center;
          color: var(--pm-text-secondary);
          font-size: 0.88rem;
          line-height: 1.6;
        }

        /* ===== Zone chat ===== */
        .pm-chat {
          flex: 1;
          display: flex;
          flex-direction: column;
          background: var(--pm-bg-chat);
          min-width: 0;
        }

        .pm-chat-header {
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 12px 20px;
          background: var(--pm-bg-chat-header);
          border-bottom: 1px solid var(--pm-border);
          box-shadow: var(--pm-shadow);
          flex-shrink: 0;
          z-index: 10;
        }

        .pm-chat-header-info { flex: 1; min-width: 0; }

        .pm-chat-header-name {
          font-size: 0.95rem;
          font-weight: 700;
          color: var(--pm-text-primary);
          margin: 0;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .pm-chat-header-sub {
          font-size: 0.76rem;
          color: var(--pm-accent);
          margin: 2px 0 0;
          display: flex;
          align-items: center;
          gap: 5px;
          font-weight: 500;
        }

        .pm-chat-header-actions { display: flex; gap: 6px; flex-shrink: 0; }

        .pm-chat-btn {
          width: 36px;
          height: 36px;
          border-radius: 50%;
          border: none;
          background: var(--pm-action-bg);
          color: var(--pm-text-secondary);
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 1.05rem;
          transition: all 0.2s;
        }
        .pm-chat-btn:hover { background: var(--pm-action-hover); color: var(--pm-accent); }

        /* ===== Messages ===== */
        .pm-messages-wrap {
          flex: 1;
          overflow-y: auto;
          padding: 16px 20px;
          display: flex;
          flex-direction: column;
          gap: 2px;
          scrollbar-width: thin;
          scrollbar-color: var(--pm-border) transparent;
        }
        .pm-messages-wrap::-webkit-scrollbar { width: 4px; }
        .pm-messages-wrap::-webkit-scrollbar-thumb { background: var(--pm-border); border-radius: 2px; }

        .pm-date-sep {
          display: flex;
          align-items: center;
          gap: 12px;
          margin: 10px 0;
        }
        .pm-date-sep-line { flex: 1; height: 1px; background: var(--pm-separator-bg); }
        .pm-date-sep-label {
          font-size: 0.73rem;
          color: var(--pm-separator-text);
          background: var(--pm-separator-bg);
          padding: 3px 12px;
          border-radius: 12px;
          white-space: nowrap;
          font-weight: 500;
        }

        .pm-msg-row {
          display: flex;
          align-items: flex-end;
          gap: 8px;
          animation: pm-slide-in 0.18s ease;
          margin-bottom: 2px;
        }
        .pm-msg-row--own { flex-direction: row-reverse; }
        .pm-msg-row--other { flex-direction: row; }

        .pm-msg-avatar {
          width: 30px;
          height: 30px;
          border-radius: 50%;
          background: var(--pm-doctor-avatar);
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 0.65rem;
          font-weight: 700;
          color: white;
          flex-shrink: 0;
          align-self: flex-end;
        }

        .pm-msg-column {
          display: flex;
          flex-direction: column;
          max-width: 68%;
          position: relative;
        }
        @media (max-width: 768px) {
          .pm-msg-column {
            max-width: 85%;
          }
        }
        .pm-msg-row--own .pm-msg-column { align-items: flex-end; }
        .pm-msg-row--other .pm-msg-column { align-items: flex-start; }

        .pm-msg-reply-preview {
          display: flex;
          gap: 6px;
          background: var(--pm-reply-bg);
          border-radius: 8px;
          padding: 5px 8px;
          margin-bottom: 3px;
          max-width: 100%;
        }

        .pm-msg-reply-bar {
          width: 3px;
          border-radius: 2px;
          background: var(--pm-reply-bar);
          flex-shrink: 0;
        }

        .pm-msg-reply-content {
          display: flex;
          flex-direction: column;
          gap: 1px;
          min-width: 0;
        }

        .pm-msg-reply-author {
          font-size: 0.74rem;
          font-weight: 700;
          color: var(--pm-accent);
        }

        .pm-msg-reply-text {
          font-size: 0.77rem;
          color: var(--pm-text-secondary);
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .pm-msg-bubble {
          padding: 8px 12px 6px;
          border-radius: var(--pm-radius-msg);
          box-shadow: var(--pm-shadow-msg);
          position: relative;
          transition: opacity 0.2s;
        }
        .pm-msg-bubble--own {
          background: var(--pm-bg-msg-sent);
          color: var(--pm-text-msg-sent);
          border-bottom-right-radius: 4px;
        }
        .pm-msg-bubble--other {
          background: var(--pm-bg-msg-received);
          color: var(--pm-text-msg-received);
          border-bottom-left-radius: 4px;
        }
        .pm-msg-bubble--pending { opacity: 0.65; }

        .pm-msg-text {
          margin: 0 0 4px;
          font-size: 0.9rem;
          line-height: 1.5;
          word-break: break-word;
          white-space: pre-wrap;
        }
        @media (max-width: 768px) {
          .pm-msg-text {
            font-size: 0.85rem;
          }
        }

        .pm-msg-attachments { display: flex; flex-direction: column; gap: 6px; margin-top: 4px; }

        .pm-msg-attachment {
          display: flex;
          align-items: center;
          gap: 8px;
          background: rgba(0,0,0,0.05);
          border-radius: 8px;
          padding: 6px 10px;
          text-decoration: none;
          color: inherit;
          transition: background 0.15s;
        }
        .pm-msg-attachment:hover { background: rgba(0,0,0,0.1); }
        .pm-msg-attachment--image { padding: 0; background: none; }

        .pm-msg-attachment-img {
          max-width: 220px;
          max-height: 180px;
          border-radius: 8px;
          display: block;
          object-fit: cover;
        }
        @media (max-width: 768px) {
          .pm-msg-attachment-img {
            max-width: 180px;
            max-height: 140px;
          }
        }

        .pm-msg-attachment-icon { font-size: 1.3rem; flex-shrink: 0; }

        .pm-msg-attachment-info { display: flex; flex-direction: column; min-width: 0; }

        .pm-msg-attachment-name {
          font-size: 0.82rem;
          font-weight: 600;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .pm-msg-attachment-size { font-size: 0.72rem; opacity: 0.6; }

        .pm-msg-meta {
          display: flex;
          align-items: center;
          justify-content: flex-end;
          gap: 4px;
          margin-top: 2px;
          cursor: pointer;
        }

        .pm-msg-sending { font-size: 0.72rem; opacity: 0.6; }
        .pm-msg-time { font-size: 0.7rem; opacity: 0.6; white-space: nowrap; }
        .pm-msg-status { font-size: 0.75rem; opacity: 0.5; letter-spacing: -1px; }
        .pm-msg-status--read { color: var(--pm-status-read); opacity: 1; }

        .pm-msg-full-ts {
          font-size: 0.68rem;
          color: var(--pm-text-secondary);
          margin-top: 2px;
          text-align: right;
        }

        .pm-msg-actions {
          display: flex;
          gap: 4px;
          margin-top: 3px;
          animation: pm-fade-in 0.15s ease;
        }
        .pm-msg-actions--own { justify-content: flex-end; }
        .pm-msg-actions--other { justify-content: flex-start; }

        .pm-msg-action-btn {
          width: 28px;
          height: 28px;
          border-radius: 50%;
          border: none;
          background: var(--pm-action-bg);
          color: var(--pm-text-secondary);
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 0.8rem;
          transition: all 0.2s;
        }
        .pm-msg-action-btn:hover { background: var(--pm-action-hover); color: var(--pm-accent); }

        /* ===== Typing ===== */
        .pm-typing {
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 4px 0 8px;
          animation: pm-fade-in 0.2s ease;
        }

        .pm-typing-bubble {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          background: var(--pm-bg-msg-received);
          border-radius: 16px;
          padding: 10px 14px;
          box-shadow: var(--pm-shadow-msg);
        }

        .pm-typing-bubble span {
          width: 6px;
          height: 6px;
          border-radius: 50%;
          background: var(--pm-text-secondary);
          animation: pm-bounce 1.4s ease-in-out infinite;
        }
        .pm-typing-bubble span:nth-child(2) { animation-delay: 0.16s; }
        .pm-typing-bubble span:nth-child(3) { animation-delay: 0.32s; }

        .pm-typing-label {
          font-size: 0.75rem;
          color: var(--pm-text-secondary);
          font-style: italic;
        }

        /* ===== Footer / saisie ===== */
        .pm-footer {
          background: var(--pm-bg-chat-header);
          border-top: 1px solid var(--pm-border);
          flex-shrink: 0;
          z-index: 10;
        }

        .pm-reply-bar {
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 8px 16px;
          background: var(--pm-reply-bg);
          border-bottom: 1px solid var(--pm-border);
          animation: pm-slide-in 0.15s ease;
        }

        .pm-reply-line {
          width: 3px;
          height: 36px;
          border-radius: 2px;
          background: var(--pm-reply-bar);
          flex-shrink: 0;
        }

        .pm-reply-content { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 1px; }
        .pm-reply-author { font-size: 0.78rem; font-weight: 700; color: var(--pm-accent); }

        .pm-reply-text {
          font-size: 0.8rem;
          color: var(--pm-text-secondary);
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .pm-reply-cancel {
          border: none;
          background: none;
          color: var(--pm-text-secondary);
          cursor: pointer;
          font-size: 1rem;
          padding: 4px;
          border-radius: 50%;
          transition: color 0.2s;
        }
        .pm-reply-cancel:hover { color: #ef4444; }

        .pm-attach-bar {
          display: flex;
          flex-wrap: wrap;
          gap: 6px;
          padding: 8px 16px;
          border-bottom: 1px solid var(--pm-border);
          animation: pm-slide-in 0.15s ease;
        }

        .pm-attach-chip {
          display: flex;
          align-items: center;
          gap: 5px;
          background: var(--pm-bg-hover);
          border: 1px solid var(--pm-border);
          border-radius: 20px;
          padding: 4px 10px;
          font-size: 0.78rem;
          color: var(--pm-text-primary);
          max-width: 220px;
        }

        .pm-attach-chip-name {
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          max-width: 100px;
        }

        .pm-attach-chip-size { color: var(--pm-text-secondary); font-size: 0.72rem; }

        .pm-attach-chip-remove {
          border: none;
          background: none;
          color: var(--pm-text-secondary);
          cursor: pointer;
          font-size: 0.85rem;
          transition: color 0.2s;
          flex-shrink: 0;
        }
        .pm-attach-chip-remove:hover { color: #ef4444; }

        .pm-emoji-row {
          display: flex;
          gap: 6px;
          padding: 8px 16px;
          border-top: 1px solid var(--pm-border);
          flex-wrap: wrap;
          animation: pm-slide-in 0.15s ease;
        }

        .pm-emoji-btn {
          width: 32px;
          height: 32px;
          border-radius: 8px;
          border: none;
          background: var(--pm-bg-hover);
          cursor: pointer;
          font-size: 1.1rem;
          display: flex;
          align-items: center;
          justify-content: center;
          transition: all 0.15s;
        }
        .pm-emoji-btn:hover { background: var(--pm-action-hover); transform: scale(1.15); }

        .pm-input-area {
          display: flex;
          align-items: flex-end;
          gap: 8px;
          padding: 10px 16px;
        }

        .pm-input-btns { display: flex; align-items: center; gap: 4px; flex-shrink: 0; }

        .pm-input-btn {
          width: 36px;
          height: 36px;
          border-radius: 50%;
          border: none;
          background: none;
          color: var(--pm-text-secondary);
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 1.15rem;
          transition: all 0.2s;
          flex-shrink: 0;
        }
        .pm-input-btn:hover { background: var(--pm-bg-hover); color: var(--pm-accent); }

        .pm-mic-btn--listening {
          background: #ef4444;
          color: white;
          animation: pm-pulse 1s infinite;
        }

        .pm-textarea-wrap { flex: 1; }

        .pm-textarea {
          width: 100%;
          min-height: 40px;
          max-height: 140px;
          padding: 10px 14px;
          border: 1px solid var(--pm-border);
          border-radius: 24px;
          background: var(--pm-bg-input);
          color: var(--pm-text-primary);
          font-size: 0.9rem;
          font-family: inherit;
          line-height: 1.45;
          resize: none;
          outline: none;
          box-sizing: border-box;
          transition: border-color 0.2s, box-shadow 0.2s;
        }
        @media (max-width: 768px) {
          .pm-textarea {
            max-height: 100px;
            font-size: 0.9rem;
            padding: 8px 12px;
          }
        }
        .pm-textarea:focus { border-color: var(--pm-accent); box-shadow: 0 0 0 3px rgba(37,99,235,0.1); }
        .pm-textarea::placeholder { color: var(--pm-text-secondary); }

        .pm-send-btn {
          width: 40px;
          height: 40px;
          border-radius: 50%;
          border: none;
          background: var(--pm-accent);
          color: white;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 1.1rem;
          flex-shrink: 0;
          transition: all 0.2s;
          box-shadow: 0 2px 8px rgba(37,99,235,0.3);
        }
        .pm-send-btn:hover:not(:disabled) { background: var(--pm-accent-hover); transform: scale(1.05); }
        .pm-send-btn:disabled { background: var(--pm-border); box-shadow: none; cursor: not-allowed; }

        /* ===== Mobile Tabs ===== */
        .pm-mobile-tabs {
          display: none;
          padding: 8px 16px;
          gap: 8px;
          background: var(--pm-bg-chat-header);
          border-bottom: 1px solid var(--pm-border);
        }

        @media (max-width: 768px) {
          .pm-mobile-tabs {
            display: flex;
          }
        }

        .pm-tab {
          flex: 1;
          padding: 8px;
          border: none;
          border-radius: 20px;
          background: var(--pm-bg-hover);
          color: var(--pm-text-secondary);
          font-size: 0.85rem;
          font-weight: 500;
          cursor: pointer;
          transition: all 0.2s;
        }

        .pm-tab-active {
          background: var(--pm-accent);
          color: white;
        }

        /* ===== Empty states ===== */
        .pm-empty {
          flex: 1;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          padding: 40px 30px;
          text-align: center;
        }

        .pm-empty-icon {
          width: 80px;
          height: 80px;
          color: var(--pm-accent);
          margin-bottom: 20px;
          opacity: 0.5;
          font-size: 4rem;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .pm-empty-title {
          font-size: 1.15rem;
          font-weight: 700;
          color: var(--pm-text-primary);
          margin: 0 0 8px;
        }

        .pm-empty-sub {
          font-size: 0.87rem;
          color: var(--pm-text-secondary);
          margin: 0 0 24px;
          max-width: 280px;
          line-height: 1.6;
        }

        .pm-empty-hints {
          display: flex;
          flex-direction: column;
          gap: 10px;
          text-align: left;
          background: var(--pm-separator-bg);
          border-radius: var(--pm-radius);
          padding: 16px 20px;
        }

        .pm-hint {
          display: flex;
          align-items: center;
          gap: 10px;
          font-size: 0.82rem;
          color: var(--pm-text-secondary);
        }

        /* ===== Loading ===== */
        .pm-spinner {
          width: 40px;
          height: 40px;
          border-radius: 50%;
          border: 3px solid var(--pm-border);
          border-top-color: var(--pm-accent);
          animation: pm-spin 0.8s linear infinite;
        }

        .pm-init-loading {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          height: 85vh;
          gap: 16px;
          color: var(--pm-text-secondary);
          font-size: 0.9rem;
        }

        .pm-loading-msgs {
          display: flex;
          flex-direction: column;
          gap: 12px;
          padding: 16px;
        }

        .pm-loading-row {
          display: flex;
          gap: 10px;
          align-items: flex-end;
        }
        .pm-loading-row--own { flex-direction: row-reverse; }

        .pm-skeleton {
          background: linear-gradient(90deg, var(--pm-bg-hover) 25%, var(--pm-border) 50%, var(--pm-bg-hover) 75%);
          background-size: 200% 100%;
          border-radius: 12px;
          animation: pm-pulse 1.5s ease-in-out infinite;
        }

        /* ===== Toasts ===== */
        .pm-toasts {
          position: fixed;
          top: 20px;
          right: 20px;
          display: flex;
          flex-direction: column;
          gap: 8px;
          z-index: 9999;
          pointer-events: none;
        }

        @media (max-width: 768px) {
          .pm-toasts {
            top: 10px;
            right: 10px;
            left: 10px;
            align-items: stretch;
          }
        }

        .pm-toast {
          padding: 10px 16px;
          border-radius: 10px;
          font-size: 0.84rem;
          color: white;
          font-weight: 500;
          max-width: 320px;
          box-shadow: 0 4px 20px rgba(0,0,0,0.2);
          animation: pm-toast-in 0.3s ease;
        }
        @media (max-width: 768px) {
          .pm-toast {
            max-width: none;
            width: 100%;
            font-size: 0.9rem;
            padding: 12px 16px;
          }
        }
        .pm-toast--info { background: var(--pm-bg-toast-info); }
        .pm-toast--error { background: var(--pm-bg-toast-error); }
        .pm-toast--received { background: var(--pm-bg-toast-received); }
        .pm-toast--warning { background: var(--pm-bg-toast-warning); }

        /* ===== Connexion bar ===== */
        .pm-connection-bar {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 6px;
          padding: 5px;
          font-size: 0.75rem;
          font-weight: 500;
        }
        .pm-connection-bar--error { background: #fee2e2; color: #b91c1c; }

        /* ===== Responsive ===== */
        @media (max-width: 768px) {
          .pm-sidebar {
            position: absolute;
            top: 0;
            left: 0;
            height: 100%;
            z-index: 100;
            box-shadow: 2px 0 20px rgba(0,0,0,0.2);
            width: 280px;
          }
          .pm-sidebar--collapsed { 
            transform: translateX(-100%);
            width: 280px;
          }
          
          .pm-chat-header {
            padding: 8px 12px;
          }
          
          .pm-chat-header-name {
            font-size: 0.9rem;
          }
          
          .pm-chat-header-sub {
            font-size: 0.7rem;
          }
          
          .pm-mobile-back {
            display: flex !important;
          }
        }
        .pm-mobile-back { display: none; }
      `}</style>

      {/* ── Toasts ── */}
      <div className="pm-toasts">
        {toasts.map(t => (
          <div key={t.id} className={`pm-toast pm-toast--${t.type}`}>{t.msg}</div>
        ))}
      </div>

      {/* ── Chargement initial ── */}
      {isLoadingConvs ? (
        <div className="pm-init-loading">
          <div className="pm-spinner" />
          <p>Connexion à votre espace médical...</p>
        </div>
      ) : (
        <div 
          className="pm-root"
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          ref={chatContainerRef}
        >
          {/* ═══ SIDEBAR ═══ */}
          <div className={`pm-sidebar ${!sidebarOpen ? 'pm-sidebar--collapsed' : ''}`}>
            <div className="pm-sidebar-header">
              <div className="pm-sidebar-title-wrap">
                <div className="pm-patient-icon">🏥</div>
                <div className="pm-sidebar-title-text">
                  <h3>Mon Médecin</h3>
                  <p>
                    {totalUnread > 0
                      ? `${totalUnread} message${totalUnread > 1 ? 's' : ''} non lu${totalUnread > 1 ? 's' : ''}`
                      : 'Messagerie sécurisée'}
                  </p>
                </div>
              </div>
              <div className="pm-header-btns">
                <button
                  className={`pm-icon-btn ${isMuted ? 'pm-icon-btn--muted' : ''}`}
                  onClick={toggleMute}
                  title={isMuted ? 'Activer le son' : 'Couper le son'}
                >
                  {isMuted ? '🔇' : '🔔'}
                </button>
                <button
                  className="pm-icon-btn"
                  onClick={() => setTheme(t => t === 'light' ? 'dark' : 'light')}
                  title="Changer de thème"
                >
                  {theme === 'light' ? '🌙' : '☀️'}
                </button>
              </div>
            </div>

            {connectionStatus === 'error' && (
              <div className="pm-connection-bar pm-connection-bar--error">
                ⚠️ Connexion instable — Tentative en cours...
              </div>
            )}

            <div className="pm-search-wrap">
              <input
                type="text"
                className="pm-search-input"
                placeholder="Rechercher un médecin..."
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
              />
            </div>

            {filteredConversations.length > 0 && (
              <div className="pm-conv-label">Mes médecins</div>
            )}

            <div className="pm-conv-list">
              {filteredConversations.length === 0 ? (
                <div className="pm-conv-empty">
                  {searchTerm
                    ? `Aucun médecin trouvé pour "${searchTerm}"`
                    : 'Aucune conversation disponible'}
                </div>
              ) : (
                filteredConversations.map(conv => {
                  const isActive = selectedConv?.doctorId === conv.doctorId;
                  const hasUnread = (conv.unreadCount || 0) > 0 && !isActive;
                  const preview = conv.lastMessage
                    ? `${conv.lastMessage.sender?._id === conv.doctorId ? '' : 'Vous: '}${conv.lastMessage.content || '📎 Pièce jointe'}`
                    : 'Démarrer une conversation';

                  return (
                    <div
                      key={conv.doctorId}
                      className={`pm-conv-item ${isActive ? 'pm-conv-item--active' : ''}`}
                      onClick={() => handleSelectConversation(conv)}
                    >
                      <div className="pm-doctor-avatar">
                        {getInitials(conv.user?.firstname, conv.user?.lastname)}
                      </div>
                      <div className="pm-conv-info">
                        <p className="pm-conv-name">
                          Dr. {conv.user?.firstname} {conv.user?.lastname}
                        </p>
                        {conv.user?.specialty && (
                          <p className="pm-conv-specialty">{conv.user.specialty}</p>
                        )}
                        <p className={`pm-conv-preview ${hasUnread ? 'pm-conv-preview--unread' : ''}`}>
                          {preview.substring(0, 50)}{preview.length > 50 ? '...' : ''}
                        </p>
                      </div>
                      <div className="pm-conv-meta">
                        <span className="pm-conv-time">
                          {formatTime(conv.lastMessage?.createdAt || conv.updatedAt)}
                        </span>
                        {hasUnread && (
                          <span className="pm-unread-badge">{conv.unreadCount}</span>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* ═══ ZONE CHAT ═══ */}
          <div className="pm-chat">
            {selectedConv ? (
              <>
                {/* En-tête */}
                <div className="pm-chat-header">
                  <button
                    className="pm-mobile-back pm-chat-btn"
                    onClick={() => setSidebarOpen(true)}
                    title="Retour"
                    style={{ marginRight: 4 }}
                  >
                    ←
                  </button>
                  <div className="pm-doctor-avatar" style={{ width: 40, height: 40, fontSize: '0.82rem' }}>
                    {getInitials(selectedConv.user?.firstname, selectedConv.user?.lastname)}
                  </div>
                  <div className="pm-chat-header-info">
                    <h3 className="pm-chat-header-name">{doctorName}</h3>
                    <p className="pm-chat-header-sub">
                      🩺 {selectedConv.user?.specialty || 'Médecin'}
                    </p>
                  </div>
                  <div className="pm-chat-header-actions">
                    <button
                      className="pm-chat-btn"
                      onClick={() => fetchMessages(selectedConv.doctorId)}
                      title="Rafraîchir"
                    >
                      ↻
                    </button>
                  </div>
                </div>

                {/* Barre d'onglets mobile */}
                {isMobile && (
                  <MobileTabBar 
                    sidebarOpen={sidebarOpen}
                    onTabChange={handleTabChange}
                    unreadCount={totalUnread}
                  />
                )}

                {/* Avertissement confidentialité (une seule fois) */}
                {messages.length === 0 && !isLoadingMsgs && (
                  <div style={{
                    margin: '12px 20px',
                    padding: '10px 14px',
                    background: 'rgba(37,99,235,0.07)',
                    border: '1px solid rgba(37,99,235,0.15)',
                    borderRadius: 10,
                    fontSize: '0.78rem',
                    color: 'var(--pm-text-secondary)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    flexShrink: 0,
                  }}>
                    🔒 Cet échange est confidentiel et sécurisé. Commencez à écrire pour contacter votre médecin.
                  </div>
                )}

                {/* Messages */}
                <div className="pm-messages-wrap">
                  {isLoadingMsgs ? (
                    <div className="pm-loading-msgs">
                      {[55, 70, 45].map((w, i) => (
                        <div key={i} className={`pm-loading-row ${i % 2 === 0 ? '' : 'pm-loading-row--own'}`}>
                          <div className="pm-skeleton" style={{ width: 30, height: 30, borderRadius: '50%', flexShrink: 0 }} />
                          <div className="pm-skeleton" style={{ width: `${w}%`, height: 42, borderRadius: 16 }} />
                        </div>
                      ))}
                    </div>
                  ) : (
                    groupedMessages.map(item => {
                      if (item.type === 'separator') {
                        return (
                          <div key={item.id} className="pm-date-sep">
                            <div className="pm-date-sep-line" />
                            <span className="pm-date-sep-label">{formatDateSeparator(item.date)}</span>
                            <div className="pm-date-sep-line" />
                          </div>
                        );
                      }
                      const msg = item.data;
                      const isOwn = msg.sender?._id === currentUserIdRef.current;
                      return (
                        <MessageBubble
                          key={item.id}
                          message={msg}
                          isOwn={isOwn}
                          onReply={setReplyTo}
                          doctorName={doctorName}
                        />
                      );
                    })
                  )}

                  {isTypingLocal && <TypingIndicator doctorName={doctorName} />}
                  <div ref={messagesEndRef} />
                </div>

                {/* Footer saisie */}
                <div className="pm-footer">
                  {replyTo && (
                    <ReplyBar
                      message={replyTo}
                      onCancel={() => setReplyTo(null)}
                      currentUserId={currentUserIdRef.current}
                      doctorName={doctorName}
                    />
                  )}

                  <AttachmentPreview files={attachments} onRemove={removeAttachment} />

                  {showEmojiPicker && (
                    <div className="pm-emoji-row">
                      {quickEmojis.map(em => (
                        <button
                          key={em}
                          className="pm-emoji-btn"
                          onClick={() => { setNewMessage(p => p + em); setShowEmojiPicker(false); textareaRef.current?.focus(); }}
                        >
                          {em}
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="pm-input-area">
                    <div className="pm-input-btns">
                      <button
                        className="pm-input-btn"
                        onClick={() => fileInputRef.current?.click()}
                        title="Joindre un fichier"
                      >
                        📎
                      </button>
                      <button
                        className="pm-input-btn"
                        onClick={() => setShowEmojiPicker(p => !p)}
                        title="Emojis"
                      >
                        😊
                      </button>
                      {isMobile && (
                        <VoiceInputButton onVoiceInput={handleVoiceInput} />
                      )}
                    </div>

                    <div className="pm-textarea-wrap">
                      <textarea
                        ref={textareaRef}
                        className="pm-textarea"
                        placeholder="Écrivez à votre médecin..."
                        value={newMessage}
                        onChange={e => { setNewMessage(e.target.value); handleTyping(); }}
                        onKeyDown={handleKeyDown}
                        disabled={isSending}
                        rows={1}
                      />
                    </div>

                    <button
                      className="pm-send-btn"
                      onClick={handleSend}
                      disabled={isSending || (!newMessage.trim() && attachments.length === 0)}
                      title="Envoyer (Entrée)"
                    >
                      {isSending ? '⏳' : '➤'}
                    </button>
                  </div>

                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    style={{ display: 'none' }}
                    onChange={handleFileSelect}
                    accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.zip,.mp4,.mp3"
                  />
                </div>
              </>
            ) : conversations.length === 0 ? (
              <NoDoctorState />
            ) : (
              <EmptyChat />
            )}
          </div>
        </div>
      )}
    </>
  );
};

export default PatientMessaging;