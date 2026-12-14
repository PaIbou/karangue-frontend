# Karangue (Frontend)

Plateforme unifiée de télémédecine adaptée au contexte sénégalais.
Prototype de recherche issu d'un mémoire de Master 2 Réseaux et Systèmes,
Université Assane Seck de Ziguinchor (2026).

**Démo :** https://karangue-frontend.vercel.app

## Architecture
- Téléconsultation à deux : WebRTC pair à pair
- Conférence à plusieurs : SFU avec LiveKit
- Optimisations réseau : Simulcast VP9, Dynacast, AdaptiveStream, DTX et RED
- Sécurité : DTLS-SRTP, JWT, RBAC

## Technologies
React, Socket.IO, WebRTC, LiveKit. Hébergement : Vercel.

## Installation
    npm install
    npm start

## Backend
https://github.com/PaIbou/karangue-backend
