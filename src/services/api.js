// src/services/api.js - VERSION COMPLÈTE AVEC ALLERGIES ET VACCINATIONS
import axios from 'axios';

// =====================================================
// CONFIGURATION
// =====================================================
const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';
const API_TIMEOUT = parseInt(process.env.REACT_APP_API_TIMEOUT) || 30000;

// =====================================================
// CACHE SYSTEM
// =====================================================
class ApiCache {
  constructor(defaultTTL = 5 * 60 * 1000) {
    this.cache = new Map();
    this.defaultTTL = defaultTTL;
  }

  set(key, data, ttl = this.defaultTTL) {
    this.cache.set(key, {
      data,
      expiry: Date.now() + ttl,
    });
  }

  get(key) {
    const item = this.cache.get(key);
    if (!item) return null;
    
    if (Date.now() > item.expiry) {
      this.cache.delete(key);
      return null;
    }
    
    return item.data;
  }

  delete(key) {
    this.cache.delete(key);
  }

  clear() {
    this.cache.clear();
  }

  size() {
    return this.cache.size;
  }
}

const cache = new ApiCache();
const pendingRequests = new Map();

// =====================================================
// AXIOS INSTANCE
// =====================================================
const axiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: API_TIMEOUT,
  headers: {
    'Content-Type': 'application/json',
    'X-Application': 'MedicalApp',
  },
  validateStatus: (status) => status < 500,
});

// =====================================================
// INTERCEPTORS
// =====================================================
axiosInstance.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    // Empêcher les requêtes en double
    const requestId = `${config.method}_${config.url}_${JSON.stringify(config.params || config.data || '')}`;
    config.requestId = requestId;

    if (pendingRequests.has(requestId)) {
      return Promise.reject(new Error('Request already in progress'));
    }
    pendingRequests.set(requestId, true);

    // Log développement
    if (process.env.NODE_ENV === 'development') {
      console.log(`🔵 [API] ${config.method?.toUpperCase()} ${config.url}`);
    }

    return config;
  },
  (error) => {
    console.error('❌ [API Request Error]', error);
    return Promise.reject(error);
  }
);

axiosInstance.interceptors.response.use(
  (response) => {
    if (response.config.requestId) {
      pendingRequests.delete(response.config.requestId);
    }

    if (process.env.NODE_ENV === 'development') {
      console.log(`✅ [API] ${response.config.method?.toUpperCase()} ${response.config.url}`, {
        status: response.status,
        data: response.data,
      });
    }

    // ✅ CORRECTION CRITIQUE : Retourner la réponse COMPLÈTE
    return response;
  },
  async (error) => {
    if (error.config?.requestId) {
      pendingRequests.delete(error.config.requestId);
    }

    console.error('❌ [API Error]', {
      url: error.config?.url,
      method: error.config?.method,
      status: error.response?.status,
      message: error.message,
    });

    // Gestion du token expiré
    if (error.response?.status === 401 && !error.config._retry) {
      error.config._retry = true;
      
      try {
        const refreshToken = localStorage.getItem('refreshToken');
        if (!refreshToken) throw new Error('No refresh token');
        
        const { data } = await axios.post(`${API_BASE_URL}/auth/refresh`, { refreshToken });
        
        localStorage.setItem('token', data.accessToken);
        if (data.refreshToken) {
          localStorage.setItem('refreshToken', data.refreshToken);
        }
        
        error.config.headers.Authorization = `Bearer ${data.accessToken}`;
        return axiosInstance(error.config);
      } catch (refreshError) {
        localStorage.removeItem('token');
        localStorage.removeItem('refreshToken');
        localStorage.removeItem('user');
        window.location.href = `/login`;
        return Promise.reject({
          code: 'SESSION_EXPIRED',
          message: 'Votre session a expiré.',
        });
      }
    }

    // Gestion structurée des erreurs
    const errorResponse = {
      timestamp: new Date().toISOString(),
      url: error.config?.url,
      method: error.config?.method,
    };

    if (error.response) {
      Object.assign(errorResponse, {
        status: error.response.status,
        data: error.response.data,
        message: error.response.data?.message || getErrorMessage(error.response.status),
        code: error.response.data?.code || `HTTP_${error.response.status}`,
      });
    } else if (error.request) {
      Object.assign(errorResponse, {
        status: 0,
        message: 'Impossible de contacter le serveur.',
        code: 'NETWORK_ERROR',
      });
    } else {
      Object.assign(errorResponse, {
        status: 0,
        message: 'Erreur de configuration de la requête',
        code: 'CLIENT_ERROR',
      });
    }

    return Promise.reject(errorResponse);
  }
);

