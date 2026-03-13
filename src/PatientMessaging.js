// PatientMessaging.js - Version mobile style Telegram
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
  axios.get(`${API_BASE}${path}`, { headers: { Authorization: `Bearer ${getToken()}` } });

const apiPost = (path, data, config = {}) =>
  axios.post(`${API_BASE}${path}`, data, {
    headers: { Authorization: `Bearer ${getToken()}`, 'Content-Type': 'application/json', ...config.headers },
    ...config
  });

const apiPut = (path, data) =>
  axios.put(`${API_BASE}${path}`, data, { headers: { Authorization: `Bearer ${getToken()}` } });

// ─── Composant MessageBubble style Telegram ───────────────────────────────────
const MessageBubble = React.memo(({ message, isOwn, onReply, doctorName }) => {
  const [showActions, setShowActions] = useState(false);
  const [showTimestamp, setShowTimestamp] = useState(false);

  return (
    <div
      className={`pm-msg-row ${isOwn ? 'pm-msg-row--own' : 'pm-msg-row--other'}`}
      onClick={() => setShowTimestamp(!showTimestamp)}
    >
      {!isOwn && (
        <div className="pm-msg-avatar" title={doctorName}>
          {getInitials(doctorName.split(' ')[1] || 'Dr', doctorName.split(' ')[2] || '').toUpperCase() || 'Dr'}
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

          <div className="pm-msg-meta">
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
    <span className="pm-typing-label">{doctorName} écrit...</span>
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

// ─── Composant principal PatientMessaging style Telegram ─────────────────────
const PatientMessaging = () => {
  // État conversations
  const [conversations, setConversations] = useState([]);
  const [selectedConv, setSelectedConv] = useState(null);
  const [messages, setMessages] = useState([]);
  const [showSidebar, setShowSidebar] = useState(true);

  // État UI
  const [isLoadingConvs, setIsLoadingConvs] = useState(true);
  const [isLoadingMsgs, setIsLoadingMsgs] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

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

  const { playSentSound, playReceivedSound, playErrorSound } = useNotificationSound();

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
    setShowSidebar(false);
    fetchMessages(doctorId, false);
  }, [fetchMessages, addToast]);

  // ── Retour à la liste ──────────────────────────────────────────────────────
  const handleBackToList = useCallback(() => {
    setShowSidebar(true);
    setSelectedConv(null);
  }, []);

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

  const quickEmojis = ['👍', '❤️', '😊', '🙏', '✅', '🤔', '😷', '💊', '😂', '🥲'];

  const doctorName = selectedConv
    ? `Dr. ${selectedConv.user?.firstname || ''} ${selectedConv.user?.lastname || ''}`.trim()
    : '';

  // ─── Rendu style Telegram Mobile ─────────────────────────────────────────────────
  return (
    <>
      <style>{`
        /* ===== Reset et base ===== */
        * {
          margin: 0;
          padding: 0;
          box-sizing: border-box;
        }

        body {
          background: #0b141a;
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
        }

        /* ===== Container principal plein écran ===== */
        .pm-telegram-container {
          position: fixed;
          top: 0;
          left: 0;
          right: 0;
          bottom: 0;
          background: #0b141a;
          display: flex;
          flex-direction: column;
          overflow: hidden;
        }

        /* ===== Barre de statut / header Telegram ===== */
        .pm-telegram-header {
          background: #1f2c34;
          color: white;
          padding: 12px 16px;
          display: flex;
          align-items: center;
          gap: 16px;
          flex-shrink: 0;
          box-shadow: 0 1px 3px rgba(0,0,0,0.3);
          z-index: 10;
        }

        .pm-telegram-back-btn {
          background: none;
          border: none;
          color: white;
          font-size: 24px;
          cursor: pointer;
          width: 32px;
          height: 32px;
          display: flex;
          align-items: center;
          justify-content: center;
          border-radius: 50%;
        }

        .pm-telegram-back-btn:hover {
          background: rgba(255,255,255,0.1);
        }

        .pm-telegram-header-title {
          flex: 1;
          font-size: 18px;
          font-weight: 500;
        }

        .pm-telegram-header-status {
          font-size: 13px;
          color: #8696a0;
        }

        .pm-telegram-header-actions {
          display: flex;
          gap: 8px;
        }

        .pm-telegram-header-btn {
          background: none;
          border: none;
          color: #8696a0;
          font-size: 20px;
          cursor: pointer;
          width: 36px;
          height: 36px;
          display: flex;
          align-items: center;
          justify-content: center;
          border-radius: 50%;
        }

        .pm-telegram-header-btn:hover {
          background: rgba(255,255,255,0.1);
          color: white;
        }

        /* ===== Zone principale ===== */
        .pm-telegram-main {
          flex: 1;
          display: flex;
          flex-direction: column;
          overflow: hidden;
          position: relative;
        }

        /* ===== Liste des conversations ===== */
        .pm-telegram-sidebar {
          position: absolute;
          top: 0;
          left: 0;
          right: 0;
          bottom: 0;
          background: #17212b;
          z-index: 20;
          transform: translateX(0);
          transition: transform 0.3s ease;
          overflow-y: auto;
        }

        .pm-telegram-sidebar.hidden {
          transform: translateX(-100%);
        }

        .pm-telegram-search {
          padding: 8px 12px;
          background: #1f2c34;
          position: sticky;
          top: 0;
          z-index: 2;
        }

        .pm-telegram-search-input {
          width: 100%;
          padding: 10px 16px 10px 44px;
          background: #242f3d;
          border: none;
          border-radius: 22px;
          color: white;
          font-size: 15px;
          outline: none;
          background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' fill='%238696a0' viewBox='0 0 16 16'%3E%3Cpath d='M11.742 10.344a6.5 6.5 0 1 0-1.397 1.398h-.001c.03.04.062.078.098.115l3.85 3.85a1 1 0 0 0 1.415-1.414l-3.85-3.85a1.007 1.007 0 0 0-.115-.099zM12 6.5a5.5 5.5 0 1 1-11 0 5.5 5.5 0 0 1 11 0z'/%3E%3C/svg%3E");
          background-repeat: no-repeat;
          background-position: 16px center;
        }

        .pm-telegram-search-input::placeholder {
          color: #8696a0;
        }

        /* Conversation item style Telegram */
        .pm-telegram-conv-item {
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 12px 16px;
          border-bottom: 1px solid #1f2c34;
          cursor: pointer;
          transition: background 0.2s;
        }

        .pm-telegram-conv-item:hover {
          background: #1f2c34;
        }

        .pm-telegram-conv-avatar {
          width: 54px;
          height: 54px;
          border-radius: 50%;
          background: linear-gradient(135deg, #2b5278, #1e3a5f);
          display: flex;
          align-items: center;
          justify-content: center;
          color: white;
          font-size: 18px;
          font-weight: 600;
          flex-shrink: 0;
        }

        .pm-telegram-conv-info {
          flex: 1;
          min-width: 0;
        }

        .pm-telegram-conv-name-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin-bottom: 4px;
        }

        .pm-telegram-conv-name {
          color: white;
          font-size: 16px;
          font-weight: 500;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .pm-telegram-conv-time {
          color: #8696a0;
          font-size: 12px;
        }

        .pm-telegram-conv-last-msg {
          display: flex;
          align-items: center;
          gap: 4px;
          color: #8696a0;
          font-size: 14px;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .pm-telegram-conv-last-msg.unread {
          color: white;
        }

        .pm-telegram-unread-badge {
          background: #4fae4e;
          color: white;
          font-size: 12px;
          font-weight: 600;
          min-width: 22px;
          height: 22px;
          border-radius: 11px;
          display: flex;
          align-items: center;
          justify-content: center;
          margin-left: 8px;
          padding: 0 5px;
        }

        /* ===== Zone de chat ===== */
        .pm-telegram-chat {
          flex: 1;
          display: flex;
          flex-direction: column;
          overflow: hidden;
          background: #0b141a;
          position: relative;
        }

        /* Messages area */
        .pm-telegram-messages {
          flex: 1;
          overflow-y: auto;
          padding: 12px 8px;
          display: flex;
          flex-direction: column;
          gap: 4px;
          background: #0b141a;
          background-image: url('data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32" opacity="0.05"><path fill="white" d="M8 4L4 8v16l4 4h16l4-4V8l-4-4H8z"/></svg>');
        }

        /* Date separator */
        .pm-telegram-date-sep {
          display: flex;
          align-items: center;
          justify-content: center;
          margin: 16px 0;
        }

        .pm-telegram-date-sep span {
          background: #1f2c34;
          color: #8696a0;
          padding: 6px 14px;
          border-radius: 18px;
          font-size: 13px;
          font-weight: 500;
          box-shadow: 0 1px 2px rgba(0,0,0,0.3);
        }

        /* Message row */
        .pm-msg-row {
          display: flex;
          align-items: flex-end;
          gap: 6px;
          margin-bottom: 4px;
        }
        .pm-msg-row--own {
          flex-direction: row-reverse;
        }

        .pm-msg-avatar {
          width: 32px;
          height: 32px;
          border-radius: 50%;
          background: linear-gradient(135deg, #2b5278, #1e3a5f);
          display: flex;
          align-items: center;
          justify-content: center;
          color: white;
          font-size: 12px;
          font-weight: 600;
          flex-shrink: 0;
          align-self: flex-end;
        }

        .pm-msg-column {
          max-width: 85%;
        }

        .pm-msg-bubble {
          padding: 8px 12px 6px;
          border-radius: 16px;
          position: relative;
          word-break: break-word;
        }

        .pm-msg-bubble--own {
          background: #2b5278;
          color: white;
          border-bottom-right-radius: 4px;
        }

        .pm-msg-bubble--other {
          background: #1f2c34;
          color: white;
          border-bottom-left-radius: 4px;
        }

        .pm-msg-bubble--pending {
          opacity: 0.7;
        }

        .pm-msg-text {
          font-size: 15px;
          line-height: 1.5;
          margin-bottom: 4px;
          white-space: pre-wrap;
        }

        .pm-msg-meta {
          display: flex;
          align-items: center;
          justify-content: flex-end;
          gap: 4px;
          font-size: 11px;
          color: rgba(255,255,255,0.6);
        }

        .pm-msg-status {
          font-size: 13px;
          letter-spacing: -1px;
        }
        .pm-msg-status--read {
          color: #4fae4e;
        }

        .pm-msg-full-ts {
          font-size: 11px;
          color: rgba(255,255,255,0.5);
          margin-top: 2px;
          text-align: right;
        }

        /* Reply preview */
        .pm-msg-reply-preview {
          display: flex;
          gap: 6px;
          background: rgba(255,255,255,0.1);
          border-radius: 12px;
          padding: 6px 10px;
          margin-bottom: 4px;
          border-left: 3px solid #4fae4e;
        }

        .pm-msg-reply-author {
          font-size: 12px;
          font-weight: 600;
          color: #4fae4e;
          display: block;
        }

        .pm-msg-reply-text {
          font-size: 12px;
          color: rgba(255,255,255,0.7);
          display: block;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        /* Attachments */
        .pm-msg-attachments {
          margin-top: 6px;
        }

        .pm-msg-attachment {
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 6px 10px;
          background: rgba(0,0,0,0.2);
          border-radius: 8px;
          text-decoration: none;
          color: white;
          margin-bottom: 4px;
        }

        .pm-msg-attachment-img {
          max-width: 200px;
          max-height: 150px;
          border-radius: 8px;
        }

        .pm-msg-attachment-info {
          display: flex;
          flex-direction: column;
        }

        .pm-msg-attachment-name {
          font-size: 13px;
          font-weight: 500;
        }

        .pm-msg-attachment-size {
          font-size: 11px;
          opacity: 0.7;
        }

        /* Typing indicator */
        .pm-typing {
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 8px 0;
        }

        .pm-typing-bubble {
          background: #1f2c34;
          border-radius: 18px;
          padding: 12px 16px;
          display: inline-flex;
          gap: 4px;
        }

        .pm-typing-bubble span {
          width: 8px;
          height: 8px;
          border-radius: 50%;
          background: #8696a0;
          animation: pm-bounce 1.4s infinite;
        }
        .pm-typing-bubble span:nth-child(2) { animation-delay: 0.2s; }
        .pm-typing-bubble span:nth-child(3) { animation-delay: 0.4s; }

        @keyframes pm-bounce {
          0%, 80%, 100% { transform: scale(0.8); opacity: 0.5; }
          40% { transform: scale(1.2); opacity: 1; }
        }

        .pm-typing-label {
          color: #8696a0;
          font-size: 13px;
          font-style: italic;
        }

        /* Input area */
        .pm-telegram-input-area {
          background: #1f2c34;
          padding: 8px 12px;
          display: flex;
          align-items: flex-end;
          gap: 8px;
          flex-shrink: 0;
          border-top: 1px solid #2b3945;
        }

        .pm-telegram-input-btn {
          background: none;
          border: none;
          color: #8696a0;
          font-size: 24px;
          cursor: pointer;
          width: 40px;
          height: 40px;
          display: flex;
          align-items: center;
          justify-content: center;
          border-radius: 50%;
          flex-shrink: 0;
          transition: background 0.2s;
        }

        .pm-telegram-input-btn:hover {
          background: #2b3945;
          color: #4fae4e;
        }

        .pm-telegram-textarea {
          flex: 1;
          background: #2b3945;
          border: none;
          border-radius: 22px;
          padding: 10px 16px;
          color: white;
          font-size: 15px;
          font-family: inherit;
          resize: none;
          max-height: 100px;
          outline: none;
        }

        .pm-telegram-textarea::placeholder {
          color: #8696a0;
        }

        .pm-telegram-send-btn {
          background: #4fae4e;
          border: none;
          color: white;
          width: 40px;
          height: 40px;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 20px;
          cursor: pointer;
          flex-shrink: 0;
          transition: background 0.2s;
        }

        .pm-telegram-send-btn:disabled {
          background: #2b3945;
          color: #8696a0;
          cursor: not-allowed;
        }

        .pm-telegram-send-btn:hover:not(:disabled) {
          background: #60b95f;
        }

        /* Reply bar */
        .pm-reply-bar {
          background: #2b3945;
          padding: 8px 12px;
          display: flex;
          align-items: center;
          gap: 10px;
          border-left: 3px solid #4fae4e;
        }

        .pm-reply-content {
          flex: 1;
        }

        .pm-reply-author {
          color: #4fae4e;
          font-size: 13px;
          font-weight: 600;
        }

        .pm-reply-text {
          color: #8696a0;
          font-size: 13px;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .pm-reply-cancel {
          background: none;
          border: none;
          color: #8696a0;
          font-size: 18px;
          cursor: pointer;
          width: 30px;
          height: 30px;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        /* Attachments preview */
        .pm-attach-bar {
          background: #1f2c34;
          padding: 8px 12px;
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
          border-top: 1px solid #2b3945;
        }

        .pm-attach-chip {
          background: #2b3945;
          border-radius: 18px;
          padding: 6px 12px;
          display: flex;
          align-items: center;
          gap: 6px;
          font-size: 13px;
          color: white;
        }

        .pm-attach-chip-remove {
          background: none;
          border: none;
          color: #8696a0;
          cursor: pointer;
          font-size: 14px;
          margin-left: 4px;
        }

        /* Emoji row */
        .pm-emoji-row {
          background: #1f2c34;
          padding: 8px 12px;
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
          border-top: 1px solid #2b3945;
        }

        .pm-emoji-btn {
          background: none;
          border: none;
          font-size: 24px;
          cursor: pointer;
          width: 40px;
          height: 40px;
          display: flex;
          align-items: center;
          justify-content: center;
          border-radius: 50%;
          transition: background 0.2s;
        }

        .pm-emoji-btn:hover {
          background: #2b3945;
        }

        /* Toasts */
        .pm-toasts {
          position: fixed;
          top: 16px;
          left: 16px;
          right: 16px;
          z-index: 9999;
          display: flex;
          flex-direction: column;
          gap: 8px;
          pointer-events: none;
        }

        .pm-toast {
          background: #1f2c34;
          color: white;
          padding: 12px 16px;
          border-radius: 10px;
          font-size: 14px;
          box-shadow: 0 4px 12px rgba(0,0,0,0.3);
          animation: pm-toast-in 0.3s ease;
          border-left: 3px solid;
        }

        .pm-toast--info { border-color: #4fae4e; }
        .pm-toast--error { border-color: #e53e3e; }
        .pm-toast--received { border-color: #4fae4e; }
        .pm-toast--warning { border-color: #fbbf24; }

        @keyframes pm-toast-in {
          from { opacity: 0; transform: translateY(-20px); }
          to { opacity: 1; transform: translateY(0); }
        }

        /* Loading */
        .pm-loading {
          display: flex;
          align-items: center;
          justify-content: center;
          height: 100%;
          color: #8696a0;
          font-size: 15px;
          gap: 10px;
        }

        .pm-spinner {
          width: 24px;
          height: 24px;
          border: 2px solid #2b3945;
          border-top-color: #4fae4e;
          border-radius: 50%;
          animation: pm-spin 0.8s linear infinite;
        }

        @keyframes pm-spin {
          to { transform: rotate(360deg); }
        }
      `}</style>

      <div className="pm-telegram-container">
        {/* Header Telegram */}
        <div className="pm-telegram-header">
          {selectedConv ? (
            <>
              <button className="pm-telegram-back-btn" onClick={handleBackToList}>←</button>
              <div className="pm-telegram-header-title">{doctorName}</div>
              <div className="pm-telegram-header-status">en ligne</div>
              <div className="pm-telegram-header-actions">
                <button className="pm-telegram-header-btn">📞</button>
                <button className="pm-telegram-header-btn">⋮</button>
              </div>
            </>
          ) : (
            <>
              <div className="pm-telegram-header-title">Messagerie médicale</div>
              <div className="pm-telegram-header-actions">
                <button className="pm-telegram-header-btn">🔍</button>
                <button className="pm-telegram-header-btn">⋮</button>
              </div>
            </>
          )}
        </div>

        <div className="pm-telegram-main">
          {/* Sidebar des conversations */}
          <div className={`pm-telegram-sidebar ${!showSidebar ? 'hidden' : ''}`}>
            <div className="pm-telegram-search">
              <input
                type="text"
                className="pm-telegram-search-input"
                placeholder="Rechercher..."
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
              />
            </div>

            {isLoadingConvs ? (
              <div className="pm-loading">
                <div className="pm-spinner" />
                Chargement...
              </div>
            ) : filteredConversations.length === 0 ? (
              <div style={{ color: '#8696a0', textAlign: 'center', padding: 40 }}>
                {searchTerm ? 'Aucun médecin trouvé' : 'Aucune conversation'}
              </div>
            ) : (
              filteredConversations.map(conv => {
                const hasUnread = (conv.unreadCount || 0) > 0;
                const preview = conv.lastMessage
                  ? `${conv.lastMessage.sender?._id === conv.doctorId ? '' : 'Vous: '}${conv.lastMessage.content || '📎 Pièce jointe'}`
                  : 'Démarrer une conversation';

                return (
                  <div
                    key={conv.doctorId}
                    className="pm-telegram-conv-item"
                    onClick={() => handleSelectConversation(conv)}
                  >
                    <div className="pm-telegram-conv-avatar">
                      {getInitials(conv.user?.firstname, conv.user?.lastname)}
                    </div>
                    <div className="pm-telegram-conv-info">
                      <div className="pm-telegram-conv-name-row">
                        <span className="pm-telegram-conv-name">
                          Dr. {conv.user?.firstname} {conv.user?.lastname}
                        </span>
                        <span className="pm-telegram-conv-time">
                          {formatTime(conv.lastMessage?.createdAt || conv.updatedAt)}
                        </span>
                      </div>
                      <div className={`pm-telegram-conv-last-msg ${hasUnread ? 'unread' : ''}`}>
                        {preview.substring(0, 40)}{preview.length > 40 ? '...' : ''}
                      </div>
                    </div>
                    {hasUnread && (
                      <span className="pm-telegram-unread-badge">{conv.unreadCount}</span>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* Chat */}
          <div className="pm-telegram-chat" style={{ display: showSidebar ? 'none' : 'flex' }}>
            {selectedConv ? (
              <>
                {/* Messages */}
                <div className="pm-telegram-messages" id="messages-container">
                  {isLoadingMsgs ? (
                    <div className="pm-loading">
                      <div className="pm-spinner" />
                    </div>
                  ) : (
                    groupedMessages.map(item => {
                      if (item.type === 'separator') {
                        return (
                          <div key={item.id} className="pm-telegram-date-sep">
                            <span>{formatDateSeparator(item.date)}</span>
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

                {/* Reply bar */}
                {replyTo && (
                  <ReplyBar
                    message={replyTo}
                    onCancel={() => setReplyTo(null)}
                    currentUserId={currentUserIdRef.current}
                    doctorName={doctorName}
                  />
                )}

                {/* Attachments preview */}
                <AttachmentPreview files={attachments} onRemove={removeAttachment} />

                {/* Emoji picker */}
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

                {/* Input area */}
                <div className="pm-telegram-input-area">
                  <button
                    className="pm-telegram-input-btn"
                    onClick={() => setShowEmojiPicker(p => !p)}
                  >
                    😊
                  </button>
                  <button
                    className="pm-telegram-input-btn"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    📎
                  </button>
                  
                  <textarea
                    ref={textareaRef}
                    className="pm-telegram-textarea"
                    placeholder="Message"
                    value={newMessage}
                    onChange={e => { setNewMessage(e.target.value); handleTyping(); }}
                    onKeyDown={handleKeyDown}
                    disabled={isSending}
                    rows={1}
                  />

                  <button
                    className="pm-telegram-send-btn"
                    onClick={handleSend}
                    disabled={isSending || (!newMessage.trim() && attachments.length === 0)}
                  >
                    ➤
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
              </>
            ) : (
              <div style={{ 
                flex: 1, 
                display: 'flex', 
                alignItems: 'center', 
                justifyContent: 'center',
                color: '#8696a0',
                textAlign: 'center',
                padding: 20
              }}>
                Sélectionnez un médecin pour démarrer une conversation
              </div>
            )}
          </div>
        </div>

        {/* Toasts */}
        <div className="pm-toasts">
          {toasts.map(t => (
            <div key={t.id} className={`pm-toast pm-toast--${t.type}`}>{t.msg}</div>
          ))}
        </div>
      </div>
    </>
  );
};

export default PatientMessaging;