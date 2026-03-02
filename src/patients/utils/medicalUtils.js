// src/patients/utils/medicalUtils.js - Utilitaires pour le dossier médical

/**
 * ========================================
 * CALCULS MÉDICAUX
 * ========================================
 */

/**
 * Calcule l'âge à partir de la date de naissance
 * @param {string|Date} dateOfBirth - Date de naissance
 * @returns {number|null} Âge en années ou null si invalide
 */
export const calculateAge = (dateOfBirth) => {
  if (!dateOfBirth) return null;
  
  try {
    const today = new Date();
    const birthDate = new Date(dateOfBirth);
    
    // Validation de la date
    if (isNaN(birthDate.getTime())) return null;
    if (birthDate > today) return null; // Date future invalide
    
    let age = today.getFullYear() - birthDate.getFullYear();
    const monthDiff = today.getMonth() - birthDate.getMonth();
    
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
      age--;
    }
    
    return age >= 0 ? age : null;
  } catch (error) {
    console.error('Erreur calcul âge:', error);
    return null;
  }
};

/**
 * Calcule le BMI (Body Mass Index / Indice de Masse Corporelle)
 * @param {number} weight - Poids en kg
 * @param {number} height - Taille en cm
 * @returns {number|null} BMI arrondi à une décimale ou null
 */
export const calculateBMI = (weight, height) => {
  if (!weight || !height || height === 0) return null;
  if (weight <= 0 || height <= 0) return null;
  
  const heightInMeters = height / 100;
  const bmi = weight / (heightInMeters * heightInMeters);
  
  return Math.round(bmi * 10) / 10;
};

/**
 * Détermine la catégorie BMI selon l'OMS
 * @param {number} bmi - Indice de masse corporelle
 * @returns {Object} Objet contenant label, color, icon, et description
 */
export const getBMICategory = (bmi) => {
  if (!bmi || bmi < 0) {
    return { 
      label: 'Non défini', 
      color: 'default', 
      icon: '❓',
      description: 'IMC non calculable',
      range: 'N/A'
    };
  }
  
  if (bmi < 16) {
    return { 
      label: 'Maigreur sévère', 
      color: 'error', 
      icon: '🔴',
      description: 'Nécessite une attention médicale urgente',
      range: '< 16'
    };
  }
  
  if (bmi < 18.5) {
    return { 
      label: 'Sous-poids', 
      color: 'warning', 
      icon: '⚠️',
      description: 'Poids insuffisant pour la taille',
      range: '16 - 18.5'
    };
  }
  
  if (bmi < 25) {
    return { 
      label: 'Poids normal', 
      color: 'success', 
      icon: '✅',
      description: 'Poids idéal pour la santé',
      range: '18.5 - 25'
    };
  }
  
  if (bmi < 30) {
    return { 
      label: 'Surpoids', 
      color: 'warning', 
      icon: '⚠️',
      description: 'Risque accru pour la santé',
      range: '25 - 30'
    };
  }
  
  if (bmi < 35) {
    return { 
      label: 'Obésité modérée', 
      color: 'error', 
      icon: '🔴',
      description: 'Risque important pour la santé',
      range: '30 - 35'
    };
  }
  
  return { 
    label: 'Obésité sévère', 
    color: 'error', 
    icon: '🔴',
    description: 'Nécessite un suivi médical',
    range: '≥ 35'
  };
};

/**
 * Calcule le poids idéal selon la formule de Lorentz
 * @param {number} height - Taille en cm
 * @param {string} gender - Genre ('M' ou 'F')
 * @returns {number|null} Poids idéal en kg
 */
export const calculateIdealWeight = (height, gender) => {
  if (!height || height <= 0) return null;
  if (!gender) return null;
  
  const heightInCm = height;
  const genderUpper = gender.toUpperCase();
  
  if (genderUpper === 'M' || genderUpper === 'MALE' || genderUpper === 'HOMME') {
    return Math.round(heightInCm - 100 - ((heightInCm - 150) / 4));
  } else if (genderUpper === 'F' || genderUpper === 'FEMALE' || genderUpper === 'FEMME') {
    return Math.round(heightInCm - 100 - ((heightInCm - 150) / 2.5));
  }
  
  return null;
};