// =====================================================
// HELPER FUNCTIONS
// =====================================================
const getErrorMessage = (status) => {
  const messages = {
    400: 'Requête invalide.',
    401: 'Authentification requise.',
    403: 'Permissions insuffisantes.',
    404: 'Ressource non trouvée.',
    409: 'Conflit de données.',
    422: 'Données invalides.',
    429: 'Trop de requêtes.',
    500: 'Erreur serveur.',
    502: 'Serveur inaccessible.',
    503: 'Service indisponible.',
    504: 'Timeout.',
  };
  return messages[status] || 'Erreur inattendue.';
};

const generateCacheKey = (url, params = {}) => {
  return `${url}_${JSON.stringify(params)}`;
};

// =====================================================
// FONCTIONS SPÉCIFIQUES POUR VITAL SIGNS
// =====================================================

/**
 * Formate les données Vital Signs pour l'API
 */
const formatVitalSignData = (data) => {
  return {
    date: data.date || new Date().toISOString(),
    bloodPressure: data.bloodPressureSystolic || data.bloodPressureDiastolic ? {
      systolic: data.bloodPressureSystolic,
      diastolic: data.bloodPressureDiastolic,
    } : null,
    heartRate: data.heartRate,
    temperature: data.temperature,
    weight: data.weight,
    height: data.height,
    oxygenSaturation: data.oxygenSaturation,
    bloodSugar: data.bloodSugar,
    respiratoryRate: data.respiratoryRate,
    painLevel: data.painLevel || 0,
    notes: data.notes || '',
  };
};

/**
 * Formate les données Allergies pour l'API
 */
const formatAllergyData = (data) => {
  return {
    name: data.name,
    type: data.type,
    severity: data.severity || 'modérée',
    symptoms: data.symptoms || '',
    diagnosedDate: data.diagnosedDate || new Date().toISOString(),
    notes: data.notes || '',
    reactionTime: data.reactionTime || 'immédiate',
  };
};

/**
 * Formate les données Vaccinations pour l'API
 */
const formatVaccinationData = (data) => {
  return {
    vaccineName: data.vaccineName,
    date: data.date || new Date().toISOString(),
    lotNumber: data.lotNumber || '',
    nextDueDate: data.nextDueDate || null,
    location: data.location || '',
    reactions: data.reactions || '',
    brand: data.brand || '',
    vaccineType: data.vaccineType || '',
    doseNumber: data.doseNumber || 1,
    totalDoses: data.totalDoses || 1,
    category: data.category || 'RECOMMANDÉ',
    isMandatory: data.isMandatory || false,
    administeredByName: data.administeredByName || 'Professionnel de santé',
    administrationRoute: data.administrationRoute || 'intramusculaire',
    administrationLocation: data.administrationLocation || '',
    validityYears: data.validityYears || 10,
    reaction: data.reaction || 'Aucune',
    reactionNotes: data.reactionNotes || '',
    notes: data.notes || '',
  };
};

/**
 * Extrait les données Vital Signs de la réponse API
 */
const extractVitalSignsFromResponse = (response) => {
  // Vérifier plusieurs formats possibles
  if (response.data?.patient?.vitalSigns) {
    return response.data.patient.vitalSigns;
  }
  if (response.data?.vitalSigns) {
    return response.data.vitalSigns;
  }
  if (Array.isArray(response.data)) {
    return response.data;
  }
  if (response.data?.data?.patient?.vitalSigns) {
    return response.data.data.patient.vitalSigns;
  }
  return response.data || [];
};

