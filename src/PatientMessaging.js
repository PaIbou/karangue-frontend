// PatientMessaging.js — Interface de messagerie patient, version responsive style Telegram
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
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);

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
  const sidebarRef = useRef(null);

  const { playSentSound, playReceivedSound, playErrorSound, toggleMute, isMuted } = useNotificationSound();

  // ── Détection mobile ────────────────────────────────────────────────────────
  useEffect(() => {
    const handleResize = () => {
      const mobile = window.innerWidth < 768;
      setIsMobile(mobile);
      if (!mobile) {
        setSidebarOpen(true);
      }
    };
    window.addEventListener('resize', handleResize);
    handleResize();
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // ── Fermeture sidebar sur clic extérieur (mobile) ──────────────────────────
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (isMobile && sidebarOpen && sidebarRef.current && !sidebarRef.current.contains(event.target)) {
        setSidebarOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isMobile, sidebarOpen]);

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
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
  }, [newMessage]);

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
        /* ===== Variables thème médical style Telegram ===== */
        [data-pm-theme="light"] {
          --pm-bg-sidebar: #ffffff;
          --pm-bg-chat: #e6ebee;
          --pm-bg-header: #ffffff;
          --pm-bg-input: #ffffff;
          --pm-bg-msg-sent: #d1e7ff;
          --pm-bg-msg-received: #ffffff;
          --pm-bg-hover: #f0f2f5;
          --pm-bg-selected: #e3f2ff;
          --pm-border: #d1d7db;
          --pm-text-primary: #111b21;
          --pm-text-secondary: #667781;
          --pm-text-header: #111b21;
          --pm-accent: #0084ff;
          --pm-accent-hover: #0073e6;
          --pm-shadow: 0 1px 2px rgba(0,0,0,0.08);
          --pm-shadow-msg: 0 1px 2px rgba(0,0,0,0.1);
          --pm-radius: 0;
          --pm-radius-msg: 7.5px;
          --pm-separator-bg: rgba(0,0,0,0.04);
          --pm-separator-text: #667781;
          --pm-status-read: #53bdeb;
          --pm-badge: #00a884;
          --pm-reply-bar: #0084ff;
          --pm-reply-bg: rgba(0,132,255,0.05);
          --pm-action-bg: rgba(0,0,0,0.02);
          --pm-action-hover: rgba(0,0,0,0.08);
          --pm-doctor-avatar: #00a884;
          --pm-toast-bg: #111b21;
        }

        [data-pm-theme="dark"] {
          --pm-bg-sidebar: #1f2c34;
          --pm-bg-chat: #0e1621;
          --pm-bg-header: #1f2c34;
          --pm-bg-input: #2a3942;
          --pm-bg-msg-sent: #1e4f76;
          --pm-bg-msg-received: #1f2c34;
          --pm-bg-hover: #2a3942;
          --pm-bg-selected: #2a3942;
          --pm-border: #2a3942;
          --pm-text-primary: #e9edef;
          --pm-text-secondary: #8696a0;
          --pm-text-header: #e9edef;
          --pm-accent: #00a884;
          --pm-accent-hover: #00b38f;
          --pm-shadow: 0 1px 2px rgba(0,0,0,0.3);
          --pm-shadow-msg: 0 1px 2px rgba(0,0,0,0.4);
          --pm-radius: 0;
          --pm-radius-msg: 7.5px;
          --pm-separator-bg: rgba(255,255,255,0.03);
          --pm-separator-text: #8696a0;
          --pm-status-read: #00a884;
          --pm-badge: #00a884;
          --pm-reply-bar: #00a884;
          --pm-reply-bg: rgba(0,168,132,0.1);
          --pm-action-bg: rgba(255,255,255,0.05);
          --pm-action-hover: rgba(255,255,255,0.1);
          --pm-doctor-avatar: #00a884;
          --pm-toast-bg: #1f2c34;
        }

        /* ===== Animations ===== */
        @keyframes pm-spin { to { transform: rotate(360deg); } }
        @keyframes pm-slide-in { from { opacity:0; transform:translateY(8px); } to { opacity:1; transform:translateY(0); } }
        @keyframes pm-fade-in { from { opacity:0; } to { opacity:1; } }
        @keyframes pm-bounce { 0%,80%,100%{transform:scale(0)}40%{transform:scale(1)} }
        @keyframes pm-toast-in { from { opacity:0; transform:translateY(100%); } to { opacity:1; transform:translateY(0); } }

        /* ===== Layout principal ===== */
        .pm-root {
          position: fixed;
          top: 0;
          left: 0;
          right: 0;
          bottom: 0;
          display: flex;
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
          background: var(--pm-bg-chat);
          overflow: hidden;
        }

        /* ===== Sidebar ===== */
        .pm-sidebar {
          width: 100%;
          max-width: 420px;
          min-width: 300px;
          display: flex;
          flex-direction: column;
          background: var(--pm-bg-sidebar);
          border-right: 1px solid var(--pm-border);
          transition: transform 0.2s ease;
          height: 100%;
          position: relative;
          z-index: 20;
        }

        @media (max-width: 767px) {
          .pm-sidebar {
            position: absolute;
            top: 0;
            left: 0;
            bottom: 0;
            max-width: 85%;
            box-shadow: 2px 0 20px rgba(0,0,0,0.2);
          }
          .pm-sidebar--collapsed {
            transform: translateX(-100%);
          }
        }

        /* ===== Header sidebar ===== */
        .pm-sidebar-header {
          padding: 10px 16px;
          background: var(--pm-bg-header);
          display: flex;
          align-items: center;
          justify-content: space-between;
          border-bottom: 1px solid var(--pm-border);
          height: 60px;
        }

        .pm-sidebar-title-wrap {
          display: flex;
          align-items: center;
          gap: 12px;
        }

        .pm-patient-icon {
          width: 40px;
          height: 40px;
          border-radius: 50%;
          background: var(--pm-doctor-avatar);
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 1.2rem;
          color: white;
        }

        .pm-sidebar-title-text h3 {
          font-size: 1.1rem;
          font-weight: 600;
          margin: 0;
          color: var(--pm-text-primary);
        }

        .pm-sidebar-title-text p {
          font-size: 0.75rem;
          margin: 2px 0 0;
          color: var(--pm-text-secondary);
        }

        .pm-header-btns {
          display: flex;
          gap: 8px;
        }

        .pm-icon-btn {
          width: 40px;
          height: 40px;
          border-radius: 50%;
          border: none;
          background: transparent;
          color: var(--pm-text-secondary);
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 1.2rem;
          transition: background 0.2s;
        }

        .pm-icon-btn:hover {
          background: var(--pm-bg-hover);
        }

        /* ===== Search ===== */
        .pm-search-wrap {
          padding: 8px 12px;
          background: var(--pm-bg-sidebar);
        }

        .pm-search-input {
          width: 100%;
          padding: 10px 12px 10px 40px;
          border: none;
          border-radius: 8px;
          background: var(--pm-bg-input);
          color: var(--pm-text-primary);
          font-size: 0.9rem;
          outline: none;
          box-sizing: border-box;
          background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' fill='%23667781' viewBox='0 0 16 16'%3E%3Cpath d='M11.742 10.344a6.5 6.5 0 1 0-1.397 1.398h-.001c.03.04.062.078.098.115l3.85 3.85a1 1 0 0 0 1.415-1.414l-3.85-3.85a1.007 1.007 0 0 0-.115-.099zM12 6.5a5.5 5.5 0 1 1-11 0 5.5 5.5 0 0 1 11 0z'/%3E%3C/svg%3E");
          background-repeat: no-repeat;
          background-position: 12px center;
        }

        .pm-search-input:focus {
          background-color: var(--pm-bg-input);
        }

        /* ===== Liste conversations ===== */
        .pm-conv-list {
          flex: 1;
          overflow-y: auto;
          scrollbar-width: thin;
          scrollbar-color: var(--pm-border) transparent;
        }

        .pm-conv-list::-webkit-scrollbar {
          width: 4px;
        }

        .pm-conv-list::-webkit-scrollbar-thumb {
          background: var(--pm-border);
          border-radius: 2px;
        }

        .pm-conv-item {
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 12px 16px;
          cursor: pointer;
          transition: background 0.15s;
          border-bottom: 1px solid var(--pm-border);
        }

        .pm-conv-item:hover {
          background: var(--pm-bg-hover);
        }

        .pm-conv-item--active {
          background: var(--pm-bg-selected);
        }

        .pm-doctor-avatar {
          width: 50px;
          height: 50px;
          border-radius: 50%;
          background: var(--pm-doctor-avatar);
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 1rem;
          font-weight: 600;
          color: white;
          flex-shrink: 0;
        }

        .pm-conv-info {
          flex: 1;
          min-width: 0;
        }

        .pm-conv-name {
          font-size: 0.95rem;
          font-weight: 600;
          color: var(--pm-text-primary);
          margin: 0 0 4px;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .pm-conv-specialty {
          font-size: 0.75rem;
          color: var(--pm-accent);
          margin: 0 0 4px;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .pm-conv-preview {
          font-size: 0.8rem;
          color: var(--pm-text-secondary);
          margin: 0;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .pm-conv-preview--unread {
          color: var(--pm-text-primary);
          font-weight: 500;
        }

        .pm-conv-meta {
          display: flex;
          flex-direction: column;
          align-items: flex-end;
          gap: 4px;
          flex-shrink: 0;
        }

        .pm-conv-time {
          font-size: 0.7rem;
          color: var(--pm-text-secondary);
        }

        .pm-unread-badge {
          background: var(--pm-badge);
          color: white;
          font-size: 0.7rem;
          font-weight: 600;
          min-width: 20px;
          height: 20px;
          border-radius: 10px;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 0 5px;
        }

        /* ===== Zone chat ===== */
        .pm-chat {
          flex: 1;
          display: flex;
          flex-direction: column;
          background: var(--pm-bg-chat);
          min-width: 0;
          height: 100%;
        }

        .pm-chat-header {
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 10px 16px;
          background: var(--pm-bg-header);
          border-bottom: 1px solid var(--pm-border);
          height: 60px;
        }

        .pm-mobile-back {
          display: none;
        }

        @media (max-width: 767px) {
          .pm-mobile-back {
            display: flex;
          }
        }

        .pm-chat-header-info {
          flex: 1;
          min-width: 0;
        }

        .pm-chat-header-name {
          font-size: 1rem;
          font-weight: 600;
          color: var(--pm-text-primary);
          margin: 0;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .pm-chat-header-sub {
          font-size: 0.75rem;
          color: var(--pm-text-secondary);
          margin: 2px 0 0;
        }

        .pm-chat-btn {
          width: 40px;
          height: 40px;
          border-radius: 50%;
          border: none;
          background: transparent;
          color: var(--pm-text-secondary);
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 1.1rem;
          transition: background 0.2s;
        }

        .pm-chat-btn:hover {
          background: var(--pm-bg-hover);
        }

        /* ===== Messages ===== */
        .pm-messages-wrap {
          flex: 1;
          overflow-y: auto;
          padding: 16px;
          display: flex;
          flex-direction: column;
          gap: 2px;
          scrollbar-width: thin;
          scrollbar-color: var(--pm-border) transparent;
        }

        .pm-messages-wrap::-webkit-scrollbar {
          width: 4px;
        }

        .pm-messages-wrap::-webkit-scrollbar-thumb {
          background: var(--pm-border);
          border-radius: 2px;
        }

        .pm-date-sep {
          display: flex;
          justify-content: center;
          margin: 16px 0;
        }

        .pm-date-sep-label {
          font-size: 0.75rem;
          color: var(--pm-text-secondary);
          background: var(--pm-separator-bg);
          padding: 5px 12px;
          border-radius: 16px;
          white-space: nowrap;
        }

        .pm-msg-row {
          display: flex;
          align-items: flex-end;
          gap: 6px;
          animation: pm-slide-in 0.15s ease;
          margin-bottom: 2px;
        }

        .pm-msg-row--own {
          flex-direction: row-reverse;
        }

        .pm-msg-avatar {
          width: 28px;
          height: 28px;
          border-radius: 50%;
          background: var(--pm-doctor-avatar);
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 0.65rem;
          font-weight: 600;
          color: white;
          flex-shrink: 0;
          align-self: flex-end;
        }

        .pm-msg-column {
          display: flex;
          flex-direction: column;
          max-width: 75%;
          position: relative;
        }

        @media (max-width: 767px) {
          .pm-msg-column {
            max-width: 85%;
          }
        }

        .pm-msg-bubble {
          padding: 8px 12px;
          border-radius: var(--pm-radius-msg);
          box-shadow: var(--pm-shadow-msg);
          position: relative;
          word-wrap: break-word;
        }

        .pm-msg-bubble--own {
          background: var(--pm-bg-msg-sent);
          color: var(--pm-text-primary);
          border-top-right-radius: 2px;
        }

        .pm-msg-bubble--other {
          background: var(--pm-bg-msg-received);
          color: var(--pm-text-primary);
          border-top-left-radius: 2px;
        }

        .pm-msg-bubble--pending {
          opacity: 0.7;
        }

        .pm-msg-text {
          margin: 0 0 4px;
          font-size: 0.9rem;
          line-height: 1.4;
          white-space: pre-wrap;
        }

        .pm-msg-meta {
          display: flex;
          align-items: center;
          justify-content: flex-end;
          gap: 4px;
          margin-top: 2px;
          cursor: pointer;
        }

        .pm-msg-time {
          font-size: 0.65rem;
          color: var(--pm-text-secondary);
        }

        .pm-msg-status {
          font-size: 0.7rem;
          color: var(--pm-text-secondary);
        }

        .pm-msg-status--read {
          color: var(--pm-status-read);
        }

        /* ===== Footer saisie ===== */
        .pm-footer {
          background: var(--pm-bg-header);
          border-top: 1px solid var(--pm-border);
        }

        .pm-reply-bar {
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 8px 16px;
          background: var(--pm-reply-bg);
          border-bottom: 1px solid var(--pm-border);
        }

        .pm-reply-line {
          width: 3px;
          height: 36px;
          border-radius: 2px;
          background: var(--pm-reply-bar);
        }

        .pm-reply-content {
          flex: 1;
          min-width: 0;
        }

        .pm-reply-author {
          font-size: 0.75rem;
          font-weight: 600;
          color: var(--pm-accent);
          display: block;
        }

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
        }

        .pm-input-area {
          display: flex;
          align-items: flex-end;
          gap: 8px;
          padding: 10px 16px;
        }

        .pm-input-btns {
          display: flex;
          align-items: center;
          gap: 4px;
        }

        .pm-input-btn {
          width: 40px;
          height: 40px;
          border-radius: 50%;
          border: none;
          background: transparent;
          color: var(--pm-text-secondary);
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 1.2rem;
        }

        .pm-textarea-wrap {
          flex: 1;
        }

        .pm-textarea {
          width: 100%;
          min-height: 42px;
          max-height: 120px;
          padding: 10px 14px;
          border: none;
          border-radius: 21px;
          background: var(--pm-bg-input);
          color: var(--pm-text-primary);
          font-size: 0.9rem;
          font-family: inherit;
          line-height: 1.4;
          resize: none;
          outline: none;
          box-sizing: border-box;
        }

        .pm-textarea::placeholder {
          color: var(--pm-text-secondary);
        }

        .pm-send-btn {
          width: 42px;
          height: 42px;
          border-radius: 50%;
          border: none;
          background: var(--pm-accent);
          color: white;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 1.1rem;
          transition: background 0.2s;
        }

        .pm-send-btn:hover:not(:disabled) {
          background: var(--pm-accent-hover);
        }

        .pm-send-btn:disabled {
          background: var(--pm-border);
          cursor: not-allowed;
        }

        /* ===== Toasts ===== */
        .pm-toasts {
          position: fixed;
          bottom: 20px;
          left: 50%;
          transform: translateX(-50%);
          display: flex;
          flex-direction: column;
          gap: 8px;
          z-index: 9999;
          pointer-events: none;
        }

        .pm-toast {
          padding: 10px 20px;
          border-radius: 20px;
          font-size: 0.85rem;
          color: white;
          background: var(--pm-toast-bg);
          box-shadow: 0 4px 12px rgba(0,0,0,0.2);
          animation: pm-toast-in 0.2s ease;
          text-align: center;
        }

        .pm-toast--error {
          background: #dc3545;
        }

        .pm-toast--received {
          background: var(--pm-accent);
        }

        .pm-toast--warning {
          background: #ff9800;
        }

        /* ===== Empty states ===== */
        .pm-empty {
          flex: 1;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          padding: 20px;
          text-align: center;
          color: var(--pm-text-secondary);
        }

        .pm-empty-icon {
          width: 120px;
          height: 120px;
          color: var(--pm-accent);
          margin-bottom: 20px;
          opacity: 0.5;
        }

        .pm-empty-title {
          font-size: 1.2rem;
          font-weight: 600;
          color: var(--pm-text-primary);
          margin: 0 0 8px;
        }

        .pm-empty-sub {
          font-size: 0.9rem;
          margin: 0 0 24px;
          max-width: 300px;
        }

        .pm-empty-hints {
          display: flex;
          flex-direction: column;
          gap: 12px;
          text-align: left;
        }

        .pm-hint {
          display: flex;
          align-items: center;
          gap: 10px;
          font-size: 0.85rem;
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
          position: fixed;
          top: 0;
          left: 0;
          right: 0;
          bottom: 0;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          background: var(--pm-bg-chat);
          color: var(--pm-text-secondary);
        }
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
          <p>Chargement de vos conversations...</p>
        </div>
      ) : (
        <div className="pm-root">
          {/* ═══ SIDEBAR ═══ */}
          <div ref={sidebarRef} className={`pm-sidebar ${!sidebarOpen ? 'pm-sidebar--collapsed' : ''}`}>
            <div className="pm-sidebar-header">
              <div className="pm-sidebar-title-wrap">
                <div className="pm-patient-icon">🏥</div>
                <div className="pm-sidebar-title-text">
                  <h3>Messagerie</h3>
                  <p>
                    {totalUnread > 0
                      ? `${totalUnread} non lu${totalUnread > 1 ? 's' : ''}`
                      : 'Médecins'}
                  </p>
                </div>
              </div>
              <div className="pm-header-btns">
                <button
                  className="pm-icon-btn"
                  onClick={toggleMute}
                  title={isMuted ? 'Activer le son' : 'Couper le son'}
                >
                  {isMuted ? '🔇' : '🔔'}
                </button>
                <button
                  className="pm-icon-btn"
                  onClick={() => setTheme(t => t === 'light' ? 'dark' : 'light')}
                  title="Thème"
                >
                  {theme === 'light' ? '🌙' : '☀️'}
                </button>
              </div>
            </div>

            <div className="pm-search-wrap">
              <input
                type="text"
                className="pm-search-input"
                placeholder="Rechercher un médecin..."
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
              />
            </div>

            <div className="pm-conv-list">
              {filteredConversations.length === 0 ? (
                <div className="pm-empty">
                  {searchTerm
                    ? `Aucun résultat pour "${searchTerm}"`
                    : 'Aucune conversation'}
                </div>
              ) : (
                filteredConversations.map(conv => {
                  const isActive = selectedConv?.doctorId === conv.doctorId;
                  const hasUnread = (conv.unreadCount || 0) > 0 && !isActive;
                  const preview = conv.lastMessage
                    ? `${conv.lastMessage.sender?._id === conv.doctorId ? '' : 'Vous: '}${conv.lastMessage.content || '📎 Pièce jointe'}`
                    : 'Nouvelle conversation';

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
                    title="Menu"
                  >
                    ←
                  </button>
                  <div className="pm-doctor-avatar">
                    {getInitials(selectedConv.user?.firstname, selectedConv.user?.lastname)}
                  </div>
                  <div className="pm-chat-header-info">
                    <h3 className="pm-chat-header-name">{doctorName}</h3>
                    <p className="pm-chat-header-sub">
                      {selectedConv.user?.specialty || 'Médecin'}
                    </p>
                  </div>
                  <button
                    className="pm-chat-btn"
                    onClick={() => fetchMessages(selectedConv.doctorId)}
                    title="Rafraîchir"
                  >
                    ↻
                  </button>
                </div>

                {/* Messages */}
                <div className="pm-messages-wrap">
                  {isLoadingMsgs ? (
                    <div className="pm-empty">Chargement...</div>
                  ) : (
                    <>
                      {groupedMessages.map(item => {
                        if (item.type === 'separator') {
                          return (
                            <div key={item.id} className="pm-date-sep">
                              <span className="pm-date-sep-label">{formatDateSeparator(item.date)}</span>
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
                      })}
                      {isTypingLocal && <TypingIndicator doctorName={doctorName} />}
                      <div ref={messagesEndRef} />
                    </>
                  )}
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

                  <div className="pm-input-area">
                    <div className="pm-input-btns">
                      <button
                        className="pm-input-btn"
                        onClick={() => fileInputRef.current?.click()}
                        title="Joindre"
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
                    </div>

                    <div className="pm-textarea-wrap">
                      <textarea
                        ref={textareaRef}
                        className="pm-textarea"
                        placeholder="Écrivez un message..."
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
                      title="Envoyer"
                    >
                      ➤
                    </button>
                  </div>

                  {showEmojiPicker && (
                    <div className="pm-emoji-row">
                      {quickEmojis.map(em => (
                        <button
                          key={em}
                          className="pm-emoji-btn"
                          onClick={() => { setNewMessage(p => p + em); setShowEmojiPicker(false); }}
                        >
                          {em}
                        </button>
                      ))}
                    </div>
                  )}

                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    style={{ display: 'none' }}
                    onChange={handleFileSelect}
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