/**
 * Analyse la pression artérielle
 * @param {number} systolic - Pression systolique (mmHg)
 * @param {number} diastolic - Pression diastolique (mmHg)
 * @returns {Object} Catégorie et recommandations
 */
export const analyzeBP = (systolic, diastolic) => {
  if (!systolic || !diastolic) {
    return {
      category: 'Non défini',
      color: 'default',
      severity: 'unknown',
      recommendation: 'Données manquantes',
    };
  }
  
  if (systolic < 90 || diastolic < 60) {
    return {
      category: 'Hypotension',
      color: 'warning',
      severity: 'low',
      recommendation: 'Tension basse - Consultation recommandée',
    };
  }
  
  if (systolic < 120 && diastolic < 80) {
    return {
      category: 'Normal',
      color: 'success',
      severity: 'normal',
      recommendation: 'Tension artérielle optimale',
    };
  }
  
  if (systolic < 130 && diastolic < 85) {
    return {
      category: 'Normal élevé',
      color: 'info',
      severity: 'elevated',
      recommendation: 'Surveillance conseillée',
    };
  }
  
  if (systolic < 140 || diastolic < 90) {
    return {
      category: 'Hypertension légère',
      color: 'warning',
      severity: 'stage1',
      recommendation: 'Suivi médical nécessaire',
    };
  }
  
  if (systolic < 160 || diastolic < 100) {
    return {
      category: 'Hypertension modérée',
      color: 'error',
      severity: 'stage2',
      recommendation: 'Traitement médicamenteux recommandé',
    };
  }
  
  return {
    category: 'Hypertension sévère',
    color: 'error',
    severity: 'stage3',
    recommendation: 'Consultation urgente requise',
  };
};

/**
 * ========================================
 * FORMATAGE ET VALIDATION
 * ========================================
 */

/**
 * Formate une date en français
 * @param {string|Date} date - Date à formater
 * @param {Object} options - Options de formatage
 * @returns {string} Date formatée
 */
export const formatDate = (date, options = {}) => {
  if (!date) return 'Non défini';
  
  try {
    const dateObj = new Date(date);
    if (isNaN(dateObj.getTime())) return 'Date invalide';
    
    const defaultOptions = {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      ...options,
    };
    
    return dateObj.toLocaleDateString('fr-FR', defaultOptions);
  } catch (error) {
    console.error('Erreur formatage date:', error);
    return 'Date invalide';
  }
};

/**
 * Formate une date avec l'heure
 * @param {string|Date} date - Date à formater
 * @returns {string} Date et heure formatées
 */
