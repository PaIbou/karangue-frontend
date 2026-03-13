// PatientMessaging.js — Version mobile optimisée style WhatsApp/Telegram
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

// ─── Composant MessageBubble optimisé pour mobile ────────────────────────────
const MessageBubble = React.memo(({ message, isOwn, onReply, doctorName, onImageClick }) => {
  const [showActions, setShowActions] = useState(false);
  const [showTimestamp, setShowTimestamp] = useState(false);

  return (
    <div
      className={`msg-row ${isOwn ? 'msg-row--own' : 'msg-row--other'}`}
      onTouchStart={() => setShowActions(true)}
      onTouchEnd={() => setTimeout(() => setShowActions(false), 2000)}
      onMouseEnter={() => setShowActions(true)}
      onMouseLeave={() => { setShowActions(false); setShowTimestamp(false); }}
    >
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
                {(message.replyTo.content?.length || 0) > 80 ? '...' : ''}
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
                att.type === 'image' ? (
                  <div 
                    key={att._id || i} 
                    className="msg-attachment-image-wrapper"
                    onClick={() => onImageClick && onImageClick(att.url)}
                  >
                    <img 
                      src={att.url} 
                      alt={att.originalName} 
                      className="msg-attachment-img" 
                      loading="lazy"
                    />
                  </div>
                ) : (
                  <a
                    key={att._id || i}
                    href={att.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="msg-attachment-file"
                  >
                    <span className="msg-attachment-icon">{getFileIcon(att.type, att.originalName)}</span>
                    <div className="msg-attachment-info">
                      <span className="msg-attachment-name">{att.originalName}</span>
                      <span className="msg-attachment-size">{formatFileSize(att.size)}</span>
                    </div>
                  </a>
                )
              ))}
            </div>
          )}

          <div className="msg-meta" onClick={() => setShowTimestamp(p => !p)}>
            {message._isOptimistic && <span className="msg-sending">⏳</span>}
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
            <div className="msg-full-ts">{formatFullTime(message.createdAt)}</div>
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
          </div>
        )}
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