/**
 * Extrait les données Allergies de la réponse API
 */
const extractAllergiesFromResponse = (response) => {
  if (response.data?.data?.allergies) {
    return response.data.data.allergies;
  }
  if (response.data?.allergies) {
    return response.data.allergies;
  }
  if (response.data?.data?.data?.allergies) {
    return response.data.data.data.allergies;
  }
  return [];
};

/**
 * Extrait les données Vaccinations de la réponse API
 */
const extractVaccinationsFromResponse = (response) => {
  // Vérifier plusieurs formats possibles
  if (response.data?.patient?.vaccinations) {
    return response.data.patient.vaccinations;
  }
  if (response.data?.vaccinations) {
    return response.data.vaccinations;
  }
  if (Array.isArray(response.data)) {
    return response.data;
  }
  if (response.data?.data?.vaccinations) {
    return response.data.data.vaccinations;
  }
  if (response.data?.data?.data?.vaccinations) {
    return response.data.data.data.vaccinations;
  }
  return [];
};
/**
 * Formater les données Treatment
 */
const formatTreatmentData = (data) => {
  return {
    medicationName: data.medicationName,
    genericName: data.genericName || '',
    dosage: data.dosage,
    frequency: data.frequency,
    route: data.route || 'orale',
    startDate: data.startDate || new Date().toISOString(),
    endDate: data.endDate || null,
    prescribedBy: data.prescribedBy || null,
    reason: data.reason || '',
    sideEffects: data.sideEffects || '',
    instructions: data.instructions || '',
    active: data.active !== undefined ? data.active : true,
  };
};

/**
 * Extraire les traitements de la réponse API
 */
const extractTreatmentsFromResponse = (response) => {
  if (response.patient?.currentTreatments) {
    return response.patient.currentTreatments;
  }
  if (response.currentTreatments) {
    return response.currentTreatments;
  }
  if (response.data?.patient?.currentTreatments) {
    return response.data.patient.currentTreatments;
  }
  if (response.data?.currentTreatments) {
    return response.data.currentTreatments;
  }
  if (Array.isArray(response.data)) {
    return response.data;
  }
  if (Array.isArray(response)) {
    return response;
  }
  return [];
};

// =====================================================
// API PRINCIPALE - COMPLÈTE AVEC ALLERGIES ET VACCINATIONS
// =====================================================

