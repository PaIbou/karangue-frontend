// components/PrescriptionView.js - VERSION AVEC TÉLÉCHARGEMENT PDF AUTOMATIQUE
import React from 'react';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import html2pdf from 'html2pdf.js';

const PrescriptionView = ({ prescription, onClose, onPrint, onDownloadPDF }) => {
  const formatDate = (dateString) => {
    return format(new Date(dateString), 'dd/MM/yyyy à HH:mm', { locale: fr });
  };

  const calculateAge = (birthDate) => {
    if (!birthDate) return 'Non spécifié';
    const today = new Date();
    const birth = new Date(birthDate);
    let age = today.getFullYear() - birth.getFullYear();
    const monthDiff = today.getMonth() - birth.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) {
      age--;
    }
    return `${age} ans`;
  };

  // FONCTION D'IMPRESSION
  const handlePrint = () => {
    const printContent = document.querySelector('.prescription-print');
    const originalContents = document.body.innerHTML;
    
    if (printContent) {
      document.body.innerHTML = printContent.outerHTML;
      window.print();
      document.body.innerHTML = originalContents;
      window.location.reload();
    }
  };

  // FONCTION TÉLÉCHARGEMENT PDF AUTOMATIQUE
  const handleDownloadPDF = async () => {
    try {
      const element = document.querySelector('.prescription-print');
      
      if (!element) {
        console.error('Élément d\'ordonnance non trouvé');
        return;
      }

      // Cloner l'élément pour ne pas affecter l'affichage
      const clonedElement = element.cloneNode(true);
      
      // Retirer les boutons d'action du clone
      const actionButtons = clonedElement.querySelectorAll('.no-print');
      actionButtons.forEach(btn => btn.remove());

      // Configuration pour html2pdf
      const opt = {
        margin: 10,
        filename: `Ordonnance_${prescription.prescriptionNumber || 'KARANGUE'}_${format(new Date(), 'ddMMyyyy')}.pdf`,
        image: { type: 'jpeg', quality: 0.98 },
        html2canvas: { 
          scale: 2,
          useCORS: true,
          logging: false
        },
        jsPDF: { 
          unit: 'mm', 
          format: 'a4', 
          orientation: 'portrait' 
        }
      };

      // Générer et télécharger le PDF automatiquement
      await html2pdf().set(opt).from(clonedElement).save();
      
      console.log('PDF téléchargé avec succès');
      
    } catch (error) {
      console.error('Erreur génération PDF:', error);
      alert('Erreur lors de la génération du PDF. Veuillez réessayer.');
    }
  };

  return (
    <>
      <style>{`
        @media print {
          body * {
            visibility: hidden;
          }
          .prescription-print, .prescription-print * {
            visibility: visible;
          }
          .prescription-print {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
            background: white;
            margin: 0;
            padding: 0;
          }
          .no-print {
            display: none !important;
          }
          .action-buttons {
            display: none !important;
          }
        }
        
        .prescription-container {
          background: white;
          border-radius: 12px;
          box-shadow: 0 10px 25px rgba(0, 0, 0, 0.1);
          overflow: hidden;
          max-width: 800px;
          margin: 0 auto;
        }
        
        .prescription-header {
          background: linear-gradient(135deg, #1e40af 0%, #3730a3 100%);
          color: white;
          padding: 2rem;
          text-align: center;
          border-bottom: 4px solid #f59e0b;
        }
        
        .prescription-body {
          padding: 2rem;
          font-family: 'Times New Roman', serif;
        }
        
        .patient-info {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 1rem;
          margin-bottom: 2rem;
          padding: 1rem;
          background: #f8fafc;
          border-radius: 8px;
          border-left: 4px solid #3b82f6;
        }
        
        .medication-table {
          width: 100%;
          border-collapse: collapse;
          margin: 1.5rem 0;
        }
        
        .medication-table th {
          background: #1e40af;
          color: white;
          padding: 0.75rem;
          text-align: left;
          font-weight: 600;
        }
        
        .medication-table td {
          padding: 0.75rem;
          border-bottom: 1px solid #e2e8f0;
        }
        
        .medication-table tr:nth-child(even) {
          background: #f8fafc;
        }
        
        .signature-section {
          margin-top: 3rem;
          padding-top: 2rem;
          border-top: 2px solid #cbd5e1;
          text-align: right;
        }
        
        .stamp {
          border: 2px solid #dc2626;
          padding: 1rem;
          display: inline-block;
          border-radius: 8px;
          margin-top: 1rem;
          font-weight: bold;
          color: #dc2626;
        }
        
        .footer {
          margin-top: 2rem;
          padding: 1rem;
          background: #f1f5f9;
          text-align: center;
          font-size: 0.875rem;
          color: #64748b;
          border-top: 1px solid #cbd5e1;
        }

        .btn-download {
          position: relative;
          overflow: hidden;
        }

        .btn-download:hover {
          background: #b91c1c !important;
          transform: translateY(-2px);
          box-shadow: 0 4px 12px rgba(220, 38, 38, 0.3);
        }

        .btn-download:active {
          transform: translateY(0);
        }
      `}</style>

      <div className="prescription-container prescription-print">
        {/* En-tête professionnelle */}
        <div className="prescription-header">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '1rem', marginBottom: '1rem' }}>
            <div style={{ 
              width: '60px', 
              height: '60px', 
              backgroundColor: 'white', 
              borderRadius: '50%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '24px',
              color: '#1e40af'
            }}>
              🏥
            </div>
            <div>
              <h1 style={{ margin: 0, fontSize: '2rem', fontWeight: 'bold' }}>KARANGUE MEDICAL</h1>
              <p style={{ margin: 0, opacity: 0.9 }}>Plateforme de Télémédecine</p>
            </div>
          </div>
          <h2 style={{ margin: 0, fontSize: '1.5rem', borderTop: '1px solid rgba(255,255,255,0.3)', paddingTop: '1rem' }}>
            ORDONNANCE MÉDICALE
          </h2>
        </div>

        {/* Corps de l'ordonnance */}
        <div className="prescription-body">
          {/* Informations patient */}
          <div className="patient-info">
            <div>
              <strong>Patient:</strong> {prescription.patient.firstname} {prescription.patient.lastname}<br/>
              <strong>Âge:</strong> {calculateAge(prescription.patient.dateOfBirth)}<br/>
              <strong>Poids:</strong> {prescription.patient.weight ? `${prescription.patient.weight} kg` : 'Non spécifié'}
            </div>
            <div>
              <strong>Date de naissance:</strong> {prescription.patient.dateOfBirth ? formatDate(prescription.patient.dateOfBirth) : 'Non spécifié'}<br/>
              <strong>Groupe sanguin:</strong> {prescription.patient.bloodType || 'Non spécifié'}<br/>
              <strong>Date de l'ordonnance:</strong> {formatDate(prescription.issuedAt || prescription.createdAt)}
            </div>
          </div>

          {/* Diagnostic */}
          {prescription.diagnosis && (
            <div style={{ 
              marginBottom: '2rem',
              padding: '1rem',
              background: '#fffbeb',
              borderLeft: '4px solid #f59e0b',
              borderRadius: '4px'
            }}>
              <strong style={{ color: '#92400e' }}>DIAGNOSTIC: </strong>
              {prescription.diagnosis}
            </div>
          )}

          {/* Médicaments */}
          <div>
            <h3 style={{ color: '#1e40af', borderBottom: '2px solid #1e40af', paddingBottom: '0.5rem' }}>
              TRAITEMENT PRESCRIT
            </h3>
            <table className="medication-table">
              <thead>
                <tr>
                  <th style={{ width: '25%' }}>Médicament</th>
                  <th style={{ width: '15%' }}>Dosage</th>
                  <th style={{ width: '20%' }}>Fréquence</th>
                  <th style={{ width: '15%' }}>Durée</th>
                  <th style={{ width: '25%' }}>Instructions</th>
                </tr>
              </thead>
              <tbody>
                {prescription.medications.map((medication, index) => (
                  <tr key={index}>
                    <td style={{ fontWeight: 'bold', color: '#1e293b' }}>{medication.name}</td>
                    <td style={{ color: '#374151' }}>{medication.dosage}</td>
                    <td style={{ color: '#374151' }}>{medication.frequency}</td>
                    <td style={{ color: '#374151' }}>{medication.duration}</td>
                    <td style={{ color: '#6b7280', fontSize: '0.9rem' }}>
                      {medication.instructions || 'Aucune instruction spécifique'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Instructions générales */}
          {prescription.instructions && (
            <div style={{ 
              marginTop: '2rem',
              padding: '1rem',
              background: '#f0f9ff',
              borderLeft: '4px solid #0ea5e9',
              borderRadius: '4px'
            }}>
              <strong style={{ color: '#0369a1' }}>INSTRUCTIONS GÉNÉRALES: </strong>
              {prescription.instructions}
            </div>
          )}

          {/* Signature et cachet */}
          <div className="signature-section">
            <div style={{ marginBottom: '1rem' }}>
              <strong>Date d'émission: </strong>
              {formatDate(prescription.issuedAt || prescription.createdAt)}
              {prescription.expiresAt && (
                <>
                  <br/>
                  <strong>Valable jusqu'au: </strong>
                  {formatDate(prescription.expiresAt)}
                </>
              )}
            </div>
            
            {prescription.digitalSignature && (
              <>
                <div style={{ marginBottom: '1rem' }}>
                  <div style={{ fontWeight: 'bold', fontSize: '1.1rem' }}>
                    Dr. {prescription.digitalSignature.doctorName}
                  </div>
                  <div style={{ color: '#64748b' }}>
                    Médecin {prescription.doctor.speciality}<br/>
                    N° Licence: {prescription.digitalSignature.licenseNumber}
                  </div>
                </div>
                
                <div className="stamp">
                  ORDONNANCE ÉLECTRONIQUE<br/>
                  KARANGUE MEDICAL<br/>
                  SIGNÉE NUMÉRIQUEMENT
                </div>
              </>
            )}
          </div>

          {/* Pied de page */}
          <div className="footer">
            <p style={{ margin: 0 }}>
              <strong>KARANGUE MEDICAL</strong> - Plateforme de Télémédecine Agréée<br/>
              Contact: contact@karangue-medical.com • Tél: +33 1 23 45 67 89<br/>
              Cette ordonnance a été établie électroniquement et est valide sans signature manuscrite
            </p>
          </div>
        </div>
      </div>

      {/* Boutons d'action - cachés à l'impression */}
      <div className="no-print" style={{ 
        marginTop: '2rem', 
        display: 'flex', 
        gap: '1rem', 
        justifyContent: 'center',
        padding: '1rem',
        background: '#f8fafc',
        borderRadius: '8px'
      }}>
        <button 
          onClick={handlePrint}
          style={{
            padding: '0.75rem 1.5rem',
            background: '#1e40af',
            color: 'white',
            border: 'none',
            borderRadius: '8px',
            cursor: 'pointer',
            fontWeight: '600',
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            transition: 'all 0.3s ease'
          }}
        >
          <i className="fas fa-print"></i>
          Imprimer l'Ordonnance
        </button>
        
        <button 
          onClick={handleDownloadPDF}
          className="btn-download"
          style={{
            padding: '0.75rem 1.5rem',
            background: '#dc2626',
            color: 'white',
            border: 'none',
            borderRadius: '8px',
            cursor: 'pointer',
            fontWeight: '600',
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            transition: 'all 0.3s ease'
          }}
        >
          <i className="fas fa-file-pdf"></i>
          Télécharger PDF
        </button>
        
        <button 
          onClick={onClose}
          style={{
            padding: '0.75rem 1.5rem',
            background: '#6b7280',
            color: 'white',
            border: 'none',
            borderRadius: '8px',
            cursor: 'pointer',
            fontWeight: '600',
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            transition: 'all 0.3s ease'
          }}
        >
          <i className="fas fa-times"></i>
          Fermer
        </button>
      </div>
    </>
  );
};

export default PrescriptionView;