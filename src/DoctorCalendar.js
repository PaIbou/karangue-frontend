// DoctorCalendar.js - VERSION COMPLÈTE AVEC GESTION DES INDISPONIBILITÉS ET CRÉATION DE CRÉNEAUX
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import axios from 'axios';
import { 
  format, 
  startOfMonth, 
  endOfMonth, 
  eachDayOfInterval, 
  isSameDay, 
  addMonths, 
  subMonths, 
  isToday, 
  isBefore, 
  startOfDay, 
  endOfDay
} from 'date-fns';
import { fr } from 'date-fns/locale';

const DoctorCalendar = () => {
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [appointments, setAppointments] = useState([]);
  const [unavailabilities, setUnavailabilities] = useState([]);
  const [selectedDate, setSelectedDate] = useState(null);
  const [showUnavailabilityModal, setShowUnavailabilityModal] = useState(false);
  const [showDayDetailsModal, setShowDayDetailsModal] = useState(false);
  const [showCreateSlotModal, setShowCreateSlotModal] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState('');
  
  const [unavailabilityForm, setUnavailabilityForm] = useState({
    startDate: '',
    endDate: '',
    startTime: '00:00',
    endTime: '23:59',
    reason: '',
    type: 'conge'
  });

  const [slotForm, setSlotForm] = useState({
    date: '',
    time: ''
  });

  // Récupérer le token depuis localStorage
  const getAuthToken = () => localStorage.getItem('token');

  // Fonction pour afficher des messages
  const showMessage = useCallback((msg, type = 'info') => {
    setMessage(msg);
    setTimeout(() => setMessage(''), 5000);
  }, []);

  // Charger les données
  const fetchData = useCallback(async () => {
    try {
      const token = getAuthToken();
      if (!token) {
        showMessage('❌ Token d\'authentification manquant', 'error');
        return;
      }

      // Charger les rendez-vous
      const appointmentsRes = await axios.get('http://localhost:5000/api/appointments/doctor-appointments', {
        headers: { Authorization: `Bearer ${token}` }
      });
      setAppointments(appointmentsRes.data);

      // Charger les indisponibilités
      const unavailabilitiesRes = await axios.get('http://localhost:5000/api/unavailabilities/doctor?filter=future', {
        headers: { Authorization: `Bearer ${token}` }
      });
      setUnavailabilities(unavailabilitiesRes.data);
    } catch (err) {
      console.error('Erreur chargement des données:', err);
      if (err.response?.status === 401) {
        showMessage('❌ Session expirée, reconnectez-vous', 'error');
      } else if (err.code === 'ECONNREFUSED') {
        showMessage('❌ Serveur inaccessible', 'error');
      } else {
        showMessage('❌ Erreur de chargement des données', 'error');
      }
    }
  }, [showMessage]);

  useEffect(() => {
    fetchData();
  }, [currentMonth, fetchData]);

  useEffect(() => {
    if (message) {
      const timer = setTimeout(() => setMessage(''), 5000);
      return () => clearTimeout(timer);
    }
  }, [message]);

  // Vérifier si un jour est indisponible
  const isDayUnavailable = (date) => {
    const dayStart = startOfDay(date);
    const dayEnd = endOfDay(date);
    
    return unavailabilities.some(unav => {
      const unavStart = new Date(unav.startDate);
      const unavEnd = new Date(unav.endDate);
      return unavStart <= dayEnd && unavEnd >= dayStart;
    });
  };

  // Créer un créneau de rendez-vous depuis le calendrier
  const handleCreateSlot = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    
    try {
      const token = getAuthToken();
      const appointmentDateTime = `${slotForm.date}T${slotForm.time}:00`;
      const utcDate = new Date(appointmentDateTime).toISOString();
      
      // VÉRIFICATION CRITIQUE : Vérifier si la date est dans une période d'indisponibilité
      const slotDate = new Date(appointmentDateTime);
      const isUnavailable = unavailabilities.some(unav => {
        const unavStart = new Date(unav.startDate);
        const unavEnd = new Date(unav.endDate);
        return slotDate >= unavStart && slotDate <= unavEnd;
      });

      if (isUnavailable) {
        showMessage('❌ Impossible de créer un créneau dans une période d\'indisponibilité', 'error');
        setIsLoading(false);
        return;
      }

      // Vérifier si le créneau est dans le passé
      if (slotDate < new Date()) {
        showMessage('❌ Impossible de créer un créneau dans le passé', 'error');
        setIsLoading(false);
        return;
      }

      await axios.post(
        'http://localhost:5000/api/appointments/create', 
        { date: utcDate }, 
        { headers: { Authorization: `Bearer ${token}` } }
      );
      
      showMessage('✅ Créneau ajouté avec succès !', 'success');
      setShowCreateSlotModal(false);
      setSlotForm({ date: '', time: '' });
      fetchData();
      setShowDayDetailsModal(false);
    } catch (err) {
      console.error('Erreur création créneau:', err);
      if (err.response?.data?.msg) {
        showMessage(`❌ ${err.response.data.msg}`, 'error');
      } else {
        showMessage('❌ Erreur lors de la création du créneau', 'error');
      }
    } finally {
      setIsLoading(false);
    }
  };

  // Créer une indisponibilité
  const handleCreateUnavailability = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    
    try {
      const token = getAuthToken();
      
      const startDateTime = `${unavailabilityForm.startDate}T${unavailabilityForm.startTime}:00`;
      const endDateTime = `${unavailabilityForm.endDate}T${unavailabilityForm.endTime}:00`;
      
      const response = await axios.post(
        'http://localhost:5000/api/unavailabilities/create',
        {
          startDate: new Date(startDateTime).toISOString(),
          endDate: new Date(endDateTime).toISOString(),
          reason: unavailabilityForm.reason,
          type: unavailabilityForm.type,
          force: false
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      
      // Message détaillé
      const start = format(new Date(startDateTime), 'dd/MM/yyyy', { locale: fr });
      const end = format(new Date(endDateTime), 'dd/MM/yyyy', { locale: fr });
      showMessage(
        `✅ Indisponibilité créée !\n📅 ${unavailabilityForm.reason}\n🗓️ Du ${start} au ${end}\n🗑️ ${response.data.deletedAvailableSlots} créneau(x) supprimé(s)`,
        'success'
      );
      
      setShowUnavailabilityModal(false);
      setUnavailabilityForm({
        startDate: '',
        endDate: '',
        startTime: '00:00',
        endTime: '23:59',
        reason: '',
        type: 'conge'
      });
      fetchData();
      setShowDayDetailsModal(false);
    } catch (err) {
      console.error('Erreur création indisponibilité:', err);
      
      // Gestion détaillée des conflits
      if (err.response?.status === 409) {
        const conflicts = err.response.data.conflicts;
        const confirmForce = window.confirm(
          `⚠️ ${err.response.data.msg}\n\n` +
          `Patients concernés:\n${conflicts.map(c => 
            `• ${c.patient.name} - ${format(new Date(c.date), 'dd/MM/yyyy à HH:mm', { locale: fr })}\n  📧 ${c.patient.email}${c.patient.phone ? `\n  📞 ${c.patient.phone}` : ''}`
          ).join('\n\n')}\n\n` +
          `⚠️ ATTENTION : Vous devez d'abord contacter ces patients pour annuler/reporter leurs rendez-vous.\n\n` +
          `Voulez-vous quand même créer l'indisponibilité ?`
        );
        
        if (confirmForce) {
          try {
            const startDateTime = `${unavailabilityForm.startDate}T${unavailabilityForm.startTime}:00`;
            const endDateTime = `${unavailabilityForm.endDate}T${unavailabilityForm.endTime}:00`;
            
            const token = getAuthToken();
            const response = await axios.post(
              'http://localhost:5000/api/unavailabilities/create',
              {
                startDate: new Date(startDateTime).toISOString(),
                endDate: new Date(endDateTime).toISOString(),
                reason: unavailabilityForm.reason,
                type: unavailabilityForm.type,
                force: true
              },
              { headers: { Authorization: `Bearer ${token}` } }
            );
            
            showMessage(`✅ Indisponibilité créée (avec ${response.data.confirmedAppointments} RDV à gérer)`, 'success');
            setShowUnavailabilityModal(false);
            fetchData();
            setShowDayDetailsModal(false);
          } catch (forceErr) {
            showMessage('❌ ' + (forceErr.response?.data?.msg || 'Erreur lors de la création'), 'error');
          }
        } else {
          showMessage('ℹ️ Création annulée - Contactez d\'abord vos patients', 'info');
        }
      } else {
        showMessage('❌ ' + (err.response?.data?.msg || 'Erreur lors de la création'), 'error');
      }
    } finally {
      setIsLoading(false);
    }
  };

  // Supprimer une indisponibilité
  const handleDeleteUnavailability = async (id) => {
    if (!window.confirm('Confirmer la suppression de cette indisponibilité ?')) return;
    
    try {
      const token = getAuthToken();
      await axios.delete(`http://localhost:5000/api/unavailabilities/${id}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      showMessage('✅ Indisponibilité supprimée', 'success');
      fetchData();
    } catch (err) {
      showMessage('❌ Erreur suppression', 'error');
    }
  };

  // Obtenir les jours du mois avec useMemo
  const daysWithData = useMemo(() => {
    const start = startOfMonth(currentMonth);
    const end = endOfMonth(currentMonth);
    const days = eachDayOfInterval({ start, end });

    return days.map(date => {
      const dayAppointments = appointments.filter(apt => 
        isSameDay(new Date(apt.date), date)
      );
      
      const dayUnavailabilities = unavailabilities.filter(unav => {
        const startDate = new Date(unav.startDate);
        const endDate = new Date(unav.endDate);
        const dayStart = startOfDay(date);
        const dayEnd = endOfDay(date);
        return (startDate <= dayEnd && endDate >= dayStart);
      });
      
      let status = 'free';
      if (dayUnavailabilities.length > 0) status = 'unavailable';
      else if (dayAppointments.length > 0) status = 'hasAppointments';
      
      return {
        date,
        status,
        appointments: dayAppointments,
        unavailabilities: dayUnavailabilities,
        isPast: isBefore(date, startOfDay(new Date())),
        isToday: isToday(date),
        isUnavailable: dayUnavailabilities.length > 0
      };
    });
  }, [currentMonth, appointments, unavailabilities]);

  // Calculer les cellules vides
  const emptyCells = useMemo(() => {
    const firstDayOfMonth = startOfMonth(currentMonth).getDay();
    const emptyCount = firstDayOfMonth === 0 ? 6 : firstDayOfMonth - 1;
    return Array(emptyCount).fill(null);
  }, [currentMonth]);

  // Gérer le clic sur un jour
  const handleDayClick = (dayData) => {
    if (dayData.isPast) return;
    setSelectedDate(dayData);
    setShowDayDetailsModal(true);
  };

  // Ouvrir le modal d'indisponibilité
  const openUnavailabilityModal = (date) => {
    setUnavailabilityForm({
      startDate: format(date, 'yyyy-MM-dd'),
      endDate: format(date, 'yyyy-MM-dd'),
      startTime: '00:00',
      endTime: '23:59',
      reason: '',
      type: 'conge'
    });
    setShowUnavailabilityModal(true);
    setShowDayDetailsModal(false);
  };

  // Ouvrir le modal de création de créneau
  const openCreateSlotModal = (date) => {
    setSlotForm({
      date: format(date, 'yyyy-MM-dd'),
      time: '09:00'
    });
    setShowCreateSlotModal(true);
    setShowDayDetailsModal(false);
  };

  // Formater une date
  const formatAppointmentDate = (dateString) => {
    return format(new Date(dateString), 'HH:mm', { locale: fr });
  };

  return (
    <div style={{ fontFamily: 'Inter, sans-serif' }}>
      <style>{`
        @import url('https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css');
        
        .calendar-grid {
          display: grid;
          grid-template-columns: repeat(7, 1fr);
          gap: 8px;
          margin-top: 1rem;
        }
        
        .calendar-day {
          aspect-ratio: 1;
          border: 2px solid #E5E7EB;
          border-radius: 8px;
          padding: 8px;
          cursor: pointer;
          transition: all 0.2s ease;
          position: relative;
          min-height: 80px;
          display: flex;
          flex-direction: column;
          background: white;
        }
        
        .calendar-day:hover:not(.past-day) {
          transform: translateY(-2px);
          box-shadow: 0 4px 12px rgba(0,0,0,0.1);
        }
        
        .calendar-day.today {
          border-color: #10B981;
          background: #ECFDF5;
          font-weight: 600;
        }
        
        .calendar-day.has-appointments {
          background: #DBEAFE;
          border-color: #3B82F6;
        }
        
        .calendar-day.unavailable {
          background: #FEE2E2;
          border-color: #EF4444;
          cursor: not-allowed;
        }
        
        .calendar-day.past-day {
          background: #F3F4F6;
          color: #9CA3AF;
          cursor: not-allowed;
          opacity: 0.6;
        }
        
        .day-number {
          font-weight: 600;
          margin-bottom: 4px;
        }
        
        .event-dot {
          width: 8px;
          height: 8px;
          border-radius: 50%;
          display: inline-block;
          margin-right: 4px;
        }
        
        .appointment-dot {
          background: #3B82F6;
        }
        
        .unavailability-dot {
          background: #EF4444;
        }
        
        @keyframes slideIn {
          from { opacity: 0; transform: translateY(-10px); }
          to { opacity: 1; transform: translateY(0); }
        }
        
        @keyframes fadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        
        .modal-overlay {
          animation: fadeIn 0.3s ease-out;
        }
      `}</style>

      {/* Message de notification */}
      {message && (
        <div style={{
          position: 'fixed',
          top: '20px',
          right: '20px',
          padding: '1rem 1.5rem',
          borderRadius: '8px',
          backgroundColor: message.includes('❌') ? '#FECACA' : message.includes('ℹ️') ? '#FEF3C7' : '#D1FAE5',
          color: message.includes('❌') ? '#DC2626' : message.includes('ℹ️') ? '#92400E' : '#065F46',
          boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
          zIndex: 1001,
          display: 'flex',
          alignItems: 'center',
          gap: '0.5rem',
          animation: 'slideIn 0.3s ease-out',
          maxWidth: '400px',
          whiteSpace: 'pre-line'
        }}>
          <i className={`fas ${
            message.includes('❌') ? 'fa-exclamation-triangle' : 
            message.includes('ℹ️') ? 'fa-info-circle' : 
            'fa-check-circle'
          }`}></i>
          <span style={{ flex: 1 }}>{message}</span>
          <button 
            onClick={() => setMessage('')}
            style={{ 
              background: 'none', 
              border: 'none', 
              cursor: 'pointer', 
              marginLeft: '0.5rem',
              color: 'inherit',
              padding: '4px',
              borderRadius: '50%',
              width: '24px',
              height: '24px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
            title="Fermer"
          >
            <i className="fas fa-times"></i>
          </button>
        </div>
      )}

      {/* En-tête */}
      <div style={{ 
        background: 'linear-gradient(135deg, #10B981 0%, #059669 100%)',
        padding: '1.5rem',
        borderRadius: '12px',
        marginBottom: '1.5rem',
        color: 'white'
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
          <div>
            <h2 style={{ margin: 0, fontSize: '1.5rem', fontWeight: 'bold' }}>
              <i className="fas fa-calendar-alt" style={{ marginRight: '0.5rem' }}></i>
              Mon Calendrier & Planning
            </h2>
            <p style={{ margin: '0.5rem 0 0 0', opacity: 0.9 }}>
              Vue d'ensemble de votre planning, rendez-vous et indisponibilités
            </p>
          </div>
          <button
            onClick={() => setShowUnavailabilityModal(true)}
            style={{
              background: 'rgba(255,255,255,0.2)',
              border: '2px solid white',
              color: 'white',
              padding: '0.75rem 1.5rem',
              borderRadius: '8px',
              cursor: 'pointer',
              fontWeight: 'bold',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              transition: 'all 0.3s ease'
            }}
            onMouseOver={(e) => e.target.style.background = 'rgba(255,255,255,0.3)'}
            onMouseOut={(e) => e.target.style.background = 'rgba(255,255,255,0.2)'}
          >
            <i className="fas fa-plus"></i>
            Déclarer une indisponibilité
          </button>
        </div>
      </div>

      {/* Navigation mois */}
      <div style={{ 
        display: 'flex', 
        justifyContent: 'space-between', 
        alignItems: 'center',
        marginBottom: '1rem',
        padding: '1rem',
        background: 'white',
        borderRadius: '8px',
        boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
        flexWrap: 'wrap',
        gap: '1rem'
      }}>
        <button
          onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}
          style={{
            background: '#10B981',
            color: 'white',
            border: 'none',
            padding: '0.5rem 1rem',
            borderRadius: '8px',
            cursor: 'pointer',
            fontWeight: 'bold',
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem'
          }}
        >
          <i className="fas fa-chevron-left"></i> Précédent
        </button>
        
        <h3 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 'bold', textTransform: 'capitalize' }}>
          {format(currentMonth, 'MMMM yyyy', { locale: fr })}
        </h3>
        
        <button
          onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}
          style={{
            background: '#10B981',
            color: 'white',
            border: 'none',
            padding: '0.5rem 1rem',
            borderRadius: '8px',
            cursor: 'pointer',
            fontWeight: 'bold',
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem'
          }}
        >
          Suivant <i className="fas fa-chevron-right"></i>
        </button>
      </div>

      {/* Légende */}
      <div style={{ 
        display: 'flex', 
        gap: '1rem', 
        marginBottom: '1rem',
        padding: '1rem',
        background: 'white',
        borderRadius: '8px',
        flexWrap: 'wrap',
        boxShadow: '0 2px 4px rgba(0,0,0,0.05)'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <div style={{ width: '20px', height: '20px', background: '#DBEAFE', border: '2px solid #3B82F6', borderRadius: '4px' }}></div>
          <span style={{ fontSize: '0.875rem' }}>Rendez-vous</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <div style={{ width: '20px', height: '20px', background: '#FEE2E2', border: '2px solid #EF4444', borderRadius: '4px' }}></div>
          <span style={{ fontSize: '0.875rem' }}>Indisponible</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <div style={{ width: '20px', height: '20px', background: '#ECFDF5', border: '2px solid #10B981', borderRadius: '4px' }}></div>
          <span style={{ fontSize: '0.875rem' }}>Aujourd'hui</span>
        </div>
      </div>

      {/* Jours de la semaine */}
      <div className="calendar-grid" style={{ marginBottom: '0.5rem' }}>
        {['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'].map(day => (
          <div key={day} style={{ 
            textAlign: 'center', 
            fontWeight: 'bold',
            color: '#6B7280',
            padding: '0.5rem',
            fontSize: '0.875rem'
          }}>
            {day}
          </div>
        ))}
      </div>

      {/* Calendrier */}
      <div className="calendar-grid">
        {emptyCells.map((_, idx) => (
          <div key={`empty-${idx}`}></div>
        ))}
        
        {daysWithData.map(dayData => (
          <div
            key={dayData.date.toString()}
            className={`calendar-day ${dayData.isToday ? 'today' : ''} ${
              dayData.status === 'hasAppointments' ? 'has-appointments' : ''
            } ${dayData.status === 'unavailable' ? 'unavailable' : ''} ${
              dayData.isPast ? 'past-day' : ''
            }`}
            onClick={() => handleDayClick(dayData)}
            style={{ animation: 'slideIn 0.3s ease-out' }}
          >
            <div className="day-number">{format(dayData.date, 'd')}</div>
            
            {dayData.appointments.length > 0 && (
              <div style={{ fontSize: '0.75rem', color: '#3B82F6', marginTop: '0.25rem' }}>
                <span className="event-dot appointment-dot"></span>
                {dayData.appointments.length} RDV
              </div>
            )}
            
            {dayData.unavailabilities.length > 0 && (
              <div style={{ fontSize: '0.75rem', color: '#EF4444', marginTop: '0.25rem' }}>
                <span className="event-dot unavailability-dot"></span>
                Indisponible
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Liste des indisponibilités à venir */}
      <div style={{ 
        marginTop: '2rem',
        padding: '1.5rem',
        background: 'white',
        borderRadius: '12px',
        boxShadow: '0 2px 4px rgba(0,0,0,0.1)'
      }}>
        <h3 style={{ marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <i className="fas fa-clock" style={{ color: '#F59E0B' }}></i>
          Indisponibilités à venir
        </h3>
        
        {unavailabilities.length > 0 ? (
          unavailabilities.map(unav => (
            <div key={unav._id} style={{
              padding: '1rem',
              border: '1px solid #E5E7EB',
              borderRadius: '8px',
              marginBottom: '0.75rem',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '1rem'
            }}>
              <div style={{ flex: 1, minWidth: '250px' }}>
                <div style={{ fontWeight: 'bold', marginBottom: '0.25rem' }}>
                  <span style={{
                    padding: '0.25rem 0.75rem',
                    borderRadius: '20px',
                    fontSize: '0.75rem',
                    background: unav.type === 'conge' ? '#DBEAFE' : unav.type === 'urgence' ? '#FEE2E2' : '#FEF3C7',
                    color: unav.type === 'conge' ? '#1E40AF' : unav.type === 'urgence' ? '#991B1B' : '#92400E',
                    marginRight: '0.5rem'
                  }}>
                    {unav.type === 'conge' ? '🏖️ Congé' : 
                     unav.type === 'urgence' ? '🚨 Urgence' : 
                     unav.type === 'formation' ? '📚 Formation' : '➕ Autre'}
                  </span>
                  {unav.reason}
                </div>
                <div style={{ color: '#6B7280', fontSize: '0.875rem' }}>
                  <i className="fas fa-calendar"></i> Du {format(new Date(unav.startDate), 'dd/MM/yyyy HH:mm', { locale: fr })} 
                  {' '}au {format(new Date(unav.endDate), 'dd/MM/yyyy HH:mm', { locale: fr })}
                </div>
              </div>
              <button
                onClick={() => handleDeleteUnavailability(unav._id)}
                style={{
                  background: '#EF4444',
                  color: 'white',
                  border: 'none',
                  padding: '0.5rem 1rem',
                  borderRadius: '8px',
                  cursor: 'pointer',
                  transition: 'all 0.3s ease'
                }}
                onMouseOver={(e) => e.target.style.background = '#DC2626'}
                onMouseOut={(e) => e.target.style.background = '#EF4444'}
              >
                <i className="fas fa-trash"></i> Supprimer
              </button>
            </div>
          ))
        ) : (
          <p style={{ textAlign: 'center', color: '#6B7280', padding: '2rem' }}>
            <i className="fas fa-calendar-check" style={{ fontSize: '2rem', marginBottom: '1rem', display: 'block', opacity: '0.5' }}></i>
            Aucune indisponibilité planifiée
          </p>
        )}
      </div>

      {/* Modal création indisponibilité */}
      {showUnavailabilityModal && (
        <div className="modal-overlay" style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(0,0,0,0.5)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000
        }} onClick={() => !isLoading && setShowUnavailabilityModal(false)}>
          <div style={{
            background: 'white',
            borderRadius: '12px',
            padding: '2rem',
            width: '90%',
            maxWidth: '600px',
            maxHeight: '80vh',
            overflowY: 'auto'
          }} onClick={e => e.stopPropagation()}>
            <h3 style={{ marginBottom: '1rem', fontSize: '1.25rem', fontWeight: 'bold' }}>
              <i className="fas fa-calendar-times" style={{ marginRight: '0.5rem' }}></i>
              Déclarer une indisponibilité
            </h3>
            
            <form onSubmit={handleCreateUnavailability}>
              <div style={{ marginBottom: '1rem' }}>
                <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '500' }}>
                  Type d'indisponibilité
                </label>
                <select
                  value={unavailabilityForm.type}
                  onChange={e => setUnavailabilityForm({ ...unavailabilityForm, type: e.target.value })}
                  style={{
                    width: '100%',
                    padding: '0.75rem',
                    borderRadius: '8px',
                    border: '1px solid #E5E7EB',
                    fontSize: '1rem'
                  }}
                  required
                >
                  <option value="conge">🏖️ Congé</option>
                  <option value="urgence">🚨 Urgence</option>
                  <option value="formation">📚 Formation</option>
                  <option value="autre">➕ Autre</option>
                </select>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
                <div>
                  <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '500' }}>
                    Date de début
                  </label>
                  <input
                    type="date"
                    value={unavailabilityForm.startDate}
                    onChange={e => setUnavailabilityForm({ ...unavailabilityForm, startDate: e.target.value })}
                    style={{
                      width: '100%',
                      padding: '0.75rem',
                      borderRadius: '8px',
                      border: '1px solid #E5E7EB',
                      fontSize: '1rem'
                    }}
                    required
                  />
                </div>
                
                <div>
                  <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '500' }}>
                    Heure de début
                  </label>
                  <input
                    type="time"
                    value={unavailabilityForm.startTime}
                    onChange={e => setUnavailabilityForm({ ...unavailabilityForm, startTime: e.target.value })}
                    style={{
                      width: '100%',
                      padding: '0.75rem',
                      borderRadius: '8px',
                      border: '1px solid #E5E7EB',
                      fontSize: '1rem'
                    }}
                    required
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
                <div>
                  <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '500' }}>
                    Date de fin
                  </label>
                  <input
                    type="date"
                    value={unavailabilityForm.endDate}
                    onChange={e => setUnavailabilityForm({ ...unavailabilityForm, endDate: e.target.value })}
                    style={{
                      width: '100%',
                      padding: '0.75rem',
                      borderRadius: '8px',
                      border: '1px solid #E5E7EB',
                      fontSize: '1rem'
                    }}
                    required
                  />
                </div>
                
                <div>
                  <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '500' }}>
                    Heure de fin
                  </label>
                  <input
                    type="time"
                    value={unavailabilityForm.endTime}
                    onChange={e => setUnavailabilityForm({ ...unavailabilityForm, endTime: e.target.value })}
                    style={{
                      width: '100%',
                      padding: '0.75rem',
                      borderRadius: '8px',
                      border: '1px solid #E5E7EB',
                      fontSize: '1rem'
                    }}
                    required
                  />
                </div>
              </div>

              <div style={{ marginBottom: '1rem' }}>
                <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '500' }}>
                  Motif (500 caractères max)
                </label>
                <textarea
                  value={unavailabilityForm.reason}
                  onChange={e => setUnavailabilityForm({ ...unavailabilityForm, reason: e.target.value })}
                  placeholder="Ex: Vacances d'été, Formation médicale, Urgence familiale..."
                  maxLength="500"
                  style={{
                    width: '100%',
                    padding: '0.75rem',
                    borderRadius: '8px',
                    border: '1px solid #E5E7EB',
                    minHeight: '80px',
                    resize: 'vertical',
                    fontSize: '1rem'
                  }}
                  required
                />
                <div style={{ textAlign: 'right', fontSize: '0.875rem', color: '#6B7280', marginTop: '0.25rem' }}>
                  {unavailabilityForm.reason.length}/500
                </div>
              </div>

              <div style={{ 
                background: '#FEF3C7', 
                padding: '1rem', 
                borderRadius: '8px', 
                marginBottom: '1.5rem',
                fontSize: '0.875rem'
              }}>
                <i className="fas fa-exclamation-triangle" style={{ color: '#F59E0B', marginRight: '0.5rem' }}></i>
                <strong>Important :</strong> Les créneaux disponibles seront automatiquement supprimés pendant cette période.
              </div>

              <div style={{ display: 'flex', gap: '1rem', justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  onClick={() => setShowUnavailabilityModal(false)}
                  disabled={isLoading}
                  style={{
                    padding: '0.75rem 1.5rem',
                    borderRadius: '8px',
                    border: '1px solid #E5E7EB',
                    background: 'white',
                    cursor: isLoading ? 'not-allowed' : 'pointer',
                    opacity: isLoading ? 0.5 : 1,
                    fontSize: '1rem'
                  }}
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={isLoading}
                  style={{
                    padding: '0.75rem 1.5rem',
                    borderRadius: '8px',
                    border: 'none',
                    background: isLoading ? '#9CA3AF' : '#10B981',
                    color: 'white',
                    cursor: isLoading ? 'not-allowed' : 'pointer',
                    fontWeight: 'bold',
                    fontSize: '1rem',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem'
                  }}
                >
                  {isLoading ? (
                    <>
                      <i className="fas fa-spinner fa-spin"></i>
                      Création en cours...
                    </>
                  ) : (
                    <>
                      <i className="fas fa-check"></i>
                      Créer l'indisponibilité
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal création créneau */}
      {showCreateSlotModal && (
        <div className="modal-overlay" style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(0,0,0,0.5)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000
        }} onClick={() => !isLoading && setShowCreateSlotModal(false)}>
          <div style={{
            background: 'white',
            borderRadius: '12px',
            padding: '2rem',
            width: '90%',
            maxWidth: '500px',
            maxHeight: '80vh',
            overflowY: 'auto'
          }} onClick={e => e.stopPropagation()}>
            <h3 style={{ marginBottom: '1rem', fontSize: '1.25rem', fontWeight: 'bold' }}>
              <i className="fas fa-calendar-plus" style={{ marginRight: '0.5rem' }}></i>
              Ajouter un créneau de rendez-vous
            </h3>
            
            <p style={{ color: '#6B7280', marginBottom: '1.5rem' }}>
              Pour le {format(new Date(slotForm.date), 'EEEE dd MMMM yyyy', { locale: fr })}
            </p>
            
            <form onSubmit={handleCreateSlot}>
              <div style={{ marginBottom: '1.5rem' }}>
                <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '500' }}>
                  Heure du créneau
                </label>
                <input
                  type="time"
                  value={slotForm.time}
                  onChange={e => setSlotForm({ ...slotForm, time: e.target.value })}
                  style={{
                    width: '100%',
                    padding: '0.75rem',
                    borderRadius: '8px',
                    border: '1px solid #E5E7EB',
                    fontSize: '1rem'
                  }}
                  required
                />
                <div style={{ fontSize: '0.875rem', color: '#6B7280', marginTop: '0.5rem' }}>
                  Format: HH:MM (ex: 09:00, 14:30)
                </div>
              </div>

              {selectedDate && selectedDate.isUnavailable && (
                <div style={{ 
                  background: '#FEE2E2', 
                  padding: '1rem', 
                  borderRadius: '8px', 
                  marginBottom: '1.5rem',
                  color: '#991B1B'
                }}>
                  <i className="fas fa-exclamation-triangle" style={{ marginRight: '0.5rem' }}></i>
                  <strong>Attention :</strong> Ce jour est marqué comme indisponible. 
                  Vous ne pouvez pas créer de créneau de rendez-vous.
                </div>
              )}

              <div style={{ display: 'flex', gap: '1rem', justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  onClick={() => setShowCreateSlotModal(false)}
                  disabled={isLoading}
                  style={{
                    padding: '0.75rem 1.5rem',
                    borderRadius: '8px',
                    border: '1px solid #E5E7EB',
                    background: 'white',
                    cursor: isLoading ? 'not-allowed' : 'pointer',
                    opacity: isLoading ? 0.5 : 1,
                    fontSize: '1rem'
                  }}
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={isLoading || (selectedDate && selectedDate.isUnavailable)}
                  style={{
                    padding: '0.75rem 1.5rem',
                    borderRadius: '8px',
                    border: 'none',
                    background: isLoading || (selectedDate && selectedDate.isUnavailable) ? '#9CA3AF' : '#10B981',
                    color: 'white',
                    cursor: isLoading || (selectedDate && selectedDate.isUnavailable) ? 'not-allowed' : 'pointer',
                    fontWeight: 'bold',
                    fontSize: '1rem',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem'
                  }}
                >
                  {isLoading ? (
                    <>
                      <i className="fas fa-spinner fa-spin"></i>
                      Création en cours...
                    </>
                  ) : (
                    <>
                      <i className="fas fa-check"></i>
                      Créer le créneau
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal détails du jour */}
      {showDayDetailsModal && selectedDate && (
        <div className="modal-overlay" style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(0,0,0,0.5)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000
        }} onClick={() => setShowDayDetailsModal(false)}>
          <div style={{
            background: 'white',
            borderRadius: '12px',
            padding: '2rem',
            width: '90%',
            maxWidth: '500px',
            maxHeight: '80vh',
            overflowY: 'auto'
          }} onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1.5rem' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 'bold' }}>
                  {format(selectedDate.date, 'EEEE dd MMMM yyyy', { locale: fr })}
                </h3>
                <p style={{ margin: '0.5rem 0 0 0', color: '#6B7280', fontSize: '0.875rem' }}>
                  {selectedDate.appointments.length} rendez-vous planifié(s)
                </p>
              </div>
              <button 
                onClick={() => setShowDayDetailsModal(false)}
                style={{ 
                  background: 'none', 
                  border: 'none', 
                  fontSize: '1.25rem', 
                  cursor: 'pointer',
                  color: '#6B7280',
                  padding: '0.25rem',
                  borderRadius: '50%',
                  width: '32px',
                  height: '32px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
                onMouseOver={(e) => e.target.style.background = '#F3F4F6'}
                onMouseOut={(e) => e.target.style.background = 'none'}
              >
                <i className="fas fa-times"></i>
              </button>
            </div>

            {selectedDate.isToday && (
              <div style={{ 
                background: '#ECFDF5', 
                padding: '0.75rem', 
                borderRadius: '8px', 
                marginBottom: '1rem',
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                color: '#065F46'
              }}>
                <i className="fas fa-info-circle"></i>
                <span>Aujourd'hui</span>
              </div>
            )}

            {selectedDate.isUnavailable ? (
              <div style={{ marginBottom: '1.5rem' }}>
                <div style={{ 
                  background: '#FEE2E2', 
                  padding: '1rem', 
                  borderRadius: '8px',
                  textAlign: 'center',
                  marginBottom: '1rem'
                }}>
                  <i className="fas fa-ban" style={{ fontSize: '2rem', color: '#EF4444', marginBottom: '0.5rem' }}></i>
                  <div style={{ fontWeight: 'bold', color: '#991B1B' }}>Jour indisponible</div>
                  <div style={{ fontSize: '0.875rem', color: '#991B1B' }}>
                    Vous ne pouvez pas créer de créneaux de rendez-vous
                  </div>
                </div>
                
                {selectedDate.unavailabilities.length > 0 && (
                  <div>
                    <h4 style={{ marginBottom: '0.75rem', color: '#EF4444', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <i className="fas fa-calendar-times"></i>
                      Motif(s) d'indisponibilité
                    </h4>
                    {selectedDate.unavailabilities.map((unav, index) => (
                      <div key={index} style={{
                        padding: '1rem',
                        background: '#FEE2E2',
                        borderRadius: '8px',
                        marginBottom: '0.5rem'
                      }}>
                        <div style={{ fontWeight: 'bold', marginBottom: '0.25rem' }}>
                          {unav.reason}
                        </div>
                        <div style={{ fontSize: '0.875rem', color: '#991B1B' }}>
                          {format(new Date(unav.startDate), 'HH:mm')} - {format(new Date(unav.endDate), 'HH:mm')}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div style={{ 
                marginBottom: '1.5rem',
                padding: '1rem',
                background: '#D1FAE5',
                borderRadius: '8px',
                textAlign: 'center'
              }}>
                <i className="fas fa-check-circle" style={{ fontSize: '1.5rem', color: '#10B981', marginBottom: '0.5rem' }}></i>
                <div style={{ fontWeight: 'bold', color: '#065F46' }}>Jour disponible</div>
                <div style={{ fontSize: '0.875rem', color: '#065F46' }}>
                  Vous pouvez créer des créneaux de rendez-vous
                </div>
              </div>
            )}

            {selectedDate.appointments.length > 0 && (
              <div style={{ marginBottom: '1.5rem' }}>
                <h4 style={{ marginBottom: '0.75rem', color: '#3B82F6', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <i className="fas fa-calendar-check"></i>
                  Rendez-vous ({selectedDate.appointments.length})
                </h4>
                {selectedDate.appointments.map((apt, index) => (
                  <div key={index} style={{
                    padding: '1rem',
                    border: '1px solid #E5E7EB',
                    borderRadius: '8px',
                    marginBottom: '0.5rem'
                  }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div>
                        <div style={{ fontWeight: 'bold' }}>
                          {apt.patient ? `${apt.patient.firstname} ${apt.patient.lastname}` : 'Créneau disponible'}
                        </div>
                        <div style={{ fontSize: '0.875rem', color: '#6B7280' }}>
                          {formatAppointmentDate(apt.date)}
                        </div>
                      </div>
                      <div style={{
                        padding: '0.25rem 0.75rem',
                        borderRadius: '20px',
                        fontSize: '0.75rem',
                        background: apt.patient ? '#D1FAE5' : '#FEF3C7',
                        color: apt.patient ? '#065F46' : '#92400E'
                      }}>
                        {apt.patient ? 'Confirmé' : 'Disponible'}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div style={{ display: 'flex', gap: '1rem', marginTop: '1.5rem' }}>
              {!selectedDate.isUnavailable ? (
                <>
                  <button
                    onClick={() => openCreateSlotModal(selectedDate.date)}
                    style={{
                      flex: 1,
                      padding: '0.75rem',
                      borderRadius: '8px',
                      border: '2px solid #10B981',
                      background: 'white',
                      color: '#10B981',
                      cursor: 'pointer',
                      fontWeight: 'bold',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '0.5rem'
                    }}
                  >
                    <i className="fas fa-calendar-plus"></i>
                    Ajouter un créneau
                  </button>
                  
                  <button
                    onClick={() => openUnavailabilityModal(selectedDate.date)}
                    style={{
                      flex: 1,
                      padding: '0.75rem',
                      borderRadius: '8px',
                      border: '2px solid #F59E0B',
                      background: 'white',
                      color: '#F59E0B',
                      cursor: 'pointer',
                      fontWeight: 'bold',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '0.5rem'
                    }}
                  >
                    <i className="fas fa-calendar-times"></i>
                    Rendre indisponible
                  </button>
                </>
              ) : (
                <button
                  onClick={() => {
                    if (selectedDate.unavailabilities.length > 0 && 
                        window.confirm('Voulez-vous supprimer l\'indisponibilité pour ce jour ?')) {
                      handleDeleteUnavailability(selectedDate.unavailabilities[0]._id);
                      setShowDayDetailsModal(false);
                    }
                  }}
                  style={{
                    flex: 1,
                    padding: '0.75rem',
                    borderRadius: '8px',
                    border: '2px solid #EF4444',
                    background: 'white',
                    color: '#EF4444',
                    cursor: 'pointer',
                    fontWeight: 'bold',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.5rem'
                  }}
                >
                  <i className="fas fa-trash"></i>
                  Supprimer l'indisponibilité
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DoctorCalendar;