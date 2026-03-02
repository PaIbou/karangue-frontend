// DoctorPrescriptions.js - VERSION CORRIGÉE
// ✅ Plus de popups intempestifs
// ✅ Sauvegarde silencieuse automatique
// ✅ Templates classés par catégories pharmacie
// ✅ Top médicament redimensionné comme l'image
// ✅ Interface plus fluide et épurée
// ✅ ✅ DOSAGE CORRIGÉ : nombre et unité séparés

import React, { useState, useEffect, useRef, useCallback } from 'react';
import axios from 'axios';
import PrescriptionView from './PrescriptionView';

const DoctorPrescriptions = ({ initialPatientId = null }) => {
  // ===== CONSTANTES ET CONFIGURATIONS =====
  const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';
  
  // Base de données complète des médicaments
  const MEDICAMENTS_DB = [
    // Antalgiques
    { id: 1, name: 'Paracétamol', dosage: '500mg', forms: ['comprimé', 'gélule', 'suppositoire'], class: 'antalgique', interactions: ['AINS'] },
    { id: 2, name: 'Paracétamol', dosage: '1000mg', forms: ['comprimé', 'sachet'], class: 'antalgique', interactions: ['AINS'] },
    { id: 3, name: 'Doliprane', dosage: '500mg', forms: ['comprimé', 'gélule'], class: 'antalgique', interactions: ['AINS'] },
    { id: 4, name: 'Doliprane', dosage: '1000mg', forms: ['comprimé'], class: 'antalgique', interactions: ['AINS'] },
    { id: 5, name: 'Efferalgan', dosage: '500mg', forms: ['comprimé effervescent'], class: 'antalgique', interactions: ['AINS'] },
    { id: 6, name: 'Ibuprofène', dosage: '200mg', forms: ['comprimé', 'gel'], class: 'AINS', interactions: ['Anticoagulants', 'Paracétamol'] },
    { id: 7, name: 'Ibuprofène', dosage: '400mg', forms: ['comprimé'], class: 'AINS', interactions: ['Anticoagulants', 'Paracétamol'] },
    { id: 8, name: 'Kétoprofène', dosage: '100mg', forms: ['comprimé', 'gel'], class: 'AINS', interactions: ['Anticoagulants'] },
    { id: 9, name: 'Aspirine', dosage: '100mg', forms: ['comprimé'], class: 'antiagrégant', interactions: ['AINS', 'Anticoagulants'] },
    { id: 10, name: 'Aspirine', dosage: '500mg', forms: ['comprimé'], class: 'antalgique', interactions: ['AINS', 'Anticoagulants'] },
    
    // Antibiotiques
    { id: 11, name: 'Amoxicilline', dosage: '250mg', forms: ['gélule', 'suspension'], class: 'antibiotique', interactions: [] },
    { id: 12, name: 'Amoxicilline', dosage: '500mg', forms: ['gélule', 'suspension'], class: 'antibiotique', interactions: [] },
    { id: 13, name: 'Amoxicilline', dosage: '1g', forms: ['comprimé'], class: 'antibiotique', interactions: [] },
    { id: 14, name: 'Augmentin', dosage: '500mg/62.5mg', forms: ['comprimé'], class: 'antibiotique', interactions: [] },
    { id: 15, name: 'Augmentin', dosage: '1g/125mg', forms: ['comprimé'], class: 'antibiotique', interactions: [] },
    { id: 16, name: 'Azithromycine', dosage: '250mg', forms: ['comprimé'], class: 'antibiotique', interactions: [] },
    { id: 17, name: 'Azithromycine', dosage: '500mg', forms: ['comprimé'], class: 'antibiotique', interactions: [] },
    { id: 18, name: 'Clarithromycine', dosage: '250mg', forms: ['comprimé'], class: 'antibiotique', interactions: [] },
    { id: 19, name: 'Clarithromycine', dosage: '500mg', forms: ['comprimé'], class: 'antibiotique', interactions: [] },
    { id: 20, name: 'Doxycycline', dosage: '100mg', forms: ['comprimé'], class: 'antibiotique', interactions: [] },
    
    // Antihypertenseurs
    { id: 21, name: 'Ramipril', dosage: '2.5mg', forms: ['comprimé'], class: 'IEC', interactions: ['Diurétiques', 'AINS'] },
    { id: 22, name: 'Ramipril', dosage: '5mg', forms: ['comprimé'], class: 'IEC', interactions: ['Diurétiques', 'AINS'] },
    { id: 23, name: 'Ramipril', dosage: '10mg', forms: ['comprimé'], class: 'IEC', interactions: ['Diurétiques', 'AINS'] },
    { id: 24, name: 'Lisinopril', dosage: '5mg', forms: ['comprimé'], class: 'IEC', interactions: ['Diurétiques', 'AINS'] },
    { id: 25, name: 'Lisinopril', dosage: '10mg', forms: ['comprimé'], class: 'IEC', interactions: ['Diurétiques', 'AINS'] },
    { id: 26, name: 'Amlodipine', dosage: '5mg', forms: ['comprimé'], class: 'inhibiteur calcique', interactions: [] },
    { id: 27, name: 'Amlodipine', dosage: '10mg', forms: ['comprimé'], class: 'inhibiteur calcique', interactions: [] },
    
    // Antidiabétiques
    { id: 28, name: 'Metformine', dosage: '500mg', forms: ['comprimé'], class: 'antidiabétique', interactions: [] },
    { id: 29, name: 'Metformine', dosage: '850mg', forms: ['comprimé'], class: 'antidiabétique', interactions: [] },
    { id: 30, name: 'Metformine', dosage: '1000mg', forms: ['comprimé'], class: 'antidiabétique', interactions: [] },
    
    // Antihistaminiques
    { id: 31, name: 'Cetirizine', dosage: '10mg', forms: ['comprimé'], class: 'antihistaminique', interactions: [] },
    { id: 32, name: 'Loratadine', dosage: '10mg', forms: ['comprimé'], class: 'antihistaminique', interactions: [] },
    { id: 33, name: 'Desloratadine', dosage: '5mg', forms: ['comprimé'], class: 'antihistaminique', interactions: [] },
    
    // Gastro-entérologie
    { id: 34, name: 'Oméprazole', dosage: '20mg', forms: ['gélule'], class: 'IPP', interactions: [] },
    { id: 35, name: 'Oméprazole', dosage: '40mg', forms: ['gélule'], class: 'IPP', interactions: [] },
    { id: 36, name: 'Pantoprazole', dosage: '20mg', forms: ['comprimé'], class: 'IPP', interactions: [] },
    { id: 37, name: 'Pantoprazole', dosage: '40mg', forms: ['comprimé'], class: 'IPP', interactions: [] },
    { id: 38, name: 'Spasfon', dosage: '80mg', forms: ['comprimé', 'suppositoire'], class: 'antispasmodique', interactions: [] },
    
    // Cardiologie
    { id: 39, name: 'Kardegic', dosage: '75mg', forms: ['sachet'], class: 'antiagrégant', interactions: ['AINS', 'Anticoagulants'] },
    { id: 40, name: 'Kardegic', dosage: '160mg', forms: ['sachet'], class: 'antiagrégant', interactions: ['AINS', 'Anticoagulants'] },
    { id: 41, name: 'Plavix', dosage: '75mg', forms: ['comprimé'], class: 'antiagrégant', interactions: ['AINS', 'IPP'] },
    { id: 42, name: 'Previscan', dosage: '20mg', forms: ['comprimé'], class: 'anticoagulant', interactions: ['AINS', 'Aspirine'] },
    
    // Psychotropes
    { id: 43, name: 'Paroxétine', dosage: '20mg', forms: ['comprimé'], class: 'antidépresseur', interactions: [] },
    { id: 44, name: 'Sertraline', dosage: '50mg', forms: ['comprimé'], class: 'antidépresseur', interactions: [] },
    { id: 45, name: 'Xanax', dosage: '0.25mg', forms: ['comprimé'], class: 'anxiolytique', interactions: ['Alcool'] },
    { id: 46, name: 'Xanax', dosage: '0.50mg', forms: ['comprimé'], class: 'anxiolytique', interactions: ['Alcool'] },
    
    // Autres
    { id: 47, name: 'Magnésium', dosage: '100mg', forms: ['comprimé'], class: 'complément', interactions: [] },
    { id: 48, name: 'Vitamine D', dosage: '1000UI', forms: ['comprimé'], class: 'vitamine', interactions: [] },
    { id: 49, name: 'Vitamine C', dosage: '500mg', forms: ['comprimé'], class: 'vitamine', interactions: [] },
    { id: 50, name: 'Fer', dosage: '80mg', forms: ['comprimé'], class: 'complément', interactions: [] },
  ];

  // Templates de prescriptions par catégories pharmacie - VERSION CORRIGÉE
  // DOSAGE = uniquement le nombre, unité séparée
  const PRESCRIPTION_TEMPLATES = [
    // Fièvre & Douleur
    {
      id: 'fievre_adulte',
      category: 'Fièvre & Douleur',
      icon: '🌡️',
      name: 'Fièvre adulte',
      diagnosis: 'Syndrome fébrile',
      medications: [
        { 
          name: 'Paracétamol', 
          dosage: '1000',
          dosageUnit: 'mg',
          frequency: '3 fois par jour', 
          duration: '3',
          durationUnit: 'jours',
          instructions: 'Si fièvre > 38.5°C, max 3g/jour' 
        }
      ]
    },
    {
      id: 'fievre_enfant',
      category: 'Fièvre & Douleur',
      icon: '👶',
      name: 'Fièvre enfant (>15kg)',
      diagnosis: 'Syndrome fébrile',
      medications: [
        { 
          name: 'Paracétamol', 
          dosage: '15',
          dosageUnit: 'mg/kg',
          frequency: '4 fois par jour', 
          duration: '3',
          durationUnit: 'jours',
          instructions: 'Respecter 6h entre les prises' 
        }
      ]
    },
    {
      id: 'douleur_dentaire',
      category: 'Fièvre & Douleur',
      icon: '🦷',
      name: 'Douleur dentaire',
      diagnosis: 'Douleur dentaire aiguë',
      medications: [
        { 
          name: 'Ibuprofène', 
          dosage: '400',
          dosageUnit: 'mg',
          frequency: '3 fois par jour', 
          duration: '3',
          durationUnit: 'jours',
          instructions: 'À prendre pendant les repas' 
        },
        { 
          name: 'Paracétamol', 
          dosage: '1000',
          dosageUnit: 'mg',
          frequency: 'Si besoin', 
          duration: '3',
          durationUnit: 'jours',
          instructions: 'En alternance avec l\'ibuprofène' 
        }
      ]
    },
    {
      id: 'migraine',
      category: 'Fièvre & Douleur',
      icon: '🤕',
      name: 'Migraine',
      diagnosis: 'Crise migraineuse',
      medications: [
        { 
          name: 'Ibuprofène', 
          dosage: '400',
          dosageUnit: 'mg',
          frequency: 'À la demande', 
          duration: '3',
          durationUnit: 'jours',
          instructions: 'Max 1200mg/jour' 
        }
      ]
    },
    {
      id: 'douleur_lombaire',
      category: 'Fièvre & Douleur',
      icon: '🦴',
      name: 'Lombalgie',
      diagnosis: 'Lombalgie aiguë',
      medications: [
        { 
          name: 'Ibuprofène', 
          dosage: '400',
          dosageUnit: 'mg',
          frequency: '3 fois par jour', 
          duration: '5',
          durationUnit: 'jours',
          instructions: 'À prendre pendant les repas' 
        },
        { 
          name: 'Paracétamol', 
          dosage: '1000',
          dosageUnit: 'mg',
          frequency: '3 fois par jour', 
          duration: '5',
          durationUnit: 'jours',
          instructions: 'Max 3g/jour' 
        }
      ]
    },
    
    // Grippe & Rhume
    {
      id: 'rhume',
      category: 'Grippe & Rhume',
      icon: '🤧',
      name: 'Rhume',
      diagnosis: 'Rhinite aiguë',
      medications: [
        { 
          name: 'Paracétamol', 
          dosage: '1000',
          dosageUnit: 'mg',
          frequency: 'Si besoin', 
          duration: '3',
          durationUnit: 'jours',
          instructions: 'Si fièvre ou courbatures' 
        },
        { 
          name: 'Spray nasal', 
          dosage: '',
          dosageUnit: '',
          frequency: '2 fois par jour', 
          duration: '5',
          durationUnit: 'jours',
          instructions: 'Décongestionnant nasal' 
        }
      ]
    },
    {
      id: 'grippe',
      category: 'Grippe & Rhume',
      icon: '🦠',
      name: 'Grippe',
      diagnosis: 'Syndrome grippal',
      medications: [
        { 
          name: 'Paracétamol', 
          dosage: '1000',
          dosageUnit: 'mg',
          frequency: '3 fois par jour', 
          duration: '5',
          durationUnit: 'jours',
          instructions: 'Max 3g/jour' 
        },
        { 
          name: 'Carbocistéine', 
          dosage: '500',
          dosageUnit: 'mg',
          frequency: '3 fois par jour', 
          duration: '5',
          durationUnit: 'jours',
          instructions: 'Si toux grasse' 
        }
      ]
    },
    {
      id: 'angine_virale',
      category: 'Grippe & Rhume',
      icon: '🦠',
      name: 'Angine virale',
      diagnosis: 'Angine virale',
      medications: [
        { 
          name: 'Paracétamol', 
          dosage: '1000',
          dosageUnit: 'mg',
          frequency: '3 fois par jour', 
          duration: '3',
          durationUnit: 'jours',
          instructions: 'Si fièvre > 38.5°C' 
        },
        { 
          name: 'Ibuprofène', 
          dosage: '400',
          dosageUnit: 'mg',
          frequency: '3 fois par jour', 
          duration: '3',
          durationUnit: 'jours',
          instructions: 'À prendre pendant les repas' 
        }
      ]
    },
    {
      id: 'bronchite',
      category: 'Grippe & Rhume',
      icon: '🫁',
      name: 'Bronchite',
      diagnosis: 'Bronchite aiguë',
      medications: [
        { 
          name: 'Amoxicilline', 
          dosage: '500',
          dosageUnit: 'mg',
          frequency: '3 fois par jour', 
          duration: '7',
          durationUnit: 'jours',
          instructions: 'À prendre à heure fixe' 
        },
        { 
          name: 'Paracétamol', 
          dosage: '1000',
          dosageUnit: 'mg',
          frequency: 'Si besoin', 
          duration: '3',
          durationUnit: 'jours',
          instructions: 'Max 3g/jour' 
        }
      ]
    },
    
    // Antibiotiques
    {
      id: 'angine_bactérienne',
      category: 'Antibiotiques',
      icon: '💊',
      name: 'Angine bactérienne',
      diagnosis: 'Angine à streptocoque',
      medications: [
        { 
          name: 'Amoxicilline', 
          dosage: '500',
          dosageUnit: 'mg',
          frequency: '2 fois par jour', 
          duration: '7',
          durationUnit: 'jours',
          instructions: 'À prendre à heure fixe' 
        }
      ]
    },
    {
      id: 'infection_urinaire',
      category: 'Antibiotiques',
      icon: '🧫',
      name: 'Infection urinaire',
      diagnosis: 'Infection urinaire basse',
      medications: [
        { 
          name: 'Monuril', 
          dosage: '3',
          dosageUnit: 'g',
          frequency: '1 prise unique', 
          duration: '1',
          durationUnit: 'jour',
          instructions: 'À prendre le soir au coucher' 
        }
      ]
    },
    {
      id: 'sinusite',
      category: 'Antibiotiques',
      icon: '👃',
      name: 'Sinusite',
      diagnosis: 'Sinusite aiguë',
      medications: [
        { 
          name: 'Amoxicilline', 
          dosage: '500',
          dosageUnit: 'mg',
          frequency: '3 fois par jour', 
          duration: '7',
          durationUnit: 'jours',
          instructions: 'À prendre à heure fixe' 
        }
      ]
    },
    {
      id: 'otite',
      category: 'Antibiotiques',
      icon: '👂',
      name: 'Otite',
      diagnosis: 'Otite moyenne aiguë',
      medications: [
        { 
          name: 'Amoxicilline', 
          dosage: '500',
          dosageUnit: 'mg',
          frequency: '3 fois par jour', 
          duration: '7',
          durationUnit: 'jours',
          instructions: 'À prendre à heure fixe' 
        }
      ]
    },
    
    // Digestion
    {
      id: 'reflux',
      category: 'Digestion',
      icon: '🔥',
      name: 'Reflux',
      diagnosis: 'Reflux gastro-œsophagien',
      medications: [
        { 
          name: 'Oméprazole', 
          dosage: '20',
          dosageUnit: 'mg',
          frequency: '1 fois par jour', 
          duration: '28',
          durationUnit: 'jours',
          instructions: 'À prendre le matin à jeun' 
        }
      ]
    },
    {
      id: 'douleur_estomac',
      category: 'Digestion',
      icon: '🤢',
      name: 'Gastrite',
      diagnosis: 'Gastrite',
      medications: [
        { 
          name: 'Oméprazole', 
          dosage: '20',
          dosageUnit: 'mg',
          frequency: '1 fois par jour', 
          duration: '14',
          durationUnit: 'jours',
          instructions: 'À prendre le matin' 
        }
      ]
    },
    {
      id: 'diarrhee',
      category: 'Digestion',
      icon: '💩',
      name: 'Diarrhée',
      diagnosis: 'Gastro-entérite',
      medications: [
        { 
          name: 'Tiorfan', 
          dosage: '100',
          dosageUnit: 'mg',
          frequency: '3 fois par jour', 
          duration: '3',
          durationUnit: 'jours',
          instructions: 'À prendre avant les repas' 
        },
        { 
          name: 'Smecta', 
          dosage: '1',
          dosageUnit: 'sachet',
          frequency: '3 fois par jour', 
          duration: '3',
          durationUnit: 'jours',
          instructions: 'À diluer dans un verre d\'eau' 
        }
      ]
    },
    {
      id: 'constipation',
      category: 'Digestion',
      icon: '💪',
      name: 'Constipation',
      diagnosis: 'Constipation',
      medications: [
        { 
          name: 'Forlax', 
          dosage: '1',
          dosageUnit: 'sachet',
          frequency: '1 fois par jour', 
          duration: '7',
          durationUnit: 'jours',
          instructions: 'À prendre le matin' 
        }
      ]
    },
    {
      id: 'spasmes',
      category: 'Digestion',
      icon: '🌀',
      name: 'Spasmes',
      diagnosis: 'Colopathie fonctionnelle',
      medications: [
        { 
          name: 'Spasfon', 
          dosage: '80',
          dosageUnit: 'mg',
          frequency: '3 fois par jour', 
          duration: '5',
          durationUnit: 'jours',
          instructions: 'À prendre au moment des douleurs' 
        }
      ]
    },
    
    // Allergies
    {
      id: 'allergie_saisonniere',
      category: 'Allergies',
      icon: '🌸',
      name: 'Allergie saisonnière',
      diagnosis: 'Rhinite allergique',
      medications: [
        { 
          name: 'Cetirizine', 
          dosage: '10',
          dosageUnit: 'mg',
          frequency: '1 fois par jour', 
          duration: '15',
          durationUnit: 'jours',
          instructions: 'À prendre le soir' 
        }
      ]
    },
    {
      id: 'urticaire',
      category: 'Allergies',
      icon: '🟥',
      name: 'Urticaire',
      diagnosis: 'Urticaire aiguë',
      medications: [
        { 
          name: 'Cetirizine', 
          dosage: '10',
          dosageUnit: 'mg',
          frequency: '2 fois par jour', 
          duration: '7',
          durationUnit: 'jours',
          instructions: 'Jusqu\'à disparition des symptômes' 
        }
      ]
    },
    {
      id: 'conjonctivite_allergique',
      category: 'Allergies',
      icon: '👁️',
      name: 'Conjonctivite',
      diagnosis: 'Conjonctivite allergique',
      medications: [
        { 
          name: 'Collyre antihistaminique', 
          dosage: '1',
          dosageUnit: 'goutte',
          frequency: '2 fois par jour', 
          duration: '7',
          durationUnit: 'jours',
          instructions: 'Instiller dans chaque œil' 
        }
      ]
    },
    
    // Cardio & Diabète
    {
      id: 'hypertension',
      category: 'Cardio & Diabète',
      icon: '❤️',
      name: 'HTA - Initiation',
      diagnosis: 'Hypertension artérielle',
      medications: [
        { 
          name: 'Ramipril', 
          dosage: '2.5',
          dosageUnit: 'mg',
          frequency: '1 fois par jour', 
          duration: '30',
          durationUnit: 'jours',
          instructions: 'À prendre le matin à jeun' 
        }
      ]
    },
    {
      id: 'diabete_type2',
      category: 'Cardio & Diabète',
      icon: '💉',
      name: 'Diabète type 2',
      diagnosis: 'Diabète de type 2',
      medications: [
        { 
          name: 'Metformine', 
          dosage: '500',
          dosageUnit: 'mg',
          frequency: '3 fois par jour', 
          duration: '90',
          durationUnit: 'jours',
          instructions: 'À prendre pendant les repas' 
        }
      ]
    },
    {
      id: 'cholesterol',
      category: 'Cardio & Diabète',
      icon: '🧴',
      name: 'Cholestérol',
      diagnosis: 'Hypercholestérolémie',
      medications: [
        { 
          name: 'Atorvastatine', 
          dosage: '10',
          dosageUnit: 'mg',
          frequency: '1 fois par jour', 
          duration: '90',
          durationUnit: 'jours',
          instructions: 'À prendre le soir' 
        }
      ]
    },
    
    // Dermatologie
    {
      id: 'eczema',
      category: 'Dermatologie',
      icon: '🖐️',
      name: 'Eczéma',
      diagnosis: 'Dermatite atopique',
      medications: [
        { 
          name: 'Dermocorticoïde', 
          dosage: '',
          dosageUnit: '',
          frequency: '1 fois par jour', 
          duration: '7',
          durationUnit: 'jours',
          instructions: 'Application en couche mince' 
        }
      ]
    },
    {
      id: 'acne',
      category: 'Dermatologie',
      icon: '🔴',
      name: 'Acné',
      diagnosis: 'Acné inflammatoire',
      medications: [
        { 
          name: 'Peroxyde de benzoyle', 
          dosage: '5',
          dosageUnit: '%',
          frequency: '1 fois par jour', 
          duration: '30',
          durationUnit: 'jours',
          instructions: 'Application locale le soir' 
        }
      ]
    },
    {
      id: 'mycose',
      category: 'Dermatologie',
      icon: '🍄',
      name: 'Mycose',
      diagnosis: 'Dermatophytose',
      medications: [
        { 
          name: 'Lamisil', 
          dosage: '1',
          dosageUnit: '%',
          frequency: '1 fois par jour', 
          duration: '14',
          durationUnit: 'jours',
          instructions: 'Application sur les lésions' 
        }
      ]
    }
  ];

  // Suggestions de fréquences
  const FREQUENCY_SUGGESTIONS = [
    '1 fois par jour',
    '2 fois par jour',
    '3 fois par jour',
    '4 fois par jour',
    'Matin et soir',
    'Au coucher',
    'À jeun',
    'Toutes les 4h',
    'Toutes les 6h',
    'Toutes les 8h',
    'Toutes les 12h',
    'Si besoin',
    '1 prise unique'
  ];

  // Unités de dosage
  const DOSAGE_UNITS = ['mg', 'g', 'ml', 'UI', '%', 'mcg', 'mg/kg', 'sachet', 'goutte'];

  // ===== ÉTATS PRINCIPAUX =====
  const [prescriptions, setPrescriptions] = useState([]);
  const [filteredPrescriptions, setFilteredPrescriptions] = useState([]);
  const [patients, setPatients] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [message, setMessage] = useState({ text: '', type: '' });
  const [darkMode, setDarkMode] = useState(false);

  // ===== ÉTATS POUR LA CRÉATION =====
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [isCreatingPrescription, setIsCreatingPrescription] = useState(false);
  const [newPrescription, setNewPrescription] = useState({
    patientId: '',
    medications: [{
      name: '',
      dosage: '',
      dosageUnit: 'mg',
      frequency: '',
      duration: '',
      durationUnit: 'jours',
      instructions: ''
    }],
    instructions: '',
    diagnosis: '',
    template: null
  });

  // ===== ÉTATS POUR LES SUGGESTIONS =====
  const [medicationSearch, setMedicationSearch] = useState({});
  const [medicationSuggestions, setMedicationSuggestions] = useState({});
  const [showSuggestions, setShowSuggestions] = useState({});
  const [recentMedications, setRecentMedications] = useState([]);
  const [favoriteMedications, setFavoriteMedications] = useState([]);

  // ===== ÉTATS POUR L'HISTORIQUE =====
  const [patientHistory, setPatientHistory] = useState([]);
  const [showPatientHistory, setShowPatientHistory] = useState(false);

  // ===== ÉTATS POUR LES INTERACTIONS =====
  const [drugInteractions, setDrugInteractions] = useState([]);
  const [showInteractions, setShowInteractions] = useState(false);

  // ===== ÉTATS POUR LA SAUVEGARDE SILENCIEUSE =====
  const [autoSaveTimer, setAutoSaveTimer] = useState(null);
  const [lastSaved, setLastSaved] = useState(null);
  const [showSavedIndicator, setShowSavedIndicator] = useState(false);
  const [draftId, setDraftId] = useState(null);

  // ===== ÉTATS POUR LA DÉTECTION DE DOUBLONS =====
  const [showDuplicateModal, setShowDuplicateModal] = useState(false);
  const [duplicateData, setDuplicateData] = useState(null);
  const [pendingPrescriptionData, setPendingPrescriptionData] = useState(null);
  const [isCheckingDuplicates, setIsCheckingDuplicates] = useState(false);

  // ===== ÉTATS POUR LA MODIFICATION =====
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingPrescription, setEditingPrescription] = useState(null);

  // ===== ÉTATS POUR LA VISUALISATION =====
  const [selectedPrescription, setSelectedPrescription] = useState(null);
  const [showPrescriptionView, setShowPrescriptionView] = useState(false);

  // ===== ÉTATS FILTRES =====
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedPatient, setSelectedPatient] = useState('all');
  const [sortOrder, setSortOrder] = useState('newest');

  // ===== ÉTATS STATISTIQUES =====
  const [stats, setStats] = useState({
    total: 0,
    draft: 0,
    issued: 0,
    cancelled: 0,
    thisMonth: 0,
    thisWeek: 0,
    today: 0,
    mostPrescribed: []
  });

  // ===== REFS =====
  const isMountedRef = useRef(true);
  const modalRef = useRef(null);
  const searchInputRef = useRef({});

  // ===== DÉTECTION MODE SOMBRE =====
  useEffect(() => {
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    setDarkMode(prefersDark);
  }, []);

  // ===== CLEANUP ON UNMOUNT =====
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (autoSaveTimer) clearInterval(autoSaveTimer);
    };
  }, []);

  // ===== AUTO-HIDE MESSAGES =====
  useEffect(() => {
    if (message.text) {
      const timer = setTimeout(() => {
        if (isMountedRef.current) setMessage({ text: '', type: '' });
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [message]);

  // ===== INITIAL LOAD =====
  useEffect(() => {
    const loadData = async () => {
      setIsLoading(true);
      await Promise.all([
        fetchPrescriptions(),
        fetchPatients(),
        loadRecentMedications()
      ]);
      setIsLoading(false);
    };
    loadData();
  }, []);

  // ===== PRÉ-SÉLECTION PATIENT via props (depuis "Mes patients" → "Prescrire") =====
  // Quand initialPatientId change (nouveau patient sélectionné depuis le dashboard),
  // on ouvre automatiquement le modal de création avec ce patient pré-sélectionné
  useEffect(() => {
    if (!initialPatientId) return;
    // Mettre à jour le patientId dans le formulaire
    setNewPrescription(prev => ({ ...prev, patientId: initialPatientId }));
    // Ouvrir le modal de création directement
    setShowCreateModal(true);
  }, [initialPatientId]);

  // ===== APPLY FILTERS =====
  useEffect(() => {
    applyFiltersAndSort();
  }, [prescriptions, searchTerm, statusFilter, selectedPatient, sortOrder]);

  // ===== AUTO-SAVE SILENCIEUX =====
  useEffect(() => {
    if (showCreateModal && newPrescription.patientId) {
      // Sauvegarde automatique toutes les 30 secondes
      const timer = setInterval(() => {
        saveDraftSilently();
      }, 30000);
      
      setAutoSaveTimer(timer);
      
      // Restaurer le dernier brouillon à l'ouverture
      restoreLastDraft();
      
      return () => clearInterval(timer);
    }
  }, [showCreateModal, newPrescription.patientId]);

  // ===== CHECK INTERACTIONS =====
  useEffect(() => {
    if (newPrescription.medications.length > 1) {
      checkDrugInteractions();
    } else {
      setDrugInteractions([]);
      setShowInteractions(false);
    }
  }, [newPrescription.medications]);

  // ===== LOAD PATIENT HISTORY =====
  useEffect(() => {
    if (newPrescription.patientId) {
      loadPatientHistory(newPrescription.patientId);
    }
  }, [newPrescription.patientId]);

  // ===== FONCTIONS DE SAUVEGARDE SILENCIEUSE =====
  const saveDraftSilently = async () => {
    if (!newPrescription.patientId) return;
    
    try {
      const draftData = {
        ...newPrescription,
        savedAt: new Date().toISOString(),
        draftId: draftId || 'new'
      };
      
      localStorage.setItem('prescription_current_draft', JSON.stringify(draftData));
      setLastSaved(new Date());
      setShowSavedIndicator(true);
      
      // L'indicateur disparaît après 2 secondes
      setTimeout(() => setShowSavedIndicator(false), 2000);
      
      if (!draftId) {
        setDraftId(Date.now().toString());
      }
    } catch (error) {
      console.error('Erreur sauvegarde brouillon:', error);
    }
  };

  const restoreLastDraft = () => {
    try {
      const draft = localStorage.getItem('prescription_current_draft');
      if (draft) {
        const parsedDraft = JSON.parse(draft);
        // Ne restaurer que si c'est un brouillon récent (< 24h)
        const isRecent = (new Date() - new Date(parsedDraft.savedAt)) < 24 * 60 * 60 * 1000;
        if (isRecent) {
          // ✅ FIX : on ne restaure QUE les médicaments, diagnostic et instructions
          // On ne touche JAMAIS au patientId — le médecin choisit lui-même son patient
          setNewPrescription(prev => ({
            ...prev,
            diagnosis:    parsedDraft.diagnosis    || prev.diagnosis,
            instructions: parsedDraft.instructions || prev.instructions,
            medications:  parsedDraft.medications?.length
              ? parsedDraft.medications
              : prev.medications,
            // patientId intentionnellement EXCLU
          }));
          setDraftId(parsedDraft.draftId);
        }
      }
    } catch (error) {
      console.error('Erreur restauration brouillon:', error);
    }
  };

  // ===== FETCH FUNCTIONS =====
  const fetchPrescriptions = useCallback(async (silent = false) => {
    try {
      if (!silent) setIsLoading(true);
      const token = localStorage.getItem('token');

      const res = await axios.get(`${API_BASE_URL}/prescriptions/doctor`, {
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      let data = [];
      if (res.data?.success && Array.isArray(res.data.data)) {
        data = res.data.data;
      } else if (Array.isArray(res.data)) {
        data = res.data;
      } else if (Array.isArray(res.data?.prescriptions)) {
        data = res.data.prescriptions;
      }

      if (isMountedRef.current) {
        setPrescriptions(data);
        calculateStats(data);
      }
    } catch (error) {
      console.error('❌ Erreur récupération ordonnances:', error);
      if (isMountedRef.current && !silent) {
        showMessage(
          error.response?.data?.message || 'Erreur lors du chargement des ordonnances',
          'error'
        );
      }
    } finally {
      if (isMountedRef.current) setIsLoading(false);
    }
  }, [API_BASE_URL]);

  const fetchPatients = useCallback(async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await axios.get(`${API_BASE_URL}/appointments/patients`, {
        headers: { Authorization: `Bearer ${token}` }
      });

      let responseData = [];
      if (res.data?.success && Array.isArray(res.data.data)) {
        responseData = res.data.data;
      } else if (Array.isArray(res.data)) {
        responseData = res.data;
      }

      let patientsList = [];
      if (Array.isArray(responseData)) {
        patientsList = responseData.map(item => item.patient || item);
      }

      const filteredPatients = patientsList.filter(patient =>
        patient && patient._id && patient.firstname && patient.lastname
      );

      if (isMountedRef.current) {
        setPatients(filteredPatients);
      }
    } catch (error) {
      console.error('❌ Erreur récupération patients:', error);
    }
  }, [API_BASE_URL]);

  const loadRecentMedications = useCallback(async () => {
    try {
      const saved = localStorage.getItem('recentMedications');
      if (saved) {
        setRecentMedications(JSON.parse(saved));
      }
      
      const favorites = localStorage.getItem('favoriteMedications');
      if (favorites) {
        setFavoriteMedications(JSON.parse(favorites));
      }
    } catch (error) {
      console.error('Erreur chargement médicaments récents:', error);
    }
  }, []);

  const loadPatientHistory = useCallback(async (patientId) => {
    try {
      const token = localStorage.getItem('token');
      const res = await axios.get(`${API_BASE_URL}/prescriptions/patient/${patientId}/history`, {
        headers: { Authorization: `Bearer ${token}` }
      });

      if (res.data && isMountedRef.current) {
        setPatientHistory(res.data);
      }
    } catch (error) {
      console.error('Erreur chargement historique patient:', error);
    }
  }, [API_BASE_URL]);

  // ===== STATS CALCULATION =====
  const calculateStats = useCallback((data) => {
    const now = new Date();
    const firstDayOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const firstDayOfWeek = new Date(now.setDate(now.getDate() - now.getDay()));
    const today = new Date().setHours(0, 0, 0, 0);

    const draft = data.filter(p => p.status === 'draft').length;
    const issued = data.filter(p => p.status === 'issued').length;
    const cancelled = data.filter(p => p.status === 'cancelled').length;
    const thisMonth = data.filter(p => new Date(p.createdAt) >= firstDayOfMonth).length;
    const thisWeek = data.filter(p => new Date(p.createdAt) >= firstDayOfWeek).length;
    const todayCount = data.filter(p => new Date(p.createdAt).setHours(0,0,0,0) === today).length;

    // Médicaments les plus prescrits
    const medCount = {};
    data.forEach(p => {
      p.medications?.forEach(m => {
        medCount[m.name] = (medCount[m.name] || 0) + 1;
      });
    });
    const mostPrescribed = Object.entries(medCount)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([name, count]) => ({ name, count }));

    setStats({
      total: data.length,
      draft,
      issued,
      cancelled,
      thisMonth,
      thisWeek,
      today: todayCount,
      mostPrescribed
    });
  }, []);

  // ===== FILTERS =====
  const applyFiltersAndSort = useCallback(() => {
    let filtered = [...prescriptions];

    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      filtered = filtered.filter(p =>
        p.patient?.firstname?.toLowerCase().includes(term) ||
        p.patient?.lastname?.toLowerCase().includes(term) ||
        p.diagnosis?.toLowerCase().includes(term) ||
        p.prescriptionNumber?.toLowerCase().includes(term) ||
        p.medications?.some(m => m.name.toLowerCase().includes(term))
      );
    }

    if (selectedPatient !== 'all') {
      filtered = filtered.filter(p => p.patient?._id === selectedPatient);
    }

    if (statusFilter !== 'all') {
      filtered = filtered.filter(p => p.status === statusFilter);
    }

    filtered.sort((a, b) => {
      const dateA = new Date(a.issuedAt || a.createdAt);
      const dateB = new Date(b.issuedAt || b.createdAt);
      return sortOrder === 'newest' ? dateB - dateA : dateA - dateB;
    });

    setFilteredPrescriptions(filtered);
  }, [prescriptions, searchTerm, statusFilter, selectedPatient, sortOrder]);

  // ===== SMART MEDICATION SEARCH =====
  const searchMedications = (query, index) => {
    if (!query || query.length < 2) {
      setMedicationSuggestions(prev => ({ ...prev, [index]: [] }));
      return;
    }

    const results = MEDICAMENTS_DB.filter(med =>
      med.name.toLowerCase().includes(query.toLowerCase()) ||
      med.class?.toLowerCase().includes(query.toLowerCase())
    ).slice(0, 8);

    setMedicationSuggestions(prev => ({ ...prev, [index]: results }));
  };

  const selectMedication = (index, med) => {
    const updated = { ...newPrescription };
    updated.medications[index].name = med.name;
    // Extraire le nombre et l'unité si possible
    const dosageMatch = med.dosage.match(/^([0-9.]+)([a-zA-Z%\/]+)?$/);
    if (dosageMatch) {
      updated.medications[index].dosage = dosageMatch[1];
      updated.medications[index].dosageUnit = dosageMatch[2] || 'mg';
    } else {
      updated.medications[index].dosage = med.dosage;
    }
    setNewPrescription(updated);
    setShowSuggestions(prev => ({ ...prev, [index]: false }));
    
    // Sauvegarder dans les récents
    const recent = [...recentMedications];
    if (!recent.some(m => m.name === med.name && m.dosage === med.dosage)) {
      recent.unshift({ name: med.name, dosage: med.dosage, class: med.class });
      if (recent.length > 10) recent.pop();
      setRecentMedications(recent);
      localStorage.setItem('recentMedications', JSON.stringify(recent));
    }
  };

  // ===== TEMPLATE HANDLER CORRIGÉ =====
  const loadTemplate = (templateId) => {
    const template = PRESCRIPTION_TEMPLATES.find(t => t.id === templateId);
    if (template) {
      setNewPrescription(prev => ({
        ...prev,
        diagnosis: template.diagnosis,
        medications: template.medications.map(m => ({
          name: m.name,
          dosage: m.dosage,                    // ← Maintenant c'est juste le nombre
          dosageUnit: m.dosageUnit || 'mg',    // ← Unité séparée
          frequency: m.frequency,
          duration: m.duration,
          durationUnit: m.durationUnit || 'jours',
          instructions: m.instructions || ''
        }))
      }));
      showMessage(`✅ Template "${template.name}" chargé`, 'success');
    }
  };

  // ===== DRUG INTERACTIONS CHECK =====
  const checkDrugInteractions = () => {
    const medications = newPrescription.medications.filter(m => m.name);
    const interactions = [];
    
    for (let i = 0; i < medications.length; i++) {
      for (let j = i + 1; j < medications.length; j++) {
        const med1 = medications[i];
        const med2 = medications[j];
        
        const med1Data = MEDICAMENTS_DB.find(m => m.name === med1.name);
        const med2Data = MEDICAMENTS_DB.find(m => m.name === med2.name);
        
        if (med1Data?.interactions?.some(int => med2.name.includes(int) || med2.class?.includes(int))) {
          interactions.push({
            med1: med1.name,
            med2: med2.name,
            severity: 'moderate',
            description: `Interaction possible entre ${med1.name} et ${med2.name}`
          });
        }
      }
    }
    
    setDrugInteractions(interactions);
    setShowInteractions(interactions.length > 0);
  };

  // ===== PRESCRIPTION LOGIC =====
  const checkForDuplicates = async (prescriptionData) => {
    try {
      setIsCheckingDuplicates(true);
      const token = localStorage.getItem('token');

      const validMedications = prescriptionData.medications.filter(med =>
        med.name && med.dosage && med.frequency && med.duration
      );

      if (validMedications.length === 0) {
        throw new Error('Aucun médicament valide à vérifier');
      }

      const res = await axios.post(
        `${API_BASE_URL}/prescriptions/check-duplicates`,
        {
          patientId: prescriptionData.patientId,
          medications: validMedications
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        }
      );

      let responseData = res.data;
      if (res.data && res.data.success) {
        responseData = res.data.data || res.data;
      }

      return responseData;
    } catch (error) {
      console.error('❌ Erreur vérification doublons:', error);
      throw error;
    } finally {
      setIsCheckingDuplicates(false);
    }
  };

  const createPrescriptionFinal = async (prescriptionData, autoCloseDuplicates = true) => {
    try {
      setIsCreatingPrescription(true);
      const token = localStorage.getItem('token');

      const validMedications = prescriptionData.medications.filter(med =>
        med.name && med.dosage && med.frequency && med.duration
      );

      const payload = {
        patientId: prescriptionData.patientId,
        medications: validMedications.map(m => ({
          name: m.name,
          dosage: `${m.dosage}${m.dosageUnit || ''}`,  // ← On combine ici
          frequency: m.frequency,
          duration: `${m.duration} ${m.durationUnit || 'jours'}`,
          instructions: m.instructions
        })),
        instructions: prescriptionData.instructions,
        diagnosis: prescriptionData.diagnosis,
        autoCloseDuplicates
      };

      const res = await axios.post(
        `${API_BASE_URL}/prescriptions/create`,
        payload,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        }
      );

      let responseData = res.data;
      if (res.data && res.data.success) {
        responseData = res.data.data || res.data;
      }

      const { treatmentsCreated, duplicatesHandled } = responseData;
      let successMsg = '✅ Ordonnance créée avec succès !';

      if (duplicatesHandled && duplicatesHandled.count > 0) {
        const count = duplicatesHandled.count;
        successMsg += ` (${count} ancien${count > 1 ? 's' : ''} traitement${count > 1 ? 's' : ''} clôturé${count > 1 ? 's' : ''})`;
      }

      if (treatmentsCreated) {
        successMsg += ` • ${treatmentsCreated} nouveau${treatmentsCreated > 1 ? 'x' : ''} traitement${treatmentsCreated > 1 ? 's' : ''} actif${treatmentsCreated > 1 ? 's' : ''}`;
      }

      showMessage(successMsg, 'success');
      setShowCreateModal(false);
      setShowDuplicateModal(false);

      // Nettoyer le brouillon
      localStorage.removeItem('prescription_current_draft');
      setDraftId(null);

      setNewPrescription({
        patientId: '',
        medications: [{
          name: '',
          dosage: '',
          dosageUnit: 'mg',
          frequency: '',
          duration: '',
          durationUnit: 'jours',
          instructions: ''
        }],
        instructions: '',
        diagnosis: '',
        template: null
      });

      setTimeout(() => fetchPrescriptions(), 800);

    } catch (error) {
      console.error('❌ Erreur création ordonnance:', error);
      if (error.response?.status === 409) {
        showMessage('⚠️ Des traitements actifs existent. Veuillez les vérifier.', 'error');
      } else {
        const errorMsg = error.response?.data?.msg || error.message || 'Erreur serveur';
        showMessage(`❌ Erreur lors de la création: ${errorMsg}`, 'error');
      }
    } finally {
      setIsCreatingPrescription(false);
    }
  };

  const handleCreatePrescription = async (e) => {
    e.preventDefault();
    const currentPrescription = { ...newPrescription };

    if (!currentPrescription.patientId) {
      showMessage('❌ Veuillez sélectionner un patient', 'error');
      return;
    }

    const validMedications = currentPrescription.medications.filter(med =>
      med.name && med.dosage && med.frequency && med.duration
    );

    if (validMedications.length === 0) {
      showMessage('❌ Veuillez ajouter au moins un médicament valide', 'error');
      return;
    }

    try {
      const duplicateCheck = await checkForDuplicates(currentPrescription);

      if (duplicateCheck.hasDuplicates) {
        setDuplicateData(duplicateCheck.duplicates);
        setPendingPrescriptionData(currentPrescription);
        setShowDuplicateModal(true);
      } else {
        await createPrescriptionFinal(currentPrescription, true);
      }
    } catch (error) {
      console.error('❌ Erreur lors du processus de création:', error);
      showMessage(`❌ Erreur: ${error.response?.data?.msg || error.message}`, 'error');
    }
  };

  const handleCreateWithReplacement = () => {
    if (pendingPrescriptionData) {
      createPrescriptionFinal(pendingPrescriptionData, true);
    }
  };

  const handleGoBackToForm = () => {
    setShowDuplicateModal(false);
    setDuplicateData(null);
    setPendingPrescriptionData(null);
  };

  const handleIssuePrescription = async (prescriptionId) => {
    try {
      const token = localStorage.getItem('token');
      await axios.post(
        `${API_BASE_URL}/prescriptions/${prescriptionId}/issue`,
        {},
        {
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        }
      );

      showMessage('✅ Ordonnance signée et émise avec succès !', 'success');
      fetchPrescriptions();
    } catch (error) {
      console.error('❌ Erreur signature ordonnance:', error);
      showMessage(`❌ Erreur signature: ${error.response?.data?.msg || error.message}`, 'error');
    }
  };

  const handleEditPrescription = async (prescriptionId, updatedData) => {
    try {
      const token = localStorage.getItem('token');
      await axios.put(
        `${API_BASE_URL}/prescriptions/${prescriptionId}`,
        updatedData,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        }
      );

      showMessage('✅ Ordonnance modifiée avec succès !', 'success');
      fetchPrescriptions();
      setShowEditModal(false);
      setEditingPrescription(null);
    } catch (error) {
      console.error('❌ Erreur modification ordonnance:', error);
      showMessage(`❌ Erreur modification: ${error.response?.data?.msg || error.message}`, 'error');
    }
  };

  const handleDeletePrescription = async (prescriptionId) => {
    if (!window.confirm('Êtes-vous sûr de vouloir supprimer cette ordonnance ? Cette action est irréversible.')) {
      return;
    }

    try {
      const token = localStorage.getItem('token');
      await axios.delete(
        `${API_BASE_URL}/prescriptions/${prescriptionId}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        }
      );

      showMessage('✅ Ordonnance supprimée avec succès !', 'success');
      fetchPrescriptions();
    } catch (error) {
      console.error('❌ Erreur suppression ordonnance:', error);
      showMessage(`❌ Erreur suppression: ${error.response?.data?.msg || error.message}`, 'error');
    }
  };

  const handleCancelPrescription = async (prescriptionId) => {
    if (!window.confirm('Êtes-vous sûr de vouloir annuler cette ordonnance ? Elle restera visible mais marquée comme annulée.')) {
      return;
    }

    try {
      const token = localStorage.getItem('token');
      await axios.post(
        `${API_BASE_URL}/prescriptions/${prescriptionId}/cancel`,
        {},
        {
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        }
      );

      showMessage('✅ Ordonnance annulée avec succès !', 'success');
      fetchPrescriptions();
    } catch (error) {
      console.error('❌ Erreur annulation ordonnance:', error);
      showMessage(`❌ Erreur annulation: ${error.response?.data?.msg || error.message}`, 'error');
    }
  };

  const openEditModal = (prescription) => {
    setEditingPrescription(prescription);
    setShowEditModal(true);
  };

  const handleViewPrescription = (prescription) => {
    setSelectedPrescription(prescription);
    setShowPrescriptionView(true);
  };

  const handleClosePrescriptionView = () => {
    setShowPrescriptionView(false);
    setSelectedPrescription(null);
  };

  // ===== FORM HANDLERS =====
  const addMedication = () => {
    setNewPrescription(prev => ({
      ...prev,
      medications: [...prev.medications, {
        name: '',
        dosage: '',
        dosageUnit: 'mg',
        frequency: '',
        duration: '',
        durationUnit: 'jours',
        instructions: ''
      }]
    }));
  };

  const updateMedication = (index, field, value) => {
    const updatedMedications = [...newPrescription.medications];
    updatedMedications[index][field] = value;
    setNewPrescription(prev => ({ ...prev, medications: updatedMedications }));
    
    if (field === 'name') {
      searchMedications(value, index);
      setShowSuggestions(prev => ({ ...prev, [index]: true }));
    }
  };

  const removeMedication = (index) => {
    if (newPrescription.medications.length > 1) {
      const updatedMedications = newPrescription.medications.filter((_, i) => i !== index);
      setNewPrescription(prev => ({ ...prev, medications: updatedMedications }));
    }
  };

  const addEditMedication = () => {
    setEditingPrescription(prev => ({
      ...prev,
      medications: [...prev.medications, {
        name: '',
        dosage: '',
        dosageUnit: 'mg',
        frequency: '',
        duration: '',
        durationUnit: 'jours',
        instructions: ''
      }]
    }));
  };

  const updateEditMedication = (index, field, value) => {
    const updatedMedications = [...editingPrescription.medications];
    updatedMedications[index][field] = value;
    setEditingPrescription(prev => ({ ...prev, medications: updatedMedications }));
  };

  const removeEditMedication = (index) => {
    if (editingPrescription.medications.length > 1) {
      const updatedMedications = editingPrescription.medications.filter((_, i) => i !== index);
      setEditingPrescription(prev => ({ ...prev, medications: updatedMedications }));
    }
  };

  const copyFromHistory = (prescription) => {
    setNewPrescription(prev => ({
      ...prev,
      diagnosis: prescription.diagnosis || prev.diagnosis,
      medications: prescription.medications.map(m => ({
        name: m.name,
        dosage: m.dosage.replace(/[^0-9.]/g, ''),
        dosageUnit: m.dosage.replace(/[0-9.]/g, '') || 'mg',
        frequency: m.frequency,
        duration: m.duration.split(' ')[0],
        durationUnit: m.duration.split(' ')[1] || 'jours',
        instructions: m.instructions || ''
      }))
    }));
    setShowPatientHistory(false);
    showMessage('✅ Traitement copié de l\'historique', 'success');
  };

  // ===== UTILITIES =====
  const showMessage = (text, type = 'info') => {
    setMessage({ text, type });
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'Date non disponible';
    return new Date(dateString).toLocaleDateString('fr-FR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getStatusConfig = (status) => {
    const configs = {
      draft: { text: 'Brouillon', icon: 'fa-pen', bg: '#FEF3C7', color: '#92400E', borderColor: '#F59E0B' },
      issued: { text: 'Émise', icon: 'fa-check-circle', bg: '#D1FAE5', color: '#065F46', borderColor: '#10B981' },
      cancelled: { text: 'Annulée', icon: 'fa-ban', bg: '#FEE2E2', color: '#991B1B', borderColor: '#EF4444' }
    };
    return configs[status] || configs.draft;
  };

  const isNew = (createdAt) => {
    return (new Date() - new Date(createdAt)) < (7 * 24 * 60 * 60 * 1000);
  };

  // ===== STYLES DYNAMIQUES =====
  const styles = {
    container: {
      background: darkMode ? '#111827' : '#F9FAFB',
      color: darkMode ? '#F9FAFB' : '#111827',
      minHeight: '100vh',
      padding: '2rem',
      transition: 'all 0.3s ease'
    },
    card: {
      background: darkMode ? '#1F2937' : 'white',
      color: darkMode ? '#F9FAFB' : '#111827'
    }
  };

  // ===== RENDER =====
  return (
    <>
      <style>{`
        @keyframes slideInRight {
          from { transform: translateX(100%); opacity: 0; }
          to { transform: translateX(0); opacity: 1; }
        }

        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(8px); }
          to { opacity: 1; transform: translateY(0); }
        }

        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.55; }
        }

        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }

        @keyframes fadeOut {
          from { opacity: 1; }
          to { opacity: 0; }
        }

        .dp-container {
          background: ${darkMode ? '#111827' : '#F9FAFB'};
          color: ${darkMode ? '#F9FAFB' : '#111827'};
          min-height: 100vh;
          padding: 2rem;
          transition: all 0.3s ease;
        }

        .dp-header {
          background: linear-gradient(135deg, #8B5CF6 0%, #7C3AED 100%);
          color: white;
          padding: 2rem;
          border-radius: 16px;
          margin-bottom: 2rem;
          box-shadow: 0 10px 25px rgba(139, 92, 246, 0.3);
        }

        .dp-header-inner {
          display: flex;
          justify-content: space-between;
          align-items: center;
          flex-wrap: wrap;
          gap: 1rem;
        }

        .dp-header h1 {
          margin: 0 0 0.4rem 0;
          font-size: 2rem;
          font-weight: 700;
        }

        .dp-header p {
          margin: 0;
          opacity: 0.88;
          font-size: 1rem;
        }

        .dp-refresh-btn {
          padding: 0.65rem 1.4rem;
          border-radius: 8px;
          border: 2px solid rgba(255,255,255,0.6);
          background: transparent;
          color: white;
          font-weight: 600;
          font-size: 0.9rem;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          gap: 0.5rem;
          transition: all 0.25s ease;
        }

        .dp-refresh-btn:hover {
          background: rgba(255,255,255,0.15);
          border-color: white;
        }

        .dp-stats-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
          gap: 1rem;
          margin-bottom: 2rem;
        }

        .dp-stat-card {
          background: ${darkMode ? '#1F2937' : 'white'};
          color: ${darkMode ? '#F9FAFB' : '#111827'};
          padding: 1.2rem;
          border-radius: 12px;
          box-shadow: 0 2px 8px rgba(0,0,0,0.08);
          transition: transform 0.3s ease, box-shadow 0.3s ease;
          animation: fadeIn 0.4s ease-out;
        }

        .dp-stat-card:hover {
          transform: translateY(-2px);
          box-shadow: 0 8px 20px rgba(0,0,0,0.13);
        }

        .dp-stat-icon {
          font-size: 2rem;
          margin-bottom: 0.3rem;
        }

        .dp-stat-label {
          color: ${darkMode ? '#9CA3AF' : '#6B7280'};
          font-size: 0.8rem;
          margin-bottom: 0.15rem;
          font-weight: 500;
        }

        .dp-stat-value {
          font-size: 1.6rem;
          font-weight: 700;
          color: ${darkMode ? '#F9FAFB' : '#1F2937'};
        }

        .dp-filters-bar {
          background: ${darkMode ? '#1F2937' : 'white'};
          color: ${darkMode ? '#F9FAFB' : '#111827'};
          padding: 1.2rem;
          border-radius: 12px;
          margin-bottom: 2rem;
          box-shadow: 0 2px 8px rgba(0,0,0,0.08);
        }

        .dp-filters-grid {
          display: grid;
          grid-template-columns: 2fr 1fr 1fr 1fr;
          gap: 1rem;
        }

        .dp-filter-group label {
          display: block;
          font-weight: 600;
          margin-bottom: 0.3rem;
          color: ${darkMode ? '#D1D5DB' : '#374151'};
          font-size: 0.8rem;
        }

        .dp-filter-group select,
        .dp-filter-group input {
          width: 100%;
          padding: 0.6rem;
          border: 2px solid ${darkMode ? '#374151' : '#E5E7EB'};
          border-radius: 8px;
          font-size: 0.85rem;
          transition: border-color 0.25s ease;
          background: ${darkMode ? '#374151' : 'white'};
          color: ${darkMode ? '#F9FAFB' : '#111827'};
        }

        .dp-filter-group select:focus,
        .dp-filter-group input:focus {
          outline: none;
          border-color: #8B5CF6;
        }

        .dp-list {
          display: grid;
          gap: 1.2rem;
        }

        .dp-card {
          background: ${darkMode ? '#1F2937' : 'white'};
          color: ${darkMode ? '#F9FAFB' : '#111827'};
          border-radius: 12px;
          padding: 1.2rem;
          box-shadow: 0 2px 8px rgba(0,0,0,0.08);
          border-left: 4px solid #8B5CF6;
          transition: all 0.3s ease;
          animation: fadeIn 0.4s ease-out;
        }

        .dp-card:hover {
          transform: translateY(-2px);
          box-shadow: 0 10px 24px rgba(0,0,0,0.13);
        }

        .dp-card.status-draft { border-left-color: #F59E0B; }
        .dp-card.status-issued { border-left-color: #10B981; }
        .dp-card.status-cancelled { border-left-color: #EF4444; opacity: 0.82; }

        .dp-card-header {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          margin-bottom: 0.8rem;
          padding-bottom: 0.8rem;
          border-bottom: 1px solid ${darkMode ? '#374151' : '#F1F5F9'};
          gap: 1rem;
        }

        .dp-card-title-row {
          display: flex;
          align-items: center;
          gap: 0.6rem;
          flex-wrap: wrap;
          margin-bottom: 0.35rem;
        }

        .dp-rx-number {
          font-size: 1rem;
          font-weight: 700;
          color: ${darkMode ? '#F9FAFB' : '#1E293B'};
        }

        .dp-badge-new {
          display: inline-block;
          background: #EF4444;
          color: white;
          padding: 0.15rem 0.5rem;
          border-radius: 12px;
          font-size: 0.65rem;
          font-weight: 700;
          letter-spacing: 0.05em;
          animation: pulse 2s infinite;
        }

        .dp-card-dates {
          display: flex;
          flex-direction: column;
          gap: 0.15rem;
        }

        .dp-date-line {
          font-size: 0.75rem;
          color: ${darkMode ? '#9CA3AF' : '#64748B'};
          display: flex;
          align-items: center;
          gap: 0.3rem;
        }

        .dp-date-line i { color: #94A3B8; font-size: 0.7rem; }

        .dp-badges {
          display: flex;
          gap: 0.4rem;
          flex-wrap: wrap;
          align-items: flex-start;
          flex-shrink: 0;
        }

        .dp-badge {
          padding: 0.25rem 0.6rem;
          border-radius: 20px;
          font-size: 0.7rem;
          font-weight: 600;
          display: inline-flex;
          align-items: center;
          gap: 0.25rem;
          white-space: nowrap;
        }

        .dp-patient-block {
          display: flex;
          align-items: center;
          gap: 0.8rem;
          margin-bottom: 0.8rem;
          padding: 0.6rem;
          background: ${darkMode ? '#374151' : '#F8FAFC'};
          border-radius: 8px;
        }

        .dp-patient-avatar {
          width: 40px;
          height: 40px;
          border-radius: 50%;
          background: linear-gradient(135deg, #8B5CF6 0%, #7C3AED 100%);
          display: flex;
          align-items: center;
          justify-content: center;
          color: white;
          font-size: 1rem;
          font-weight: 700;
          flex-shrink: 0;
        }

        .dp-patient-name {
          margin: 0 0 0.1rem 0;
          font-size: 0.9rem;
          font-weight: 600;
          color: ${darkMode ? '#F9FAFB' : '#1E293B'};
        }

        .dp-patient-contact {
          margin: 0;
          font-size: 0.75rem;
          color: ${darkMode ? '#9CA3AF' : '#64748B'};
        }

        .dp-diagnosis {
          margin-bottom: 0.8rem;
          padding: 0.7rem 0.8rem;
          background: #FFFBEB;
          border-left: 3px solid #F59E0B;
          border-radius: 6px;
        }

        .dp-section-label {
          font-weight: 600;
          color: #1E293B;
          font-size: 0.8rem;
          margin-bottom: 0.25rem;
          display: flex;
          align-items: center;
          gap: 0.3rem;
        }

        .dp-diagnosis-text {
          color: #374151;
          font-size: 0.85rem;
        }

        .dp-meds-section {
          margin-bottom: 0.8rem;
        }

        .dp-meds-list {
          display: grid;
          gap: 0.5rem;
          margin-top: 0.4rem;
        }

        .dp-med-item {
          padding: 0.7rem;
          background: ${darkMode ? '#374151' : '#F0F9FF'};
          border-left: 3px solid #0EA5E9;
          border-radius: 6px;
        }

        .dp-med-name {
          font-weight: 600;
          color: ${darkMode ? '#F9FAFB' : '#0C4A6E'};
          margin-bottom: 0.2rem;
          font-size: 0.9rem;
        }

        .dp-med-details {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
          gap: 0.3rem;
          font-size: 0.8rem;
          color: ${darkMode ? '#D1D5DB' : '#475569'};
        }

        .dp-med-detail strong { color: ${darkMode ? '#F9FAFB' : '#1E293B'}; }

        .dp-more-meds {
          text-align: center;
          color: ${darkMode ? '#9CA3AF' : '#64748B'};
          font-size: 0.8rem;
          font-style: italic;
          padding: 0.3rem;
        }

        .dp-card-actions {
          display: flex;
          gap: 0.6rem;
          padding-top: 0.8rem;
          border-top: 1px solid ${darkMode ? '#374151' : '#F1F5F9'};
          flex-wrap: wrap;
        }

        .dp-btn {
          padding: 0.5rem 1rem;
          border: none;
          border-radius: 8px;
          cursor: pointer;
          font-weight: 600;
          font-size: 0.8rem;
          display: inline-flex;
          align-items: center;
          gap: 0.4rem;
          transition: all 0.25s ease;
        }

        .dp-btn:hover {
          transform: translateY(-1px);
          box-shadow: 0 4px 10px rgba(0,0,0,0.15);
        }

        .dp-btn:disabled {
          opacity: 0.55;
          cursor: not-allowed;
          transform: none;
        }

        .dp-btn-primary { background: #8B5CF6; color: white; }
        .dp-btn-primary:hover { background: #7C3AED; }
        .dp-btn-success { background: #10B981; color: white; }
        .dp-btn-success:hover { background: #059669; }
        .dp-btn-danger { background: #EF4444; color: white; }
        .dp-btn-danger:hover { background: #DC2626; }
        .dp-btn-warning { background: #F59E0B; color: white; }
        .dp-btn-warning:hover { background: #D97706; }

        .dp-btn-outline {
          background: transparent;
          color: #8B5CF6;
          border: 2px solid #8B5CF6;
          padding: 0.4rem 0.9rem;
        }
        .dp-btn-outline:hover { background: #8B5CF6; color: white; }

        .dp-loading {
          display: flex;
          justify-content: center;
          align-items: center;
          flex-direction: column;
          gap: 1rem;
          min-height: 350px;
        }

        .dp-spinner {
          border: 4px solid #E5E7EB;
          border-top: 4px solid #8B5CF6;
          border-radius: 50%;
          width: 40px;
          height: 40px;
          animation: spin 0.9s linear infinite;
        }

        .dp-empty {
          text-align: center;
          padding: 3rem 2rem;
          background: ${darkMode ? '#1F2937' : 'white'};
          color: ${darkMode ? '#F9FAFB' : '#111827'};
          border-radius: 12px;
          box-shadow: 0 2px 8px rgba(0,0,0,0.08);
          animation: fadeIn 0.4s ease-out;
        }

        .dp-empty i {
          font-size: 3.5rem;
          color: #CBD5E1;
          margin-bottom: 0.8rem;
        }

        .dp-empty h3 {
          color: ${darkMode ? '#F9FAFB' : '#1E293B'};
          margin-bottom: 0.3rem;
          font-size: 1.3rem;
        }

        .dp-empty p {
          color: ${darkMode ? '#9CA3AF' : '#64748B'};
          font-size: 0.9rem;
        }

        .dp-notification {
          position: fixed;
          top: 20px;
          right: 20px;
          padding: 0.8rem 1.2rem;
          border-radius: 12px;
          box-shadow: 0 10px 25px rgba(0,0,0,0.18);
          z-index: 1200;
          display: flex;
          align-items: center;
          gap: 0.8rem;
          max-width: 380px;
          animation: slideInRight 0.4s ease-out;
          font-weight: 500;
          font-size: 0.9rem;
        }

        .dp-notification.success {
          background: #D1FAE5;
          color: #065F46;
          border-left: 4px solid #10B981;
        }

        .dp-notification.error {
          background: #FEE2E2;
          color: #991B1B;
          border-left: 4px solid #EF4444;
        }

        .dp-notification.info {
          background: #DBEAFE;
          color: #1E40AF;
          border-left: 4px solid #3B82F6;
        }

        .dp-modal-overlay {
          position: fixed;
          inset: 0;
          background: rgba(0,0,0,0.82);
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 1100;
          padding: 1.5rem;
          overflow: auto;
          animation: fadeIn 0.25s ease-out;
        }

        .dp-modal-content {
          background: ${darkMode ? '#1F2937' : 'white'};
          color: ${darkMode ? '#F9FAFB' : '#111827'};
          border-radius: 14px;
          width: 100%;
          max-width: 900px;
          max-height: 90vh;
          overflow: auto;
          position: relative;
          animation: slideInRight 0.35s ease-out;
        }

        .dp-modal-header {
          padding: 1.2rem 1.5rem;
          border-bottom: 2px solid ${darkMode ? '#374151' : '#E5E7EB'};
          background: ${darkMode ? '#111827' : '#F9FAFB'};
          display: flex;
          justify-content: space-between;
          align-items: center;
          position: sticky;
          top: 0;
          z-index: 10;
        }

        .dp-modal-body {
          padding: 1.5rem;
        }

        .dp-modal-footer {
          padding: 1.2rem 1.5rem;
          border-top: 2px solid ${darkMode ? '#374151' : '#E5E7EB'};
          background: ${darkMode ? '#111827' : '#F9FAFB'};
          display: flex;
          justify-content: flex-end;
          gap: 0.8rem;
          position: sticky;
          bottom: 0;
          z-index: 10;
        }

        .dp-form-group {
          margin-bottom: 1.2rem;
        }

        .dp-form-group label {
          display: block;
          font-weight: 600;
          margin-bottom: 0.3rem;
          color: ${darkMode ? '#D1D5DB' : '#374151'};
          font-size: 0.85rem;
        }

        .dp-form-group input,
        .dp-form-group select,
        .dp-form-group textarea {
          width: 100%;
          padding: 0.6rem;
          border: 2px solid ${darkMode ? '#374151' : '#E5E7EB'};
          border-radius: 8px;
          font-size: 0.85rem;
          transition: border-color 0.3s ease;
          background: ${darkMode ? '#374151' : 'white'};
          color: ${darkMode ? '#F9FAFB' : '#111827'};
        }

        .dp-form-group input:focus,
        .dp-form-group select:focus,
        .dp-form-group textarea:focus {
          outline: none;
          border-color: #8B5CF6;
        }

        .dp-form-group textarea {
          resize: vertical;
          min-height: 70px;
        }

        .dp-form-group small {
          display: block;
          font-size: 0.7rem;
          color: ${darkMode ? '#9CA3AF' : '#6B7280'};
          margin-top: 0.2rem;
        }

        .dp-medication-card {
          border: 2px solid ${darkMode ? '#374151' : '#E5E7EB'};
          border-radius: 12px;
          padding: 1.2rem;
          margin-bottom: 1.2rem;
          background: ${darkMode ? '#111827' : '#F9FAFB'};
          position: relative;
          transition: all 0.3s ease;
        }

        .dp-medication-card:hover {
          border-color: #8B5CF6;
          box-shadow: 0 4px 12px rgba(139, 92, 246, 0.2);
        }

        .dp-suggestions-dropdown {
          position: absolute;
          top: 100%;
          left: 0;
          right: 0;
          background: ${darkMode ? '#1F2937' : 'white'};
          border: 2px solid #8B5CF6;
          border-radius: 8px;
          margin-top: 4px;
          max-height: 220px;
          overflow-y: auto;
          z-index: 1000;
          box-shadow: 0 4px 12px rgba(0,0,0,0.2);
        }

        .dp-suggestion-item {
          padding: 0.6rem 0.8rem;
          cursor: pointer;
          border-bottom: 1px solid ${darkMode ? '#374151' : '#F3F4F6'};
          transition: all 0.2s ease;
          font-size: 0.85rem;
        }

        .dp-suggestion-item:hover {
          background: ${darkMode ? '#374151' : '#F3F4F6'};
        }

        .dp-suggestion-item strong {
          color: #8B5CF6;
        }

        .dp-templates-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
          gap: 0.5rem;
          margin-bottom: 1rem;
        }

        .dp-template-btn {
          padding: 0.6rem;
          background: ${darkMode ? '#374151' : '#F3F4F6'};
          border: 2px solid transparent;
          border-radius: 8px;
          cursor: pointer;
          transition: all 0.3s ease;
          text-align: left;
          display: flex;
          align-items: center;
          gap: 0.4rem;
          font-size: 0.8rem;
        }

        .dp-template-btn:hover {
          border-color: #8B5CF6;
          transform: translateY(-1px);
          box-shadow: 0 4px 12px rgba(139, 92, 246, 0.2);
        }

        .dp-template-btn .icon {
          font-size: 1.2rem;
        }

        .dp-interaction-warning {
          background: #FEE2E2;
          border-left: 4px solid #EF4444;
          padding: 0.8rem;
          border-radius: 8px;
          margin-bottom: 1rem;
          animation: shake 0.5s ease;
          font-size: 0.85rem;
        }

        .dp-history-item {
          padding: 0.6rem;
          background: ${darkMode ? '#374151' : '#F3F4F6'};
          border-radius: 8px;
          margin-bottom: 0.4rem;
          cursor: pointer;
          transition: all 0.2s ease;
          font-size: 0.8rem;
        }

        .dp-history-item:hover {
          background: #8B5CF6;
          color: white;
        }

        .dp-category-title {
          margin: 0 0 0.6rem 0;
          color: #8B5CF6;
          font-size: 0.85rem;
          font-weight: 600;
          text-transform: uppercase;
          letter-spacing: 0.05em;
        }

        @media (max-width: 768px) {
          .dp-container { padding: 1rem; }
          .dp-header { padding: 1.2rem; }
          .dp-header-inner { flex-direction: column; align-items: flex-start; }
          .dp-stats-grid { grid-template-columns: 1fr 1fr; }
          .dp-filters-grid { grid-template-columns: 1fr; }
          .dp-header h1 { font-size: 1.4rem; }
          .dp-card-header { flex-direction: column; }
          .dp-badges { justify-content: flex-start; }
          .dp-med-details { grid-template-columns: 1fr; }
          .dp-card-actions { flex-direction: column; }
          .dp-card-actions .dp-btn { width: 100%; justify-content: center; }
        }
      `}</style>

      <div className="dp-container">

        {/* ===== EN-TÊTE ===== */}
        <div className="dp-header">
          <div className="dp-header-inner">
            <div>
              <h1>
                <i className="fas fa-file-prescription"></i> Gestion des Ordonnances
              </h1>
              <p>Créez et gérez les ordonnances électroniques de vos patients</p>
            </div>
            <div style={{ display: 'flex', gap: '0.8rem' }}>
              <button
                className="dp-refresh-btn"
                onClick={() => {
                  fetchPrescriptions();
                  showMessage('📋 Données actualisées', 'info');
                }}
                disabled={isLoading}
              >
                <i className={`fas fa-sync-alt ${isLoading ? 'fa-spin' : ''}`}></i>
                Actualiser
              </button>
              <button
                className="dp-btn dp-btn-primary"
                onClick={() => {
                  setShowCreateModal(true);
                  restoreLastDraft();
                }}
                style={{ padding: '0.6rem 1.2rem' }}
              >
                <i className="fas fa-plus"></i>
                Nouvelle ordonnance
              </button>
              <button
                className="dp-refresh-btn"
                onClick={() => setDarkMode(!darkMode)}
                title={darkMode ? 'Mode clair' : 'Mode sombre'}
              >
                <i className={`fas fa-${darkMode ? 'sun' : 'moon'}`}></i>
              </button>
            </div>
          </div>
        </div>

        {/* ===== STATISTIQUES ===== */}
        {!isLoading && (
          <div className="dp-stats-grid">
            <div className="dp-stat-card">
              <div className="dp-stat-icon">📋</div>
              <div className="dp-stat-label">Total</div>
              <div className="dp-stat-value">{stats.total}</div>
            </div>
            <div className="dp-stat-card">
              <div className="dp-stat-icon">📝</div>
              <div className="dp-stat-label">Brouillons</div>
              <div className="dp-stat-value">{stats.draft}</div>
            </div>
            <div className="dp-stat-card">
              <div className="dp-stat-icon">✅</div>
              <div className="dp-stat-label">Émises</div>
              <div className="dp-stat-value">{stats.issued}</div>
            </div>
            <div className="dp-stat-card">
              <div className="dp-stat-icon">❌</div>
              <div className="dp-stat-label">Annulées</div>
              <div className="dp-stat-value">{stats.cancelled}</div>
            </div>
            <div className="dp-stat-card">
              <div className="dp-stat-icon">📅</div>
              <div className="dp-stat-label">Ce mois</div>
              <div className="dp-stat-value">{stats.thisMonth}</div>
            </div>
            <div className="dp-stat-card">
              <div className="dp-stat-icon">⏰</div>
              <div className="dp-stat-label">Cette semaine</div>
              <div className="dp-stat-value">{stats.thisWeek}</div>
            </div>
            <div className="dp-stat-card">
              <div className="dp-stat-icon">📊</div>
              <div className="dp-stat-label">Aujourd'hui</div>
              <div className="dp-stat-value">{stats.today}</div>
            </div>
            <div className="dp-stat-card">
              <div className="dp-stat-icon">💊</div>
              <div className="dp-stat-label">Top médoc</div>
              <div className="dp-stat-value" style={{ fontSize: '1.4rem' }}>
                <div style={{ fontSize: '0.9rem', fontWeight: '600' }}>
                  {stats.mostPrescribed[0]?.name || '-'}
                </div>
                <span style={{ 
                  fontSize: '0.7rem', 
                  display: 'block', 
                  color: darkMode ? '#9CA3AF' : '#6B7280',
                  fontWeight: 'normal'
                }}>
                  {stats.mostPrescribed[0]?.count || 0} prescriptions
                </span>
              </div>
            </div>
          </div>
        )}

        {/* ===== FILTRES ===== */}
        {!isLoading && prescriptions.length > 0 && (
          <div className="dp-filters-bar">
            <div className="dp-filters-grid">
              <div className="dp-filter-group">
                <label htmlFor="dp-search">
                  <i className="fas fa-search"></i> Rechercher
                </label>
                <input
                  id="dp-search"
                  type="text"
                  placeholder="Patient, diagnostic, médicament..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>

              <div className="dp-filter-group">
                <label htmlFor="dp-patient">
                  <i className="fas fa-user"></i> Patient
                </label>
                <select
                  id="dp-patient"
                  value={selectedPatient}
                  onChange={(e) => setSelectedPatient(e.target.value)}
                >
                  <option value="all">Tous les patients</option>
                  {patients.map(patient => (
                    <option key={patient._id} value={patient._id}>
                      {patient.firstname} {patient.lastname}
                    </option>
                  ))}
                </select>
              </div>

              <div className="dp-filter-group">
                <label htmlFor="dp-status">
                  <i className="fas fa-filter"></i> Statut
                </label>
                <select
                  id="dp-status"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                >
                  <option value="all">Tous</option>
                  <option value="draft">Brouillons</option>
                  <option value="issued">Émises</option>
                  <option value="cancelled">Annulées</option>
                </select>
              </div>

              <div className="dp-filter-group">
                <label htmlFor="dp-sort">
                  <i className="fas fa-sort"></i> Trier par
                </label>
                <select
                  id="dp-sort"
                  value={sortOrder}
                  onChange={(e) => setSortOrder(e.target.value)}
                >
                  <option value="newest">Plus récentes</option>
                  <option value="oldest">Plus anciennes</option>
                </select>
              </div>
            </div>
          </div>
        )}

        {/* ===== CHARGEMENT ===== */}
        {isLoading && (
          <div className="dp-loading">
            <div className="dp-spinner"></div>
            <p>Chargement des ordonnances...</p>
          </div>
        )}

        {/* ===== ÉTAT VIDE ===== */}
        {!isLoading && filteredPrescriptions.length === 0 && (
          <div className="dp-empty">
            <i className="fas fa-file-medical"></i>
            <h3>
              {searchTerm || statusFilter !== 'all'
                ? 'Aucune ordonnance trouvée'
                : 'Aucune ordonnance créée'}
            </h3>
            <p>
              {searchTerm || statusFilter !== 'all'
                ? 'Essayez de modifier vos critères de recherche'
                : 'Commencez par créer votre première ordonnance'}
            </p>
            <button
              className="dp-btn dp-btn-primary"
              onClick={() => setShowCreateModal(true)}
              style={{ marginTop: '0.8rem' }}
            >
              <i className="fas fa-plus"></i> Créer une ordonnance
            </button>
          </div>
        )}

        {/* ===== LISTE DES ORDONNANCES ===== */}
        {!isLoading && filteredPrescriptions.length > 0 && (
          <div className="dp-list">
            {filteredPrescriptions.map((prescription) => {
              const statusCfg = getStatusConfig(prescription.status);
              const prescNew = isNew(prescription.createdAt);

              return (
                <div
                  key={prescription._id}
                  className={`dp-card status-${prescription.status}`}
                >
                  <div className="dp-card-header">
                    <div>
                      <div className="dp-card-title-row">
                        <span className="dp-rx-number">
                          <i className="fas fa-hashtag" style={{ fontSize: '0.8em', color: '#94A3B8' }}></i>{' '}
                          {prescription.prescriptionNumber || 'Brouillon'}
                        </span>
                        {prescNew && (
                          <span className="dp-badge-new">NOUVEAU</span>
                        )}
                      </div>
                      <div className="dp-card-dates">
                        <span className="dp-date-line">
                          <i className="fas fa-calendar-alt"></i>
                          {formatDate(prescription.issuedAt || prescription.createdAt)}
                        </span>
                      </div>
                    </div>

                    <div className="dp-badges">
                      <span
                        className="dp-badge"
                        style={{ background: statusCfg.bg, color: statusCfg.color }}
                      >
                        <i className={`fas ${statusCfg.icon}`}></i>
                        {statusCfg.text}
                      </span>

                      {prescription.medications?.length > 0 && (
                        <span className="dp-badge" style={{ background: '#E0E7FF', color: '#3730A3' }}>
                          <i className="fas fa-pills"></i>
                          {prescription.medications.length}
                        </span>
                      )}
                    </div>
                  </div>

                  <div>
                    {prescription.patient && (
                      <div className="dp-patient-block">
                        <div className="dp-patient-avatar">
                          {prescription.patient.firstname?.[0]}
                          {prescription.patient.lastname?.[0]}
                        </div>
                        <div>
                          <p className="dp-patient-name">
                            {prescription.patient.firstname} {prescription.patient.lastname}
                          </p>
                        </div>
                      </div>
                    )}

                    {prescription.diagnosis && (
                      <div className="dp-diagnosis">
                        <div className="dp-section-label">
                          <i className="fas fa-stethoscope"></i> Diagnostic
                        </div>
                        <div className="dp-diagnosis-text">{prescription.diagnosis}</div>
                      </div>
                    )}

                    {prescription.medications?.length > 0 && (
                      <div className="dp-meds-section">
                        <div className="dp-section-label">
                          <i className="fas fa-pills"></i>
                          Traitement ({prescription.medications.length})
                        </div>
                        <div className="dp-meds-list">
                          {prescription.medications.slice(0, 2).map((med, idx) => (
                            <div key={idx} className="dp-med-item">
                              <div className="dp-med-name">{med.name}</div>
                              <div className="dp-med-details">
                                <div className="dp-med-detail"><strong>Dosage :</strong> {med.dosage}</div>
                                <div className="dp-med-detail"><strong>Fréquence :</strong> {med.frequency}</div>
                                <div className="dp-med-detail"><strong>Durée :</strong> {med.duration}</div>
                              </div>
                            </div>
                          ))}
                          {prescription.medications.length > 2 && (
                            <div className="dp-more-meds">
                              + {prescription.medications.length - 2} autre(s)
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="dp-card-actions">
                    {prescription.status === 'draft' && (
                      <>
                        <button
                          onClick={() => handleIssuePrescription(prescription._id)}
                          className="dp-btn dp-btn-success"
                        >
                          <i className="fas fa-signature"></i> Signer
                        </button>
                        <button
                          onClick={() => openEditModal(prescription)}
                          className="dp-btn dp-btn-outline"
                        >
                          <i className="fas fa-edit"></i> Modifier
                        </button>
                        <button
                          onClick={() => handleDeletePrescription(prescription._id)}
                          className="dp-btn dp-btn-danger"
                        >
                          <i className="fas fa-trash"></i> Supprimer
                        </button>
                      </>
                    )}

                    <button
                      onClick={() => handleViewPrescription(prescription)}
                      className="dp-btn dp-btn-warning"
                    >
                      <i className="fas fa-eye"></i> Voir
                    </button>

                    {prescription.status === 'issued' && (
                      <button
                        onClick={() => handleCancelPrescription(prescription._id)}
                        className="dp-btn dp-btn-danger"
                      >
                        <i className="fas fa-ban"></i> Annuler
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ===== MODALE DE CRÉATION ===== */}
      {showCreateModal && (
        <div className="dp-modal-overlay" onClick={() => {
          saveDraftSilently();
          setShowCreateModal(false);
          // ✅ FIX : réinitialiser le patient à chaque fermeture
          setNewPrescription(prev => ({ ...prev, patientId: '' }));
        }}>
          <div className="dp-modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="dp-modal-header">
              <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.8rem', fontSize: '1.2rem' }}>
                <i className="fas fa-file-medical" style={{ color: '#8B5CF6' }}></i>
                Nouvelle Ordonnance
                {showSavedIndicator && (
                  <span style={{ 
                    fontSize: '0.7rem', 
                    color: '#10B981',
                    animation: 'fadeOut 2s ease'
                  }}>
                    <i className="fas fa-check-circle"></i> Sauvegardé
                  </span>
                )}
              </h3>
              <button
                className="dp-close-btn"
                onClick={() => {
                  saveDraftSilently();
                  setShowCreateModal(false);
                  // ✅ FIX : réinitialiser le patient à chaque fermeture
                  setNewPrescription(prev => ({ ...prev, patientId: '' }));
                }}
                style={{ fontSize: '1.1rem', padding: '0.4rem' }}
              >
                <i className="fas fa-times"></i>
              </button>
            </div>

            <div className="dp-modal-body">
              {/* Templates par catégories */}
              <div className="dp-form-group">
                <label style={{ fontWeight: '600', marginBottom: '0.6rem', display: 'block' }}>
                  <i className="fas fa-copy" style={{ marginRight: '0.4rem' }}></i>
                  Templates par catégorie
                </label>
                
                {Object.entries(
                  PRESCRIPTION_TEMPLATES.reduce((acc, template) => {
                    if (!acc[template.category]) acc[template.category] = [];
                    acc[template.category].push(template);
                    return acc;
                  }, {})
                ).map(([category, templates]) => (
                  <div key={category} style={{ marginBottom: '1.2rem' }}>
                    <h5 className="dp-category-title">{category}</h5>
                    <div className="dp-templates-grid">
                      {templates.map(template => (
                        <button
                          key={template.id}
                          type="button"
                          className="dp-template-btn"
                          onClick={() => loadTemplate(template.id)}
                        >
                          <span className="icon">{template.icon}</span>
                          <span>{template.name}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              <form onSubmit={handleCreatePrescription}>
                <div className="dp-form-group">
                  <label>
                    <i className="fas fa-user" style={{ marginRight: '0.4rem' }}></i>
                    Patient *
                  </label>
                  <select
                    value={newPrescription.patientId}
                    onChange={(e) => setNewPrescription(prev => ({ ...prev, patientId: e.target.value }))}
                    required
                  >
                    <option value="">Choisir un patient</option>
                    {patients.map(patient => (
                      <option key={patient._id} value={patient._id}>
                        {patient.firstname} {patient.lastname}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="dp-form-group">
                  <label>
                    <i className="fas fa-stethoscope" style={{ marginRight: '0.4rem' }}></i>
                    Diagnostic
                  </label>
                  <textarea
                    value={newPrescription.diagnosis}
                    onChange={(e) => setNewPrescription(prev => ({ ...prev, diagnosis: e.target.value }))}
                    placeholder="Ex: Angine, HTA, Diabète..."
                    style={{ minHeight: '60px' }}
                  />
                </div>

                <div className="dp-form-group">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.8rem' }}>
                    <label style={{ fontSize: '0.9rem' }}>
                      <i className="fas fa-pills" style={{ marginRight: '0.4rem' }}></i>
                      Médicaments *
                    </label>
                    <button
                      type="button"
                      onClick={addMedication}
                      className="dp-btn dp-btn-success"
                      style={{ padding: '0.3rem 0.8rem', fontSize: '0.75rem' }}
                    >
                      <i className="fas fa-plus"></i> Ajouter
                    </button>
                  </div>

                  {newPrescription.medications.map((med, index) => (
                    <div key={index} className="dp-medication-card">
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.8rem' }}>
                        <h5 style={{ margin: 0, fontSize: '0.9rem' }}>
                          Médicament #{index + 1}
                        </h5>
                        {newPrescription.medications.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removeMedication(index)}
                            className="dp-btn dp-btn-danger"
                            style={{ padding: '0.15rem 0.4rem', fontSize: '0.7rem' }}
                          >
                            <i className="fas fa-times"></i>
                          </button>
                        )}
                      </div>

                      <div style={{ position: 'relative', marginBottom: '0.6rem' }}>
                        <input
                          type="text"
                          value={med.name}
                          onChange={(e) => updateMedication(index, 'name', e.target.value)}
                          onFocus={() => med.name.length >= 2 && setShowSuggestions(prev => ({ ...prev, [index]: true }))}
                          onBlur={() => setTimeout(() => setShowSuggestions(prev => ({ ...prev, [index]: false })), 200)}
                          placeholder="Nom du médicament"
                          style={{ width: '100%', fontSize: '0.8rem' }}
                          required
                        />

                        {showSuggestions[index] && medicationSuggestions[index]?.length > 0 && (
                          <div className="dp-suggestions-dropdown">
                            {medicationSuggestions[index].map((med, idx) => (
                              <div
                                key={idx}
                                className="dp-suggestion-item"
                                onClick={() => selectMedication(index, med)}
                              >
                                <strong>{med.name}</strong> {med.dosage}
                                <br />
                                <small>{med.class}</small>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '0.6rem', marginBottom: '0.6rem' }}>
                        <input
                          type="text"
                          value={med.dosage}
                          onChange={(e) => updateMedication(index, 'dosage', e.target.value)}
                          placeholder="Dosage (ex: 500)"
                          style={{ fontSize: '0.8rem' }}
                          required
                        />
                        <select
                          value={med.dosageUnit}
                          onChange={(e) => updateMedication(index, 'dosageUnit', e.target.value)}
                          style={{ fontSize: '0.8rem' }}
                        >
                          {DOSAGE_UNITS.map(unit => (
                            <option key={unit} value={unit}>{unit}</option>
                          ))}
                        </select>
                      </div>

                      <input
                        type="text"
                        value={med.frequency}
                        onChange={(e) => updateMedication(index, 'frequency', e.target.value)}
                        placeholder="Fréquence (ex: 2 fois par jour)"
                        list={`freq-${index}`}
                        style={{ width: '100%', marginBottom: '0.6rem', fontSize: '0.8rem' }}
                        required
                      />
                      <datalist id={`freq-${index}`}>
                        {FREQUENCY_SUGGESTIONS.map((freq, idx) => (
                          <option key={idx} value={freq} />
                        ))}
                      </datalist>

                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.6rem', marginBottom: '0.6rem' }}>
                        <input
                          type="number"
                          value={med.duration}
                          onChange={(e) => updateMedication(index, 'duration', e.target.value)}
                          placeholder="Durée"
                          min="1"
                          style={{ fontSize: '0.8rem' }}
                          required
                        />
                        <select
                          value={med.durationUnit}
                          onChange={(e) => updateMedication(index, 'durationUnit', e.target.value)}
                          style={{ fontSize: '0.8rem' }}
                        >
                          <option value="jours">jours</option>
                          <option value="semaines">semaines</option>
                          <option value="mois">mois</option>
                        </select>
                      </div>

                      <textarea
                        value={med.instructions}
                        onChange={(e) => updateMedication(index, 'instructions', e.target.value)}
                        placeholder="Instructions (optionnel)"
                        style={{ minHeight: '50px', fontSize: '0.8rem' }}
                      />
                    </div>
                  ))}
                </div>

                <div className="dp-form-group">
                  <label>
                    <i className="fas fa-file-lines" style={{ marginRight: '0.4rem' }}></i>
                    Instructions générales
                  </label>
                  <textarea
                    value={newPrescription.instructions}
                    onChange={(e) => setNewPrescription(prev => ({ ...prev, instructions: e.target.value }))}
                    placeholder="Conseils généraux, précautions..."
                    style={{ minHeight: '80px' }}
                  />
                </div>

                <div className="dp-modal-footer">
                  <button
                    type="button"
                    onClick={() => {
                      saveDraftSilently();
                      setShowCreateModal(false);
                      // ✅ FIX : réinitialiser le patient à chaque fermeture
                      setNewPrescription(prev => ({ ...prev, patientId: '' }));
                    }}
                    className="dp-btn dp-btn-outline"
                  >
                    <i className="fas fa-save"></i> Fermer
                  </button>
                  <button
                    type="submit"
                    className="dp-btn dp-btn-primary"
                    disabled={isCheckingDuplicates || isCreatingPrescription}
                  >
                    {isCreatingPrescription ? (
                      <>
                        <div className="dp-spinner" style={{ width: '14px', height: '14px', borderWidth: '2px' }}></div>
                        Création...
                      </>
                    ) : (
                      <>
                        <i className="fas fa-check-circle"></i> Créer
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* ===== MODALE DE DOUBLONS ===== */}
      {showDuplicateModal && duplicateData && (
        <div className="dp-modal-overlay" onClick={handleGoBackToForm}>
          <div className="dp-modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="dp-modal-header">
              <h3 style={{ margin: 0, color: '#D97706', fontSize: '1.1rem' }}>
                <i className="fas fa-exclamation-triangle" style={{ marginRight: '0.4rem' }}></i>
                Traitements actifs existants
              </h3>
            </div>

            <div className="dp-modal-body">
              <p style={{ marginBottom: '0.8rem', fontSize: '0.85rem' }}>
                ⚠️ Ces traitements seront clôturés automatiquement :
              </p>

              <div style={{ background: '#FFFBEB', borderRadius: '8px', padding: '0.8rem' }}>
                {Array.isArray(duplicateData) && duplicateData.map((duplicate, index) => (
                  <div key={index} style={{
                    borderLeft: '4px solid #F59E0B',
                    padding: '0.6rem',
                    marginBottom: '0.4rem',
                    fontSize: '0.8rem'
                  }}>
                    <strong style={{ color: '#92400E' }}>{duplicate.medication}</strong>
                  </div>
                ))}
              </div>
            </div>

            <div className="dp-modal-footer">
              <button
                onClick={handleGoBackToForm}
                className="dp-btn dp-btn-danger"
              >
                <i className="fas fa-arrow-left"></i> Retour
              </button>
              <button
                onClick={handleCreateWithReplacement}
                className="dp-btn dp-btn-success"
                disabled={isCreatingPrescription}
              >
                {isCreatingPrescription ? (
                  <>
                    <div className="dp-spinner" style={{ width: '14px', height: '14px', borderWidth: '2px' }}></div>
                    Création...
                  </>
                ) : (
                  <>
                    <i className="fas fa-check-circle"></i> Remplacer
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===== MODALE DE MODIFICATION ===== */}
      {showEditModal && editingPrescription && (
        <div className="dp-modal-overlay" onClick={() => setShowEditModal(false)}>
          <div className="dp-modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="dp-modal-header">
              <h3 style={{ margin: 0, fontSize: '1.1rem' }}>
                <i className="fas fa-edit" style={{ marginRight: '0.4rem', color: '#8B5CF6' }}></i>
                Modifier l'Ordonnance
              </h3>
              <button
                className="dp-close-btn"
                onClick={() => setShowEditModal(false)}
              >
                <i className="fas fa-times"></i>
              </button>
            </div>

            <div className="dp-modal-body">
              <form onSubmit={(e) => {
                e.preventDefault();
                handleEditPrescription(editingPrescription._id, {
                  medications: editingPrescription.medications,
                  instructions: editingPrescription.instructions,
                  diagnosis: editingPrescription.diagnosis
                });
              }}>
                <div className="dp-form-group">
                  <label>Patient</label>
                  <input
                    type="text"
                    value={`${editingPrescription.patient?.firstname} ${editingPrescription.patient?.lastname}`}
                    disabled
                  />
                </div>

                <div className="dp-form-group">
                  <label>Diagnostic</label>
                  <textarea
                    value={editingPrescription.diagnosis}
                    onChange={(e) => setEditingPrescription(prev => ({ ...prev, diagnosis: e.target.value }))}
                  />
                </div>

                <div className="dp-form-group">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.8rem' }}>
                    <label>Médicaments *</label>
                    <button
                      type="button"
                      onClick={addEditMedication}
                      className="dp-btn dp-btn-success"
                      style={{ padding: '0.3rem 0.8rem' }}
                    >
                      <i className="fas fa-plus"></i> Ajouter
                    </button>
                  </div>

                  {editingPrescription.medications.map((med, index) => (
                    <div key={index} className="dp-medication-card">
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.8rem' }}>
                        <h5 style={{ margin: 0, fontSize: '0.9rem' }}>Médicament #{index + 1}</h5>
                        {editingPrescription.medications.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removeEditMedication(index)}
                            className="dp-btn dp-btn-danger"
                            style={{ padding: '0.15rem 0.4rem' }}
                          >
                            <i className="fas fa-times"></i>
                          </button>
                        )}
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.6rem', marginBottom: '0.6rem' }}>
                        <input
                          type="text"
                          value={med.name}
                          onChange={(e) => updateEditMedication(index, 'name', e.target.value)}
                          placeholder="Nom"
                          required
                        />
                        <input
                          type="text"
                          value={med.dosage}
                          onChange={(e) => updateEditMedication(index, 'dosage', e.target.value)}
                          placeholder="Dosage"
                          required
                        />
                      </div>

                      <input
                        type="text"
                        value={med.frequency}
                        onChange={(e) => updateEditMedication(index, 'frequency', e.target.value)}
                        placeholder="Fréquence"
                        style={{ width: '100%', marginBottom: '0.6rem' }}
                        required
                      />

                      <input
                        type="text"
                        value={med.duration}
                        onChange={(e) => updateEditMedication(index, 'duration', e.target.value)}
                        placeholder="Durée"
                        style={{ width: '100%', marginBottom: '0.6rem' }}
                        required
                      />

                      <textarea
                        value={med.instructions}
                        onChange={(e) => updateEditMedication(index, 'instructions', e.target.value)}
                        placeholder="Instructions"
                        style={{ minHeight: '50px' }}
                      />
                    </div>
                  ))}
                </div>

                <div className="dp-form-group">
                  <label>Instructions générales</label>
                  <textarea
                    value={editingPrescription.instructions}
                    onChange={(e) => setEditingPrescription(prev => ({ ...prev, instructions: e.target.value }))}
                    style={{ minHeight: '80px' }}
                  />
                </div>

                <div className="dp-modal-footer">
                  <button
                    type="button"
                    onClick={() => setShowEditModal(false)}
                    className="dp-btn dp-btn-danger"
                  >
                    Annuler
                  </button>
                  <button
                    type="submit"
                    className="dp-btn dp-btn-primary"
                  >
                    Enregistrer
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* ===== MODALE DE VISUALISATION ===== */}
      {showPrescriptionView && selectedPrescription && (
        <div className="dp-modal-overlay" onClick={handleClosePrescriptionView}>
          <div className="dp-modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '800px' }}>
            <PrescriptionView
              prescription={selectedPrescription}
              onClose={handleClosePrescriptionView}
            />
          </div>
        </div>
      )}

      {/* ===== NOTIFICATION ===== */}
      {message.text && (
        <div className={`dp-notification ${message.type || 'info'}`}>
          <i className={`fas ${
            message.type === 'success' ? 'fa-check-circle' :
            message.type === 'error'   ? 'fa-exclamation-circle' :
            'fa-info-circle'
          }`}></i>
          <span className="dp-notification-text">{message.text}</span>
          <button
            className="dp-close-btn"
            onClick={() => setMessage({ text: '', type: '' })}
          >
            <i className="fas fa-times"></i>
          </button>
        </div>
      )}
    </>
  );
};

export default DoctorPrescriptions;