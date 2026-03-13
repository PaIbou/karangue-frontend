// PatientMessaging.js — Version mobile style WhatsApp/Telegram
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

const formatDateSeparator = (dateStr) => {
  if (!dateStr) return '';
  try {
    const date = new Date(dateStr);
    const now = new Date();
    const diffDays = Math.floor((now - date) / (1000 * 60 * 60 * 24));
    if (diffDays === 0) return "Aujourd'hui";
    if (diffDays === 1) return 'Hier';
    return date.toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' });
  } catch {
    return '';
  }
};

const getInitials = (firstname, lastname) =>
  `${firstname?.charAt(0) || ''}${lastname?.charAt(0) || ''}`.toUpperCase() || '?';

const getFileIcon = (type, name) => {
  if (type === 'image') return '🖼️';
  const ext = name?.split('.').pop()?.toLowerCase();
  const map = { pdf: '📄', doc: '📝', docx: '📝', xls: '📊', xlsx: '📊', zip: '🗜️', mp4: '🎬', mp3: '🎵' };
  return map[ext] || '📎';
};

const formatFileSize = (bytes) => {
  if (!bytes) return '0 B';
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return `${parseFloat((bytes / Math.pow(1024, i)).toFixed(1))} ${sizes[i]}`;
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

// ─── MessageBubble style WhatsApp ────────────────────────────────────────────
const MessageBubble = React.memo(({ message, isOwn, doctorName }) => {
  const [showTimestamp, setShowTimestamp] = useState(false);

  return (
    <div className={`msg-row ${isOwn ? 'msg-row--own' : 'msg-row--other'}`}>
      <div className="msg-column">
        {message.replyTo && (
          <div className="msg-reply-preview">
            <div className="msg-reply-bar" />
            <div className="msg-reply-content">
              <span className="msg-reply-author">
                {message.replyTo.sender?._id === getCurrentUserId() ? 'Vous' : doctorName}
              </span>
              <span className="msg-reply-text">
                {message.replyTo.content?.substring(0, 80) || 'Pièce jointe'}
              </span>
            </div>
          </div>
        )}

        <div 
          className={`msg-bubble ${isOwn ? 'msg-bubble--own' : 'msg-bubble--other'} ${message._isOptimistic ? 'msg-bubble--pending' : ''}`}
          onClick={() => setShowTimestamp(!showTimestamp)}
        >
          {message.content && (
            <p className="msg-text">{message.content}</p>
          )}

          {message.attachments?.length > 0 && (
            <div className="msg-attachments">
              {message.attachments.map((att, i) => (
                att.type === 'image' ? (
                  <img 
                    key={att._id || i}
                    src={att.url} 
                    alt={att.originalName} 
                    className="msg-attachment-img" 
                    loading="lazy"
                  />
                ) : (
                  <a
                    key={att._id || i}
                    href={att.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="msg-attachment-file"
                  >
                    <span>{getFileIcon(att.type, att.originalName)}</span>
                    <span>{att.originalName}</span>
                  </a>
                )
              ))}
            </div>
          )}

          <div className="msg-meta">
            {showTimestamp && (
              <span className="msg-full-time">{formatFullTime(message.createdAt)}</span>
            )}
            <span className="msg-time">{formatTime(message.createdAt)}</span>
            {isOwn && !message._isOptimistic && (
              <span className={`msg-status ${message.readBy?.length > 1 ? 'msg-status--read' : ''}`}>
                {message.readBy?.length > 1 ? '✓✓' : '✓'}
              </span>
            )}
            {message._isOptimistic && <span className="msg-sending">⏳</span>}
          </div>
        </div>
      </div>
    </div>
  );
});

// ─── TypingIndicator ──────────────────────────────────────────────────────────
const TypingIndicator = ({ doctorName }) => (
  <div className="typing-indicator">
    <div className="typing-bubble">
      <span /><span /><span />
    </div>
    <span className="typing-label">{doctorName} écrit...</span>
  </div>
);

// ─── Composant principal PatientMessaging ─────────────────────────────────────
const PatientMessaging = () => {
  // État
  const [conversations, setConversations] = useState([]);
  const [selectedConv, setSelectedConv] = useState(null);
  const [messages, setMessages] = useState([]);
  const [isLoadingConvs, setIsLoadingConvs] = useState(true);
  const [isLoadingMsgs, setIsLoadingMsgs] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [showSidebar, setShowSidebar] = useState(true);
  const [newMessage, setNewMessage] = useState('');
  const [attachments, setAttachments] = useState([]);
  const [replyTo, setReplyTo] = useState(null);
  const [isTypingLocal, setIsTypingLocal] = useState(false);
  const [toasts, setToasts] = useState([]);

  // Refs
  const messagesEndRef = useRef(null);
  const fileInputRef = useRef(null);
  const textareaRef = useRef(null);
  const typingTimeoutRef = useRef(null);
  const pollingRef = useRef(null);
  const prevConvMsgRef = useRef({});
  const currentUserIdRef = useRef(getCurrentUserId());

  const { playSentSound, playReceivedSound, playErrorSound } = useNotificationSound();

  // Détection mobile
  const [isMobile, setIsMobile] = useState(window.innerWidth <= 768);
  
  useEffect(() => {
    const handleResize = () => {
      const mobile = window.innerWidth <= 768;
      setIsMobile(mobile);
      if (!mobile) setShowSidebar(true);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // ── Toasts ──────────────────────────────────────────────────────────────────
  const addToast = useCallback((msg, type = 'info', duration = 3500) => {
    const id = Date.now();
    setToasts(p => [...p, { id, msg, type }]);
    setTimeout(() => setToasts(p => p.filter(t => t.id !== id)), duration);
  }, []);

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
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
  }, [newMessage]);

  // ── API ─────────────────────────────────────────────────────────────────────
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
    } catch (err) {
      console.error('fetchConversations:', err);
      if (!silent) addToast('Erreur de connexion', 'error');
    } finally {
      if (!silent) setIsLoadingConvs(false);
    }
  }, [addToast]);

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
  }, [playReceivedSound, addToast]);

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

  // ── Handlers ────────────────────────────────────────────────────────────────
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
    if (isMobile) setShowSidebar(false);
  }, [fetchMessages, addToast, isMobile]);

  const handleBackToList = useCallback(() => {
    setShowSidebar(true);
    setSelectedConv(null);
  }, []);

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
      addToast(err.response?.data?.msg || "Échec de l'envoi", 'error');
      setNewMessage(msgText);
      if (replyRef) setReplyTo(replyRef);
    } finally {
      setIsSending(false);
      textareaRef.current?.focus();
    }
  }, [newMessage, attachments, selectedConv, isSending, replyTo, playSentSound, playErrorSound, addToast, fetchConversations]);

  const handleTyping = useCallback(() => {
    setIsTypingLocal(true);
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => setIsTypingLocal(false), TYPING_TIMEOUT);
  }, []);

  const handleKeyDown = useCallback((e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  }, [handleSend]);

  const handleFileSelect = (e) => {
    const files = Array.from(e.target.files || []);
    setAttachments(prev => [...prev, ...files]);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const removeAttachment = (index) =>
    setAttachments(prev => prev.filter((_, i) => i !== index));

  // ── Filtrage ────────────────────────────────────────────────────────────────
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

  const doctorName = selectedConv
    ? `Dr. ${selectedConv.user?.firstname || ''} ${selectedConv.user?.lastname || ''}`.trim()
    : '';

  // ─── Rendu ─────────────────────────────────────────────────────────────────
  return (
    <>
      <style>{`
        /* Reset */
        * {
          margin: 0;
          padding: 0;
          box-sizing: border-box;
        }

        /* Container principal */
        .pm-container {
          height: 100%;
          width: 100%;
          background: #111b21;
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
          position: relative;
          overflow: hidden;
        }

        /* Écran de chargement */
        .pm-loading {
          height: 100%;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          background: #111b21;
          color: #8696a0;
          gap: 16px;
        }

        .pm-spinner {
          width: 40px;
          height: 40px;
          border: 3px solid #2a3942;
          border-top-color: #00a884;
          border-radius: 50%;
          animation: spin 0.8s linear infinite;
        }

        @keyframes spin {
          to { transform: rotate(360deg); }
        }

        /* Layout principal */
        .pm-main {
          display: flex;
          height: 100%;
          width: 100%;
          position: relative;
        }

        /* ===== SIDEBAR - Liste des discussions ===== */
        .pm-sidebar {
          width: 100%;
          height: 100%;
          background: #111b21;
          display: flex;
          flex-direction: column;
          transition: transform 0.3s ease;
          position: relative;
          z-index: 10;
        }

        .pm-sidebar.pm-sidebar--hidden {
          transform: translateX(-100%);
        }

        /* En-tête sidebar */
        .pm-sidebar-header {
          background: #202c33;
          padding: 10px 16px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          height: 60px;
        }

        .pm-sidebar-title {
          color: #e9edef;
          font-size: 1.2rem;
          font-weight: 600;
        }

        .pm-sidebar-actions {
          display: flex;
          gap: 8px;
        }

        .pm-sidebar-btn {
          background: none;
          border: none;
          color: #aebac1;
          font-size: 1.2rem;
          width: 40px;
          height: 40px;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
        }

        .pm-sidebar-btn:active {
          background: #2a3942;
        }

        /* Recherche */
        .pm-search-container {
          padding: 8px 12px;
          background: #111b21;
        }

        .pm-search-input {
          width: 100%;
          padding: 8px 12px 8px 35px;
          border: none;
          border-radius: 8px;
          background: #202c33;
          color: #e9edef;
          font-size: 0.95rem;
          outline: none;
          background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' fill='%238696a0' viewBox='0 0 16 16'%3E%3Cpath d='M11.742 10.344a6.5 6.5 0 1 0-1.397 1.398h-.001c.03.04.062.078.098.115l3.85 3.85a1 1 0 0 0 1.415-1.414l-3.85-3.85a1.007 1.007 0 0 0-.115-.099zM12 6.5a5.5 5.5 0 1 1-11 0 5.5 5.5 0 0 1 11 0z'/%3E%3C/svg%3E");
          background-repeat: no-repeat;
          background-position: 12px center;
        }

        .pm-search-input::placeholder {
          color: #8696a0;
        }

        /* Liste des conversations */
        .pm-conv-list {
          flex: 1;
          overflow-y: auto;
          background: #111b21;
        }

        .pm-conv-item {
          display: flex;
          align-items: center;
          padding: 12px 16px;
          gap: 12px;
          cursor: pointer;
          background: #111b21;
          border-bottom: 1px solid #202c33;
        }

        .pm-conv-item:active {
          background: #202c33;
        }

        .pm-conv-avatar {
          width: 50px;
          height: 50px;
          border-radius: 50%;
          background: #00a884;
          color: white;
          display: flex;
          align-items: center;
          justify-content: center;
          font-weight: 600;
          font-size: 1.1rem;
          flex-shrink: 0;
        }

        .pm-conv-info {
          flex: 1;
          min-width: 0;
        }

        .pm-conv-name {
          font-weight: 600;
          color: #e9edef;
          margin: 0 0 4px;
          font-size: 1rem;
        }

        .pm-conv-preview {
          font-size: 0.85rem;
          color: #8696a0;
          margin: 0;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .pm-conv-meta {
          display: flex;
          flex-direction: column;
          align-items: flex-end;
          gap: 4px;
        }

        .pm-conv-time {
          font-size: 0.7rem;
          color: #8696a0;
        }

        .pm-unread-badge {
          background: #00a884;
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

        /* ===== ZONE DE CHAT ===== */
        .pm-chat {
          width: 100%;
          height: 100%;
          display: flex;
          flex-direction: column;
          background: #0b141a;
          position: relative;
        }

        /* Fond d'écran WhatsApp */
        .pm-chat::before {
          content: '';
          position: absolute;
          top: 0;
          left: 0;
          right: 0;
          bottom: 0;
          background-image: url('data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32" opacity="0.03"><path fill="%23ffffff" d="M0 0h32v32H0z"/></svg>');
          pointer-events: none;
        }

        /* En-tête du chat */
        .pm-chat-header {
          background: #202c33;
          padding: 10px 16px;
          display: flex;
          align-items: center;
          gap: 12px;
          height: 60px;
          z-index: 5;
          position: relative;
        }

        .pm-back-btn {
          background: none;
          border: none;
          font-size: 1.4rem;
          width: 40px;
          height: 40px;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          color: #aebac1;
        }

        .pm-back-btn:active {
          background: #2a3942;
        }

        .pm-chat-avatar {
          width: 40px;
          height: 40px;
          border-radius: 50%;
          background: #00a884;
          color: white;
          display: flex;
          align-items: center;
          justify-content: center;
          font-weight: 600;
          flex-shrink: 0;
        }

        .pm-chat-info {
          flex: 1;
          min-width: 0;
        }

        .pm-chat-name {
          font-weight: 600;
          color: #e9edef;
          margin: 0;
          font-size: 1rem;
        }

        .pm-chat-status {
          font-size: 0.8rem;
          color: #8696a0;
          margin: 2px 0 0;
        }

        .pm-chat-actions {
          display: flex;
          gap: 4px;
        }

        .pm-chat-action-btn {
          background: none;
          border: none;
          width: 40px;
          height: 40px;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 1.2rem;
          cursor: pointer;
          color: #aebac1;
        }

        .pm-chat-action-btn:active {
          background: #2a3942;
        }

        /* Zone des messages */
        .pm-messages-container {
          flex: 1;
          overflow-y: auto;
          padding: 16px 12px;
          display: flex;
          flex-direction: column;
          gap: 2px;
          position: relative;
          z-index: 2;
        }

        /* Séparateur de date */
        .pm-date-sep {
          display: flex;
          justify-content: center;
          margin: 10px 0;
        }

        .pm-date-sep-label {
          background: #182229;
          padding: 5px 12px;
          border-radius: 16px;
          font-size: 0.75rem;
          color: #e9edef;
          font-weight: 500;
        }

        /* Bulles de message */
        .msg-row {
          display: flex;
          margin-bottom: 2px;
        }

        .msg-row--own {
          justify-content: flex-end;
        }

        .msg-row--other {
          justify-content: flex-start;
        }

        .msg-column {
          max-width: 85%;
        }

        .msg-bubble {
          padding: 6px 8px 4px;
          border-radius: 7.5px;
          position: relative;
          word-wrap: break-word;
        }

        .msg-bubble--own {
          background: #005c4b;
          border-top-right-radius: 2px;
        }

        .msg-bubble--other {
          background: #202c33;
          border-top-left-radius: 2px;
        }

        .msg-bubble--pending {
          opacity: 0.7;
        }

        .msg-text {
          margin: 0 0 2px;
          font-size: 0.95rem;
          line-height: 1.4;
          color: #e9edef;
          white-space: pre-wrap;
        }

        /* Pièces jointes */
        .msg-attachments {
          margin-top: 4px;
        }

        .msg-attachment-img {
          max-width: 200px;
          max-height: 200px;
          border-radius: 7.5px;
          display: block;
        }

        .msg-attachment-file {
          display: flex;
          align-items: center;
          gap: 8px;
          background: rgba(0,0,0,0.2);
          border-radius: 7.5px;
          padding: 6px 8px;
          text-decoration: none;
          color: #e9edef;
          font-size: 0.85rem;
        }

        /* Meta (heure, statut) */
        .msg-meta {
          display: flex;
          align-items: center;
          justify-content: flex-end;
          gap: 3px;
          margin-top: 2px;
        }

        .msg-time {
          font-size: 0.65rem;
          color: rgba(255,255,255,0.6);
        }

        .msg-full-time {
          font-size: 0.65rem;
          color: rgba(255,255,255,0.6);
          margin-right: 4px;
        }

        .msg-status {
          font-size: 0.7rem;
          color: rgba(255,255,255,0.6);
        }

        .msg-status--read {
          color: #53bdeb;
        }

        .msg-sending {
          font-size: 0.65rem;
          color: rgba(255,255,255,0.6);
        }

        /* Reply preview */
        .msg-reply-preview {
          display: flex;
          gap: 4px;
          background: rgba(0,0,0,0.2);
          border-radius: 4px;
          padding: 4px 6px;
          margin-bottom: 2px;
        }

        .msg-reply-bar {
          width: 3px;
          background: #00a884;
          border-radius: 2px;
        }

        .msg-reply-author {
          font-size: 0.7rem;
          font-weight: 600;
          color: #00a884;
        }

        .msg-reply-text {
          font-size: 0.7rem;
          color: #8696a0;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        /* Typing indicator */
        .typing-indicator {
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 4px 0;
        }

        .typing-bubble {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          background: #202c33;
          border-radius: 18px;
          padding: 10px 14px;
        }

        .typing-bubble span {
          width: 6px;
          height: 6px;
          border-radius: 50%;
          background: #8696a0;
          animation: typingBounce 1.4s infinite;
        }

        .typing-bubble span:nth-child(2) { animation-delay: 0.2s; }
        .typing-bubble span:nth-child(3) { animation-delay: 0.4s; }

        @keyframes typingBounce {
          0%, 60%, 100% { transform: translateY(0); }
          30% { transform: translateY(-6px); }
        }

        .typing-label {
          font-size: 0.75rem;
          color: #8696a0;
        }

        /* Footer */
        .pm-footer {
          background: #202c33;
          z-index: 5;
          position: relative;
        }

        .pm-reply-bar {
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 8px 12px;
          background: #2a3942;
        }

        .pm-reply-line {
          width: 3px;
          height: 32px;
          background: #00a884;
          border-radius: 2px;
        }

        .pm-reply-content {
          flex: 1;
          min-width: 0;
        }

        .pm-reply-author {
          font-size: 0.75rem;
          font-weight: 600;
          color: #00a884;
          display: block;
        }

        .pm-reply-text {
          font-size: 0.8rem;
          color: #e9edef;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .pm-reply-cancel {
          background: none;
          border: none;
          font-size: 1.1rem;
          cursor: pointer;
          color: #8696a0;
          width: 32px;
          height: 32px;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .pm-reply-cancel:active {
          background: #3b4a54;
        }

        .pm-attach-bar {
          display: flex;
          flex-wrap: wrap;
          gap: 6px;
          padding: 8px 12px;
          background: #202c33;
        }

        .pm-attach-chip {
          display: flex;
          align-items: center;
          gap: 4px;
          background: #2a3942;
          border-radius: 16px;
          padding: 4px 8px;
          font-size: 0.8rem;
          color: #e9edef;
        }

        .pm-attach-chip-remove {
          background: none;
          border: none;
          cursor: pointer;
          color: #8696a0;
          font-size: 0.9rem;
          padding: 0 2px;
        }

        .pm-input-area {
          display: flex;
          align-items: flex-end;
          gap: 6px;
          padding: 8px 12px;
          background: #202c33;
        }

        .pm-input-btns {
          display: flex;
          gap: 2px;
        }

        .pm-input-btn {
          background: none;
          border: none;
          width: 40px;
          height: 40px;
          border-radius: 50%;
          font-size: 1.3rem;
          cursor: pointer;
          color: #8696a0;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .pm-input-btn:active {
          background: #2a3942;
        }

        .pm-textarea-wrap {
          flex: 1;
        }

        .pm-textarea {
          width: 100%;
          min-height: 42px;
          max-height: 120px;
          padding: 10px 12px;
          border: none;
          border-radius: 21px;
          background: #2a3942;
          color: #e9edef;
          font-size: 0.95rem;
          font-family: inherit;
          line-height: 1.4;
          resize: none;
          outline: none;
        }

        .pm-textarea::placeholder {
          color: #8696a0;
        }

        .pm-send-btn {
          width: 42px;
          height: 42px;
          border-radius: 50%;
          border: none;
          background: #00a884;
          color: white;
          font-size: 1.1rem;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .pm-send-btn:disabled {
          background: #2a3942;
          color: #8696a0;
          cursor: not-allowed;
        }

        /* Empty state */
        .pm-empty {
          flex: 1;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          padding: 30px;
          text-align: center;
          background: #0b141a;
          color: #8696a0;
        }

        .pm-empty-icon {
          font-size: 4rem;
          margin-bottom: 16px;
          opacity: 0.5;
        }

        .pm-empty-title {
          font-size: 1.1rem;
          font-weight: 600;
          margin: 0 0 8px;
          color: #e9edef;
        }

        /* Toasts */
        .pm-toasts {
          position: fixed;
          top: 20px;
          left: 50%;
          transform: translateX(-50%);
          z-index: 10000;
          width: 90%;
          max-width: 320px;
          pointer-events: none;
        }

        .pm-toast {
          padding: 12px 16px;
          border-radius: 8px;
          color: white;
          font-size: 0.85rem;
          margin-bottom: 8px;
          box-shadow: 0 4px 12px rgba(0,0,0,0.3);
          background: #202c33;
          text-align: center;
        }

        .pm-toast--error { background: #dc3545; }
        .pm-toast--warning { background: #ffc107; color: #111b21; }

        /* Classes utilitaires */
        .hidden {
          display: none !important;
        }
      `}</style>

      {/* Toasts */}
      <div className="pm-toasts">
        {toasts.map(t => (
          <div key={t.id} className={`pm-toast pm-toast--${t.type}`}>{t.msg}</div>
        ))}
      </div>

      {/* Chargement initial */}
      {isLoadingConvs ? (
        <div className="pm-loading">
          <div className="pm-spinner" />
          <p>Chargement...</p>
        </div>
      ) : (
        <div className="pm-container">
          <div className="pm-main">
            {/* Sidebar - Liste des médecins */}
            <div className={`pm-sidebar ${!showSidebar ? 'pm-sidebar--hidden' : ''}`}>
              <div className="pm-sidebar-header">
                <span className="pm-sidebar-title">Discussions</span>
                <div className="pm-sidebar-actions">
                  <button className="pm-sidebar-btn">⋯</button>
                </div>
              </div>

              <div className="pm-search-container">
                <input
                  type="text"
                  className="pm-search-input"
                  placeholder="Rechercher"
                  value={searchTerm}
                  onChange={e => setSearchTerm(e.target.value)}
                />
              </div>

              <div className="pm-conv-list">
                {filteredConversations.length === 0 ? (
                  <div className="pm-empty">
                    <div className="pm-empty-icon">💬</div>
                    <p className="pm-empty-title">Aucune discussion</p>
                  </div>
                ) : (
                  filteredConversations.map(conv => {
                    const hasUnread = (conv.unreadCount || 0) > 0;
                    const preview = conv.lastMessage
                      ? conv.lastMessage.content || '📎 Pièce jointe'
                      : 'Nouvelle conversation';

                    return (
                      <div
                        key={conv.doctorId}
                        className="pm-conv-item"
                        onClick={() => handleSelectConversation(conv)}
                      >
                        <div className="pm-conv-avatar">
                          {getInitials(conv.user?.firstname, conv.user?.lastname)}
                        </div>
                        <div className="pm-conv-info">
                          <p className="pm-conv-name">
                            Dr. {conv.user?.firstname} {conv.user?.lastname}
                          </p>
                          <p className="pm-conv-preview">{preview}</p>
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

            {/* Zone de chat */}
            <div className="pm-chat">
              {selectedConv ? (
                <>
                  {/* En-tête du chat */}
                  <div className="pm-chat-header">
                    <button className="pm-back-btn" onClick={handleBackToList}>
                      ←
                    </button>
                    <div className="pm-chat-avatar">
                      {getInitials(selectedConv.user?.firstname, selectedConv.user?.lastname)}
                    </div>
                    <div className="pm-chat-info">
                      <h3 className="pm-chat-name">{doctorName}</h3>
                      <p className="pm-chat-status">en ligne</p>
                    </div>
                    <div className="pm-chat-actions">
                      <button className="pm-chat-action-btn">⋮</button>
                    </div>
                  </div>

                  {/* Messages */}
                  <div className="pm-messages-container">
                    {isLoadingMsgs ? (
                      <div className="pm-loading">
                        <div className="pm-spinner" />
                      </div>
                    ) : (
                      groupedMessages.map(item => {
                        if (item.type === 'separator') {
                          return (
                            <div key={item.id} className="pm-date-sep">
                              <span className="pm-date-sep-label">
                                {formatDateSeparator(item.date)}
                              </span>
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
                            doctorName={doctorName}
                          />
                        );
                      })
                    )}

                    {isTypingLocal && <TypingIndicator doctorName={doctorName} />}
                    <div ref={messagesEndRef} />
                  </div>

                  {/* Footer avec saisie */}
                  <div className="pm-footer">
                    {replyTo && (
                      <div className="pm-reply-bar">
                        <div className="pm-reply-line" />
                        <div className="pm-reply-content">
                          <span className="pm-reply-author">
                            {replyTo.sender?._id === currentUserIdRef.current ? 'Vous' : doctorName}
                          </span>
                          <span className="pm-reply-text">
                            {replyTo.content?.substring(0, 50) || 'Pièce jointe'}
                          </span>
                        </div>
                        <button className="pm-reply-cancel" onClick={() => setReplyTo(null)}>
                          ✕
                        </button>
                      </div>
                    )}

                    {attachments.length > 0 && (
                      <div className="pm-attach-bar">
                        {attachments.map((file, i) => (
                          <div key={i} className="pm-attach-chip">
                            <span>{getFileIcon(null, file.name)}</span>
                            <span>{file.name.substring(0, 15)}</span>
                            <button className="pm-attach-chip-remove" onClick={() => removeAttachment(i)}>
                              ✕
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="pm-input-area">
                      <div className="pm-input-btns">
                        <button
                          className="pm-input-btn"
                          onClick={() => fileInputRef.current?.click()}
                        >
                          📎
                        </button>
                      </div>

                      <div className="pm-textarea-wrap">
                        <textarea
                          ref={textareaRef}
                          className="pm-textarea"
                          placeholder="Message"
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
                    />
                  </div>
                </>
              ) : (
                <div className="pm-empty">
                  <div className="pm-empty-icon">💬</div>
                  <p className="pm-empty-title">Sélectionnez un médecin</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default PatientMessaging;