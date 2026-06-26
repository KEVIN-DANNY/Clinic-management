import { X, Printer } from 'lucide-react';
import { format } from 'date-fns';
import { useState, useEffect } from 'react';
import { supabase } from '../../supabaseClient';

interface InvoiceModalProps {
  appointment: any;
  onClose: () => void;
}

export default function InvoiceModal({ appointment, onClose }: InvoiceModalProps) {
  const [pricingSettings, setPricingSettings] = useState<any>({
    'Appointment': 500
  });

  useEffect(() => {
    const fetchPricing = async () => {
      const { data } = await supabase.from('settings').select('value').eq('key', 'ayushvaidya_pricing').single();
      if (data?.value) {
        setPricingSettings(data.value);
      }
    };
    fetchPricing();
  }, []);

  const amount = pricingSettings[appointment.consultation_type] || pricingSettings['Appointment'] || 0;
  const isPaid = appointment.payment_status === 'Paid';
  const isFree = appointment.payment_status === 'Free';
  const discountAmount = isFree ? amount : 0;
  const finalAmount = amount - discountAmount;

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 print:p-0">
      {/* Backdrop (hidden when printing) */}
      <div 
        className="fixed inset-0 bg-black/50 backdrop-blur-sm print:hidden" 
        onClick={onClose}
      ></div>
      
      {/* Modal Container */}
      <div id="invoice-print-area" className="bg-white w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-xl shadow-2xl relative z-10 print:shadow-none print:w-full print:max-w-none print:h-auto print:overflow-visible print:absolute print:inset-0">
        
        {/* Controls (hidden when printing) */}
        <div className="sticky top-0 right-0 p-4 flex justify-end space-x-3 bg-white/90 backdrop-blur-md border-b border-gray-100 print:hidden z-20">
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

        {/* Invoice Content */}
        <div className="p-8 sm:p-12 bg-white print:p-8">
          
          {/* Header */}
          <div className="flex justify-between items-start mb-6">
            <div className="flex items-center space-x-3">
              <div className="w-24 h-24 flex items-center justify-center">
                <img src="/logo.png" alt="AyushVaidya Logo" className="w-full h-full object-contain" />
              </div>
            </div>
            <div>
              <h1 className="text-3xl font-bold text-blue-600 tracking-wide uppercase">Invoice</h1>
            </div>
          </div>

          {/* Clinic Address & Details */}
          <div className="mb-6 space-y-1">
            <p className="text-gray-900 font-bold text-[15px]">
              AYUSHVAIDYA WELLNESS CENTER, E-05 Maniflo Vidyavahini Apartments, Paravai, Madurai - 625402, Tamilnadu, India.
            </p>
            <p className="text-gray-700 font-medium text-sm">
              Clinic Number : +91 7540051550
            </p>
          </div>

          {/* Invoice Meta */}
          <div className="flex mb-4 space-x-12">
            <p className="text-sm font-medium text-gray-600">
              Invoice No : <span className="font-bold text-gray-900">{appointment.appointment_id || 'N/A'}</span>
            </p>
            <p className="text-sm font-medium text-gray-600">
              Invoice Date : <span className="font-bold text-gray-900">{format(new Date(), 'MMM dd, yyyy')}</span>
            </p>
          </div>

          {/* Patient and Doctor Info Table */}
          <div className="mb-8 overflow-hidden rounded-t-sm border-t-2 border-blue-200 bg-blue-50/50">
            <table className="w-full text-sm">
              <tbody>
                <tr className="border-b border-white">
                  <td className="py-2.5 px-4 w-1/2">
                    <span className="text-gray-600">Patient Name : </span>
                    <span className="font-bold text-gray-900">{appointment.patients?.first_name} {appointment.patients?.last_name || ''}</span>
                  </td>
                  <td className="py-2.5 px-4 w-1/2 bg-blue-50/80">
                    <span className="text-gray-600">Patient Age : </span>
                    <span className="font-bold text-gray-900">{appointment.patients?.age || 'N/A'} Yrs</span>
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 px-4 w-1/2">
                    <span className="text-gray-600">Patient Number : </span>
                    <span className="font-bold text-gray-900">{appointment.patients?.mobile_number || 'N/A'}</span>
                  </td>
                  <td className="py-2.5 px-4 w-1/2 bg-blue-50/80">
                    <span className="text-gray-600">Doctor Name : </span>
                    <span className="font-bold text-gray-900">Dr. {appointment.doctors?.first_name} {appointment.doctors?.last_name || ''}</span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Line Items Table */}
          <div className="mb-6">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#dbeafe] text-gray-900">
                <tr>
                  <th className="py-3 px-4 font-bold">Name</th>
                  <th className="py-3 px-4 font-bold">Batch</th>
                  <th className="py-3 px-4 font-bold">Quantity</th>
                  <th className="py-3 px-4 font-bold">Amount<br/><span className="text-xs font-normal">(Rs)</span></th>
                  <th className="py-3 px-4 font-bold">Discount<br/><span className="text-xs font-normal">(Rs)</span></th>
                  <th className="py-3 px-4 font-bold">Tax%</th>
                  <th className="py-3 px-4 font-bold">Total (Rs)</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-b border-gray-100">
                  <td className="py-4 px-4 text-gray-700">{appointment.consultation_type}</td>
                  <td className="py-4 px-4 text-gray-700">-</td>
                  <td className="py-4 px-4 text-gray-700">1</td>
                  <td className="py-4 px-4 text-gray-700">{amount.toFixed(2)}</td>
                  <td className="py-4 px-4 text-gray-700">{discountAmount.toFixed(2)}</td>
                  <td className="py-4 px-4 text-gray-700">0</td>
                  <td className="py-4 px-4 text-gray-700">{finalAmount.toFixed(2)}</td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Totals */}
          <div className="flex justify-end">
            <div className="w-1/2 sm:w-1/3 border-t border-gray-200 pt-3 flex justify-between items-center px-4">
              <span className="text-gray-700 font-medium text-sm">Paid Amount : </span>
              <span className="font-bold text-gray-900">{(isPaid || isFree) ? finalAmount.toFixed(2) : '0.00'}</span>
            </div>
          </div>
          
          {!isPaid && !isFree && (
            <div className="flex justify-end mt-2 print:hidden">
              <div className="w-1/2 sm:w-1/3 px-4">
                <span className="text-xs text-red-500 font-medium">Unpaid Balance: {finalAmount.toFixed(2)}</span>
              </div>
            </div>
          )}

        </div>
      </div>
      
      {/* Print Styles */}
      <style>{`
        @media print {
          @page { margin: 0; size: A4; }
          body * {
            visibility: hidden;
          }
          #invoice-print-area, #invoice-print-area * {
            visibility: visible;
          }
          #invoice-print-area {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
          }
          body { 
            -webkit-print-color-adjust: exact; 
            print-color-adjust: exact; 
          }
          .print\\:hidden { display: none !important; }
        }
      `}</style>
    </div>
  );
}
