// src/config.js — Configuration centrale des URLs
// ✅ Modifiez UNIQUEMENT ce fichier pour changer l'environnement

const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';
const SOCKET_URL   = process.env.REACT_APP_SOCKET_URL || API_BASE_URL.replace('/api', '');
const LIVEKIT_URL  = process.env.REACT_APP_LIVEKIT_URL || 'wss://karangue-telemedecine-1p1x4245.livekit.cloud';
const API_TIMEOUT  = parseInt(process.env.REACT_APP_API_TIMEOUT) || 30000;

export { API_BASE_URL, SOCKET_URL, LIVEKIT_URL, API_TIMEOUT };