import { useState, useEffect } from 'react';
import { supabase } from '../../supabaseClient';
import { X, Plus, Trash2, Check } from 'lucide-react';
import { useAuthStore } from '../../store/authStore';

interface Drug {
  drug_name: string;
  dosage: string;
  frequency: string;
  duration_days: number | '';
  instruction: string;
  notes?: string;
}

interface PrescriptionBuilderModalProps {
  appointment: any;
  existingPrescription?: any;
  onClose: () => void;
  onSave: (prescription: any) => void;
}

export default function PrescriptionBuilderModal({ appointment, existingPrescription, onClose, onSave }: PrescriptionBuilderModalProps) {
  const { user } = useAuthStore();
  const [drugs, setDrugs] = useState<Drug[]>(existingPrescription?.drugs || [
    { drug_name: '', dosage: '', frequency: '1-0-0', duration_days: 7, instruction: 'After Food', notes: '' }
  ]);
  const [chiefComplaints, setChiefComplaints] = useState(existingPrescription?.chief_complaints || '');
  const [diagnosis, setDiagnosis] = useState(existingPrescription?.diagnosis || '');
  const [globalNotes, setGlobalNotes] = useState(existingPrescription?.notes || '');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [suggestedDrugs, setSuggestedDrugs] = useState<string[]>([]);

  useEffect(() => {
    const fetchPastDrugs = async () => {
      if (!user?.id) return;
      try {
        const { data, error } = await supabase
          .from('prescriptions')
          .select('drugs')
          .eq('doctor_id', user.id)
          .order('created_at', { ascending: false })
          .limit(200);

        if (data && !error) {
          const uniqueDrugs = new Set<string>();
          data.forEach(p => {
            if (Array.isArray(p.drugs)) {
              p.drugs.forEach((d: any) => {
                if (d.drug_name && d.drug_name.trim() !== '') {
                  uniqueDrugs.add(d.drug_name.trim());
                }
              });
            }
          });
          setSuggestedDrugs(Array.from(uniqueDrugs).sort());
        }
      } catch (err) {
        console.error('Failed to fetch past drugs', err);
      }
    };
    fetchPastDrugs();
  }, [user?.id]);

  const handleAddDrug = () => {
    setDrugs([...drugs, { drug_name: '', dosage: '', frequency: '1-0-0', duration_days: 7, instruction: 'After Food', notes: '' }]);
  };

  const handleRemoveDrug = (index: number) => {
    if (drugs.length > 1) {
      setDrugs(drugs.filter((_, i) => i !== index));
    }
  };

  const handleChange = (index: number, field: keyof Drug, value: string | number) => {
    const newDrugs = [...drugs];
    newDrugs[index] = { ...newDrugs[index], [field]: value };
    setDrugs(newDrugs);
  };

  const handleSave = async () => {
    // Validate
    const invalid = drugs.some(d => !d.drug_name.trim() || !d.dosage.trim() || d.duration_days === '');
    if (invalid) {
      setErrorMsg('Please fill all required fields (Drug Name, Dosage, Duration) for each item.');
      return;
    }

    setIsSubmitting(true);
    setErrorMsg('');
    try {
      // 1. Fetch Doctor details to include in prescription payload (if needed for the PDF, though PDF might fetch later, wait we can just fetch it here or save it to DB)
      // Actually the DB only needs: appointment_id, patient_id, doctor_id, drugs (JSONB), notes.
      let resultData;
      let resultError;

      if (existingPrescription) {
        const { data, error } = await supabase.from('prescriptions').update({
          chief_complaints: chiefComplaints,
          diagnosis: diagnosis,
          drugs: drugs,
          notes: globalNotes
        }).eq('id', existingPrescription.id).eq('doctor_id', user?.id).select('*, patients(*), doctors(*)').single();
        resultData = data;
        resultError = error;
      } else {
        const { data, error } = await supabase.from('prescriptions').insert({
          appointment_id: appointment.id,
          patient_id: appointment.patient_id,
          doctor_id: user?.id,
          chief_complaints: chiefComplaints,
          diagnosis: diagnosis,
          drugs: drugs,
          notes: globalNotes
        }).select('*, patients(*), doctors(*)').single();
        resultData = data;
        resultError = error;
      }

      if (resultError) throw resultError;
      
      onSave(resultData); // Pass to parent to show PDF
    } catch (error: any) {
      console.error('An error occurred during this operation');
      setErrorMsg(error.message || 'Failed to save prescription');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 sm:p-6 bg-black/50 backdrop-blur-sm">
      <div className="bg-white w-full max-w-4xl max-h-[90vh] flex flex-col rounded-xl shadow-2xl overflow-hidden">
        
        {/* Header */}
        <div className="flex justify-between items-center p-4 sm:px-6 border-b border-gray-100 bg-gray-50">
          <h2 className="text-lg font-bold text-gray-900">Prepare Prescription</h2>
          <button onClick={onClose} className="p-2 text-gray-500 hover:bg-gray-200 rounded-full transition-colors">
            <X size={20} />
          </button>
        </div>

        {/* Content */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1 space-y-6">
          {errorMsg && (
            <div className="bg-red-50 text-red-600 p-3 rounded text-sm font-medium">
              {errorMsg}
            </div>
          )}

          <div className="bg-blue-50 p-4 rounded-lg border border-blue-100 flex justify-between items-center">
            <div>
              <p className="text-sm text-gray-500">Patient</p>
              <p className="font-bold text-gray-900">{appointment.patients?.first_name} {appointment.patients?.last_name}</p>
            </div>
            <div className="text-right">
              <p className="text-sm text-gray-500">Date</p>
              <p className="font-bold text-gray-900">{appointment.date}</p>
            </div>
          </div>

          {/* Chief Complaints and Diagnosis */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-bold text-gray-900 mb-1">Chief Complaints</label>
              <textarea 
                className="input-field min-h-[80px] py-2 text-sm resize-y" 
                placeholder="Enter chief complaints..."
                value={chiefComplaints}
                onChange={(e) => setChiefComplaints(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-sm font-bold text-gray-900 mb-1">Diagnosis</label>
              <textarea 
                className="input-field min-h-[80px] py-2 text-sm resize-y" 
                placeholder="Enter diagnosis..."
                value={diagnosis}
                onChange={(e) => setDiagnosis(e.target.value)}
              />
            </div>
          </div>

          <div>
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-bold text-gray-900">Medications</h3>
              <button onClick={handleAddDrug} className="btn-outline py-1.5 px-3 text-xs flex items-center">
                <Plus size={14} className="mr-1" /> Add Drug
              </button>
            </div>

            <div className="space-y-4">
              {drugs.map((drug, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-3 p-4 border border-gray-200 rounded-lg bg-gray-50/50">
                  <div className="col-span-12 sm:col-span-3">
                    <label className="block text-xs font-medium text-gray-500 mb-1">Drug Name *</label>
                    <input 
                      type="text" 
                      className="input-field py-2 text-sm" 
                      placeholder="e.g. Cap WaniTyme" 
                      value={drug.drug_name} 
                      onChange={e => handleChange(idx, 'drug_name', e.target.value)} 
                      list="drug-suggestions"
                      autoComplete="off"
                    />
                  </div>
                  <div className="col-span-12 sm:col-span-2">
                    <label className="block text-xs font-medium text-gray-500 mb-1">Dosage *</label>
                    <input type="text" className="input-field py-2 text-sm" placeholder="e.g. 500 mg" value={drug.dosage} onChange={e => handleChange(idx, 'dosage', e.target.value)} />
                  </div>
                  <div className="col-span-12 sm:col-span-2">
                    <label className="block text-xs font-medium text-gray-500 mb-1">Frequency</label>
                    <input type="text" className="input-field py-2 text-sm" placeholder="1-0-0" value={drug.frequency} onChange={e => handleChange(idx, 'frequency', e.target.value)} />
                  </div>
                  <div className="col-span-6 sm:col-span-2">
                    <label className="block text-xs font-medium text-gray-500 mb-1">Days *</label>
                    <input type="number" className="input-field py-2 text-sm" placeholder="30" value={drug.duration_days} onChange={e => handleChange(idx, 'duration_days', e.target.value ? parseInt(e.target.value) : '')} />
                  </div>
                  <div className="col-span-6 sm:col-span-2">
                    <label className="block text-xs font-medium text-gray-500 mb-1">Instruction</label>
                    <input type="text" className="input-field py-2 text-sm" placeholder="After Food" value={drug.instruction} onChange={e => handleChange(idx, 'instruction', e.target.value)} />
                  </div>
                  <div className="col-span-12 sm:col-span-1 flex items-end justify-end pb-1">
                    <button 
                      onClick={() => handleRemoveDrug(idx)}
                      disabled={drugs.length === 1}
                      className="p-2 text-red-500 hover:bg-red-50 rounded transition-colors disabled:opacity-30 disabled:hover:bg-transparent"
                    >
                      <Trash2 size={18} />
                    </button>
                  </div>
                  <div className="col-span-12">
                    <input type="text" className="input-field py-2 text-sm bg-white" placeholder="Additional notes for this drug (optional)" value={drug.notes || ''} onChange={e => handleChange(idx, 'notes', e.target.value)} />
                  </div>
                </div>
              ))}
            </div>
            
            <datalist id="drug-suggestions">
              {suggestedDrugs.map((d, i) => (
                <option key={i} value={d} />
              ))}
            </datalist>
          </div>

          {/* General Notes */}
          <div>
            <label className="block text-sm font-bold text-gray-900 mb-1">General Notes</label>
            <textarea 
              className="input-field min-h-[80px] py-2 text-sm resize-y" 
              placeholder="Enter general instructions, diet, or follow-up notes for the entire prescription..."
              value={globalNotes}
              onChange={(e) => setGlobalNotes(e.target.value)}
            />
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 sm:px-6 border-t border-gray-100 bg-gray-50 flex justify-end space-x-3">
          <button onClick={onClose} className="btn-outline" disabled={isSubmitting}>Cancel</button>
          <button onClick={handleSave} className="btn-primary flex items-center" disabled={isSubmitting}>
            {isSubmitting ? 'Saving...' : <><Check size={16} className="mr-2" /> Save & Generate PDF</>}
          </button>
        </div>
      </div>
    </div>
  );
}
