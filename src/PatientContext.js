// PatientContext.js - Contexte pour la gestion partagée des patients
import React, { createContext, useState, useContext, useEffect } from 'react';
import axios from 'axios';

const PatientContext = createContext();

export const PatientProvider = ({ children }) => {
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [viewMode, setViewMode] = useState('list'); // 'list', 'details', 'edit', 'create'
  const [patients, setPatients] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState('');

  // Fonction pour récupérer les patients
  const fetchPatients = async (filters = {}) => {
    try {
      setIsLoading(true);
      const token = localStorage.getItem('token');
      const res = await axios.get('http://localhost:5000/api/patients', {
        headers: { Authorization: `Bearer ${token}` },
        params: filters
      });
      
      if (res.data.success) {
        setPatients(res.data.patients);
      }
      setIsLoading(false);
    } catch (error) {
      console.error('Erreur récupération patients:', error);
      setIsLoading(false);
    }
  };

  // Fonction pour récupérer les détails d'un patient
  const fetchPatientDetails = async (patientId) => {
    try {
      setIsLoading(true);
      const token = localStorage.getItem('token');
      const res = await axios.get(`http://localhost:5000/api/patients/${patientId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      if (res.data.success) {
        setSelectedPatient(res.data.patient);
        setViewMode('details');
      }
      setIsLoading(false);
    } catch (error) {
      console.error('Erreur récupération détails patient:', error);
      setIsLoading(false);
    }
  };

  // Fonction pour créer un patient
  const createPatient = async (patientData) => {
    try {
      const token = localStorage.getItem('token');
      const res = await axios.post('http://localhost:5000/api/patients/create', patientData, {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      if (res.data.success) {
        setMessage('Patient créé avec succès');
        fetchPatients(); // Rafraîchir la liste
        return res.data.patient;
      }
      return null;
    } catch (error) {
      console.error('Erreur création patient:', error);
      setMessage('Erreur lors de la création');
      return null;
    }
  };

  // Fonction pour mettre à jour un patient
  const updatePatient = async (patientId, updateData) => {
    try {
      const token = localStorage.getItem('token');
      const res = await axios.put(`http://localhost:5000/api/patients/${patientId}`, updateData, {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      if (res.data.success) {
        setMessage('Patient mis à jour avec succès');
        if (selectedPatient?._id === patientId) {
          setSelectedPatient(res.data.patient);
        }
        fetchPatients(); // Rafraîchir la liste
        return res.data.patient;
      }
      return null;
    } catch (error) {
      console.error('Erreur mise à jour patient:', error);
      setMessage('Erreur lors de la mise à jour');
      return null;
    }
  };

  // Fonction pour ajouter une allergie
  const addAllergy = async (patientId, allergyData) => {
    try {
      const token = localStorage.getItem('token');
      const res = await axios.post(
        `http://localhost:5000/api/patients/${patientId}/allergies`,
        allergyData,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      
      if (res.data.success) {
        setMessage('Allergie ajoutée avec succès');
        // Rafraîchir les détails du patient
        if (selectedPatient?._id === patientId) {
          fetchPatientDetails(patientId);
        }
        return res.data.allergy;
      }
      return null;
    } catch (error) {
      console.error('Erreur ajout allergie:', error);
      setMessage('Erreur lors de l\'ajout de l\'allergie');
      return null;
    }
  };

  // Fonction pour ajouter un médicament
  const addMedication = async (patientId, medicationData) => {
    try {
      const token = localStorage.getItem('token');
      const res = await axios.post(
        `http://localhost:5000/api/patients/${patientId}/medications`,
        medicationData,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      
      if (res.data.success) {
        setMessage('Médicament ajouté avec succès');
        // Rafraîchir les détails du patient
        if (selectedPatient?._id === patientId) {
          fetchPatientDetails(patientId);
        }
        return res.data.medication;
      }
      return null;
    } catch (error) {
      console.error('Erreur ajout médicament:', error);
      setMessage('Erreur lors de l\'ajout du médicament');
      return null;
    }
  };

  // Fonction pour ajouter des signes vitaux
  const addVitalSigns = async (patientId, vitalSignsData) => {
    try {
      const token = localStorage.getItem('token');
      const res = await axios.post(
        `http://localhost:5000/api/patients/${patientId}/vital-signs`,
        vitalSignsData,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      
      if (res.data.success) {
        setMessage('Signes vitaux enregistrés');
        // Rafraîchir les détails du patient
        if (selectedPatient?._id === patientId) {
          fetchPatientDetails(patientId);
        }
        return res.data.vitalSigns;
      }
      return null;
    } catch (error) {
      console.error('Erreur ajout signes vitaux:', error);
      setMessage('Erreur lors de l\'enregistrement des signes vitaux');
      return null;
    }
  };

  // Fonction pour créer une alerte
  const addAlert = async (patientId, alertData) => {
    try {
      const token = localStorage.getItem('token');
      const res = await axios.post(
        `http://localhost:5000/api/patients/${patientId}/alerts`,
        alertData,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      
      if (res.data.success) {
        setMessage('Alerte créée');
        // Rafraîchir les détails du patient
        if (selectedPatient?._id === patientId) {
          fetchPatientDetails(patientId);
        }
        return res.data.alert;
      }
      return null;
    } catch (error) {
      console.error('Erreur création alerte:', error);
      setMessage('Erreur lors de la création de l\'alerte');
      return null;
    }
  };

  // Fonction pour exporter un patient
  const exportPatient = async (patientId) => {
    try {
      const token = localStorage.getItem('token');
      const res = await axios.get(`http://localhost:5000/api/patients/${patientId}/export`, {
        headers: { Authorization: `Bearer ${token}` },
        params: { format: 'json' }
      });
      
      if (res.data.success) {
        return res.data.summary;
      }
      return null;
    } catch (error) {
      console.error('Erreur export patient:', error);
      setMessage('Erreur lors de l\'export');
      return null;
    }
  };

  // Effet pour effacer les messages après 3 secondes
  useEffect(() => {
    if (message) {
      const timer = setTimeout(() => {
        setMessage('');
      }, 3000);
      
      return () => clearTimeout(timer);
    }
  }, [message]);

  // Récupérer la liste des patients au chargement
  useEffect(() => {
    fetchPatients();
  }, []);

  const value = {
    // États
    selectedPatient,
    viewMode,
    patients,
    isLoading,
    message,
    
    // Setters
    setSelectedPatient,
    setViewMode,
    
    // Fonctions
    fetchPatients,
    fetchPatientDetails,
    createPatient,
    updatePatient,
    addAllergy,
    addMedication,
    addVitalSigns,
    addAlert,
    exportPatient,
    
    // Actions rapides
    selectPatient: (patient) => {
      setSelectedPatient(patient);
      setViewMode('details');
    },
    
    clearSelection: () => {
      setSelectedPatient(null);
      setViewMode('list');
    },
    
    showMessage: (msg) => {
      setMessage(msg);
    }
  };

  return (
    <PatientContext.Provider value={value}>
      {children}
    </PatientContext.Provider>
  );
};

export const usePatient = () => {
  const context = useContext(PatientContext);
  if (!context) {
    throw new Error('usePatient doit être utilisé à l\'intérieur d\'un PatientProvider');
  }
  return context;
};