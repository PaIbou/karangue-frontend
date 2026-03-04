// DoctorMessaging.js — Interface de messagerie médecin, version professionnelle v3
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
  axios.get(`${API_BASE}${path}`, {
    headers: { Authorization: `Bearer ${getToken()}` }
  });

const apiPost = (path, data, config = {}) =>
  axios.post(`${API_BASE}${path}`, data, {
    headers: { Authorization: `Bearer ${getToken()}`, 'Content-Type': 'application/json', ...config.headers },
    ...config
  });

const apiPut = (path, data) =>
  axios.put(`${API_BASE}${path}`, data, {
    headers: { Authorization: `Bearer ${getToken()}` }
  });

const apiDelete = (path) =>
  axios.delete(`${API_BASE}${path}`, {
    headers: { Authorization: `Bearer ${getToken()}` }
  });

// ─── Composant MessageBubble ───────────────────────────────────────────────────
const MessageBubble = React.memo(({ message, isOwn, onReply, onDelete, patientName }) => {
  const [showActions, setShowActions] = useState(false);
  const [showTimestamp, setShowTimestamp] = useState(false);

  const handleLongPress = useCallback(() => setShowActions(true), []);

  return (
    <div
      className={`msg-row ${isOwn ? 'msg-row--own' : 'msg-row--other'}`}
      onMouseEnter={() => setShowActions(true)}
      onMouseLeave={() => { setShowActions(false); setShowTimestamp(false); }}
    >
      {!isOwn && (
        <div className="msg-avatar msg-avatar--sm" title={patientName}>
          {getInitials(patientName?.split(' ')[0], patientName?.split(' ')[1])}
        </div>
      )}

      <div className="msg-column">
        {message.replyTo && (
          <div className="msg-reply-preview">
            <div className="msg-reply-bar" />
            <div className="msg-reply-content">
              <span className="msg-reply-author">
                {message.replyTo.sender?._id === getCurrentUserId() ? 'Vous' : patientName}
              </span>
              <span className="msg-reply-text">
                {message.replyTo.content?.substring(0, 80) || 'Pièce jointe'}
                {message.replyTo.content?.length > 80 ? '...' : ''}
              </span>
            </div>
          </div>
        )}

        <div className={`msg-bubble ${isOwn ? 'msg-bubble--own' : 'msg-bubble--other'} ${message._isOptimistic ? 'msg-bubble--pending' : ''}`}>
          {message.content && (
            <p className="msg-text">{message.content}</p>
          )}

          {message.attachments?.length > 0 && (
            <div className="msg-attachments">
              {message.attachments.map((att, i) => (
                <a
                  key={att._id || i}
                  href={att.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`msg-attachment ${att.type === 'image' ? 'msg-attachment--image' : ''}`}
                >
                  {att.type === 'image' ? (
                    <img src={att.url} alt={att.originalName} className="msg-attachment-img" loading="lazy" />
                  ) : (
                    <>
                      <span className="msg-attachment-icon">{getFileIcon(att.type, att.originalName)}</span>
                      <div className="msg-attachment-info">
                        <span className="msg-attachment-name">{att.originalName}</span>
                        <span className="msg-attachment-size">{formatFileSize(att.size)}</span>
                      </div>
                    </>
                  )}
                </a>
              ))}
            </div>
          )}

          <div className="msg-meta" onClick={() => setShowTimestamp(p => !p)}>
            {message._isOptimistic && <span className="msg-sending-indicator">⏳</span>}
            {!message._isOptimistic && (
              <span className="msg-time" title={formatFullTime(message.createdAt)}>
                {formatTime(message.createdAt)}
              </span>
            )}
            {isOwn && !message._isOptimistic && (
              <span className={`msg-status ${message.readBy?.length > 1 ? 'msg-status--read' : ''}`}>
                {message.readBy?.length > 1 ? '✓✓' : '✓'}
              </span>
            )}
          </div>

          {showTimestamp && (
            <div className="msg-full-timestamp">{formatFullTime(message.createdAt)}</div>
          )}
        </div>

        {showActions && (
          <div className={`msg-actions ${isOwn ? 'msg-actions--own' : 'msg-actions--other'}`}>
            <button
              className="msg-action-btn"
              onClick={() => onReply(message)}
              title="Répondre"
            >
              ↩
            </button>
            {isOwn && (
              <button
                className="msg-action-btn msg-action-btn--danger"
                onClick={() => onDelete(message._id)}
                title="Supprimer"
              >
                🗑
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
});

// ─── Composant TypingIndicator ─────────────────────────────────────────────────
const TypingIndicator = () => (
  <div className="typing-indicator">
    <div className="typing-bubble">
      <span /><span /><span />
    </div>
  </div>
);

// ─── Composant AttachmentPreview ───────────────────────────────────────────────
const AttachmentPreview = ({ files, onRemove }) => {
  if (!files.length) return null;
  return (
    <div className="attachment-preview-bar">
      {files.map((f, i) => (
        <div key={`${f.name}-${i}`} className="attachment-chip">
          <span className="attachment-chip-icon">{getFileIcon(null, f.name)}</span>
          <span className="attachment-chip-name">{f.name}</span>
          <span className="attachment-chip-size">({formatFileSize(f.size)})</span>
          <button className="attachment-chip-remove" onClick={() => onRemove(i)} title="Retirer">✕</button>
        </div>
      ))}
    </div>
  );
};

// ─── Composant ReplyBar ────────────────────────────────────────────────────────
const ReplyBar = ({ message, onCancel, currentUserId, patientName }) => {
  if (!message) return null;
  const author = message.sender?._id === currentUserId ? 'Vous' : patientName;
  return (
    <div className="reply-bar">
      <div className="reply-bar-line" />
      <div className="reply-bar-content">
        <span className="reply-bar-author">{author}</span>
        <span className="reply-bar-text">
          {message.content?.substring(0, 80) || 'Pièce jointe'}
        </span>
      </div>
      <button className="reply-bar-cancel" onClick={onCancel} title="Annuler">✕</button>
    </div>
  );
};

// ─── Composant EmptyChat ────────────────────────────────────────────────────────
const EmptyChat = () => (
  <div className="empty-chat">
    <div className="empty-chat-icon">
      <svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M32 6C17.6 6 6 16.7 6 30c0 5.3 1.8 10.2 4.9 14.2L8 58l14.3-3.8C25.3 55.4 28.6 56 32 56c14.4 0 26-10.7 26-24S46.4 6 32 6z"
          fill="currentColor" opacity="0.08" />
        <path d="M32 8C18.7 8 8 17.8 8 30c0 5.2 1.9 10 5.1 13.8l-2.8 10.4 10.7-2.8C24 52.4 27.9 53 32 53c13.3 0 24-9.8 24-23S45.3 8 32 8z"
          stroke="currentColor" strokeWidth="1.5" fill="none" opacity="0.3" />
        <circle cx="22" cy="30" r="2.5" fill="currentColor" opacity="0.4" />
        <circle cx="32" cy="30" r="2.5" fill="currentColor" opacity="0.4" />
        <circle cx="42" cy="30" r="2.5" fill="currentColor" opacity="0.4" />
      </svg>
    </div>
    <h3 className="empty-chat-title">Messagerie Médicale</h3>
    <p className="empty-chat-sub">
      Sélectionnez un patient dans la liste pour consulter ou démarrer une conversation.
    </p>
    <div className="empty-chat-hints">
      <div className="hint-item"><span>🔒</span><span>Échanges sécurisés et confidentiels</span></div>
      <div className="hint-item"><span>📎</span><span>Partagez documents et ordonnances</span></div>
      <div className="hint-item"><span>↩</span><span>Répondez à des messages spécifiques</span></div>
    </div>
  </div>
);

// ─── Composant principal DoctorMessaging ───────────────────────────────────────
const DoctorMessaging = () => {
  // État conversations
  const [conversations, setConversations] = useState([]);
  const [selectedConv, setSelectedConv] = useState(null);
  const [messages, setMessages] = useState([]);

  // État UI
  const [isLoadingConvs, setIsLoadingConvs] = useState(true);
  const [isLoadingMsgs, setIsLoadingMsgs] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [theme, setTheme] = useState(() => localStorage.getItem('dm_theme') || 'light');
  const [searchTerm, setSearchTerm] = useState('');
  const [filter, setFilter] = useState('all');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);

  // État message
  const [newMessage, setNewMessage] = useState('');
  const [attachments, setAttachments] = useState([]);
  const [replyTo, setReplyTo] = useState(null);
  const [isTypingLocal, setIsTypingLocal] = useState(false);

  // État notifications
  const [toasts, setToasts] = useState([]);
  const [connectionStatus, setConnectionStatus] = useState('connected');

  // Refs
  const messagesEndRef = useRef(null);
  const fileInputRef = useRef(null);
  const textareaRef = useRef(null);
  const typingTimeoutRef = useRef(null);
  const pollingRef = useRef(null);
  const prevMsgCountRef = useRef(0);
  const prevConvMsgRef = useRef({});
  const currentUserIdRef = useRef(getCurrentUserId());

  const { playSentSound, playReceivedSound, playErrorSound, playDeleteSound, toggleMute, isMuted } = useNotificationSound();

  // ── Toasts ──────────────────────────────────────────────────────────────────
  const addToast = useCallback((msg, type = 'info', duration = 3500) => {
    const id = Date.now();
    setToasts(p => [...p, { id, msg, type }]);
    setTimeout(() => setToasts(p => p.filter(t => t.id !== id)), duration);
  }, []);

  // ── Thème ───────────────────────────────────────────────────────────────────
  useEffect(() => {
    document.documentElement.setAttribute('data-dm-theme', theme);
    localStorage.setItem('dm_theme', theme);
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
      const data = (Array.isArray(res.data) ? res.data : []).map(c => ({
        ...c,
        patientId: c.user?._id || c.patientId,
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

  const fetchUnreadCount = useCallback(async () => {
    try {
      await apiGet('/unread-count');
    } catch {}
  }, []);

  // ── API: Messages ───────────────────────────────────────────────────────────
  const fetchMessages = useCallback(async (patientId, silent = false) => {
    if (!patientId) return;
    try {
      if (!silent) setIsLoadingMsgs(true);
      const res = await apiGet(`/conversation/${patientId}`);
      let data = Array.isArray(res.data) ? res.data : res.data?.messages || [];

      // Détection nouveaux messages reçus
      const prev = prevConvMsgRef.current[patientId] || 0;
      const newCount = data.length;
      if (silent && newCount > prev) {
        const newMsgs = data.slice(prev);
        const hasReceived = newMsgs.some(m => m.sender?._id !== currentUserIdRef.current);
        if (hasReceived) {
          playReceivedSound();
          const lastReceived = newMsgs.filter(m => m.sender?._id !== currentUserIdRef.current).pop();
          addToast(`Nouveau message: ${lastReceived?.content?.substring(0, 40) || 'Pièce jointe'}`, 'received');
        }
      }
      prevConvMsgRef.current[patientId] = newCount;

      setMessages(data);
      if (!silent) {
        markAsRead(patientId);
      }
    } catch (err) {
      console.error('fetchMessages:', err);
      if (!silent) addToast('Impossible de charger les messages', 'error');
    } finally {
      if (!silent) setIsLoadingMsgs(false);
    }
  }, [playReceivedSound, addToast]);

  const markAsRead = useCallback(async (patientId) => {
    try {
      await apiPut(`/mark-read/${patientId}`, {});
      setConversations(prev =>
        prev.map(c => c.patientId === patientId ? { ...c, unreadCount: 0 } : c)
      );
    } catch {}
  }, []);

  // ── Polling ─────────────────────────────────────────────────────────────────
  useEffect(() => {
    fetchConversations();
    fetchUnreadCount();
  }, []);

  useEffect(() => {
    if (pollingRef.current) clearInterval(pollingRef.current);
    pollingRef.current = setInterval(() => {
      fetchConversations(true);
      if (selectedConv?.patientId) {
        fetchMessages(selectedConv.patientId, true);
      }
    }, POLLING_INTERVAL);
    return () => clearInterval(pollingRef.current);
  }, [selectedConv, fetchConversations, fetchMessages]);

  // ── Sélection conversation ──────────────────────────────────────────────────
  const handleSelectConversation = useCallback((conv) => {
    const patientId = conv.patientId || conv.user?._id;
    if (!patientId) {
      addToast("Impossible d'identifier ce patient", 'error');
      return;
    }
    setSelectedConv({ ...conv, patientId });
    setMessages([]);
    setReplyTo(null);
    setNewMessage('');
    setAttachments([]);
    fetchMessages(patientId, false);
    if (window.innerWidth < 768) setSidebarOpen(false);
  }, [fetchMessages, addToast]);

  // ── Envoi message ────────────────────────────────────────────────────────────
  const handleSend = useCallback(async (e) => {
    e?.preventDefault();
    if ((!newMessage.trim() && attachments.length === 0) || isSending) return;

    const receiverId = selectedConv?.patientId;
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

    // Ajout optimiste
    setMessages(prev => [...prev, optimisticMsg]);
    const msgText = newMessage.trim();
    const replyRef = replyTo;
    setNewMessage('');
    setReplyTo(null);
    const files = [...attachments];
    setAttachments([]);
    setIsSending(true);

    try {
      // Upload fichiers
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

      // Remplacer le message optimiste par le réel
      setMessages(prev => prev.map(m => m._id === optimisticId ? sentMsg : m));
      playSentSound();
      fetchConversations(true);

    } catch (err) {
      console.error('handleSend:', err);
      // Retirer le message optimiste
      setMessages(prev => prev.filter(m => m._id !== optimisticId));
      playErrorSound();
      const errMsg = err.response?.data?.msg || "Échec de l'envoi du message";
      addToast(errMsg, 'error');
      // Restaurer le texte
      setNewMessage(msgText);
      if (replyRef) setReplyTo(replyRef);
    } finally {
      setIsSending(false);
      textareaRef.current?.focus();
    }
  }, [newMessage, attachments, selectedConv, isSending, replyTo, playSentSound, playErrorSound, addToast, fetchConversations]);

  // ── Suppression message ──────────────────────────────────────────────────────
  const handleDeleteMessage = useCallback(async (messageId) => {
    if (!window.confirm('Supprimer ce message définitivement ?')) return;
    try {
      await apiDelete(`/${messageId}`);
      setMessages(prev => prev.filter(m => m._id !== messageId));
      playDeleteSound();
      fetchConversations(true);
    } catch (err) {
      console.error('handleDeleteMessage:', err);
      playErrorSound();
      addToast('Impossible de supprimer ce message', 'error');
    }
  }, [playDeleteSound, playErrorSound, addToast, fetchConversations]);

  // ── Typing indicator ────────────────────────────────────────────────────────
  const handleTyping = useCallback(() => {
    setIsTypingLocal(true);
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => setIsTypingLocal(false), TYPING_TIMEOUT);
  }, []);

  // ── Keyboard shortcut (Enter = envoyer, Shift+Enter = retour ligne) ─────────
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
    let list = conversations.filter(c => {
      const name = `${c.user?.firstname || ''} ${c.user?.lastname || ''}`.toLowerCase();
      return name.includes(searchTerm.toLowerCase());
    });
    if (filter === 'unread') list = list.filter(c => (c.unreadCount || 0) > 0);
    if (filter === 'today') {
      const today = new Date().toDateString();
      list = list.filter(c => new Date(c.lastMessage?.createdAt || 0).toDateString() === today);
    }
    return list;
  }, [conversations, searchTerm, filter]);

  const totalUnread = useMemo(() =>
    conversations.reduce((sum, c) => sum + (c.unreadCount || 0), 0),
    [conversations]
  );

  // ── Groupement messages ──────────────────────────────────────────────────────
  const groupedMessages = useMemo(() => groupMessagesByDate(messages), [messages]);

  // ── Emojis rapides ────────────────────────────────────────────────────────────
  const quickEmojis = ['👍', '❤️', '😊', '🙏', '✅', '⚠️', '📋', '💊'];

  // ─── Rendu ─────────────────────────────────────────────────────────────────
  return (
    <>
      {/* ── Styles globaux ── */}
      <style>{`
        /* ===== Variables ===== */
        [data-dm-theme="light"] {
          --dm-bg-sidebar: #ffffff;
          --dm-bg-sidebar-header: #047857;
          --dm-bg-chat: #f0ece4;
          --dm-bg-chat-header: #ffffff;
          --dm-bg-input: #ffffff;
          --dm-bg-msg-sent: #dcfce7;
          --dm-bg-msg-received: #ffffff;
          --dm-bg-hover: #f3f4f6;
          --dm-bg-selected: #e8f5e9;
          --dm-bg-toast-info: #1e40af;
          --dm-bg-toast-error: #b91c1c;
          --dm-bg-toast-received: #047857;
          --dm-bg-toast-warning: #b45309;
          --dm-border: #e5e7eb;
          --dm-border-msg: rgba(0,0,0,0.06);
          --dm-text-primary: #111827;
          --dm-text-secondary: #6b7280;
          --dm-text-header: #ffffff;
          --dm-text-msg-sent: #14532d;
          --dm-text-msg-received: #111827;
          --dm-accent: #059669;
          --dm-accent-hover: #047857;
          --dm-shadow: 0 1px 3px rgba(0,0,0,0.1);
          --dm-shadow-msg: 0 1px 2px rgba(0,0,0,0.08);
          --dm-radius: 12px;
          --dm-radius-msg: 18px;
          --dm-separator-bg: rgba(0,0,0,0.05);
          --dm-separator-text: #6b7280;
          --dm-status-read: #059669;
          --dm-badge: #ef4444;
          --dm-reply-bar: #059669;
          --dm-reply-bg: rgba(5,150,105,0.08);
          --dm-action-bg: rgba(0,0,0,0.05);
          --dm-action-hover: rgba(0,0,0,0.12);
        }

        [data-dm-theme="dark"] {
          --dm-bg-sidebar: #111827;
          --dm-bg-sidebar-header: #064e3b;
          --dm-bg-chat: #0f172a;
          --dm-bg-chat-header: #1e293b;
          --dm-bg-input: #1e293b;
          --dm-bg-msg-sent: #14532d;
          --dm-bg-msg-received: #1e293b;
          --dm-bg-hover: #1f2937;
          --dm-bg-selected: #1a3a2a;
          --dm-bg-toast-info: #1e40af;
          --dm-bg-toast-error: #b91c1c;
          --dm-bg-toast-received: #065f46;
          --dm-bg-toast-warning: #92400e;
          --dm-border: #1f2937;
          --dm-border-msg: rgba(255,255,255,0.06);
          --dm-text-primary: #f1f5f9;
          --dm-text-secondary: #94a3b8;
          --dm-text-header: #ffffff;
          --dm-text-msg-sent: #bbf7d0;
          --dm-text-msg-received: #e2e8f0;
          --dm-accent: #10b981;
          --dm-accent-hover: #059669;
          --dm-shadow: 0 1px 3px rgba(0,0,0,0.4);
          --dm-shadow-msg: 0 1px 4px rgba(0,0,0,0.3);
          --dm-radius: 12px;
          --dm-radius-msg: 18px;
          --dm-separator-bg: rgba(255,255,255,0.05);
          --dm-separator-text: #64748b;
          --dm-status-read: #10b981;
          --dm-badge: #ef4444;
          --dm-reply-bar: #10b981;
          --dm-reply-bg: rgba(16,185,129,0.1);
          --dm-action-bg: rgba(255,255,255,0.06);
          --dm-action-hover: rgba(255,255,255,0.12);
        }

        /* ===== Animations ===== */
        @keyframes dm-spin { to { transform: rotate(360deg); } }
        @keyframes dm-slide-in { from { opacity:0; transform:translateY(8px); } to { opacity:1; transform:translateY(0); } }
        @keyframes dm-fade-in { from { opacity:0; } to { opacity:1; } }
        @keyframes dm-bounce { 0%,80%,100%{transform:scale(0)}40%{transform:scale(1)} }
        @keyframes dm-toast-in { from { opacity:0; transform:translateX(100%); } to { opacity:1; transform:translateX(0); } }
        @keyframes dm-toast-out { from { opacity:1; } to { opacity:0; transform:translateX(100%); } }
        @keyframes dm-pulse-dot { 0%,100%{opacity:1}50%{opacity:.4} }

        /* ===== Layout principal ===== */
        .dm-root {
          position: relative;
          display: flex;
          height: 85vh;
          min-height: 500px;
          max-width: 1400px;
          margin: 0 auto;
          border-radius: var(--dm-radius);
          overflow: hidden;
          box-shadow: 0 8px 40px rgba(0,0,0,0.15);
          font-family: 'Segoe UI', system-ui, -apple-system, sans-serif;
          background: var(--dm-bg-chat);
        }

        /* ===== Sidebar ===== */
        .dm-sidebar {
          width: 360px;
          min-width: 280px;
          max-width: 400px;
          display: flex;
          flex-direction: column;
          background: var(--dm-bg-sidebar);
          border-right: 1px solid var(--dm-border);
          flex-shrink: 0;
          transition: width 0.25s ease, transform 0.25s ease;
        }

        .dm-sidebar--collapsed {
          width: 0;
          min-width: 0;
          overflow: hidden;
        }

        .dm-sidebar-header {
          padding: 16px 20px;
          background: var(--dm-bg-sidebar-header);
          color: var(--dm-text-header);
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          flex-shrink: 0;
        }

        .dm-sidebar-title {
          display: flex;
          align-items: center;
          gap: 10px;
          font-size: 1.05rem;
          font-weight: 700;
          letter-spacing: -0.01em;
        }

        .dm-sidebar-title .dm-doctor-avatar {
          width: 38px;
          height: 38px;
          border-radius: 50%;
          background: rgba(255,255,255,0.2);
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 0.9rem;
          font-weight: 700;
          flex-shrink: 0;
        }

        .dm-header-actions {
          display: flex;
          align-items: center;
          gap: 6px;
        }

        .dm-icon-btn {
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
          flex-shrink: 0;
        }
        .dm-icon-btn:hover { background: rgba(255,255,255,0.22); }
        .dm-icon-btn--muted { background: rgba(255,100,100,0.25); }

        .dm-search-wrap {
          padding: 12px 16px 8px;
          background: var(--dm-bg-sidebar);
          flex-shrink: 0;
        }

        .dm-search-input {
          width: 100%;
          padding: 9px 14px 9px 36px;
          border: 1px solid var(--dm-border);
          border-radius: 24px;
          background: var(--dm-bg-hover);
          color: var(--dm-text-primary);
          font-size: 0.88rem;
          outline: none;
          box-sizing: border-box;
          transition: border-color 0.2s, box-shadow 0.2s;
          background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='14' height='14' fill='%236b7280' viewBox='0 0 16 16'%3E%3Cpath d='M11.742 10.344a6.5 6.5 0 1 0-1.397 1.398h-.001c.03.04.062.078.098.115l3.85 3.85a1 1 0 0 0 1.415-1.414l-3.85-3.85a1.007 1.007 0 0 0-.115-.099zM12 6.5a5.5 5.5 0 1 1-11 0 5.5 5.5 0 0 1 11 0z'/%3E%3C/svg%3E");
          background-repeat: no-repeat;
          background-position: 12px center;
        }
        .dm-search-input:focus { border-color: var(--dm-accent); box-shadow: 0 0 0 3px rgba(5,150,105,0.12); }

        .dm-filter-tabs {
          display: flex;
          gap: 4px;
          padding: 6px 16px 10px;
          flex-shrink: 0;
        }

        .dm-filter-tab {
          padding: 5px 12px;
          border-radius: 20px;
          border: none;
          background: none;
          color: var(--dm-text-secondary);
          font-size: 0.8rem;
          cursor: pointer;
          transition: all 0.2s;
          white-space: nowrap;
        }
        .dm-filter-tab--active {
          background: var(--dm-accent);
          color: white;
          font-weight: 600;
        }
        .dm-filter-tab:not(.dm-filter-tab--active):hover { background: var(--dm-bg-hover); }

        .dm-conv-list {
          flex: 1;
          overflow-y: auto;
          scrollbar-width: thin;
          scrollbar-color: var(--dm-border) transparent;
        }
        .dm-conv-list::-webkit-scrollbar { width: 4px; }
        .dm-conv-list::-webkit-scrollbar-thumb { background: var(--dm-border); border-radius: 2px; }

        .dm-conv-item {
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 12px 16px;
          cursor: pointer;
          transition: background 0.15s;
          border-bottom: 1px solid var(--dm-border);
          animation: dm-fade-in 0.2s ease;
        }
        .dm-conv-item:hover { background: var(--dm-bg-hover); }
        .dm-conv-item--active { background: var(--dm-bg-selected); }

        .dm-avatar {
          width: 46px;
          height: 46px;
          border-radius: 50%;
          background: linear-gradient(135deg, var(--dm-accent), var(--dm-accent-hover));
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 0.9rem;
          font-weight: 700;
          color: white;
          flex-shrink: 0;
          position: relative;
        }

        .dm-conv-info {
          flex: 1;
          min-width: 0;
        }

        .dm-conv-name {
          font-size: 0.92rem;
          font-weight: 600;
          color: var(--dm-text-primary);
          margin: 0 0 3px;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .dm-conv-preview {
          font-size: 0.8rem;
          color: var(--dm-text-secondary);
          margin: 0;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .dm-conv-preview--unread {
          color: var(--dm-text-primary);
          font-weight: 500;
        }

        .dm-conv-meta {
          display: flex;
          flex-direction: column;
          align-items: flex-end;
          gap: 5px;
          flex-shrink: 0;
        }

        .dm-conv-time {
          font-size: 0.72rem;
          color: var(--dm-text-secondary);
          white-space: nowrap;
        }

        .dm-unread-badge {
          background: var(--dm-badge);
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

        .dm-conv-empty {
          padding: 40px 20px;
          text-align: center;
          color: var(--dm-text-secondary);
          font-size: 0.88rem;
        }

        /* ===== Zone chat principale ===== */
        .dm-chat {
          flex: 1;
          display: flex;
          flex-direction: column;
          background: var(--dm-bg-chat);
          min-width: 0;
          position: relative;
        }

        .dm-chat-header {
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 12px 20px;
          background: var(--dm-bg-chat-header);
          border-bottom: 1px solid var(--dm-border);
          box-shadow: var(--dm-shadow);
          flex-shrink: 0;
          z-index: 10;
        }

        .dm-chat-header-info { flex: 1; min-width: 0; }

        .dm-chat-header-name {
          font-size: 0.95rem;
          font-weight: 700;
          color: var(--dm-text-primary);
          margin: 0;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .dm-chat-header-sub {
          font-size: 0.78rem;
          color: var(--dm-text-secondary);
          margin: 1px 0 0;
          display: flex;
          align-items: center;
          gap: 5px;
        }

        .dm-chat-header-actions {
          display: flex;
          align-items: center;
          gap: 6px;
          flex-shrink: 0;
        }

        .dm-chat-action-btn {
          width: 36px;
          height: 36px;
          border-radius: 50%;
          border: none;
          background: var(--dm-action-bg);
          color: var(--dm-text-secondary);
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 1.05rem;
          transition: all 0.2s;
        }
        .dm-chat-action-btn:hover { background: var(--dm-action-hover); color: var(--dm-text-primary); }

        /* ===== Messages ===== */
        .dm-messages-wrap {
          flex: 1;
          overflow-y: auto;
          padding: 16px 20px;
          display: flex;
          flex-direction: column;
          gap: 2px;
          scrollbar-width: thin;
          scrollbar-color: var(--dm-border) transparent;
        }
        .dm-messages-wrap::-webkit-scrollbar { width: 4px; }
        .dm-messages-wrap::-webkit-scrollbar-thumb { background: var(--dm-border); border-radius: 2px; }

        .dm-date-separator {
          display: flex;
          align-items: center;
          gap: 12px;
          margin: 10px 0;
        }

        .dm-date-separator-line {
          flex: 1;
          height: 1px;
          background: var(--dm-separator-bg);
        }

        .dm-date-separator-label {
          font-size: 0.74rem;
          color: var(--dm-separator-text);
          background: var(--dm-separator-bg);
          padding: 3px 12px;
          border-radius: 12px;
          white-space: nowrap;
          font-weight: 500;
        }

        /* Rows */
        .msg-row {
          display: flex;
          align-items: flex-end;
          gap: 8px;
          animation: dm-slide-in 0.18s ease;
          margin-bottom: 2px;
        }
        .msg-row--own { flex-direction: row-reverse; }
        .msg-row--other { flex-direction: row; }

        .msg-avatar--sm {
          width: 30px;
          height: 30px;
          border-radius: 50%;
          background: linear-gradient(135deg, #6366f1, #8b5cf6);
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 0.68rem;
          font-weight: 700;
          color: white;
          flex-shrink: 0;
          align-self: flex-end;
        }

        .msg-column {
          display: flex;
          flex-direction: column;
          max-width: 68%;
          position: relative;
        }
        .msg-row--own .msg-column { align-items: flex-end; }
        .msg-row--other .msg-column { align-items: flex-start; }

        /* Reply preview */
        .msg-reply-preview {
          display: flex;
          gap: 6px;
          background: var(--dm-reply-bg);
          border-radius: 8px;
          padding: 5px 8px;
          margin-bottom: 3px;
          max-width: 100%;
          cursor: default;
        }

        .msg-reply-bar {
          width: 3px;
          border-radius: 2px;
          background: var(--dm-reply-bar);
          flex-shrink: 0;
        }

        .msg-reply-content {
          display: flex;
          flex-direction: column;
          gap: 1px;
          min-width: 0;
        }

        .msg-reply-author {
          font-size: 0.75rem;
          font-weight: 700;
          color: var(--dm-accent);
        }

        .msg-reply-text {
          font-size: 0.78rem;
          color: var(--dm-text-secondary);
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        /* Bubbles */
        .msg-bubble {
          padding: 8px 12px 6px;
          border-radius: var(--dm-radius-msg);
          box-shadow: var(--dm-shadow-msg);
          position: relative;
          transition: opacity 0.2s;
        }

        .msg-bubble--sent {
          background: var(--dm-bg-msg-sent);
          color: var(--dm-text-msg-sent);
          border-bottom-right-radius: 4px;
        }
        .msg-bubble--own {
          background: var(--dm-bg-msg-sent);
          color: var(--dm-text-msg-sent);
          border-bottom-right-radius: 4px;
        }
        .msg-bubble--other {
          background: var(--dm-bg-msg-received);
          color: var(--dm-text-msg-received);
          border-bottom-left-radius: 4px;
        }
        .msg-bubble--pending { opacity: 0.7; }

        .msg-text {
          margin: 0 0 4px;
          font-size: 0.9rem;
          line-height: 1.5;
          word-break: break-word;
          white-space: pre-wrap;
        }

        .msg-attachments {
          display: flex;
          flex-direction: column;
          gap: 6px;
          margin-top: 4px;
        }

        .msg-attachment {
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
        .msg-attachment:hover { background: rgba(0,0,0,0.1); }

        .msg-attachment--image { padding: 0; background: none; }

        .msg-attachment-img {
          max-width: 220px;
          max-height: 200px;
          border-radius: 8px;
          display: block;
          object-fit: cover;
        }

        .msg-attachment-icon { font-size: 1.3rem; flex-shrink: 0; }

        .msg-attachment-info {
          display: flex;
          flex-direction: column;
          min-width: 0;
        }

        .msg-attachment-name {
          font-size: 0.82rem;
          font-weight: 600;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .msg-attachment-size {
          font-size: 0.72rem;
          opacity: 0.65;
        }

        .msg-meta {
          display: flex;
          align-items: center;
          justify-content: flex-end;
          gap: 4px;
          margin-top: 2px;
          cursor: pointer;
        }

        .msg-sending-indicator { font-size: 0.72rem; opacity: 0.6; }

        .msg-time {
          font-size: 0.7rem;
          opacity: 0.65;
          white-space: nowrap;
        }

        .msg-status {
          font-size: 0.75rem;
          opacity: 0.5;
          letter-spacing: -1px;
        }
        .msg-status--read { color: var(--dm-status-read); opacity: 1; }

        .msg-full-timestamp {
          font-size: 0.68rem;
          color: var(--dm-text-secondary);
          margin-top: 2px;
          text-align: right;
        }

        /* Actions */
        .msg-actions {
          display: flex;
          gap: 4px;
          margin-top: 3px;
          animation: dm-fade-in 0.15s ease;
        }
        .msg-actions--own { justify-content: flex-end; }
        .msg-actions--other { justify-content: flex-start; }

        .msg-action-btn {
          width: 28px;
          height: 28px;
          border-radius: 50%;
          border: none;
          background: var(--dm-action-bg);
          color: var(--dm-text-secondary);
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 0.8rem;
          transition: all 0.2s;
        }
        .msg-action-btn:hover { background: var(--dm-action-hover); color: var(--dm-text-primary); }
        .msg-action-btn--danger:hover { background: rgba(239,68,68,0.15); color: #ef4444; }

        /* Typing */
        .typing-indicator {
          padding: 4px 0 8px;
          animation: dm-fade-in 0.2s ease;
        }

        .typing-bubble {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          background: var(--dm-bg-msg-received);
          border-radius: 16px;
          padding: 10px 14px;
          box-shadow: var(--dm-shadow-msg);
        }

        .typing-bubble span {
          width: 7px;
          height: 7px;
          border-radius: 50%;
          background: var(--dm-text-secondary);
          animation: dm-bounce 1.4s ease-in-out infinite;
        }
        .typing-bubble span:nth-child(2) { animation-delay: 0.16s; }
        .typing-bubble span:nth-child(3) { animation-delay: 0.32s; }

        /* ===== Zone de saisie ===== */
        .dm-footer {
          background: var(--dm-bg-chat-header);
          border-top: 1px solid var(--dm-border);
          flex-shrink: 0;
          z-index: 10;
        }

        .reply-bar {
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 8px 16px;
          background: var(--dm-reply-bg);
          border-bottom: 1px solid var(--dm-border);
          animation: dm-slide-in 0.15s ease;
        }

        .reply-bar-line {
          width: 3px;
          height: 36px;
          border-radius: 2px;
          background: var(--dm-reply-bar);
          flex-shrink: 0;
        }

        .reply-bar-content {
          flex: 1;
          min-width: 0;
          display: flex;
          flex-direction: column;
          gap: 1px;
        }

        .reply-bar-author {
          font-size: 0.78rem;
          font-weight: 700;
          color: var(--dm-accent);
        }

        .reply-bar-text {
          font-size: 0.8rem;
          color: var(--dm-text-secondary);
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .reply-bar-cancel {
          border: none;
          background: none;
          color: var(--dm-text-secondary);
          cursor: pointer;
          font-size: 1rem;
          padding: 4px;
          border-radius: 50%;
          line-height: 1;
          transition: color 0.2s;
        }
        .reply-bar-cancel:hover { color: #ef4444; }

        .attachment-preview-bar {
          display: flex;
          flex-wrap: wrap;
          gap: 6px;
          padding: 8px 16px;
          border-bottom: 1px solid var(--dm-border);
          animation: dm-slide-in 0.15s ease;
        }

        .attachment-chip {
          display: flex;
          align-items: center;
          gap: 5px;
          background: var(--dm-bg-hover);
          border: 1px solid var(--dm-border);
          border-radius: 20px;
          padding: 4px 10px;
          font-size: 0.78rem;
          color: var(--dm-text-primary);
          max-width: 200px;
        }

        .attachment-chip-name {
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          max-width: 100px;
        }

        .attachment-chip-size { color: var(--dm-text-secondary); }

        .attachment-chip-remove {
          border: none;
          background: none;
          color: var(--dm-text-secondary);
          cursor: pointer;
          font-size: 0.85rem;
          line-height: 1;
          padding: 0 0 0 2px;
          flex-shrink: 0;
          transition: color 0.2s;
        }
        .attachment-chip-remove:hover { color: #ef4444; }

        .dm-input-area {
          display: flex;
          align-items: flex-end;
          gap: 8px;
          padding: 10px 16px;
        }

        .dm-input-actions { display: flex; align-items: center; gap: 4px; flex-shrink: 0; }

        .dm-input-btn {
          width: 36px;
          height: 36px;
          border-radius: 50%;
          border: none;
          background: none;
          color: var(--dm-text-secondary);
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 1.15rem;
          transition: all 0.2s;
          flex-shrink: 0;
        }
        .dm-input-btn:hover { background: var(--dm-bg-hover); color: var(--dm-accent); }

        .dm-textarea-wrap {
          flex: 1;
          position: relative;
        }

        .dm-textarea {
          width: 100%;
          min-height: 40px;
          max-height: 140px;
          padding: 10px 14px;
          border: 1px solid var(--dm-border);
          border-radius: 24px;
          background: var(--dm-bg-input);
          color: var(--dm-text-primary);
          font-size: 0.9rem;
          font-family: inherit;
          line-height: 1.45;
          resize: none;
          outline: none;
          box-sizing: border-box;
          transition: border-color 0.2s, box-shadow 0.2s;
        }
        .dm-textarea:focus { border-color: var(--dm-accent); box-shadow: 0 0 0 3px rgba(5,150,105,0.1); }
        .dm-textarea::placeholder { color: var(--dm-text-secondary); }

        .dm-send-btn {
          width: 40px;
          height: 40px;
          border-radius: 50%;
          border: none;
          background: var(--dm-accent);
          color: white;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 1.1rem;
          flex-shrink: 0;
          transition: all 0.2s;
          box-shadow: 0 2px 8px rgba(5,150,105,0.3);
        }
        .dm-send-btn:hover:not(:disabled) { background: var(--dm-accent-hover); transform: scale(1.05); }
        .dm-send-btn:disabled { background: var(--dm-border); box-shadow: none; cursor: not-allowed; }

        /* Emoji picker */
        .dm-emoji-picker {
          display: flex;
          gap: 6px;
          padding: 8px 16px;
          border-top: 1px solid var(--dm-border);
          flex-wrap: wrap;
          animation: dm-slide-in 0.15s ease;
        }

        .dm-emoji-btn {
          width: 32px;
          height: 32px;
          border-radius: 8px;
          border: none;
          background: var(--dm-bg-hover);
          cursor: pointer;
          font-size: 1.1rem;
          display: flex;
          align-items: center;
          justify-content: center;
          transition: all 0.15s;
        }
        .dm-emoji-btn:hover { background: var(--dm-action-hover); transform: scale(1.15); }

        /* ===== État vide ===== */
        .empty-chat {
          flex: 1;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          padding: 40px 30px;
          text-align: center;
        }

        .empty-chat-icon {
          width: 90px;
          height: 90px;
          color: var(--dm-accent);
          margin-bottom: 20px;
          opacity: 0.6;
        }

        .empty-chat-title {
          font-size: 1.2rem;
          font-weight: 700;
          color: var(--dm-text-primary);
          margin: 0 0 8px;
        }

        .empty-chat-sub {
          font-size: 0.88rem;
          color: var(--dm-text-secondary);
          margin: 0 0 24px;
          max-width: 280px;
          line-height: 1.6;
        }

        .empty-chat-hints {
          display: flex;
          flex-direction: column;
          gap: 10px;
          text-align: left;
          background: var(--dm-separator-bg);
          border-radius: var(--dm-radius);
          padding: 16px 20px;
        }

        .hint-item {
          display: flex;
          align-items: center;
          gap: 10px;
          font-size: 0.82rem;
          color: var(--dm-text-secondary);
        }

        /* ===== Loading ===== */
        .dm-loading {
          flex: 1;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 14px;
          color: var(--dm-text-secondary);
        }

        .dm-spinner {
          width: 40px;
          height: 40px;
          border-radius: 50%;
          border: 3px solid var(--dm-border);
          border-top-color: var(--dm-accent);
          animation: dm-spin 0.8s linear infinite;
        }

        .dm-loading-msgs {
          display: flex;
          flex-direction: column;
          gap: 10px;
          padding: 16px;
          animation: dm-pulse-dot 1.5s ease-in-out infinite;
        }

        .dm-loading-msg-row {
          display: flex;
          gap: 10px;
          align-items: flex-end;
        }

        .dm-loading-msg-row--own { flex-direction: row-reverse; }

        .dm-skeleton {
          background: linear-gradient(90deg, var(--dm-bg-hover) 25%, var(--dm-border) 50%, var(--dm-bg-hover) 75%);
          background-size: 200% 100%;
          border-radius: 12px;
          animation: dm-pulse-dot 1.5s ease-in-out infinite;
        }

        /* ===== Toasts ===== */
        .dm-toasts {
          position: fixed;
          top: 20px;
          right: 20px;
          display: flex;
          flex-direction: column;
          gap: 8px;
          z-index: 9999;
          pointer-events: none;
        }

        .dm-toast {
          padding: 10px 16px;
          border-radius: 10px;
          font-size: 0.84rem;
          color: white;
          font-weight: 500;
          max-width: 320px;
          box-shadow: 0 4px 20px rgba(0,0,0,0.2);
          animation: dm-toast-in 0.3s ease;
          backdrop-filter: blur(8px);
        }
        .dm-toast--info { background: var(--dm-bg-toast-info); }
        .dm-toast--error { background: var(--dm-bg-toast-error); }
        .dm-toast--received { background: var(--dm-bg-toast-received); }
        .dm-toast--warning { background: var(--dm-bg-toast-warning); }

        /* ===== Status connexion ===== */
        .dm-connection-bar {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 6px;
          padding: 5px;
          font-size: 0.75rem;
          font-weight: 500;
          animation: dm-fade-in 0.2s ease;
        }
        .dm-connection-bar--error { background: #fee2e2; color: #b91c1c; }

        .dm-connection-dot {
          width: 6px;
          height: 6px;
          border-radius: 50%;
          animation: dm-pulse-dot 1.5s infinite;
        }
        .dm-connection-dot--error { background: #ef4444; }

        /* ===== Responsivité ===== */
        @media (max-width: 768px) {
          .dm-sidebar {
            position: absolute;
            top: 0;
            left: 0;
            height: 100%;
            z-index: 100;
            box-shadow: 2px 0 20px rgba(0,0,0,0.2);
          }

          .dm-sidebar--collapsed {
            width: 0;
            transform: translateX(-100%);
          }

          .dm-mobile-back {
            display: flex !important;
          }
        }

        .dm-mobile-back { display: none; }

        /* ===== Screen chargement initial ===== */
        .dm-init-loading {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          height: 85vh;
          gap: 16px;
          color: var(--dm-text-secondary);
        }
      `}</style>

      {/* ── Toasts ── */}
      <div className="dm-toasts">
        {toasts.map(t => (
          <div key={t.id} className={`dm-toast dm-toast--${t.type}`}>{t.msg}</div>
        ))}
      </div>

      {/* ── Chargement initial ── */}
      {isLoadingConvs ? (
        <div className="dm-init-loading">
          <div className="dm-spinner" />
          <p>Chargement de la messagerie...</p>
        </div>
      ) : (
        <div className="dm-root">
          {/* ═══ SIDEBAR ═══ */}
          <div className={`dm-sidebar ${!sidebarOpen ? 'dm-sidebar--collapsed' : ''}`}>
            {/* En-tête sidebar */}
            <div className="dm-sidebar-header">
              <div className="dm-sidebar-title">
                <div className="dm-doctor-avatar">Dr</div>
                <div>
                  <div>Messagerie</div>
                  <div style={{ fontSize: '0.7rem', opacity: 0.75, fontWeight: 400 }}>
                    {totalUnread > 0 ? `${totalUnread} non lu${totalUnread > 1 ? 's' : ''}` : 'Aucun nouveau message'}
                  </div>
                </div>
              </div>
              <div className="dm-header-actions">
                <button
                  className={`dm-icon-btn ${isMuted ? 'dm-icon-btn--muted' : ''}`}
                  onClick={toggleMute}
                  title={isMuted ? 'Activer le son' : 'Couper le son'}
                >
                  {isMuted ? '🔇' : '🔔'}
                </button>
                <button
                  className="dm-icon-btn"
                  onClick={() => setTheme(t => t === 'light' ? 'dark' : 'light')}
                  title="Changer de thème"
                >
                  {theme === 'light' ? '🌙' : '☀️'}
                </button>
              </div>
            </div>

            {/* Barre de statut connexion */}
            {connectionStatus === 'error' && (
              <div className="dm-connection-bar dm-connection-bar--error">
                <div className="dm-connection-dot dm-connection-dot--error" />
                Connexion perdue — Tentative de reconnexion...
              </div>
            )}

            {/* Recherche */}
            <div className="dm-search-wrap">
              <input
                type="text"
                className="dm-search-input"
                placeholder="Rechercher un patient..."
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
              />
            </div>

            {/* Filtres */}
            <div className="dm-filter-tabs">
              {[
                { key: 'all', label: `Tous (${conversations.length})` },
                { key: 'unread', label: `Non lus (${totalUnread})` },
                { key: 'today', label: "Auj." },
              ].map(f => (
                <button
                  key={f.key}
                  className={`dm-filter-tab ${filter === f.key ? 'dm-filter-tab--active' : ''}`}
                  onClick={() => setFilter(f.key)}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {/* Liste conversations */}
            <div className="dm-conv-list">
              {filteredConversations.length === 0 ? (
                <div className="dm-conv-empty">
                  {searchTerm ? `Aucun patient trouvé pour "${searchTerm}"` : 'Aucune conversation'}
                </div>
              ) : (
                filteredConversations.map(conv => {
                  const isActive = selectedConv?.patientId === conv.patientId;
                  const hasUnread = (conv.unreadCount || 0) > 0 && !isActive;
                  const preview = conv.lastMessage
                    ? `${conv.lastMessage.sender?._id === conv.patientId ? '' : 'Vous: '}${conv.lastMessage.content || '📎 Pièce jointe'}`
                    : 'Nouvelle conversation';

                  return (
                    <div
                      key={conv.patientId}
                      className={`dm-conv-item ${isActive ? 'dm-conv-item--active' : ''}`}
                      onClick={() => handleSelectConversation(conv)}
                    >
                      <div className="dm-avatar">
                        {getInitials(conv.user?.firstname, conv.user?.lastname)}
                        {hasUnread && (
                          <div style={{
                            position: 'absolute', top: 0, right: 0,
                            width: 10, height: 10, background: '#ef4444',
                            borderRadius: '50%', border: '2px solid var(--dm-bg-sidebar)'
                          }} />
                        )}
                      </div>
                      <div className="dm-conv-info">
                        <p className={`dm-conv-name`}>
                          {conv.user?.firstname} {conv.user?.lastname}
                        </p>
                        <p className={`dm-conv-preview ${hasUnread ? 'dm-conv-preview--unread' : ''}`}>
                          {preview.substring(0, 55)}{preview.length > 55 ? '...' : ''}
                        </p>
                      </div>
                      <div className="dm-conv-meta">
                        <span className="dm-conv-time">
                          {formatTime(conv.lastMessage?.createdAt || conv.updatedAt)}
                        </span>
                        {hasUnread && (
                          <span className="dm-unread-badge">{conv.unreadCount}</span>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* ═══ ZONE CHAT ═══ */}
          <div className="dm-chat">
            {selectedConv ? (
              <>
                {/* En-tête chat */}
                <div className="dm-chat-header">
                  <button
                    className="dm-mobile-back dm-chat-action-btn"
                    onClick={() => setSidebarOpen(true)}
                    title="Retour"
                    style={{ marginRight: 4 }}
                  >
                    ←
                  </button>
                  <div className="dm-avatar" style={{ width: 40, height: 40, fontSize: '0.85rem' }}>
                    {getInitials(selectedConv.user?.firstname, selectedConv.user?.lastname)}
                  </div>
                  <div className="dm-chat-header-info">
                    <h3 className="dm-chat-header-name">
                      {selectedConv.user?.firstname} {selectedConv.user?.lastname}
                    </h3>
                    <p className="dm-chat-header-sub">
                      <span style={{
                        width: 7, height: 7, borderRadius: '50%',
                        background: '#4ade80', display: 'inline-block'
                      }} />
                      Patient
                    </p>
                  </div>
                  <div className="dm-chat-header-actions">
                    <button
                      className="dm-chat-action-btn"
                      onClick={() => fetchMessages(selectedConv.patientId)}
                      title="Rafraîchir"
                    >
                      ↻
                    </button>
                  </div>
                </div>

                {/* Messages */}
                <div className="dm-messages-wrap">
                  {isLoadingMsgs ? (
                    <div className="dm-loading-msgs">
                      {[60, 45, 70].map((w, i) => (
                        <div
                          key={i}
                          className={`dm-loading-msg-row ${i % 2 === 0 ? '' : 'dm-loading-msg-row--own'}`}
                        >
                          <div className="dm-skeleton" style={{ width: 30, height: 30, borderRadius: '50%', flexShrink: 0 }} />
                          <div className="dm-skeleton" style={{ width: `${w}%`, height: 44, borderRadius: 16 }} />
                        </div>
                      ))}
                    </div>
                  ) : (
                    groupedMessages.map(item => {
                      if (item.type === 'separator') {
                        return (
                          <div key={item.id} className="dm-date-separator">
                            <div className="dm-date-separator-line" />
                            <span className="dm-date-separator-label">{formatDateSeparator(item.date)}</span>
                            <div className="dm-date-separator-line" />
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
                          onDelete={handleDeleteMessage}
                          patientName={`${selectedConv.user?.firstname || ''} ${selectedConv.user?.lastname || ''}`}
                        />
                      );
                    })
                  )}

                  {isTypingLocal && <TypingIndicator />}
                  <div ref={messagesEndRef} />
                </div>

                {/* Zone de saisie */}
                <div className="dm-footer">
                  {replyTo && (
                    <ReplyBar
                      message={replyTo}
                      onCancel={() => setReplyTo(null)}
                      currentUserId={currentUserIdRef.current}
                      patientName={`${selectedConv.user?.firstname || ''} ${selectedConv.user?.lastname || ''}`}
                    />
                  )}

                  <AttachmentPreview files={attachments} onRemove={removeAttachment} />

                  {showEmojiPicker && (
                    <div className="dm-emoji-picker">
                      {quickEmojis.map(em => (
                        <button
                          key={em}
                          className="dm-emoji-btn"
                          onClick={() => { setNewMessage(p => p + em); setShowEmojiPicker(false); textareaRef.current?.focus(); }}
                        >
                          {em}
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="dm-input-area">
                    <div className="dm-input-actions">
                      <button
                        className="dm-input-btn"
                        onClick={() => fileInputRef.current?.click()}
                        title="Joindre un fichier"
                      >
                        📎
                      </button>
                      <button
                        className="dm-input-btn"
                        onClick={() => setShowEmojiPicker(p => !p)}
                        title="Emojis"
                      >
                        😊
                      </button>
                    </div>

                    <div className="dm-textarea-wrap">
                      <textarea
                        ref={textareaRef}
                        className="dm-textarea"
                        placeholder="Écrivez votre message..."
                        value={newMessage}
                        onChange={e => { setNewMessage(e.target.value); handleTyping(); }}
                        onKeyDown={handleKeyDown}
                        disabled={isSending}
                        rows={1}
                      />
                    </div>

                    <button
                      className="dm-send-btn"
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
            ) : (
              <EmptyChat />
            )}
          </div>
        </div>
      )}
    </>
  );
};

export default DoctorMessaging;