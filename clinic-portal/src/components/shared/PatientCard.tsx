import { User as UserIcon, Lock, Eye } from 'lucide-react';
import type { Patient } from '../../types';
import { useNavigate } from 'react-router-dom';

interface PatientCardProps {
  patient: Patient;
}

export default function PatientCard({ patient }: PatientCardProps) {
  const navigate = useNavigate();

  return (
    <div className="card hover:shadow-md transition-shadow flex flex-col relative group">
      <div className="flex justify-between items-start mb-3">
        <div className="w-12 h-12 rounded-full bg-gray-200 flex items-center justify-center text-gray-500 overflow-hidden">
          <UserIcon size={24} />
        </div>
        <div className="flex flex-col items-end">
          <span className="text-sm font-semibold text-primary mb-1">{patient.clinic_patient_id}</span>
          <div className="flex items-center text-gray-400 text-xs">
            <Eye size={12} className="mr-1" /> 0
          </div>
        </div>
      </div>
      
      <div className="flex justify-between items-center mb-1">
        <h3 className="font-bold text-gray-900 truncate pr-2" title={`${patient.first_name} ${patient.last_name || ''}`}>
          {patient.first_name} {patient.last_name || ''}
        </h3>
        <button className="text-gray-400 hover:text-primary transition-colors p-1" title="Reset Password">
          <Lock size={14} />
        </button>
      </div>
      
      <div className="grid grid-cols-2 gap-y-2 mt-2 text-sm text-gray-600">
        <div className="flex flex-col">
          <span className="text-xs text-gray-400">Age</span>
          <span className="font-medium">{patient.age || '-'}</span>
        </div>
        <div className="flex flex-col">
          <span className="text-xs text-gray-400">Date of Birth</span>
          <span className="font-medium">{patient.date_of_birth ? new Date(patient.date_of_birth).toLocaleDateString() : '-'}</span>
        </div>
        <div className="flex flex-col">
          <span className="text-xs text-gray-400">Blood Group</span>
          <span className="font-medium">{patient.blood_group || '-'}</span>
        </div>
        <div className="flex flex-col">
          <span className="text-xs text-gray-400">Mobile No</span>
          <span className="font-medium">{patient.mobile_number}</span>
        </div>
      </div>
      
      <div className="mt-4 pt-4 border-t border-gray-100 flex-grow flex items-end">
        <button 
          onClick={() => navigate(`/admin/patients/${patient.id}`)}
          className="w-full btn-outline text-sm py-1.5"
        >
          View Patient
        </button>
      </div>
    </div>
  );
}