const api = {
  // ===================================================
  // MÉTHODES DIRECTES
  // ===================================================
  
  post: (url, data, config = {}) => {
    return axiosInstance.post(url, data, config);
  },

  put: (url, data, config = {}) => {
    return axiosInstance.put(url, data, config);
  },

  delete: (url, config = {}) => {
    return axiosInstance.delete(url, config);
  },

  get: (url, config = {}) => {
    return axiosInstance.get(url, config);
  },

  // ===================================================
  // GESTION DES PATIENTS ET DOSSIERS MÉDICAUX
  // ===================================================
  patients: {
    // Récupération globale
    getById: (id, config = {}) => axiosInstance.get(`/patients/${id}`, config),
    
    // CRUD de base
    getAll: (params = {}, config = {}) => 
      axiosInstance.get('/patients', { params, ...config }),
    create: (data, config = {}) => axiosInstance.post('/patients', data, config),
    update: (id, data, config = {}) => 
      axiosInstance.put(`/patients/${id}`, data, config),
    delete: (id, config = {}) => axiosInstance.delete(`/patients/${id}`, config),

    // =================================================
    // VITAL SIGNS - MÉTHODES SPÉCIFIQUES
    // =================================================
    
    getVitalSigns: (patientId, params = {}, config = {}) => {
      const cacheKey = generateCacheKey(`/patients/${patientId}/vital-signs`, params);
      const cached = cache.get(cacheKey);
      
      if (cached && config.useCache !== false) {
        return Promise.resolve(cached);
      }

      return axiosInstance.get(`/patients/${patientId}/vital-signs`, { params, ...config })
        .then(response => {
          const data = response.data;
          cache.set(cacheKey, data);
          return data;
        });
    },

    getVitalSign: (patientId, vitalSignId, config = {}) => {
      return axiosInstance.get(`/patients/${patientId}/vital-signs/${vitalSignId}`, config);
    },

    addVitalSigns: (patientId, data, config = {}) => {
      const formattedData = formatVitalSignData(data);
      
      // Invalider le cache
      const cacheKey = generateCacheKey(`/patients/${patientId}/vital-signs`);
      cache.delete(cacheKey);

      return axiosInstance.post(`/patients/${patientId}/vital-signs`, formattedData, config);
    },

    updateVitalSigns: (patientId, vitalSignId, data, config = {}) => {
      const formattedData = formatVitalSignData(data);
      
      // Invalider le cache
      const cacheKey = generateCacheKey(`/patients/${patientId}/vital-signs`);
      cache.delete(cacheKey);

      return axiosInstance.put(`/patients/${patientId}/vital-signs/${vitalSignId}`, formattedData, config);
    },

    deleteVitalSigns: (patientId, vitalSignId, config = {}) => {
      // Invalider le cache
      const cacheKey = generateCacheKey(`/patients/${patientId}/vital-signs`);
      cache.delete(cacheKey);

      return axiosInstance.delete(`/patients/${patientId}/vital-signs/${vitalSignId}`, config);
    },

    // =================================================
    // ALLERGIES - MÉTHODES COMPLÈTES
    // =================================================

    getAllergies: (patientId, params = {}, config = {}) => {
      const cacheKey = generateCacheKey(`/patients/${patientId}/allergies`, params);
      const cached = cache.get(cacheKey);
      
      if (cached && config.useCache !== false) {
        return Promise.resolve(cached);
      }

      return axiosInstance.get(`/patients/${patientId}/allergies`, { params, ...config })
        .then(response => {
          const data = response.data;
          cache.set(cacheKey, data);
          return data;
        });
    },

    getAllergy: (patientId, allergyId, config = {}) => {
      return axiosInstance.get(`/patients/${patientId}/allergies/${allergyId}`, config);
    },

    addAllergy: (patientId, data, config = {}) => {
      // Validation des données requises
      if (!data.name || !data.type) {
        return Promise.reject({
          code: 'VALIDATION_ERROR',
          message: 'Le nom et le type sont obligatoires'
        });
      }

      const formattedData = formatAllergyData(data);
      
      // Invalider le cache
      const cacheKey = generateCacheKey(`/patients/${patientId}/allergies`);
      cache.delete(cacheKey);

      return axiosInstance.post(`/patients/${patientId}/allergies`, formattedData, config)
        .then(response => response.data);
    },

    updateAllergy: (patientId, allergyId, data, config = {}) => {
      const formattedData = formatAllergyData(data);
      
      // Invalider le cache
      const cacheKey = generateCacheKey(`/patients/${patientId}/allergies`);
      cache.delete(cacheKey);

      return axiosInstance.put(`/patients/${patientId}/allergies/${allergyId}`, formattedData, config)
        .then(response => response.data);
    },

    deleteAllergy: (patientId, allergyId, config = {}) => {
      // Invalider le cache
      const cacheKey = generateCacheKey(`/patients/${patientId}/allergies`);
      cache.delete(cacheKey);

      return axiosInstance.delete(`/patients/${patientId}/allergies/${allergyId}`, config)
        .then(response => response.data);
    },

    getSevereAllergies: (patientId, config = {}) => {
      return axiosInstance.get(`/patients/${patientId}/allergies/severe`, config)
        .then(response => response.data);
    },

    hasAllergy: async (patientId, allergyName, config = {}) => {
      try {
        const response = await axiosInstance.get(`/patients/${patientId}/allergies`, config);
        const allergies = extractAllergiesFromResponse(response);
        
        return {
          hasAllergy: allergies.some(a => 
            a.name.toLowerCase().includes(allergyName.toLowerCase())
          ),
          allergies: allergies
        };
      } catch (error) {
        return {
          hasAllergy: false,
          error: error.message
        };
      }
    },

    // =================================================
    // VACCINATIONS - MÉTHODES COMPLÈTES
    // Pattern identique à VitalSigns et Allergies pour cohérence
    // =================================================

    getVaccinations: (patientId, params = {}, config = {}) => {
      const cacheKey = generateCacheKey(`/patients/${patientId}/vaccinations`, params);
      const cached = cache.get(cacheKey);
      
      if (cached && config.useCache !== false) {
        return Promise.resolve(cached);
      }

      return axiosInstance.get(`/patients/${patientId}/vaccinations`, { params, ...config })
        .then(response => {
          const data = response.data;
          cache.set(cacheKey, data);
          return data;
        });
    },

    getVaccination: (patientId, vaccinationId, config = {}) => {
      return axiosInstance.get(`/patients/${patientId}/vaccinations/${vaccinationId}`, config);
    },

    addVaccination: (patientId, data, config = {}) => {
      // Validation des données requises
      if (!data.vaccineName) {
        return Promise.reject({
          code: 'VALIDATION_ERROR',
          message: 'Le nom du vaccin est obligatoire'
        });
      }

      const formattedData = formatVaccinationData(data);
      
      // Invalider le cache
      const cacheKey = generateCacheKey(`/patients/${patientId}/vaccinations`);
      cache.delete(cacheKey);

      return axiosInstance.post(`/patients/${patientId}/vaccinations`, formattedData, config)
        .then(response => response.data);
    },

    updateVaccination: (patientId, vaccinationId, data, config = {}) => {
      const formattedData = formatVaccinationData(data);
      
      // Invalider le cache
      const cacheKey = generateCacheKey(`/patients/${patientId}/vaccinations`);
      cache.delete(cacheKey);

      return axiosInstance.put(`/patients/${patientId}/vaccinations/${vaccinationId}`, formattedData, config)
        .then(response => response.data);
    },

    deleteVaccination: (patientId, vaccinationId, config = {}) => {
      // Invalider le cache
      const cacheKey = generateCacheKey(`/patients/${patientId}/vaccinations`);
      cache.delete(cacheKey);

      return axiosInstance.delete(`/patients/${patientId}/vaccinations/${vaccinationId}`, config)
        .then(response => response.data);
    },

    getOverdueVaccinations: (patientId, config = {}) => {
      return axiosInstance.get(`/patients/${patientId}/vaccinations/overdue/list`, config)
        .then(response => response.data);
    },

    getVaccinationCoverage: (patientId, config = {}) => {
      return axiosInstance.get(`/patients/${patientId}/vaccinations/coverage/stats`, config)
        .then(response => response.data);
    },

    hasVaccination: async (patientId, vaccineName, config = {}) => {
      try {
        const response = await axiosInstance.get(`/patients/${patientId}/vaccinations`, config);
        const vaccinations = extractVaccinationsFromResponse(response);
        
        const foundVaccination = vaccinations.find(v => 
          v.vaccineName.toLowerCase().includes(vaccineName.toLowerCase())
        );

        return {
          hasVaccination: !!foundVaccination,
          vaccination: foundVaccination,
          vaccinations: vaccinations
        };
      } catch (error) {
        return {
          hasVaccination: false,
          error: error.message
        };
      }
    },

    getNextVaccinationDueDate: async (patientId, vaccineName, config = {}) => {
      try {
        const response = await axiosInstance.get(`/patients/${patientId}/vaccinations`, config);
        const vaccinations = extractVaccinationsFromResponse(response);
        
        // Trouver toutes les vaccinations pour ce vaccin
        const vaccineEntries = vaccinations.filter(v => 
          v.vaccineName.toLowerCase().includes(vaccineName.toLowerCase())
        );
        
        if (vaccineEntries.length === 0) {
          return {
            nextDue: null,
            message: 'Aucune vaccination trouvée pour ce vaccin'
          };
        }
        
        // Trier par date (plus récent en premier)
        const sortedEntries = vaccineEntries.sort((a, b) => 
          new Date(b.date) - new Date(a.date)
        );
        
        const latest = sortedEntries[0];
        
        // Priorité à nextDueDate
        if (latest.nextDueDate) {
          return {
            nextDue: new Date(latest.nextDueDate),
            lastVaccination: new Date(latest.date),
            vaccineName: latest.vaccineName
          };
        }
        
        // Sinon calculer à partir de la date et validité
        if (latest.date && latest.validityYears) {
          const lastVaccDate = new Date(latest.date);
          const nextDue = new Date(lastVaccDate);
          nextDue.setFullYear(nextDue.getFullYear() + latest.validityYears);
          
          return {
            nextDue: nextDue,
            lastVaccination: lastVaccDate,
            vaccineName: latest.vaccineName,
            calculated: true
          };
        }
        
        return {
          nextDue: null,
          message: 'Impossible de calculer la prochaine date'
        };
        
      } catch (error) {
        return {
          nextDue: null,
          error: error.message
        };
      }
    },

    getVaccinationSchedule: async (patientId, ageGroup = 'adulte', config = {}) => {
      try {
        // Récupérer toutes les vaccinations du patient
        const response = await axiosInstance.get(`/patients/${patientId}/vaccinations`, config);
        const patientVaccinations = extractVaccinationsFromResponse(response);
        
        // Calendrier vaccinal standard (simplifié)
        const standardSchedule = {
          enfant: [
            { vaccine: 'BCG', age: 'naissance', mandatory: true, validityYears: 15 },
            { vaccine: 'DTaP', age: '2 mois', mandatory: true, validityYears: 10 },
            { vaccine: 'DTaP', age: '4 mois', mandatory: true, validityYears: 10 },
            { vaccine: 'DTaP', age: '11 mois', mandatory: true, validityYears: 10 },
            { vaccine: 'ROR', age: '12 mois', mandatory: true, validityYears: 30 },
            { vaccine: 'Méningocoque C', age: '12 mois', mandatory: true, validityYears: 5 },
          ],
          adulte: [
            { vaccine: 'DTP', age: 'tous les 20 ans', mandatory: false, validityYears: 20 },
            { vaccine: 'Grippe', age: 'annuel', mandatory: false, validityYears: 1 },
            { vaccine: 'Coqueluche', age: '25 ans', mandatory: false, validityYears: 10 },
          ],
          senior: [
            { vaccine: 'Grippe', age: 'annuel', mandatory: false, validityYears: 1 },
            { vaccine: 'Pneumocoque', age: 'après 65 ans', mandatory: false, validityYears: 5 },
            { vaccine: 'Zona', age: '65 ans', mandatory: false, validityYears: 10 },
          ]
        };
        
        const schedule = standardSchedule[ageGroup] || standardSchedule.adulte;
        
        // Enrichir le calendrier avec les données du patient
        const enrichedSchedule = schedule.map(item => {
          // Trouver si le patient a déjà reçu ce vaccin
          const patientVacc = patientVaccinations.find(v => 
            v.vaccineName.toLowerCase().includes(item.vaccine.toLowerCase())
          );
          
          // Calculer la prochaine date si vacciné
          let nextDue = null;
          let status = 'à faire';
          let priority = item.mandatory ? 'élevée' : 'moyenne';
          
          if (patientVacc) {
            status = 'reçu';
            priority = 'complété';
            
            if (patientVacc.nextDueDate) {
              nextDue = new Date(patientVacc.nextDueDate);
            } else if (patientVacc.date && patientVacc.validityYears) {
              const lastDate = new Date(patientVacc.date);
              nextDue = new Date(lastDate);
              nextDue.setFullYear(nextDue.getFullYear() + patientVacc.validityYears);
            }
            
            // Vérifier si en retard
            if (nextDue && nextDue < new Date()) {
              status = 'en retard';
              priority = 'critique';
            }
          }
          
          return {
            ...item,
            received: !!patientVacc,
            patientVaccination: patientVacc,
            nextDue: nextDue,
            status: status,
            priority: priority
          };
        });
        
        return {
          success: true,
          data: enrichedSchedule,
          total: enrichedSchedule.length,
          completed: enrichedSchedule.filter(item => item.received).length,
          overdue: enrichedSchedule.filter(item => item.status === 'en retard').length
        };
        
      } catch (error) {
        return {
          success: false,
          error: error.message
        };
      }
    },

    // =================================================
    // MEDICAL HISTORY - MÉTHODES EXISTANTES
    // =================================================

    getMedicalHistory: (id, config = {}) => {
      return axiosInstance.get(`/patients/${id}`, config)
        .then(response => ({
          success: true,
          data: response.data?.medicalHistory || []
        }))
        .catch(error => ({
          success: false,
          error: error.response?.data || error.message
        }));
    },

    addMedicalHistory: (id, data, config = {}) => {
      // Invalider le cache si nécessaire
      const cacheKey = generateCacheKey(`/patients/${id}`);
      cache.delete(cacheKey);

      return axiosInstance.post(`/patients/${id}/medical-history`, data, config);
    },

    updateMedicalHistory: (id, entryId, data, config = {}) => {
      // Invalider le cache si nécessaire
      const cacheKey = generateCacheKey(`/patients/${id}`);
      cache.delete(cacheKey);

      return axiosInstance.put(`/patients/${id}/medical-history/${entryId}`, data, config);
    },

    deleteMedicalHistory: (id, entryId, config = {}) => {
      // Invalider le cache si nécessaire
      const cacheKey = generateCacheKey(`/patients/${id}`);
      cache.delete(cacheKey);

      return axiosInstance.delete(`/patients/${id}/medical-history/${entryId}`, config);
    },

    // =================================================
    // AUTRES MÉTHODES PATIENTS
    // =================================================
    
    getFullProfile: (id, config = {}) => 
      axiosInstance.get(`/patients/${id}/full-profile`, config),

    getMedicalSummary: (id, config = {}) => 
      axiosInstance.get(`/patients/${id}/medical-summary`, config),

    getAlerts: (id, params = {}, config = {}) => 
      axiosInstance.get(`/patients/${id}/alerts`, { params, ...config }),

    // =================================================
    // TREATMENTS
    // =================================================

    getTreatments: (id, config = {}) => {
      console.log(`📥 API: getTreatments pour patient ${id}`);
      return axiosInstance.get(`/patients/${id}/treatments`, config)
        .then(response => {
          console.log(`✅ API: getTreatments réponse reçue`, response.data);
          return {
            success: true,
            data: extractTreatmentsFromResponse(response.data) || []
          };
        })
        .catch(error => {
          console.error(`❌ API: getTreatments erreur`, error);
          return {
            success: false,
            error: error.response?.data || error.message
          };
        });
    },

    addTreatment: (id, data, config = {}) => {
      console.log(`➕ API: addTreatment pour patient ${id}`, data);
      const cacheKey = generateCacheKey(`/patients/${id}`);
      cache.delete(cacheKey);
      const formattedData = formatTreatmentData(data);
      return axiosInstance.post(`/patients/${id}/treatments`, formattedData, config);
    },

    updateTreatment: (id, treatmentId, data, config = {}) => {
      console.log(`📝 API: updateTreatment ${treatmentId} pour patient ${id}`, data);
      const cacheKey = generateCacheKey(`/patients/${id}`);
      cache.delete(cacheKey);
      const formattedData = formatTreatmentData(data);
      return axiosInstance.put(`/patients/${id}/treatments/${treatmentId}`, formattedData, config);
    },

    deleteTreatment: (id, treatmentId, config = {}) => {
      console.log(`🗑️ API: deleteTreatment ${treatmentId} pour patient ${id}`);
      const cacheKey = generateCacheKey(`/patients/${id}`);
      cache.delete(cacheKey);
      return axiosInstance.delete(`/patients/${id}/treatments/${treatmentId}`, config);
    },

    // Statistiques et dashboard
    getDashboardStats: (params = {}, config = {}) => 
      axiosInstance.get('/patients/stats/dashboard', { params, ...config }),

    search: (filters = {}, config = {}) => 
      axiosInstance.get('/patients/search/advanced', { params: filters, ...config }),

    exportPatient: (id, format = 'json', config = {}) => 
      axiosInstance.get(`/patients/${id}/export`, { 
        params: { format }, 
        responseType: 'blob',
        ...config 
      }),
  },

  // ===================================================
  // AUTHENTICATION
  // ===================================================
  auth: {
    login: (credentials, config = {}) => 
      axiosInstance.post('/auth/login', credentials, config),
    
    register: (userData, config = {}) => 
      axiosInstance.post('/auth/register', userData, config),
    
    logout: (config = {}) => {
      localStorage.removeItem('token');
      localStorage.removeItem('refreshToken');
      localStorage.removeItem('user');
      return axiosInstance.post('/auth/logout', {}, config);
    },
    
    forgotPassword: (email, config = {}) => 
      axiosInstance.post('/auth/forgot-password', { email }, config),
    
    resetPassword: (token, newPassword, config = {}) => 
      axiosInstance.post('/auth/reset-password', { token, newPassword }, config),
  },

  // ===================================================
  // USERS
  // ===================================================
  users: {
    getProfile: (config = {}) => 
      axiosInstance.get('/users/profile', config),
    
    updateProfile: (data, config = {}) => 
      axiosInstance.put('/users/profile', data, config),
    
    changePassword: (oldPassword, newPassword, config = {}) => 
      axiosInstance.put('/users/change-password', { oldPassword, newPassword }, config),
  },

  // ===================================================
  // UTILITAIRES
  // ===================================================
  utils: {
    clearCache: () => {
      cache.clear();
    },
    
    getCacheStats: () => ({
      size: cache.size(),
      pendingRequests: pendingRequests.size,
    }),
    
    cancelPendingRequests: () => {
      pendingRequests.clear();
    },

    // Helper pour Vital Signs
    formatVitalSignData,
    extractVitalSignsFromResponse,
    
    // Helper pour Allergies
    formatAllergyData,
    extractAllergiesFromResponse,
    
    // Helper pour Vaccinations
    formatVaccinationData,
    extractVaccinationsFromResponse,
    
    // Helper pour Treatments
    formatTreatmentData,
    extractTreatmentsFromResponse,
    
    // Gestion d'erreurs
    handleApiError: (error) => {
      if (error.response) {
        return {
          status: error.response.status,
          message: error.response.data?.message || 'Erreur serveur',
          data: error.response.data
        };
      } else if (error.request) {
        return {
          status: 0,
          message: 'Impossible de contacter le serveur',
          data: null
        };
      } else {
        return {
          status: 0,
          message: error.message || 'Erreur inconnue',
          data: null
        };
      }
    },
  },

  // ===================================================
  // CONFIGURATION
  // ===================================================
  config: {
    setBaseURL: (url) => {
      axiosInstance.defaults.baseURL = url;
    },
    
    setTimeout: (timeout) => {
      axiosInstance.defaults.timeout = timeout;
    },
    
    setAuthToken: (token) => {
      localStorage.setItem('token', token);
      axiosInstance.defaults.headers.Authorization = `Bearer ${token}`;
    },
    
    clearAuthToken: () => {
      localStorage.removeItem('token');
      localStorage.removeItem('refreshToken');
      delete axiosInstance.defaults.headers.Authorization;
    },
    
    setDefaultHeaders: (headers) => {
      Object.assign(axiosInstance.defaults.headers, headers);
    },
  },
};

// =====================================================
// EXPORT
// =====================================================
export default api;
export { api, axiosInstance };