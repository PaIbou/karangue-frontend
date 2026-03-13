// components/PrescriptionView.js - VERSION RESPONSIVE MOBILE
import React from 'react';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import html2pdf from 'html2pdf.js';

const PrescriptionView = ({ prescription, onClose, onPrint, onDownloadPDF }) => {

  const formatDate = (dateString) => {
    if (!dateString) return 'Non spécifié';
    try {
      return format(new Date(dateString), 'dd/MM/yyyy à HH:mm', { locale: fr });
    } catch {
      return 'Non spécifié';
    }
  };

  const calculateAge = (birthDate) => {
    if (!birthDate) return 'Non spécifié';
    const today = new Date();
    const birth = new Date(birthDate);
    let age = today.getFullYear() - birth.getFullYear();
    const monthDiff = today.getMonth() - birth.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) age--;
    return `${age} ans`;
  };

  // ── Impression ──────────────────────────────────────────────────────────────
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

  // ── Téléchargement PDF ──────────────────────────────────────────────────────
  const handleDownloadPDF = async () => {
    try {
      const element = document.querySelector('.prescription-print');
      if (!element) { console.error('Élément ordonnance non trouvé'); return; }

      const clonedElement = element.cloneNode(true);
      clonedElement.querySelectorAll('.no-print').forEach(btn => btn.remove());

      const opt = {
        margin: 10,
        filename: `Ordonnance_${prescription.prescriptionNumber || 'KARANGUE'}_${format(new Date(), 'ddMMyyyy')}.pdf`,
        image: { type: 'jpeg', quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true, logging: false },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
      };

      await html2pdf().set(opt).from(clonedElement).save();
    } catch (error) {
      console.error('Erreur génération PDF:', error);
      alert('Erreur lors de la génération du PDF. Veuillez réessayer.');
    }
  };

  return (
    <>
      <style>{`
        /* ══ IMPRESSION ══ */
        @media print {
          body * { visibility: hidden; }
          .prescription-print,
          .prescription-print * { visibility: visible; }
          .prescription-print {
            position: absolute; left: 0; top: 0;
            width: 100%; background: white; margin: 0; padding: 0;
          }
          .no-print,
          .pv-actions { display: none !important; }
        }

        /* ══ CONTENEUR ══ */
        .pv-wrap {
          background: white;
          border-radius: 12px;
          overflow: hidden;
          width: 100%;
          max-width: 800px;
          margin: 0 auto;
          box-shadow: 0 10px 25px rgba(0,0,0,0.1);
        }

        /* ══ HEADER ══ */
        .pv-header {
          background: linear-gradient(135deg, #1e40af 0%, #3730a3 100%);
          color: white;
          padding: 2rem;
          text-align: center;
          border-bottom: 4px solid #f59e0b;
        }

        .pv-header-logo {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 1rem;
          margin-bottom: 1rem;
          flex-wrap: wrap;
        }

        .pv-header-icon {
          width: 60px; height: 60px;
          background: white;
          border-radius: 50%;
          display: flex; align-items: center; justify-content: center;
          font-size: 1.5rem; color: #1e40af;
          flex-shrink: 0;
        }

        .pv-header-brand h1 { margin: 0; font-size: 2rem; font-weight: bold; }
        .pv-header-brand p  { margin: 0; opacity: 0.9; }

        .pv-header-title {
          margin: 0;
          font-size: 1.5rem;
          border-top: 1px solid rgba(255,255,255,0.3);
          padding-top: 1rem;
        }

        /* ══ CORPS ══ */
        .pv-body {
          padding: 2rem;
          font-family: 'Times New Roman', serif;
        }

        /* ══ INFOS PATIENT — 2 colonnes desktop ══ */
        .pv-patient-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 1rem;
          margin-bottom: 2rem;
          padding: 1rem;
          background: #f8fafc;
          border-radius: 8px;
          border-left: 4px solid #3b82f6;
          font-size: 0.9rem;
          line-height: 1.8;
        }

        /* ══ DIAGNOSTIC ══ */
        .pv-diagnosis {
          margin-bottom: 2rem;
          padding: 1rem;
          background: #fffbeb;
          border-left: 4px solid #f59e0b;
          border-radius: 4px;
        }

        .pv-diagnosis-label { color: #92400e; font-weight: bold; }

        /* ══ TITRE SECTION ══ */
        .pv-section-title {
          color: #1e40af;
          border-bottom: 2px solid #1e40af;
          padding-bottom: 0.5rem;
          margin: 0 0 0 0;
          font-size: 1rem;
          font-weight: 700;
        }

        /* ══ TABLEAU MÉDICAMENTS — desktop ══ */
        .pv-table-scroll {
          overflow-x: auto;
          -webkit-overflow-scrolling: touch;
          margin: 1.5rem 0;
        }

        .pv-med-table {
          width: 100%;
          border-collapse: collapse;
          min-width: 500px;
        }

        .pv-med-table th {
          background: #1e40af;
          color: white;
          padding: 0.75rem;
          text-align: left;
          font-weight: 600;
          font-size: 0.875rem;
          white-space: nowrap;
        }

        .pv-med-table td {
          padding: 0.75rem;
          border-bottom: 1px solid #e2e8f0;
          font-size: 0.875rem;
          vertical-align: top;
        }

        .pv-med-table tr:nth-child(even) { background: #f8fafc; }
        .pv-med-name-cell { font-weight: bold; color: #1e293b; }
        .pv-med-cell      { color: #374151; }
        .pv-med-note-cell { color: #6b7280; }

        /* ══ CARTES MÉDICAMENTS — mobile uniquement ══ */
        .pv-med-cards { display: none; }

        .pv-med-card {
          background: #f0f9ff;
          border-left: 3px solid #0ea5e9;
          border-radius: 6px;
          padding: 0.85rem;
          margin-bottom: 0.65rem;
        }

        .pv-med-card-name {
          font-weight: 700;
          color: #0c4a6e;
          font-size: 0.975rem;
          margin-bottom: 0.4rem;
        }

        .pv-med-card-row {
          font-size: 0.82rem;
          color: #475569;
          margin-bottom: 0.15rem;
        }

        .pv-med-card-row strong { color: #1e293b; }

        /* ══ INSTRUCTIONS GÉNÉRALES ══ */
        .pv-instructions {
          margin-top: 2rem;
          padding: 1rem;
          background: #f0f9ff;
          border-left: 4px solid #0ea5e9;
          border-radius: 4px;
        }

        .pv-instructions-label { color: #0369a1; font-weight: bold; }

        /* ══ SIGNATURE ══ */
        .pv-signature {
          margin-top: 3rem;
          padding-top: 2rem;
          border-top: 2px solid #cbd5e1;
          text-align: right;
          font-size: 0.875rem;
        }

        .pv-signature-dates { margin-bottom: 1rem; line-height: 1.8; }

        .pv-doctor-name {
          font-weight: bold;
          font-size: 1.1rem;
          margin-bottom: 0.25rem;
        }

        .pv-doctor-info { color: #64748b; line-height: 1.6; }

        .pv-stamp {
          border: 2px solid #dc2626;
          padding: 1rem;
          display: inline-block;
          border-radius: 8px;
          margin-top: 1rem;
          font-weight: bold;
          color: #dc2626;
          line-height: 1.8;
          font-size: 0.875rem;
        }

        /* ══ FOOTER ══ */
        .pv-footer {
          margin-top: 2rem;
          padding: 1rem;
          background: #f1f5f9;
          text-align: center;
          font-size: 0.875rem;
          color: #64748b;
          border-top: 1px solid #cbd5e1;
          line-height: 1.7;
        }

        /* ══ BOUTONS D'ACTION ══ */
        .pv-actions {
          display: flex;
          gap: 1rem;
          justify-content: center;
          flex-wrap: wrap;
          padding: 1.25rem 1.5rem;
          background: #f8fafc;
          border-top: 1px solid #e2e8f0;
        }

        .pv-btn {
          padding: 0.75rem 1.5rem;
          border: none;
          border-radius: 8px;
          cursor: pointer;
          font-weight: 600;
          font-size: 0.9rem;
          display: inline-flex;
          align-items: center;
          gap: 0.5rem;
          transition: all 0.25s ease;
          white-space: nowrap;
          -webkit-tap-highlight-color: transparent;
        }

        .pv-btn:hover  { transform: translateY(-2px); }
        .pv-btn:active { transform: translateY(0); }

        .pv-btn-print { background: #1e40af; color: white; }
        .pv-btn-print:hover { background: #1d4ed8; box-shadow: 0 4px 12px rgba(30,64,175,0.3); }

        .pv-btn-pdf   { background: #dc2626; color: white; }
        .pv-btn-pdf:hover   { background: #b91c1c; box-shadow: 0 4px 12px rgba(220,38,38,0.3); }

        .pv-btn-close { background: #6b7280; color: white; }
        .pv-btn-close:hover { background: #4b5563; }

        /* ══════════════════════════════════════
           RESPONSIVE MOBILE (≤ 640px)
        ══════════════════════════════════════ */
        @media (max-width: 640px) {

          /* Header compact */
          .pv-header         { padding: 1.25rem 1rem; }
          .pv-header-brand h1 { font-size: 1.3rem; }
          .pv-header-brand p  { font-size: 0.8rem; }
          .pv-header-title   { font-size: 1rem; padding-top: 0.75rem; }
          .pv-header-icon    { width: 44px; height: 44px; font-size: 1.2rem; }
          .pv-header-logo    { gap: 0.65rem; }

          /* Corps */
          .pv-body { padding: 1rem; }

          /* Infos patient : 1 colonne */
          .pv-patient-grid {
            grid-template-columns: 1fr;
            gap: 0;
            font-size: 0.85rem;
          }

          /* Masquer tableau, afficher cartes */
          .pv-table-scroll { display: none; }
          .pv-med-cards    { display: block; margin: 1rem 0; }

          /* Signature à gauche */
          .pv-signature  { text-align: left; }
          .pv-stamp      { display: block; box-sizing: border-box; width: 100%; text-align: center; }

          /* Boutons en colonne */
          .pv-actions { flex-direction: column; padding: 1rem; gap: 0.65rem; }
          .pv-btn     { width: 100%; justify-content: center; font-size: 0.875rem; }

          /* Footer */
          .pv-footer { font-size: 0.78rem; }

          /* Diagnosis / instructions */
          .pv-diagnosis    { margin-bottom: 1.25rem; font-size: 0.875rem; }
          .pv-instructions { margin-top: 1.25rem; font-size: 0.875rem; }

          /* Signature */
          .pv-signature { margin-top: 2rem; padding-top: 1.25rem; }
        }

        /* ══ TABLETTE (641–768px) ══ */
        @media (max-width: 768px) and (min-width: 641px) {
          .pv-header  { padding: 1.5rem; }
          .pv-body    { padding: 1.5rem; }
          .pv-actions { gap: 0.65rem; }
          .pv-btn     { padding: 0.65rem 1.1rem; font-size: 0.85rem; }
        }
      `}</style>

      {/* ══ ORDONNANCE (zone imprimable) ══ */}
      <div className="pv-wrap prescription-print">

        {/* Header */}
        <div className="pv-header">
          <div className="pv-header-logo">
            <div className="pv-header-icon">🏥</div>
            <div className="pv-header-brand">
              <h1>KARANGUE MEDICAL</h1>
              <p>Plateforme de Télémédecine</p>
            </div>
          </div>
          <h2 className="pv-header-title">ORDONNANCE MÉDICALE</h2>
        </div>

        {/* Corps */}
        <div className="pv-body">

          {/* ── Informations patient ── */}
          <div className="pv-patient-grid">
            <div>
              <strong>Patient :</strong> {prescription.patient?.firstname} {prescription.patient?.lastname}<br/>
              <strong>Âge :</strong> {calculateAge(prescription.patient?.dateOfBirth)}<br/>
              <strong>Poids :</strong> {prescription.patient?.weight ? `${prescription.patient.weight} kg` : 'Non spécifié'}
            </div>
            <div>
              <strong>Date de naissance :</strong> {prescription.patient?.dateOfBirth ? formatDate(prescription.patient.dateOfBirth) : 'Non spécifié'}<br/>
              <strong>Groupe sanguin :</strong> {prescription.patient?.bloodType || 'Non spécifié'}<br/>
              <strong>Date de l'ordonnance :</strong> {formatDate(prescription.issuedAt || prescription.createdAt)}
            </div>
          </div>

          {/* ── Diagnostic ── */}
          {prescription.diagnosis && (
            <div className="pv-diagnosis">
              <span className="pv-diagnosis-label">DIAGNOSTIC : </span>
              {prescription.diagnosis}
            </div>
          )}

          {/* ── Médicaments ── */}
          <div>
            <h3 className="pv-section-title">TRAITEMENT PRESCRIT</h3>

            {/* Tableau — desktop */}
            <div className="pv-table-scroll">
              <table className="pv-med-table">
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
                  {prescription.medications?.map((medication, index) => (
                    <tr key={index}>
                      <td className="pv-med-name-cell">{medication.name}</td>
                      <td className="pv-med-cell">{medication.dosage}</td>
                      <td className="pv-med-cell">{medication.frequency}</td>
                      <td className="pv-med-cell">{medication.duration}</td>
                      <td className="pv-med-note-cell">{medication.instructions || 'Aucune instruction spécifique'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Cartes — mobile */}
            <div className="pv-med-cards">
              {prescription.medications?.map((medication, index) => (
                <div key={index} className="pv-med-card">
                  <div className="pv-med-card-name">💊 {medication.name}</div>
                  <div className="pv-med-card-row"><strong>Dosage :</strong> {medication.dosage}</div>
                  <div className="pv-med-card-row"><strong>Fréquence :</strong> {medication.frequency}</div>
                  <div className="pv-med-card-row"><strong>Durée :</strong> {medication.duration}</div>
                  {medication.instructions && (
                    <div className="pv-med-card-row"><strong>Instructions :</strong> {medication.instructions}</div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* ── Instructions générales ── */}
          {prescription.instructions && (
            <div className="pv-instructions">
              <span className="pv-instructions-label">INSTRUCTIONS GÉNÉRALES : </span>
              {prescription.instructions}
            </div>
          )}

          {/* ── Signature & cachet ── */}
          <div className="pv-signature">
            <div className="pv-signature-dates">
              <strong>Date d'émission : </strong>{formatDate(prescription.issuedAt || prescription.createdAt)}
              {prescription.expiresAt && (
                <><br/><strong>Valable jusqu'au : </strong>{formatDate(prescription.expiresAt)}</>
              )}
            </div>

            {prescription.digitalSignature && (
              <>
                <div className="pv-doctor-name">
                  Dr. {prescription.digitalSignature.doctorName}
                </div>
                <div className="pv-doctor-info">
                  Médecin {prescription.doctor?.speciality}<br/>
                  N° Licence : {prescription.digitalSignature.licenseNumber}
                </div>
                <div className="pv-stamp">
                  ORDONNANCE ÉLECTRONIQUE<br/>
                  KARANGUE MEDICAL<br/>
                  SIGNÉE NUMÉRIQUEMENT
                </div>
              </>
            )}
          </div>

          {/* ── Footer ── */}
          <div className="pv-footer">
            <strong>KARANGUE MEDICAL</strong> — Plateforme de Télémédecine Agréée<br/>
            Contact : contact@karangue-medical.com • Tél : +33 1 23 45 67 89<br/>
            Cette ordonnance a été établie électroniquement et est valide sans signature manuscrite
          </div>
        </div>
      </div>

      {/* ══ BOUTONS D'ACTION (cachés à l'impression) ══ */}
      <div className="pv-actions no-print">
        <button className="pv-btn pv-btn-print" onClick={handlePrint}>
          <i className="fas fa-print"></i>
          Imprimer l'Ordonnance
        </button>
        <button className="pv-btn pv-btn-pdf" onClick={handleDownloadPDF}>
          <i className="fas fa-file-pdf"></i>
          Télécharger PDF
        </button>
        <button className="pv-btn pv-btn-close" onClick={onClose}>
          <i className="fas fa-times"></i>
          Fermer
        </button>
      </div>
    </>
  );
};

export default PrescriptionView;