// ─── ImageViewer Modal ────────────────────────────────────────────────────────
const ImageViewer = ({ url, onClose }) => {
  useEffect(() => {
    const handleEsc = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, [onClose]);

  return (
    <div className="image-viewer-overlay" onClick={onClose}>
      <div className="image-viewer-content" onClick={e => e.stopPropagation()}>
        <img src={url} alt="Agrandissement" className="image-viewer-img" />
        <button className="image-viewer-close" onClick={onClose}>✕</button>
      </div>
    </div>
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
  const [searchTerm, setSearchTerm] = useState('');
  const [showSidebar, setShowSidebar] = useState(true);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [selectedImage, setSelectedImage] = useState(null);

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
  const messagesContainerRef = useRef(null);

  const { playSentSound, playReceivedSound, playErrorSound, toggleMute, isMuted } = useNotificationSound();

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
    if (isMobile) setShowSidebar(false);
  }, [fetchMessages, addToast, isMobile]);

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

  const quickEmojis = ['👍', '❤️', '😊', '🙏', '✅', '🤔', '😷', '💊'];

  const doctorName = selectedConv
    ? `Dr. ${selectedConv.user?.firstname || ''} ${selectedConv.user?.lastname || ''}`.trim()
    : '';

  // ─── Rendu ─────────────────────────────────────────────────────────────────
  return (
    <>
      <style>{`
        /* ===== Reset et variables ===== */
        * {
          box-sizing: border-box;
        }

        .pm-container {
          position: relative;
          height: 85vh;
          min-height: 500px;
          max-width: 1400px;
          margin: 0 auto;
          border-radius: 12px;
          overflow: hidden;
          box-shadow: 0 8px 30px rgba(0,0,0,0.12);
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
          background: #f0f2f5;
        }

        /* ===== Layout principal ===== */
        .pm-main {
          display: flex;
          height: 100%;
          width: 100%;
          position: relative;
        }

        /* ===== Sidebar (liste des conversations) ===== */
        .pm-sidebar {
          width: 350px;
          min-width: 300px;
          background: white;
          border-right: 1px solid #e9edef;
          display: flex;
          flex-direction: column;
          transition: transform 0.3s ease;
          z-index: 10;
        }

        .pm-sidebar.pm-sidebar--hidden {
          transform: translateX(-100%);
        }

        .pm-sidebar-header {
          background: #008069;
          color: white;
          padding: 10px 16px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          height: 60px;
        }

        .pm-sidebar-title {
          font-weight: 600;
          font-size: 1.2rem;
        }

        .pm-sidebar-actions {
          display: flex;
          gap: 8px;
        }

        .pm-sidebar-btn {
          background: none;
          border: none;
          color: white;
          font-size: 1.2rem;
          width: 40px;
          height: 40px;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
        }

        .pm-sidebar-btn:hover {
          background: rgba(255,255,255,0.15);
        }

        .pm-search-container {
          padding: 8px 12px;
          background: white;
          border-bottom: 1px solid #e9edef;
        }

        .pm-search-input {
          width: 100%;
          padding: 8px 12px 8px 35px;
          border: none;
          border-radius: 8px;
          background: #f0f2f5;
          font-size: 0.95rem;
          outline: none;
          background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' fill='%23667184' viewBox='0 0 16 16'%3E%3Cpath d='M11.742 10.344a6.5 6.5 0 1 0-1.397 1.398h-.001c.03.04.062.078.098.115l3.85 3.85a1 1 0 0 0 1.415-1.414l-3.85-3.85a1.007 1.007 0 0 0-.115-.099zM12 6.5a5.5 5.5 0 1 1-11 0 5.5 5.5 0 0 1 11 0z'/%3E%3C/svg%3E");
          background-repeat: no-repeat;
          background-position: 12px center;
        }

        .pm-conv-list {
          flex: 1;
          overflow-y: auto;
          background: white;
        }

        .pm-conv-item {
          display: flex;
          align-items: center;
          padding: 12px 16px;
          gap: 12px;
          cursor: pointer;
          border-bottom: 1px solid #f0f2f5;
          transition: background 0.15s;
        }

        .pm-conv-item:hover {
          background: #f5f6f6;
        }

        .pm-conv-item.pm-conv-item--active {
          background: #e7f0ff;
        }

        .pm-conv-avatar {
          width: 50px;
          height: 50px;
          border-radius: 50%;
          background: linear-gradient(135deg, #008069, #00a884);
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
          color: #111b21;
          margin: 0 0 4px;
          font-size: 1rem;
        }

        .pm-conv-specialty {
          font-size: 0.8rem;
          color: #008069;
          margin: 0 0 2px;
        }

        .pm-conv-preview {
          font-size: 0.85rem;
          color: #667781;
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
          color: #667781;
        }

        .pm-unread-badge {
          background: #25d366;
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

        /* ===== Zone de chat ===== */
        .pm-chat {
          flex: 1;
          display: flex;
          flex-direction: column;
          background: #efeae2;
          position: relative;
        }

        /* Fond d'écran type WhatsApp */
        .pm-chat::before {
          content: '';
          position: absolute;
          top: 0;
          left: 0;
          right: 0;
          bottom: 0;
          background-image: url('data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32" opacity="0.04"><path fill="%23333" d="M0 0h32v32H0z"/></svg>');
          pointer-events: none;
        }

        .pm-chat-header {
          background: #f0f2f5;
          padding: 10px 16px;
          display: flex;
          align-items: center;
          gap: 12px;
          border-bottom: 1px solid #e9edef;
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
          color: #54656f;
        }

        .pm-back-btn:hover {
          background: #e9edef;
        }

        .pm-chat-avatar {
          width: 40px;
          height: 40px;
          border-radius: 50%;
          background: linear-gradient(135deg, #008069, #00a884);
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
          color: #111b21;
          margin: 0;
          font-size: 1rem;
        }

        .pm-chat-status {
          font-size: 0.8rem;
          color: #667781;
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
          color: #54656f;
        }

        .pm-chat-action-btn:hover {
          background: #e9edef;
        }

        /* ===== Messages container (scrollable) ===== */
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

        /* ===== Date separator ===== */
        .pm-date-sep {
          display: flex;
          justify-content: center;
          margin: 10px 0;
        }

        .pm-date-sep-label {
          background: rgba(225, 245, 254, 0.92);
          padding: 5px 12px;
          border-radius: 16px;
          font-size: 0.75rem;
          color: #1f2a36;
          font-weight: 500;
          box-shadow: 0 1px 2px rgba(0,0,0,0.1);
        }

        /* ===== Message row ===== */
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
          position: relative;
        }

        /* ===== Message bubble ===== */
        .msg-bubble {
          padding: 6px 8px 4px;
          border-radius: 7.5px;
          position: relative;
          word-wrap: break-word;
          box-shadow: 0 1px 1px rgba(0,0,0,0.13);
        }

        .msg-bubble--own {
          background: #d9fdd3;
          border-top-right-radius: 2px;
        }

        .msg-bubble--other {
          background: white;
          border-top-left-radius: 2px;
        }

        .msg-bubble--pending {
          opacity: 0.7;
        }

        .msg-text {
          margin: 0 0 2px;
          font-size: 0.95rem;
          line-height: 1.4;
          color: #111b21;
          white-space: pre-wrap;
        }

        /* ===== Attachments ===== */
        .msg-attachments {
          display: flex;
          flex-direction: column;
          gap: 4px;
          margin-top: 4px;
        }

        .msg-attachment-image-wrapper {
          max-width: 250px;
          border-radius: 7.5px;
          overflow: hidden;
          cursor: pointer;
        }

        .msg-attachment-img {
          width: 100%;
          height: auto;
          display: block;
          border-radius: 7.5px;
        }

        .msg-attachment-file {
          display: flex;
          align-items: center;
          gap: 8px;
          background: rgba(0,0,0,0.03);
          border-radius: 7.5px;
          padding: 6px 8px;
          text-decoration: none;
          color: inherit;
        }

        .msg-attachment-icon {
          font-size: 1.3rem;
        }

        .msg-attachment-info {
          display: flex;
          flex-direction: column;
          min-width: 0;
        }

        .msg-attachment-name {
          font-size: 0.85rem;
          font-weight: 500;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .msg-attachment-size {
          font-size: 0.7rem;
          color: #667781;
        }

        /* ===== Message meta (time & status) ===== */
        .msg-meta {
          display: flex;
          align-items: center;
          justify-content: flex-end;
          gap: 3px;
          margin-top: 2px;
          cursor: pointer;
        }

        .msg-time {
          font-size: 0.65rem;
          color: #667781;
        }

        .msg-status {
          font-size: 0.7rem;
          color: #8696a0;
        }

        .msg-status--read {
          color: #53bdeb;
        }

        .msg-sending {
          font-size: 0.65rem;
          color: #667781;
        }

        .msg-full-ts {
          font-size: 0.6rem;
          color: #667781;
          text-align: right;
          margin-top: 2px;
        }

        /* ===== Reply preview ===== */
        .msg-reply-preview {
          display: flex;
          gap: 4px;
          background: rgba(0,0,0,0.03);
          border-radius: 4px;
          padding: 4px 6px;
          margin-bottom: 2px;
        }

        .msg-reply-bar {
          width: 3px;
          background: #25d366;
          border-radius: 2px;
        }

        .msg-reply-author {
          font-size: 0.7rem;
          font-weight: 600;
          color: #008069;
        }

        .msg-reply-text {
          font-size: 0.7rem;
          color: #667781;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        /* ===== Message actions ===== */
        .msg-actions {
          display: flex;
          gap: 4px;
          margin-top: 2px;
        }

        .msg-actions--own {
          justify-content: flex-end;
        }

        .msg-actions--other {
          justify-content: flex-start;
        }

        .msg-action-btn {
          background: white;
          border: none;
          width: 28px;
          height: 28px;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 0.9rem;
          cursor: pointer;
          box-shadow: 0 1px 3px rgba(0,0,0,0.1);
        }

        /* ===== Typing indicator ===== */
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
          background: white;
          border-radius: 18px;
          padding: 10px 14px;
        }

        .typing-bubble span {
          width: 6px;
          height: 6px;
          border-radius: 50%;
          background: #667781;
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
          color: #667781;
        }

        /* ===== Footer ===== */
        .pm-footer {
          background: #f0f2f5;
          z-index: 5;
          position: relative;
        }

        .pm-reply-bar {
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 8px 12px;
          background: #e5e9ed;
          border-top: 1px solid #d1d7db;
        }

        .pm-reply-line {
          width: 3px;
          height: 32px;
          background: #25d366;
          border-radius: 2px;
        }

        .pm-reply-content {
          flex: 1;
          min-width: 0;
        }

        .pm-reply-author {
          font-size: 0.75rem;
          font-weight: 600;
          color: #008069;
          display: block;
        }

        .pm-reply-text {
          font-size: 0.8rem;
          color: #3b4a54;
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

        .pm-reply-cancel:hover {
          background: #d1d7db;
        }

        .pm-attach-bar {
          display: flex;
          flex-wrap: wrap;
          gap: 6px;
          padding: 8px 12px;
          background: #f0f2f5;
          border-top: 1px solid #e9edef;
        }

        .pm-attach-chip {
          display: flex;
          align-items: center;
          gap: 4px;
          background: white;
          border: 1px solid #e9edef;
          border-radius: 16px;
          padding: 4px 8px;
          font-size: 0.8rem;
        }

        .pm-attach-chip-remove {
          background: none;
          border: none;
          cursor: pointer;
          color: #8696a0;
          font-size: 0.9rem;
          padding: 0 2px;
        }

        .pm-emoji-row {
          display: flex;
          gap: 4px;
          padding: 8px 12px;
          background: #f0f2f5;
          border-top: 1px solid #e9edef;
          overflow-x: auto;
        }

        .pm-emoji-btn {
          background: white;
          border: none;
          width: 36px;
          height: 36px;
          border-radius: 50%;
          font-size: 1.2rem;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .pm-input-area {
          display: flex;
          align-items: flex-end;
          gap: 6px;
          padding: 8px 12px;
          background: #f0f2f5;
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
          color: #54656f;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .pm-input-btn:hover {
          background: #e9edef;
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
          background: white;
          font-size: 0.95rem;
          font-family: inherit;
          line-height: 1.4;
          resize: none;
          outline: none;
        }

        .pm-send-btn {
          width: 42px;
          height: 42px;
          border-radius: 50%;
          border: none;
          background: #008069;
          color: white;
          font-size: 1.1rem;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .pm-send-btn:disabled {
          background: #8696a0;
          cursor: not-allowed;
        }

        /* ===== Empty states ===== */
        .pm-empty {
          flex: 1;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          padding: 30px;
          text-align: center;
          background: white;
        }

        .pm-empty-icon {
          font-size: 4rem;
          margin-bottom: 16px;
          opacity: 0.5;
        }

        .pm-empty-title {
          font-size: 1.1rem;
          font-weight: 600;
          color: #3b4a54;
          margin: 0 0 8px;
        }

        .pm-empty-sub {
          font-size: 0.9rem;
          color: #667781;
          margin: 0;
        }

        /* ===== Image viewer ===== */
        .image-viewer-overlay {
          position: fixed;
          top: 0;
          left: 0;
          right: 0;
          bottom: 0;
          background: rgba(0,0,0,0.8);
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 10000;
        }

        .image-viewer-content {
          position: relative;
          max-width: 90vw;
          max-height: 90vh;
        }

        .image-viewer-img {
          max-width: 100%;
          max-height: 90vh;
          object-fit: contain;
          border-radius: 8px;
        }

        .image-viewer-close {
          position: absolute;
          top: 10px;
          right: 10px;
          width: 40px;
          height: 40px;
          border-radius: 50%;
          background: rgba(0,0,0,0.5);
          color: white;
          border: none;
          font-size: 1.2rem;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        /* ===== Toasts ===== */
        .pm-toasts {
          position: fixed;
          top: 20px;
          right: 20px;
          z-index: 10001;
        }

        .pm-toast {
          padding: 12px 16px;
          border-radius: 8px;
          color: white;
          font-size: 0.85rem;
          margin-bottom: 8px;
          box-shadow: 0 4px 12px rgba(0,0,0,0.15);
        }

        .pm-toast--info { background: #008069; }
        .pm-toast--error { background: #dc3545; }
        .pm-toast--received { background: #25d366; }
        .pm-toast--warning { background: #ffc107; color: #333; }

        /* ===== Loading ===== */
        .pm-spinner {
          width: 40px;
          height: 40px;
          border: 3px solid #e9edef;
          border-top-color: #008069;
          border-radius: 50%;
          animation: spin 0.8s linear infinite;
        }

        @keyframes spin {
          to { transform: rotate(360deg); }
        }

        .pm-init-loading {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          height: 85vh;
          gap: 16px;
          color: #667781;
        }

        /* ===== Responsive ===== */
        @media (max-width: 768px) {
          .pm-container {
            height: 100vh;
            border-radius: 0;
          }

          .pm-sidebar {
            position: absolute;
            left: 0;
            top: 0;
            bottom: 0;
            width: 100%;
            transform: translateX(0);
          }

          .pm-sidebar.pm-sidebar--hidden {
            transform: translateX(-100%);
          }

          .pm-chat {
            width: 100%;
          }

          .msg-column {
            max-width: 90%;
          }
        }
      `}</style>

      {/* ── Toasts ── */}
      <div className="pm-toasts">
        {toasts.map(t => (
          <div key={t.id} className={`pm-toast pm-toast--${t.type}`}>{t.msg}</div>
        ))}
      </div>

      {/* ── Image Viewer ── */}
      {selectedImage && (
        <ImageViewer url={selectedImage} onClose={() => setSelectedImage(null)} />
      )}

      {/* ── Chargement initial ── */}
      {isLoadingConvs ? (
        <div className="pm-init-loading">
          <div className="pm-spinner" />
          <p>Chargement de vos conversations...</p>
        </div>
      ) : (
        <div className="pm-container">
          <div className="pm-main">
            {/* ═══ SIDEBAR ═══ */}
            <div className={`pm-sidebar ${!showSidebar ? 'pm-sidebar--hidden' : ''}`}>
              <div className="pm-sidebar-header">
                <span className="pm-sidebar-title">Discussions</span>
                <div className="pm-sidebar-actions">
                  <button className="pm-sidebar-btn" onClick={toggleMute}>
                    {isMuted ? '🔇' : '🔔'}
                  </button>
                  <button className="pm-sidebar-btn">⋯</button>
                </div>
              </div>

              <div className="pm-search-container">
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
                    <div className="pm-empty-icon">📭</div>
                    <h3 className="pm-empty-title">Aucune discussion</h3>
                    <p className="pm-empty-sub">
                      {searchTerm 
                        ? `Aucun médecin trouvé pour "${searchTerm}"`
                        : 'Vous n\'avez pas encore de conversations'}
                    </p>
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
                        <div className="pm-conv-avatar">
                          {getInitials(conv.user?.firstname, conv.user?.lastname)}
                        </div>
                        <div className="pm-conv-info">
                          <p className="pm-conv-name">
                            Dr. {conv.user?.firstname} {conv.user?.lastname}
                          </p>
                          {conv.user?.specialty && (
                            <p className="pm-conv-specialty">{conv.user.specialty}</p>
                          )}
                          <p className="pm-conv-preview">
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
                  {/* En-tête du chat */}
                  <div className="pm-chat-header">
                    {isMobile && (
                      <button className="pm-back-btn" onClick={handleBackToList}>
                        ←
                      </button>
                    )}
                    <div className="pm-chat-avatar">
                      {getInitials(selectedConv.user?.firstname, selectedConv.user?.lastname)}
                    </div>
                    <div className="pm-chat-info">
                      <h3 className="pm-chat-name">{doctorName}</h3>
                      <p className="pm-chat-status">
                        {connectionStatus === 'error' ? '⚠️ Hors ligne' : '🟢 En ligne'}
                      </p>
                    </div>
                    <div className="pm-chat-actions">
                      <button className="pm-chat-action-btn" onClick={() => fetchMessages(selectedConv.doctorId)}>
                        ↻
                      </button>
                      <button className="pm-chat-action-btn">⋮</button>
                    </div>
                  </div>

                  {/* Messages */}
                  <div className="pm-messages-container" ref={messagesContainerRef}>
                    {isLoadingMsgs ? (
                      <div style={{ textAlign: 'center', padding: '20px' }}>
                        <div className="pm-spinner" style={{ margin: '0 auto' }} />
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
                            onReply={setReplyTo}
                            doctorName={doctorName}
                            onImageClick={setSelectedImage}
                          />
                        );
                      })
                    )}

                    {isTypingLocal && <TypingIndicator doctorName={doctorName} />}
                    <div ref={messagesEndRef} />
                  </div>

                  {/* Footer */}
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

                    {showEmojiPicker && (
                      <div className="pm-emoji-row">
                        {quickEmojis.map(em => (
                          <button
                            key={em}
                            className="pm-emoji-btn"
                            onClick={() => {
                              setNewMessage(p => p + em);
                              setShowEmojiPicker(false);
                              textareaRef.current?.focus();
                            }}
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
                <div className="pm-empty">
                  <div className="pm-empty-icon">💬</div>
                  <h3 className="pm-empty-title">Messagerie sécurisée</h3>
                  <p className="pm-empty-sub">
                    Sélectionnez un médecin pour commencer une conversation
                  </p>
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