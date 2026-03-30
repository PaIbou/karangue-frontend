// communication/CommunicationRoom.js - VERSION LIVEKIT UNIQUE
// Migration complète : toutes les sessions utilisent désormais MeetingRoom (LiveKit)
// Suppression de toute la logique WebRTC P2P

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import axios from 'axios';
import io from 'socket.io-client';
import MeetingRoom from './MeetingRoom';
import { API_BASE_URL, SOCKET_URL } from '../config';

const CommunicationRoom = ({ user, onEnterRoom, onLeaveRoom }) => {
  // États principaux
  const [sessions, setSessions] = useState([]);
  const [selectedSession, setSelectedSession] = useState(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [isInRoom, setIsInRoom] = useState(false);
  const [message, setMessage] = useState('');
  
  // États création session
  const [newSessionTitle, setNewSessionTitle] = useState('');
  const [newSessionDescription, setNewSessionDescription] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [newSessionAccessType, setNewSessionAccessType] = useState('public');
  const [createdJoinCode, setCreatedJoinCode] = useState(null);
  const [showCodeModal, setShowCodeModal] = useState(false);
  const [pendingLinkSession, setPendingLinkSession] = useState(null);
  const [enteredCode, setEnteredCode] = useState('');
  const [codeError, setCodeError] = useState('');
  const [isVerifyingCode, setIsVerifyingCode] = useState(false);
  
  // États de connexion
  const [isConnecting, setIsConnecting] = useState(false);
  const [userRole, setUserRole] = useState('participant');
  
  // États chat
  const [chatMessages, setChatMessages] = useState([]);
  const [newChatMessage, setNewChatMessage] = useState('');
  const [isChatOpen, setIsChatOpen] = useState(
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );
  const [unreadMessagesCount, setUnreadMessagesCount] = useState(0);
  
  // Références
  const socketRef = useRef(null);
  const currentSessionRef = useRef(null);
  const chatContainerRef = useRef(null);
  const fullscreenRef = useRef(null);

  // ✅ MODIFICATION: Notifier le parent des changements d'état de la salle
  useEffect(() => {
    if (isInRoom && onEnterRoom) {
      onEnterRoom();
    } else if (!isInRoom && onLeaveRoom) {
      onLeaveRoom();
    }
  }, [isInRoom, onEnterRoom, onLeaveRoom]);

  // Déterminer le rôle utilisateur
  useEffect(() => {
    const isDoctor = user?.userType === 'medecin';
    const isPatient = user?.userType === 'patient';
    
    if (isDoctor) {
      setUserRole('host');
    } else if (isPatient) {
      setUserRole('participant');
    }
  }, [user]);

  // Détection mobile pour le chat
  const isMobile = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return window.innerWidth < 768;
  }, []);

  // Mettre à jour les messages non lus
  useEffect(() => {
    if (!isChatOpen && chatMessages.length > 0) {
      const unread = chatMessages.filter(m => !m.isOwn && m.type !== 'system').length;
      setUnreadMessagesCount(unread);
    } else {
      setUnreadMessagesCount(0);
    }
  }, [chatMessages, isChatOpen]);

  // Scroll automatique du chat
  useEffect(() => {
    if (chatContainerRef.current) {
      chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight;
    }
  }, [chatMessages]);

  // Fonction utilitaire pour afficher les messages
  const showMessage = useCallback((msg, type = 'info') => {
    const iconMap = {
      success: '✅',
      error: '❌',
      warning: '⚠️',
      info: 'ℹ️'
    };
    setMessage(`${iconMap[type] || 'ℹ️'} ${msg}`);
    setTimeout(() => setMessage(''), 4000);
  }, []);

  // Récupérer les sessions disponibles
  const fetchSessions = useCallback(async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await axios.get(`${API_BASE_URL}/communications/sessions/available`, {
        headers: { Authorization: `Bearer ${token}` },
        timeout: 10000
      });
      setSessions(res.data.data.sessions || []);
    } catch (error) {
      console.error('Erreur chargement sessions:', error);
      showMessage('Erreur de chargement des sessions', 'error');
    }
  }, [showMessage]);

  // Rejoindre une session
  const joinRoom = useCallback(async (session) => {
    setIsConnecting(true);
    try {
      const token = localStorage.getItem('token');
      
      // Appeler l'API pour rejoindre
      await axios.post(
        `${API_BASE_URL}/communications/sessions/${session.id}/join`,
        {},
        { headers: { Authorization: `Bearer ${token}` }, timeout: 10000 }
      );

      // Connecter le socket pour le chat
      connectSocket(session.sessionId, session);
      
      // Mettre à jour l'état
      currentSessionRef.current = session;
      setSelectedSession(session);
      setIsInRoom(true);
      
      showMessage('Vous avez rejoint la conférence', 'success');
      
    } catch (error) {
      console.error('Erreur rejoindre:', error);
      if (error.response?.status === 403) {
        showMessage('Session pleine ou accès refusé', 'error');
      } else if (error.response?.status === 401) {
        showMessage('En attente d\'autorisation du médecin...', 'warning');
        connectSocket(session.sessionId, session, true);
      } else {
        showMessage('Impossible de rejoindre', 'error');
      }
    } finally {
      setIsConnecting(false);
    }
  }, [showMessage]);

  // Connexion Socket.IO pour le chat et la signalisation
  const connectSocket = useCallback((sessionId, session, isWaitingRoom = false) => {
    const socket = io(`${SOCKET_URL}/communications`, {
      auth: { token: localStorage.getItem('token') },
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      timeout: 20000,
      transports: ['polling', 'websocket'],
      query: {
        clientType: 'web',
        version: '1.0.0',
        userRole: userRole,
      }
    });
    
    socketRef.current = socket;

    const userId = user?._id || localStorage.getItem('userId');
    const userName = `${user?.firstname || ''} ${user?.lastname || ''}`.trim() || 'Utilisateur';

    if (isWaitingRoom) {
      socket.emit('join-waiting-room', { 
        sessionId, 
        userId, 
        userName,
        userRole,
        userAgent: navigator.userAgent
      });
      showMessage('Vous êtes en salle d\'attente. Le médecin vous admettra sous peu.', 'info');
    } else {
      socket.emit('join-session', { 
        sessionId, 
        userId, 
        userName,
        userRole,
        userAgent: navigator.userAgent,
        mediaState: { audio: true, video: true, screenShare: false }
      });
    }

    // ✅ Gestionnaire pour accepter depuis la salle d'attente
    socket.on('accepted-to-session', () => {
      showMessage('Vous avez été accepté dans la session !', 'success');
      setIsInRoom(true);
    });

    // ✅ Gestionnaire pour refus
    socket.on('rejected-from-session', (reason) => {
      showMessage(`Le médecin a refusé votre accès: ${reason}`, 'error');
      setIsInRoom(false);
      leaveRoom();
    });

    // ✅ Gestionnaire pour les participants existants
    socket.on('existing-participants', ({ participants }) => {
      console.log(`📋 ${participants.length} participant(s) existant(s) dans la salle`);
    });

    // ✅ Gestionnaire pour les nouveaux participants
    socket.on('user-joined', ({ userId, userName }) => {
      console.log(`👤 ${userName} a rejoint`);
      setChatMessages(prev => [...prev, {
        type: 'system',
        user: 'System',
        message: `${userName} a rejoint la session`,
        timestamp: new Date().toISOString(),
        isOwn: false
      }]);
    });

    // ✅ Gestionnaire pour les messages de chat (CORRIGÉ)
    socket.on('chat-message', (messageObj) => {
      const isOwn = messageObj.userId === (user?._id || localStorage.getItem('userId'));
      
      const messageExists = chatMessages.some(m => m.id === messageObj.id);
      
      if (!messageExists) {
        setChatMessages(prev => [...prev, {
          ...messageObj,
          type: 'user',
          isOwn
        }]);
      }
    });

    // ✅ Gestionnaire pour les départs
    socket.on('user-left', ({ userName }) => {
      setChatMessages(prev => [...prev, {
        type: 'system',
        user: 'System',
        message: `${userName} a quitté la session`,
        timestamp: new Date().toISOString(),
        isOwn: false
      }]);
    });

    // ✅ Gestionnaire pour la salle d'attente (médecins)
    socket.on('patient-waiting', (waitingUser) => {
      showMessage(`${waitingUser.userName} est en salle d'attente`, 'info');
    });

    // Gestionnaires de connexion
    socket.on('connect', () => {
      console.log('✅ Socket connecté');
    });

    socket.on('connect_error', (error) => {
      console.error('❌ Erreur de connexion socket:', error);
    });

    socket.on('disconnect', (reason) => {
      console.log('🔌 Socket déconnecté. Raison:', reason);
    });
  }, [user, userRole, showMessage, chatMessages]);

  // Créer une session (FORCÉE en mode 'conference' pour LiveKit)
  const createSession = useCallback(async () => {
    if (!newSessionTitle.trim()) {
      showMessage('Veuillez entrer un titre', 'warning');
      return;
    }

    setIsCreating(true);
    try {
      const token = localStorage.getItem('token');
      const res = await axios.post(
        `${API_BASE_URL}/communications/sessions`,
        {
          title: newSessionTitle,
          description: newSessionDescription,
          sessionType: 'conference', // ✅ TOUJOURS conference = LiveKit
          mediaType: 'mixed',
          maxParticipants: user?.userType === 'admin' ? 1000 :
                          user?.userType === 'medecin' ? 50 : 10,
          accessType: newSessionAccessType,
          category: 'medical',
          settings: {
            allowScreenSharing: true,
            allowRecording: true,
            allowChat: true,
            requireAuth: true,
            allowRaiseHand: true,
            autoMuteOnJoin: false,
            waitingRoom: userRole === 'host'
          }
        },
        { 
          headers: { Authorization: `Bearer ${token}` },
          timeout: 15000
        }
      );

      const createdSession = res.data.data.session;
      setSelectedSession(createdSession);
      currentSessionRef.current = createdSession;
      setShowCreateModal(false);
      setNewSessionTitle('');
      setNewSessionDescription('');
      showMessage('Conférence créée avec succès', 'success');
      
      if (newSessionAccessType === 'link_only' && createdSession.joinCode) {
        setCreatedJoinCode(createdSession.joinCode);
      } else {
        joinRoom(createdSession);
      }
    } catch (error) {
      console.error('Erreur création session:', error);
      showMessage('Erreur lors de la création', 'error');
    } finally {
      setIsCreating(false);
    }
  }, [
    newSessionTitle, 
    newSessionDescription, 
    newSessionAccessType,
    userRole, 
    user?.userType,
    showMessage, 
    joinRoom
  ]);

  // Quitter une session
  const leaveRoom = useCallback(async () => {
    // Déconnecter le socket
    if (socketRef.current) {
      const sessionId = currentSessionRef.current?.sessionId || selectedSession?.sessionId;
      if (sessionId) {
        socketRef.current.emit('leave-session', { sessionId });
      }
      socketRef.current.disconnect();
      socketRef.current = null;
    }
    
    setIsInRoom(false);
    setSelectedSession(null);
    currentSessionRef.current = null;
    setChatMessages([]);
    
    try {
      const sessionToLeave = currentSessionRef.current || selectedSession;
      if (sessionToLeave) {
        const token = localStorage.getItem('token');
        await axios.post(
          `${API_BASE_URL}/communications/sessions/${sessionToLeave.id}/leave`,
          {},
          { headers: { Authorization: `Bearer ${token}` }, timeout: 5000 }
        );
      }
      showMessage('Vous avez quitté la conférence', 'info');
    } catch (error) {
      console.error('Erreur quitter:', error);
    }
    
    fetchSessions();
  }, [selectedSession, fetchSessions, showMessage]);

  // Envoyer un message chat
  const sendChatMessage = useCallback(() => {
    if (!newChatMessage.trim() || !socketRef.current?.connected) return;

    const messageId = `${user?._id || localStorage.getItem('userId')}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    const messageData = {
      id: messageId,
      userId: user?._id || localStorage.getItem('userId'),
      userName: `${user?.firstname || ''} ${user?.lastname || ''}`.trim() || 'Utilisateur',
      message: newChatMessage.trim(),
      timestamp: new Date().toISOString(),
      type: 'text'
    };

    socketRef.current.emit('chat-message', {
      sessionId: currentSessionRef.current?.sessionId,
      ...messageData
    });

    // Ajouter localement pour un affichage immédiat
    setChatMessages(prev => [...prev, { ...messageData, isOwn: true }]);
    setNewChatMessage('');
  }, [newChatMessage, user]);

  // Récupérer les sessions au montage
  useEffect(() => {
    fetchSessions();
  }, [fetchSessions]);

  // Styles globaux
  const globalStyles = `
    @keyframes fadeIn {
      from { opacity: 0; transform: translateY(10px); }
      to { opacity: 1; transform: translateY(0); }
    }
    @keyframes slideUp {
      from { transform: translateY(100%); opacity: 0; }
      to { transform: translateY(0); opacity: 1; }
    }
    @keyframes pulse {
      0%, 100% { opacity: 1; }
      50% { opacity: 0.5; }
    }
    
    .comm-hero {
      background: linear-gradient(135deg, rgba(102,126,234,0.95), rgba(118,75,162,0.95));
      border-radius: 16px;
      padding: 2rem 1.5rem;
      margin-bottom: 1.5rem;
      position: relative;
      overflow: hidden;
    }
    .comm-hero-title {
      color: white;
      font-size: 1.75rem;
      font-weight: 800;
      margin: 0 0 0.75rem 0;
    }
    .comm-hero-desc {
      color: rgba(255,255,255,0.9);
      font-size: 0.95rem;
      margin: 0 0 1.5rem 0;
    }
    .comm-hero-actions {
      display: flex;
      gap: 0.75rem;
      flex-wrap: wrap;
    }
    .comm-btn-create {
      background: white;
      color: #4F46E5;
      border: none;
      border-radius: 10px;
      padding: 0.75rem 1.25rem;
      font-size: 0.95rem;
      font-weight: 700;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
      transition: all 0.2s ease;
      box-shadow: 0 4px 12px rgba(0,0,0,0.15);
    }
    .comm-btn-create:hover {
      transform: translateY(-2px);
      box-shadow: 0 8px 20px rgba(0,0,0,0.2);
    }
    .comm-btn-refresh {
      background: rgba(255,255,255,0.15);
      color: white;
      border: 1px solid rgba(255,255,255,0.3);
      border-radius: 10px;
      padding: 0.75rem 1.25rem;
      font-size: 0.95rem;
      font-weight: 600;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
    }
    .comm-btn-refresh:hover { background: rgba(255,255,255,0.25); }
    .comm-sessions-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
      gap: 1rem;
    }
    .comm-card {
      background: white;
      border-radius: 14px;
      padding: 1.25rem;
      border: 1.5px solid rgba(0,0,0,0.07);
      box-shadow: 0 2px 12px rgba(0,0,0,0.06);
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
      transition: all 0.2s ease;
    }
    .comm-card:hover { box-shadow: 0 6px 24px rgba(0,0,0,0.1); transform: translateY(-2px); }
    .comm-card-title { font-size: 1rem; font-weight: 700; color: #1F2937; margin: 0; }
    .comm-card-desc { font-size: 0.85rem; color: #6B7280; margin: 0; }
    .comm-card-badges { display: flex; gap: 0.5rem; flex-wrap: wrap; }
    .comm-badge { padding: 0.3rem 0.7rem; border-radius: 8px; font-size: 0.75rem; font-weight: 700; display: inline-flex; align-items: center; gap: 0.35rem; }
    .comm-badge-active { background: #D1FAE5; color: #065F46; }
    .comm-badge-scheduled { background: #DBEAFE; color: #1E40AF; }
    .comm-badge-participants { background: #EEF2FF; color: #4F46E5; }
    .comm-badge-private { background: #FEF3C7; color: #92400E; }
    .comm-badge-link { background: #EDE9FE; color: #5B21B6; cursor: pointer; }
    .comm-badge-public { background: #D1FAE5; color: #065F46; }
    .comm-creator { font-size: 0.8rem; color: #9CA3AF; }
    .comm-join-btn {
      width: 100%;
      padding: 0.75rem;
      border-radius: 10px;
      border: none;
      font-size: 0.9rem;
      font-weight: 700;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 0.5rem;
      transition: all 0.2s ease;
      margin-top: auto;
    }
    .comm-join-btn-active { background: linear-gradient(135deg, #3B82F6, #1D4ED8); color: white; }
    .comm-join-btn-full { background: #F3F4F6; color: #9CA3AF; cursor: not-allowed; }
    .comm-empty {
      text-align: center; padding: 3rem 1.5rem; background: white;
      border-radius: 16px; border: 2px dashed rgba(0,0,0,0.1);
    }
    .comm-modal-overlay {
      position: fixed; inset: 0; background: rgba(0,0,0,0.7);
      display: flex; align-items: flex-end; justify-content: center;
      z-index: 9999; backdrop-filter: blur(8px);
    }
    @media (min-width: 640px) {
      .comm-modal-overlay { align-items: center; }
      .comm-modal { border-radius: 20px !important; }
    }
    .comm-modal {
      background: white;
      border-radius: 20px 20px 0 0;
      padding: 1.5rem;
      width: 100%;
      max-width: 540px;
      max-height: 95vh;
      overflow-y: auto;
      animation: slideUp 0.3s ease-out;
    }
    .comm-modal-handle {
      width: 48px; height: 4px; background: #E5E7EB;
      border-radius: 2px; margin: 0 auto 1.25rem;
    }
    .comm-field { margin-bottom: 1.25rem; }
    .comm-label { display: block; font-weight: 700; font-size: 0.9rem; color: #374151; margin-bottom: 0.5rem; }
    .comm-input {
      width: 100%; padding: 0.75rem 1rem; border: 2px solid #E5E7EB;
      border-radius: 10px; font-size: 0.95rem; background: #F9FAFB;
      box-sizing: border-box; font-family: inherit;
    }
    .comm-input:focus { outline: none; border-color: #3B82F6; background: white; }
    .comm-access-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 0.5rem; }
    .comm-access-opt {
      padding: 0.75rem 0.5rem; border: 2px solid #E5E7EB; border-radius: 10px;
      background: #F9FAFB; cursor: pointer; text-align: center;
    }
    .comm-access-opt.selected { border-color: #3B82F6; background: #EFF6FF; }
    .comm-access-opt i { font-size: 1.25rem; display: block; margin-bottom: 0.35rem; color: #9CA3AF; }
    .comm-access-opt.selected i { color: #3B82F6; }
    .comm-access-opt-label { font-size: 0.75rem; font-weight: 700; color: #374151; }
    .comm-access-opt-desc { font-size: 0.65rem; color: #6B7280; margin-top: 0.2rem; }
    .comm-info-box { padding: 0.65rem 0.9rem; border-radius: 8px; font-size: 0.8rem; display: flex; align-items: flex-start; gap: 0.5rem; margin-top: 0.5rem; }
    .comm-info-link { background: #EDE9FE; color: #5B21B6; }
    .comm-info-private { background: #FEF3C7; color: #92400E; }
    .comm-modal-actions { display: flex; gap: 0.75rem; margin-top: 1.5rem; }
    .comm-modal-cancel {
      flex: 1; padding: 0.85rem; border: 2px solid #E5E7EB; border-radius: 10px;
      background: white; font-size: 0.9rem; font-weight: 600; color: #6B7280; cursor: pointer;
    }
    .comm-modal-submit {
      flex: 2; padding: 0.85rem; border: none; border-radius: 10px;
      background: linear-gradient(135deg, #3B82F6, #1D4ED8); color: white;
      font-size: 0.9rem; font-weight: 700; cursor: pointer;
    }
    .comm-modal-submit:disabled { opacity: 0.5; cursor: not-allowed; }
    .floating-chat-button {
      position: fixed;
      bottom: 80px;
      right: 16px;
      width: 56px;
      height: 56px;
      border-radius: 28px;
      background: linear-gradient(135deg, #3B82F6, #1D4ED8);
      border: none;
      color: white;
      font-size: 1.5rem;
      cursor: pointer;
      box-shadow: 0 4px 15px rgba(59, 130, 246, 0.4);
      z-index: 999;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .chat-badge {
      position: absolute;
      top: -4px;
      right: -4px;
      width: 20px;
      height: 20px;
      border-radius: 10px;
      background: #EF4444;
      color: white;
      font-size: 10px;
      font-weight: bold;
      display: flex;
      align-items: center;
      justify-content: center;
    }
  `;

  // Modal code CREATEUR
  const CreatorCodeModal = () => {
    if (!createdJoinCode) return null;
    const session = currentSessionRef.current;
    return (
      <div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.8)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:9999 }}>
        <div style={{ background:'#1F2937', borderRadius:'20px', padding:'2.5rem', maxWidth:'420px', width:'92%', textAlign:'center' }}>
          <div style={{ fontSize:'3.5rem', marginBottom:'0.75rem' }}>🔑</div>
          <h3 style={{ color:'white', fontSize:'1.3rem', margin:'0 0 0.5rem' }}>Code d'accès généré</h3>
          <p style={{ color:'#9CA3AF', fontSize:'0.85rem', marginBottom:'1.5rem' }}>Partagez ce code aux participants.</p>
          <div style={{ background:'#111827', borderRadius:'14px', padding:'1.5rem', marginBottom:'1.5rem' }}>
            <div style={{ fontSize:'3rem', fontWeight:'900', letterSpacing:'0.6em', color:'#667eea', fontFamily:'monospace' }}>{createdJoinCode}</div>
          </div>
          <div style={{ display:'flex', gap:'0.75rem', justifyContent:'center' }}>
            <button onClick={() => navigator.clipboard.writeText(createdJoinCode).then(() => showMessage('Code copié !', 'success'))}
              style={{ background:'rgba(102,126,234,0.15)', color:'#667eea', border:'1px solid #667eea', borderRadius:'10px', padding:'0.65rem 1.2rem', cursor:'pointer' }}>
              📋 Copier
            </button>
            <button onClick={() => { setCreatedJoinCode(null); if (session) joinRoom(session); }}
              style={{ background:'linear-gradient(135deg,#667eea,#764ba2)', color:'white', border:'none', borderRadius:'10px', padding:'0.65rem 1.4rem', cursor:'pointer' }}>
              Entrer dans la salle
            </button>
          </div>
        </div>
      </div>
    );
  };

  // Modal code VISITEUR
  const JoinCodeModal = () => {
    if (!showCodeModal || !pendingLinkSession) return null;
    const handleVerify = async () => {
      if (!/^\d{6}$/.test(enteredCode.trim())) { setCodeError('6 chiffres requis.'); return; }
      setIsVerifyingCode(true); setCodeError('');
      try {
        const token = localStorage.getItem('token');
        const res = await axios.post(
          `${API_BASE_URL}/communications/sessions/verify-join-code/${pendingLinkSession.sessionId}`,
          { code: enteredCode.trim() },
          { headers: { Authorization: `Bearer ${token}` } }
        );
        if (res.data.verified) {
          setShowCodeModal(false); setEnteredCode('');
          joinRoom(pendingLinkSession); setPendingLinkSession(null);
        }
      } catch (err) {
        setCodeError('Code incorrect');
      } finally { setIsVerifyingCode(false); }
    };
    return (
      <div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.85)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:9999 }}>
        <div style={{ background:'#1F2937', borderRadius:'20px', padding:'2.5rem', maxWidth:'380px', width:'92%', textAlign:'center' }}>
          <div style={{ fontSize:'3.5rem', marginBottom:'0.75rem' }}>🔒</div>
          <h3 style={{ color:'white', fontSize:'1.3rem', margin:'0 0 0.5rem' }}>Code d'accès requis</h3>
          <input type='text' maxLength={6} placeholder='000000'
            value={enteredCode}
            onChange={e => { setEnteredCode(e.target.value.replace(/\D/g,'')); setCodeError(''); }}
            onKeyDown={e => e.key==='Enter' && enteredCode.length===6 && handleVerify()}
            autoFocus
            style={{ width:'100%', textAlign:'center', fontSize:'2.2rem', fontWeight:'900', letterSpacing:'0.6em', fontFamily:'monospace', padding:'0.9rem 0.5rem', background:'#111827', color:'#667eea', border:'2px solid rgba(102,126,234,0.5)', borderRadius:'12px', outline:'none', marginBottom:'0.75rem' }}
          />
          {codeError && <p style={{ color:'#EF4444', fontSize:'0.8rem', marginBottom:'0.75rem' }}>{codeError}</p>}
          <div style={{ display:'flex', gap:'0.75rem', justifyContent:'center' }}>
            <button onClick={() => { setShowCodeModal(false); setEnteredCode(''); setCodeError(''); setPendingLinkSession(null); }}
              style={{ background:'rgba(156,163,175,0.1)', color:'#9CA3AF', border:'1px solid rgba(156,163,175,0.3)', borderRadius:'10px', padding:'0.65rem 1.2rem', cursor:'pointer' }}>
              Annuler
            </button>
            <button onClick={handleVerify} disabled={enteredCode.length!==6||isVerifyingCode}
              style={{ background:enteredCode.length===6?'linear-gradient(135deg,#667eea,#764ba2)':'#374151', color:'white', border:'none', borderRadius:'10px', padding:'0.65rem 1.4rem', cursor:enteredCode.length===6?'pointer':'not-allowed' }}>
              {isVerifyingCode ? 'Vérification...' : 'Rejoindre'}
            </button>
          </div>
        </div>
      </div>
    );
  };

  // ✅ RENDU PRINCIPAL : TOUJOURS MeetingRoom quand en session
  if (isInRoom && selectedSession) {
    return (
      <MeetingRoom
        session={selectedSession}
        user={user}
        onLeave={leaveRoom}
      />
    );
  }

  // ✅ MODE LISTE DES SESSIONS
  return (
    <div style={{ padding: '0', minHeight: 'auto', boxSizing: 'border-box' }}>
      <style>{globalStyles}</style>

      {/* Hero Banner */}
      <div className="comm-hero">
        <h1 className="comm-hero-title">
          <i className="fas fa-video" style={{ marginRight: '0.75rem' }}></i>
          {userRole === 'host' ? 'Consultations' : 'Vidéoconférences'}
        </h1>
        <p className="comm-hero-desc">
          {userRole === 'host'
            ? 'Créez et gérez vos consultations en ligne avec salle d\'attente sécurisée'
            : 'Rejoignez vos consultations médicales en toute confidentialité'}
        </p>
        <div className="comm-hero-actions">
          <button className="comm-btn-create" onClick={() => setShowCreateModal(true)}>
            <i className="fas fa-plus-circle"></i>
            {userRole === 'host' ? 'Créer une consultation' : 'Créer une conférence'}
          </button>
          <button className="comm-btn-refresh" onClick={fetchSessions}>
            <i className="fas fa-sync-alt"></i>
            Actualiser
          </button>
        </div>
      </div>

      {/* Message alerte */}
      {message && (
        <div style={{
          background: message.includes('✅') ? 'linear-gradient(135deg, rgba(16,185,129,0.95), rgba(5,150,105,0.95))' :
                      message.includes('❌') ? 'linear-gradient(135deg, rgba(239,68,68,0.95), rgba(220,38,38,0.95))' :
                      message.includes('⚠️') ? 'linear-gradient(135deg, rgba(245,158,11,0.95), rgba(217,119,6,0.95))' :
                      'linear-gradient(135deg, rgba(59,130,246,0.95), rgba(37,99,235,0.95))',
          color: 'white', borderRadius: '10px', padding: '0.85rem 1.25rem',
          display: 'flex', alignItems: 'center', gap: '0.75rem',
          marginBottom: '1.25rem', fontSize: '0.9rem', fontWeight: '600'
        }}>
          <i className={`fas fa-${message.includes('✅') ? 'check-circle' : message.includes('❌') ? 'exclamation-circle' : 'info-circle'}`}></i>
          <span style={{ flex: 1 }}>{message.replace(/^[✅❌⚠️ℹ️]\s*/, '')}</span>
          <button onClick={() => setMessage('')} style={{ background: 'none', border: 'none', color: 'white', cursor: 'pointer' }}>×</button>
        </div>
      )}

      {/* Grille des sessions */}
      {sessions.length > 0 ? (
        <div className="comm-sessions-grid">
          {sessions.map((session) => {
            const isFull = (session.currentParticipants || 0) >= session.maxParticipants;
            const canJoin = !isFull && (session.status === 'active' || session.status === 'scheduled');
            const userId = localStorage.getItem('userId');
            const isOwner = session.creator?._id === userId || session.creator?.id === userId;

            return (
              <div key={session.id || session._id} className="comm-card">
                <div>
                  <h3 className="comm-card-title">{session.title}</h3>
                  {session.description && (
                    <p className="comm-card-desc" style={{ marginTop: '0.35rem' }}>{session.description}</p>
                  )}
                </div>

                {session.creator && (
                  <div className="comm-creator">
                    <i className="fas fa-user-md" style={{ marginRight: '0.35rem' }}></i>
                    {session.creator.firstname} {session.creator.lastname}
                    {session.creator.speciality && ` · ${session.creator.speciality}`}
                  </div>
                )}

                <div className="comm-card-badges">
                  <span className={`comm-badge ${session.status === 'active' ? 'comm-badge-active' : 'comm-badge-scheduled'}`}>
                    <i className={`fas fa-${session.status === 'active' ? 'circle' : 'clock'}`} style={{ fontSize: '0.6rem' }}></i>
                    {session.status === 'active' ? 'En direct' : 'Programmée'}
                  </span>
                  <span className="comm-badge comm-badge-participants">
                    <i className="fas fa-users" style={{ fontSize: '0.7rem' }}></i>
                    {session.currentParticipants || 0}/{session.maxParticipants}
                  </span>
                  {session.accessType === 'private' && (
                    <span className="comm-badge comm-badge-private">
                      <i className="fas fa-lock" style={{ fontSize: '0.7rem' }}></i>
                      Privée
                    </span>
                  )}
                  {session.accessType === 'link_only' && (
                    <span
                      className="comm-badge comm-badge-link"
                      onClick={() => {
                        const link = `${window.location.origin}/communication/join/${session.sessionId}`;
                        navigator.clipboard.writeText(link).then(() => showMessage('✅ Lien copié !', 'success'));
                      }}
                      title="Cliquer pour copier le lien"
                    >
                      <i className="fas fa-link" style={{ fontSize: '0.7rem' }}></i>
                      Copier le lien
                    </span>
                  )}
                  {session.accessType === 'public' && (
                    <span className="comm-badge comm-badge-public">
                      <i className="fas fa-globe" style={{ fontSize: '0.7rem' }}></i>
                      Publique
                    </span>
                  )}
                </div>

                <button
                  className={`comm-join-btn ${canJoin ? 'comm-join-btn-active' : 'comm-join-btn-full'}`}
                  onClick={() => {
                    setSelectedSession(session);
                    currentSessionRef.current = session;
                    if (session.accessType === 'link_only') {
                      const myId = user?._id?.toString() || user?.id?.toString();
                      const creatorId = session.creator?._id?.toString() || session.creator?.id?.toString();
                      if (myId !== creatorId) {
                        setPendingLinkSession(session);
                        setEnteredCode('');
                        setCodeError('');
                        setShowCodeModal(true);
                        return;
                      }
                    }
                    joinRoom(session);
                  }}
                  disabled={!canJoin || isConnecting}
                >
                  {isConnecting && selectedSession?.id === (session.id || session._id) ? (
                    <><i className="fas fa-spinner fa-spin"></i> Connexion...</>
                  ) : !canJoin ? (
                    <><i className={`fas fa-${isFull ? 'user-times' : 'ban'}`}></i> {isFull ? 'Complet' : 'Indisponible'}</>
                  ) : (
                    <><i className="fas fa-sign-in-alt"></i> Rejoindre</>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="comm-empty">
          <div style={{ fontSize: '3rem', marginBottom: '1rem', opacity: 0.3 }}>
            <i className={`fas ${userRole === 'host' ? 'fa-stethoscope' : 'fa-video'}`}></i>
          </div>
          <h3 style={{ fontSize: '1.1rem', fontWeight: '700', color: '#1F2937', margin: '0 0 0.5rem' }}>
            {userRole === 'host' ? 'Aucune consultation' : 'Aucune session disponible'}
          </h3>
          <p style={{ color: '#6B7280', fontSize: '0.9rem', marginBottom: '1.5rem' }}>
            {userRole === 'host' ? 'Créez votre première consultation pour commencer' : 'Les sessions publiées apparaîtront ici automatiquement'}
          </p>
          <button className="comm-btn-create" onClick={() => setShowCreateModal(true)} style={{ margin: '0 auto' }}>
            <i className="fas fa-plus-circle"></i>
            {userRole === 'host' ? 'Créer ma première consultation' : 'Créer une session'}
          </button>
        </div>
      )}

      {/* Modals */}
      <CreatorCodeModal />
      <JoinCodeModal />
      
      {showCreateModal && (
        <div className="comm-modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) { setShowCreateModal(false); } }}>
          <div className="comm-modal">
            <div className="comm-modal-handle"></div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1.5rem' }}>
              <div style={{ width: '42px', height: '42px', borderRadius: '12px', background: 'linear-gradient(135deg, #3B82F6, #1D4ED8)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <i className="fas fa-plus" style={{ color: 'white', fontSize: '1.1rem' }}></i>
              </div>
              <div>
                <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: '800', color: '#1F2937' }}>
                  {userRole === 'host' ? 'Nouvelle consultation' : 'Nouvelle conférence'}
                </h3>
                <p style={{ margin: 0, fontSize: '0.8rem', color: '#6B7280' }}>
                  {userRole === 'host' ? 'Sécurisée avec salle d\'attente' : 'Rejoindre en temps réel'}
                </p>
              </div>
            </div>

            <form onSubmit={(e) => { e.preventDefault(); createSession(); }}>
              <div className="comm-field">
                <label className="comm-label">Titre *</label>
                <input
                  type="text"
                  className="comm-input"
                  value={newSessionTitle}
                  onChange={(e) => setNewSessionTitle(e.target.value)}
                  placeholder={userRole === 'host' ? 'Ex: Consultation suivi, Urgence...' : 'Ex: Réunion équipe...'}
                  autoFocus
                />
              </div>

              <div className="comm-field">
                <label className="comm-label">Description <span style={{ fontWeight: 400, color: '#9CA3AF' }}>(optionnel)</span></label>
                <textarea
                  className="comm-input"
                  value={newSessionDescription}
                  onChange={(e) => setNewSessionDescription(e.target.value)}
                  placeholder="Décrivez l'objet de cette session..."
                  rows={2}
                  style={{ resize: 'vertical' }}
                />
              </div>

              <div className="comm-field">
                <label className="comm-label">Confidentialité</label>
                <div className="comm-access-grid">
                  {[
                    { value: 'public',    icon: 'fa-globe', label: 'Publique',   desc: 'Visible par tous' },
                    { value: 'link_only', icon: 'fa-link',  label: 'Par lien',   desc: 'Via lien uniquement' },
                    { value: 'private',   icon: 'fa-lock',  label: 'Privée',     desc: 'Salle d\'attente' }
                  ].map(opt => (
                    <div
                      key={opt.value}
                      className={`comm-access-opt${newSessionAccessType === opt.value ? ' selected' : ''}`}
                      onClick={() => setNewSessionAccessType(opt.value)}
                    >
                      <i className={`fas ${opt.icon}`}></i>
                      <div className="comm-access-opt-label">{opt.label}</div>
                      <div className="comm-access-opt-desc">{opt.desc}</div>
                    </div>
                  ))}
                </div>
                {newSessionAccessType === 'link_only' && (
                  <div className="comm-info-box comm-info-link">
                    <i className="fas fa-info-circle"></i>
                    Un lien de partage sera généré. Seules les personnes avec ce lien pourront rejoindre.
                  </div>
                )}
                {newSessionAccessType === 'private' && (
                  <div className="comm-info-box comm-info-private">
                    <i className="fas fa-info-circle"></i>
                    Les participants devront attendre votre autorisation en salle d'attente.
                  </div>
                )}
              </div>

              <div className="comm-modal-actions">
                <button
                  type="button"
                  className="comm-modal-cancel"
                  onClick={() => { setShowCreateModal(false); setNewSessionTitle(''); setNewSessionDescription(''); }}
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="comm-modal-submit"
                  disabled={isCreating || !newSessionTitle.trim()}
                >
                  {isCreating ? (
                    <><i className="fas fa-spinner fa-spin"></i> Création...</>
                  ) : (
                    <><i className="fas fa-check"></i> {userRole === 'host' ? 'Créer la consultation' : 'Créer la conférence'}</>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default CommunicationRoom;