export const formatDateTime = (date) => {
  if (!date) return 'Non défini';
  
  try {
    const dateObj = new Date(date);
    if (isNaN(dateObj.getTime())) return 'Date invalide';
    
    return dateObj.toLocaleString('fr-FR', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch (error) {
    return 'Date invalide';
  }
};

/**
 * Calcule le temps écoulé depuis une date
 * @param {string|Date} date - Date de référence
 * @returns {string} Temps écoulé formaté
 */
export const getTimeAgo = (date) => {
  if (!date) return 'Jamais';
  
  try {
    const now = new Date();
    const past = new Date(date);
    const diffMs = now - past;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);
    
    if (diffMins < 1) return 'À l\'instant';
    if (diffMins < 60) return `Il y a ${diffMins} min`;
    if (diffHours < 24) return `Il y a ${diffHours}h`;
    if (diffDays === 1) return 'Hier';
    if (diffDays < 7) return `Il y a ${diffDays} jours`;
    if (diffDays < 30) return `Il y a ${Math.floor(diffDays / 7)} semaines`;
    if (diffDays < 365) return `Il y a ${Math.floor(diffDays / 30)} mois`;
    return `Il y a ${Math.floor(diffDays / 365)} ans`;
  } catch (error) {
    return 'Date invalide';
  }
};

/**
 * Formate un numéro de téléphone sénégalais
 * @param {string} phone - Numéro de téléphone
 * @returns {string} Numéro formaté
 */
export const formatPhoneNumber = (phone) => {
  if (!phone) return 'Non défini';
  
  // Nettoie le numéro
  const cleaned = phone.replace(/\D/g, '');
  
  // Format pour numéros sénégalais: +221 XX XXX XX XX
  if (cleaned.startsWith('221') && cleaned.length === 12) {
    return `+221 ${cleaned.slice(3, 5)} ${cleaned.slice(5, 8)} ${cleaned.slice(8, 10)} ${cleaned.slice(10, 12)}`;
  }
  
  // Format international générique
  if (cleaned.length >= 10) {
    return `+${cleaned}`;
  }
  
  return phone;
};

/**
 * Valide un email
 * @param {string} email - Email à valider
 * @returns {boolean} True si valide
 */
export const isValidEmail = (email) => {
  if (!email) return false;
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
};

/**
 * Valide un numéro de téléphone sénégalais
 * @param {string} phone - Numéro à valider
 * @returns {boolean} True si valide
 */
export const isValidSenegalPhone = (phone) => {
  if (!phone) return false;
  const cleaned = phone.replace(/\D/g, '');
  // Format: 221XXXXXXXXX (12 chiffres) ou 7XXXXXXXX (9 chiffres local)
  return (cleaned.startsWith('221') && cleaned.length === 12) || 
         (cleaned.startsWith('7') && cleaned.length === 9) ||
         (cleaned.startsWith('3') && cleaned.length === 9);
};

/**
 * ========================================
 * ANALYSE DE DONNÉES
 * ========================================
 */

/**
 * Calcule le pourcentage de complétude du profil
 * @param {Object} patientData - Données du patient
 * @returns {number} Pourcentage de complétude (0-100)
 */
export const calculateCompleteness = (patientData) => {
  if (!patientData) return 0;

  const requiredFields = [
    // Informations personnelles essentielles (poids élevé)
    { value: patientData.user?.firstname, weight: 2 },
    { value: patientData.user?.lastname, weight: 2 },
    { value: patientData.user?.email, weight: 1.5 },
    { value: patientData.user?.phone, weight: 1.5 },
    { value: patientData.patient?.gender, weight: 1 },
    { value: patientData.patient?.dateOfBirth, weight: 2 },
    
    // Informations médicales essentielles
    { value: patientData.user?.bloodType, weight: 1.5 },
    { value: patientData.patient?.height, weight: 1 },
    { value: patientData.patient?.weight, weight: 1 },
    
    // Données médicales (peuvent être vides initialement)
    { value: patientData.patient?.allergies !== undefined, weight: 1 },
    { value: patientData.patient?.chronicConditions !== undefined, weight: 1 },
    { value: patientData.patient?.medicalHistory !== undefined, weight: 0.5 },
    { value: patientData.patient?.vaccinations !== undefined, weight: 0.5 },
  ];

  const totalWeight = requiredFields.reduce((sum, field) => sum + field.weight, 0);
  
  const completedWeight = requiredFields.reduce((sum, field) => {
    if (typeof field.value === 'boolean') {
      return sum + (field.value ? field.weight : 0);
    }
    if (Array.isArray(field.value)) {
      return sum + (field.value.length >= 0 ? field.weight : 0);
    }
    const isValid = field.value && field.value.toString().trim() !== '';
    return sum + (isValid ? field.weight : 0);
  }, 0);

  return Math.min(100, Math.round((completedWeight / totalWeight) * 100));
};

/**
 * Génère un résumé médical structuré
 * @param {Object} patientData - Données du patient
 * @returns {Object} Résumé médical
 */
export const generateMedicalSummary = (patientData) => {
  if (!patientData?.patient) return null;

  const now = new Date();
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  
  const recentVitalSigns = patientData.patient.vitalSigns?.filter(vs => 
    new Date(vs.date) > thirtyDaysAgo
  ) || [];

  const criticalAllergies = patientData.patient.allergies?.filter(a => 
    a.severity === 'sévère' || a.severity === 'anaphylaxie' || a.severity === 'critique'
  ) || [];

  const activeTreatments = patientData.patient.currentTreatments?.filter(t => 
    t.status === 'actif' || t.status === 'en cours'
  ) || [];

  const upToDateVaccinations = patientData.patient.vaccinations?.filter(v => 
    v.status === 'à jour' || v.status === 'valide'
  ) || [];

  return {
    // Statistiques générales
    totalConditions: patientData.patient.chronicConditions?.length || 0,
    totalAllergies: patientData.patient.allergies?.length || 0,
    criticalAllergies: criticalAllergies.length,
    totalTreatments: activeTreatments.length,
    totalMedicalHistory: patientData.patient.medicalHistory?.length || 0,
    totalVaccinations: patientData.patient.vaccinations?.length || 0,
    upToDateVaccinations: upToDateVaccinations.length,
    
    // Signes vitaux
    hasRecentVitals: recentVitalSigns.length > 0,
    lastVitalSignsDate: recentVitalSigns[0]?.date || null,
    vitalSignsCount: recentVitalSigns.length,
    
    // Alertes et indicateurs
    hasAlerts: criticalAllergies.length > 0 || 
               (patientData.patient.chronicConditions?.length || 0) > 0,
    needsVitalsUpdate: recentVitalSigns.length === 0,
    completenessScore: calculateCompleteness(patientData),
  };
};

/**
 * Extrait les badges pour les onglets
 * @param {Object} patientData - Données du patient
 * @returns {Array} Tableau de badges
 */
export const extractTabBadges = (patientData) => {
  if (!patientData?.patient) return Array(5).fill(0);

  const criticalAllergies = patientData.patient.allergies?.filter(a => 
    a.severity === 'sévère' || a.severity === 'anaphylaxie'
  ).length || 0;

  const activeTreatments = patientData.patient.currentTreatments?.filter(t => 
    t.status === 'actif'
  ).length || 0;

  const hasRecentVitals = patientData.patient.vitalSigns?.length > 0;

  return [
    patientData.patient.medicalHistory?.length || 0,
    criticalAllergies,
    activeTreatments,
    hasRecentVitals ? '✓' : '!',
    patientData.patient.vaccinations?.length || 0,
  ];
};

/**
 * ========================================
 * HELPERS DIVERS
 * ========================================
 */

/**
 * Détermine la couleur selon la gravité
 * @param {string} severity - Niveau de gravité
 * @returns {string} Couleur MUI
 */
export const getSeverityColor = (severity) => {
  const severityMap = {
    'légère': 'info',
    'modérée': 'warning',
    'sévère': 'error',
    'critique': 'error',
    'anaphylaxie': 'error',
    'faible': 'success',
    'moyen': 'warning',
    'élevé': 'error',
  };
  
  return severityMap[severity?.toLowerCase()] || 'default';
};

/**
 * Génère un ID unique
 * @returns {string} ID unique
 */
export const generateId = () => {
  return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
};

/**
 * Trie un tableau par date (plus récent en premier)
 * @param {Array} array - Tableau à trier
 * @param {string} dateField - Champ contenant la date
 * @returns {Array} Tableau trié
 */
export const sortByDateDesc = (array, dateField = 'date') => {
  if (!Array.isArray(array)) return [];
  
  return [...array].sort((a, b) => {
    const dateA = new Date(a[dateField]);
    const dateB = new Date(b[dateField]);
    return dateB - dateA;
  });
};

/**
 * Filtre les éléments actifs
 * @param {Array} array - Tableau à filtrer
 * @param {string} statusField - Champ contenant le statut
 * @returns {Array} Éléments actifs
 */
export const filterActive = (array, statusField = 'status') => {
  if (!Array.isArray(array)) return [];
  
  return array.filter(item => 
    item[statusField] === 'actif' || 
    item[statusField] === 'en cours' ||
    item[statusField] === 'active'
  );
};

export default {
  // Calculs médicaux
  calculateAge,
  calculateBMI,
  getBMICategory,
  calculateIdealWeight,
  analyzeBP,
  
  // Formatage
  formatDate,
  formatDateTime,
  getTimeAgo,
  formatPhoneNumber,
  
  // Validation
  isValidEmail,
  isValidSenegalPhone,
  
  // Analyse
  calculateCompleteness,
  generateMedicalSummary,
  extractTabBadges,
  
  // Helpers
  getSeverityColor,
  generateId,
  sortByDateDesc,
  filterActive,
};