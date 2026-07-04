import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, Printer } from 'lucide-react';
import { format } from 'date-fns';

interface Drug {
  drug_name: string;
  dosage: string;
  frequency: string;
  duration_days: number;
  instruction: string;
  notes?: string;
}

interface PrescriptionModalProps {
  prescription: {
    id: string;
    created_at: string;
    notes: string;
    chief_complaints?: string;
    diagnosis?: string;
    drugs: Drug[];
    appointments: any;
    patients: any;
    doctors: any;
  };
  onClose: () => void;
}

export default function PrescriptionModal({ prescription, onClose }: PrescriptionModalProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    return () => setMounted(false);
  }, []);

  const handlePrint = () => {
    window.print();
  };

  const { patients: patient, doctors: doctor, created_at, drugs, notes } = prescription;

  if (!mounted) return null;

  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 sm:p-6 print-modal-container">
      {/* Backdrop (hidden when printing) */}
      <div 
        className="fixed inset-0 bg-black/50 backdrop-blur-sm print-no-show" 
        onClick={onClose}
      ></div>
      
      {/* Modal Container */}
      <div id="prescription-print-area" className="bg-white w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-xl shadow-2xl relative z-10">
        
        {/* Controls (hidden when printing) */}
        <div className="sticky top-0 right-0 p-4 flex justify-end space-x-3 bg-white/90 backdrop-blur-md border-b border-gray-100 print-no-show z-20">
          <button 
            onClick={handlePrint}
            className="btn-outline flex items-center bg-white"
          >
            <Printer size={16} className="mr-2" />
            Print / Save PDF
          </button>
          <button 
            onClick={onClose}
            className="p-2 text-gray-500 hover:bg-gray-100 rounded-full transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        {/* Prescription Content */}
        <div className="p-8 sm:p-12 bg-white print-content">
          
          {/* Header */}
          <div className="flex justify-between items-center mb-6 print-no-break">
            <div className="w-24 h-24 flex items-center justify-center">
              <img src="/logo.png" alt="AyushVaidya Logo" className="w-full h-full object-contain" />
            </div>
            <div>
              <h1 className="text-2xl font-semibold text-[#1e40af] tracking-wide">ePrescription</h1>
            </div>
          </div>

          {/* Clinic Address & Details */}
          <div className="mb-2 space-y-1 print-no-break">
            <p className="text-gray-900 font-bold text-[14px]">
              AYUSHVAIDYA WELLNESS CENTER, E-05 Maniflo Vidyavahini Apartments, Paravai, Madurai - 625402, Tamilnadu, India.
            </p>
            <p className="text-gray-700 font-medium text-sm">
              Clinic Number : <span className="font-bold text-gray-900">+91 7540051550</span>
            </p>
          </div>
          
          {/* Blue Divider Line */}
          <div className="h-0.5 w-full bg-[#3b82f6] mb-4"></div>

          {/* Patient and Doctor Info Block */}
          <div className="mb-8 overflow-hidden rounded border border-blue-100 bg-[#f0f4f8] print-no-break">
            <table className="w-full text-sm text-left">
              <tbody>
                <tr>
                  <td className="py-2.5 px-4 w-1/2">
                    <span className="text-gray-600">Patient ID : </span>
                    <span className="font-bold text-gray-900">{patient?.clinic_patient_id}</span>
                  </td>
                  <td className="py-2.5 px-4 w-1/2">
                    <span className="text-gray-600">Age/Sex : </span>
                    <span className="font-bold text-gray-900">{patient?.age || 'N/A'} Yrs / {patient?.gender?.charAt(0) || 'U'}</span>
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 px-4 w-1/2">
                    <span className="text-gray-600">Patient Name : </span>
                    <span className="font-bold text-gray-900">{patient?.first_name} {patient?.last_name || ''}</span>
                  </td>
                  <td className="py-2.5 px-4 w-1/2">
                    <span className="text-gray-600">Date : </span>
                    <span className="font-bold text-gray-900">
                      {(() => {
                        try {
                          return format(new Date(created_at), 'MMM dd, yyyy');
                        } catch { return created_at; }
                      })()}
                    </span>
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 px-4 w-1/2">
                    <span className="text-gray-600">Doctor Name : </span>
                    <span className="font-bold text-gray-900">Dr. {doctor?.first_name} {doctor?.last_name || ''} {doctor?.education}</span>
                  </td>
                  <td className="py-2.5 px-4 w-1/2">
                    <span className="text-gray-600">Speciality : </span>
                    <span className="font-bold text-gray-900">{doctor?.speciality}</span>
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 px-4 w-1/2" colSpan={2}>
                    <span className="text-gray-600">License Number: </span>
                    <span className="font-bold text-gray-900">{doctor?.license_number || 'N/A'}</span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Chief Complaints and Diagnosis */}
          <div className="mb-6 grid grid-cols-2 gap-6 print-no-break">
            <div>
              <h3 className="font-bold text-[#1e40af] mb-1">Chief Complaints:</h3>
              <p className="text-gray-800 whitespace-pre-wrap">{prescription.chief_complaints || 'N/A'}</p>
            </div>
            <div>
              <h3 className="font-bold text-[#1e40af] mb-1">Diagnosis:</h3>
              <p className="text-gray-800 whitespace-pre-wrap">{prescription.diagnosis || 'N/A'}</p>
            </div>
          </div>

          {/* Drugs Table */}
          <div className="mb-4">
            <table className="w-full text-sm text-left border border-gray-200 print-drug-table">
              <thead className="bg-[#dbeafe] text-[#1e3a8a]">
                <tr>
                  <th className="py-3 px-4 border-r border-white font-semibold">Drug Name</th>
                  <th className="py-3 px-4 border-r border-white font-semibold">Dosage</th>
                  <th className="py-3 px-4 border-r border-white font-semibold">Frequency</th>
                  <th className="py-3 px-4 border-r border-white font-semibold">Duration (Days)</th>
                  <th className="py-3 px-4 font-semibold">Instruction</th>
                </tr>
              </thead>
              <tbody>
                {drugs.map((drug, idx) => (
                  <React.Fragment key={idx}>
                    <tr className="border-b border-gray-100 last:border-0 print-drug-row">
                      <td className="py-3 px-4 text-gray-700 border-r border-gray-100 font-medium">{drug.drug_name}</td>
                      <td className="py-3 px-4 text-gray-700 border-r border-gray-100">{drug.dosage}</td>
                      <td className="py-3 px-4 text-gray-700 border-r border-gray-100">{drug.frequency}</td>
                      <td className="py-3 px-4 text-gray-700 border-r border-gray-100">{drug.duration_days}</td>
                      <td className="py-3 px-4 text-gray-700">{drug.instruction}</td>
                    </tr>
                    {drug.notes && (
                      <tr className="border-b border-gray-100 bg-gray-50/50 print-drug-row">
                        <td colSpan={5} className="py-2 px-4 text-sm text-gray-600 italic border-l-4 border-l-blue-400">
                          <span className="font-semibold text-gray-500">Note:</span> {drug.notes}
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                ))}
              </tbody>
            </table>
          </div>

          {/* Global Notes */}
          {notes && (
            <div className="mb-8 border border-gray-200 border-t-0 p-4 bg-white print-no-break">
              <p className="text-sm text-gray-700">
                <span className="font-medium">General Notes:</span> {notes}
              </p>
            </div>
          )}

          {/* Signature Area */}
          <div className="mt-16 pt-8 flex justify-end print-signature">
            <div className="flex flex-col items-center w-48">
              {doctor?.signature_url ? (
                <img src={doctor.signature_url} alt="Doctor Signature" className="h-16 object-contain mb-2" />
              ) : (
                <div className="h-16 flex items-center justify-center text-gray-300 italic text-sm mb-2">No Signature</div>
              )}
              <div className="w-full h-px bg-gray-400 mb-2"></div>
              <p className="text-sm text-gray-900 text-center font-medium">Doctor's Signature</p>
            </div>
          </div>

        </div>
      </div>
      
      {/* Print Styles */}
      <style>{`
        @media print {
          @page {
            margin: 10mm;
            size: A4;
          }

          /* Hide everything in #root */
          #root {
            display: none !important;
          }

          /* Hide backdrop, controls, etc. */
          .print-no-show {
            display: none !important;
          }

          body {
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
            background: white !important;
            margin: 0 !important;
            padding: 0 !important;
          }

          /* Make the portal container a normal static block */
          .print-modal-container {
            position: static !important;
            display: block !important;
            padding: 0 !important;
            margin: 0 !important;
            background: white !important;
            height: auto !important;
            overflow: visible !important;
          }

          /* Make the print area a normal flowing document */
          #prescription-print-area {
            position: static !important;
            width: 100% !important;
            max-width: none !important;
            max-height: none !important;
            height: auto !important;
            overflow: visible !important;
            box-shadow: none !important;
            border-radius: 0 !important;
            margin: 0 !important;
            padding: 0 !important;
          }

          /* Content area */
          .print-content {
            padding: 0 !important;
            min-height: 0 !important;
            height: auto !important;
            display: block !important;
            overflow: visible !important;
          }

          /* Prevent page breaks inside these blocks */
          .print-no-break {
            page-break-inside: avoid;
            break-inside: avoid;
          }

          /* Allow the drug table to break across pages but not mid-row */
          .print-drug-table {
            page-break-inside: auto;
            break-inside: auto;
          }

          .print-drug-row {
            page-break-inside: avoid;
            break-inside: avoid;
          }

          /* Keep signature together */
          .print-signature {
            page-break-inside: avoid;
            break-inside: avoid;
          }
        }
      `}</style>
    </div>,
    document.body
  );
}
