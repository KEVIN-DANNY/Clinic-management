import { useState } from 'react';
import { supabase } from '../../supabaseClient';
import { X, Check } from 'lucide-react';
import PhoneInput, { isValidPhoneNumber } from 'react-phone-number-input';
import 'react-phone-number-input/style.css';

const nationalityMap: Record<string, string> = {
  IN: 'Indian',
  MY: 'Malaysian',
  SG: 'Singaporean',
  US: 'American',
  GB: 'British',
  AE: 'Emirati',
  AU: 'Australian',
  CA: 'Canadian',
  NZ: 'New Zealander',
  LK: 'Sri Lankan',
  SA: 'Saudi',
  QA: 'Qatari',
  KW: 'Kuwaiti',
  OM: 'Omani',
  BH: 'Bahraini',
  BD: 'Bangladeshi',
  NP: 'Nepalese',
  PH: 'Filipino',
  ID: 'Indonesian',
  TH: 'Thai',
  VN: 'Vietnamese',
  CN: 'Chinese',
  JP: 'Japanese',
  KR: 'South Korean',
  FR: 'French',
  DE: 'German',
  IT: 'Italian',
  ES: 'Spanish',
  ZA: 'South African'
};

interface NewPatientModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export default function NewPatientModal({ isOpen, onClose, onSuccess }: NewPatientModalProps) {
  const [formData, setFormData] = useState({
    first_name: '',
    last_name: '',
    mobile_number: '',
    email: '',
    gender: 'Male',
    age: '',
    blood_group: 'O+',
    nationality: 'Indian',
    address: ''
  });
  
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  if (!isOpen) return null;

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSave = async () => {
    if (!formData.first_name.trim() || !formData.mobile_number.trim()) {
      setErrorMsg('First Name and Mobile Number are required.');
      return;
    }

    if (formData.mobile_number && !isValidPhoneNumber(formData.mobile_number)) {
      setErrorMsg('Please enter a valid mobile number.');
      return;
    }

    if (formData.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }

    if (formData.age) {
      const ageNum = parseInt(formData.age);
      if (isNaN(ageNum) || ageNum < 0 || ageNum > 150) {
        setErrorMsg('Please enter a valid age between 0 and 150.');
        return;
      }
    }

    setIsSubmitting(true);
    setErrorMsg('');
    try {
      const clinicPatientId = `PAT-${crypto.randomUUID().split('-')[0].toUpperCase()}`;
      
      const { error } = await supabase.from('patients').insert({
        clinic_patient_id: clinicPatientId,
        first_name: formData.first_name,
        last_name: formData.last_name,
        mobile_number: formData.mobile_number,
        email: formData.email,
        gender: formData.gender,
        age: formData.age ? parseInt(formData.age) : null,
        blood_group: formData.blood_group,
        nationality: formData.nationality,
        address: formData.address
      });

      if (error) throw error;
      
      onSuccess();
      onClose();
    } catch (error: any) {
      console.error('An error occurred during this operation');
      setErrorMsg(error.message || 'Failed to create patient');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
      <div className="bg-white w-full max-w-2xl flex flex-col rounded-xl shadow-2xl overflow-hidden">
        
        {/* Header */}
        <div className="flex justify-between items-center p-4 sm:px-6 border-b border-gray-100 bg-gray-50">
          <h2 className="text-lg font-bold text-gray-900">Create New Patient</h2>
          <button onClick={onClose} className="p-2 text-gray-500 hover:bg-gray-200 rounded-full transition-colors">
            <X size={20} />
          </button>
        </div>

        {/* Content */}
        <div className="p-4 sm:p-6 overflow-y-auto max-h-[70vh]">
          {errorMsg && (
            <div className="mb-4 bg-red-50 text-red-600 p-3 rounded text-sm font-medium">
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">First Name *</label>
              <input type="text" name="first_name" className="input-field" maxLength={50} value={formData.first_name} onChange={handleChange} />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Last Name</label>
              <input type="text" name="last_name" className="input-field" maxLength={50} value={formData.last_name} onChange={handleChange} />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Mobile Number *</label>
              <div className="input-field flex items-center bg-white px-3">
                <PhoneInput
                  defaultCountry="IN"
                  international
                  countryCallingCodeEditable={false}
                  className="w-full outline-none"
                  value={formData.mobile_number}
                  onChange={(value) => setFormData(prev => ({ ...prev, mobile_number: value || '' }))}
                  onCountryChange={(country) => {
                    if (country && nationalityMap[country]) {
                      setFormData(prev => ({ ...prev, nationality: nationalityMap[country] }));
                    }
                  }}
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
              <input type="email" name="email" className="input-field" value={formData.email} onChange={handleChange} />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Gender</label>
              <select name="gender" className="input-field bg-white" value={formData.gender} onChange={handleChange}>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Age</label>
              <input type="number" name="age" className="input-field" value={formData.age} onChange={handleChange} />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Blood Group</label>
              <select name="blood_group" className="input-field bg-white" value={formData.blood_group} onChange={handleChange}>
                {['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map(bg => <option key={bg} value={bg}>{bg}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Nationality</label>
              <input type="text" name="nationality" className="input-field" value={formData.nationality} onChange={handleChange} />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">Address</label>
              <textarea name="address" className="input-field" rows={2} maxLength={500} value={formData.address} onChange={handleChange}></textarea>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 sm:px-6 border-t border-gray-100 bg-gray-50 flex justify-end space-x-3">
          <button onClick={onClose} className="btn-outline" disabled={isSubmitting}>Cancel</button>
          <button onClick={handleSave} className="btn-primary flex items-center" disabled={isSubmitting}>
            {isSubmitting ? 'Saving...' : <><Check size={16} className="mr-2" /> Save Patient</>}
          </button>
        </div>
      </div>
    </div>
  );
}
