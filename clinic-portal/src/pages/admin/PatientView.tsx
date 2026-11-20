import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { supabase } from '../../supabaseClient';
import type { Patient, Appointment, MedicalHistory } from '../../types';
import { User as UserIcon, Calendar, Activity, Info, Edit2, Save, X, Phone, Mail, MapPin } from 'lucide-react';

export default function PatientView() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [patient, setPatient] = useState<Patient | null>(null);
  const [medicalHistory, setMedicalHistory] = useState<MedicalHistory | null>(null);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  
  const [activeTab, setActiveTab] = useState('appointment');
  const [editMode, setEditMode] = useState(false);
  const [showAadhaar, setShowAadhaar] = useState(false);
  
  // Edit states
  const [editPatient, setEditPatient] = useState<Partial<Patient>>({});
  const [editMedHistory, setEditMedHistory] = useState<Partial<MedicalHistory>>({});

  useEffect(() => {
    if (id) {
      fetchPatientDetails();
    }
  }, [id]);

  const fetchPatientDetails = async () => {
    setLoading(true);
    try {
      // Fetch Patient
      const { data: patientData, error: patientError } = await supabase
        .from('patients')
        .select('*')
        .eq('id', id)
        .single();
        
      if (patientError) throw patientError;
      setPatient(patientData);
      setEditPatient(patientData);

      // Fetch Medical History
      const { data: medData, error: medError } = await supabase
        .from('medical_history')
        .select('*')
        .eq('patient_id', id)
        .single();
        
      if (!medError && medData) {
        setMedicalHistory(medData);
        setEditMedHistory(medData);
      }

      // Fetch Appointments
      const { data: apptData, error: apptError } = await supabase
        .from('appointments')
        .select('*, doctors(first_name, last_name)')
        .eq('patient_id', id)
        .order('date', { ascending: false });
        
      if (!apptError && apptData) {
        setAppointments(apptData as any);
      }

    } catch (error) {
      console.error('An error occurred during this operation');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveInfo = async () => {
    if (activeTab === 'general') {
      if (!editPatient.first_name?.trim()) {
        alert("First name is required.");
        return;
      }
      if (editPatient.aadhaar_number && !/^\d{12}$/.test(editPatient.aadhaar_number.replace(/\s/g, ''))) {
        alert("Aadhaar must be exactly 12 digits.");
        return;
      }
      if (editPatient.mobile_number && !/^\+?[0-9\s\-()]{7,15}$/.test(editPatient.mobile_number)) {
        alert("Invalid phone number format.");
        return;
      }
      if (editPatient.age !== undefined && editPatient.age !== null && (editPatient.age as any) !== '') {
        const ageNum = Number(editPatient.age);
        if (isNaN(ageNum) || ageNum < 0 || ageNum > 150) {
          alert("Please enter a valid age between 0 and 150.");
          return;
        }
      }

      const allowedPatientUpdates = {
        first_name: editPatient.first_name,
        last_name: editPatient.last_name,
        gender: editPatient.gender || null,
        age: editPatient.age !== undefined && editPatient.age !== null && (editPatient.age as any) !== '' ? Number(editPatient.age) : null,
        date_of_birth: editPatient.date_of_birth || null,
        blood_group: editPatient.blood_group || null,
        aadhaar_number: editPatient.aadhaar_number || null,
        mobile_number: editPatient.mobile_number,
        email: editPatient.email || null,
        nationality: editPatient.nationality || null,
        address: editPatient.address || null
      };
      
      const { error } = await supabase.from('patients').update(allowedPatientUpdates).eq('id', id);
      if (error) {
        console.error('An error occurred during this operation');
        alert("Failed to update patient: " + (error.message || 'Unknown error'));
        return;
      }
      setPatient({ ...patient, ...allowedPatientUpdates } as Patient);
      setEditMode(false);
    } else if (activeTab === 'medical') {
      const allowedMedUpdates = {
        allergy: editMedHistory.allergy,
        existing_diseases: editMedHistory.existing_diseases,
        current_medication: editMedHistory.current_medication,
        other_conditions: editMedHistory.other_conditions
      };
      
      if (medicalHistory?.id) {
        const { error } = await supabase.from('medical_history').update(allowedMedUpdates).eq('id', medicalHistory.id);
        if (!error) {
          setMedicalHistory({ ...medicalHistory, ...allowedMedUpdates } as MedicalHistory);
          setEditMode(false);
        }
      } else {
        const { data, error } = await supabase.from('medical_history').insert({ ...allowedMedUpdates, patient_id: id }).select().single();
        if (!error && data) {
          setMedicalHistory(data as MedicalHistory);
          setEditMode(false);
        }
      }
    }
  };

  if (loading) {
    return <div className="flex justify-center items-center h-64"><div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary"></div></div>;
  }

  if (!patient) {
    return <div>Patient not found.</div>;
  }

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Header Block */}
      <div className="card p-6 border-t-4 border-t-primary">
        <div className="flex flex-col md:flex-row gap-6 items-start">
          <div className="w-24 h-24 rounded-full bg-blue-100 flex items-center justify-center text-blue-500 shrink-0">
            <UserIcon size={48} />
          </div>
          
          <div className="flex-1 w-full">
            <div className="flex justify-between items-start">
              <div>
                <h1 className="text-2xl font-bold text-gray-900">{patient.first_name} {patient.last_name || ''}</h1>
                <p className="text-primary font-medium">{patient.clinic_patient_id}</p>
              </div>
            </div>
            
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-4 text-sm">
              <div>
                <span className="text-gray-500 block mb-1">Gender</span>
                <span className="font-medium">{patient.gender || '-'}</span>
              </div>
              <div>
                <span className="text-gray-500 block mb-1">Age</span>
                <span className="font-medium">{patient.age !== undefined && patient.age !== null ? `${patient.age} yrs` : '-'}</span>
              </div>
              <div>
                <span className="text-gray-500 block mb-1">Blood Group</span>
                <span className="font-medium">{patient.blood_group || '-'}</span>
              </div>
              <div>
                <span className="text-gray-500 block mb-1">Mobile No</span>
                <span className="font-medium flex items-center"><Phone size={14} className="mr-1"/> {patient.mobile_number}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex space-x-1 border-b border-gray-200">
        <button 
          onClick={() => { setActiveTab('appointment'); setEditMode(false); }}
          className={`flex items-center px-4 py-3 text-sm font-medium border-b-2 transition-colors ${activeTab === 'appointment' ? 'border-primary text-primary' : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'}`}
        >
          <Calendar size={18} className="mr-2" /> Appointment
        </button>
        <button 
          onClick={() => { setActiveTab('medical'); setEditMode(false); }}
          className={`flex items-center px-4 py-3 text-sm font-medium border-b-2 transition-colors ${activeTab === 'medical' ? 'border-primary text-primary' : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'}`}
        >
          <Activity size={18} className="mr-2" /> Medical History
        </button>
        <button 
          onClick={() => { setActiveTab('general'); setEditMode(false); }}
          className={`flex items-center px-4 py-3 text-sm font-medium border-b-2 transition-colors ${activeTab === 'general' ? 'border-primary text-primary' : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'}`}
        >
          <Info size={18} className="mr-2" /> General Info
        </button>
      </div>

      {/* Tab Content */}
      <div className="card min-h-[400px]">
        {/* Actions Bar for General/Medical Tabs */}
        {(activeTab === 'general' || activeTab === 'medical') && (
          <div className="flex justify-end mb-4">
            {!editMode ? (
              <button onClick={() => setEditMode(true)} className="btn-outline flex items-center text-sm py-1.5">
                <Edit2 size={16} className="mr-2" /> Edit Info
              </button>
            ) : (
              <div className="flex space-x-2">
                <button onClick={() => { setEditPatient(patient || {}); setEditMedHistory(medicalHistory || {}); setEditMode(false); }} className="btn-outline-danger flex items-center text-sm py-1.5">
                  <X size={16} className="mr-1" /> Cancel
                </button>
                <button onClick={handleSaveInfo} className="btn-primary flex items-center text-sm py-1.5">
                  <Save size={16} className="mr-1" /> Save
                </button>
              </div>
            )}
          </div>
        )}

        {/* Appointment Tab */}
        {activeTab === 'appointment' && (
          <div>
            <div className="flex flex-wrap justify-between items-center mb-6 gap-4">
              <div className="flex gap-4 items-center w-full md:w-auto">
                <input type="text" placeholder="Search ID..." className="input-field max-w-[200px] py-1.5 text-sm" />
                <button className="btn-primary text-sm py-1.5">Apply</button>
              </div>
              <button 
                onClick={() => navigate('/admin/appointments', { state: { preselectPatient: patient } })}
                className="btn-primary text-sm py-1.5 ml-auto flex items-center"
              >
                Book Appointment
              </button>
            </div>
            
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="text-xs text-gray-500 bg-gray-50 border-y border-gray-200">
                  <tr>
                    <th className="px-4 py-3">Appt ID</th>
                    <th className="px-4 py-3">Date & Time</th>
                    <th className="px-4 py-3">Doctor</th>
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {appointments.length > 0 ? appointments.map(app => (
                    <tr key={app.id} className="border-b hover:bg-gray-50">
                      <td className="px-4 py-3 font-medium text-primary">{app.appointment_id}</td>
                      <td className="px-4 py-3">{app.date} <span className="text-gray-500 ml-1">{app.time}</span></td>
                      <td className="px-4 py-3">Dr. {app.doctor?.first_name} {app.doctor?.last_name}</td>
                      <td className="px-4 py-3">{app.consultation_type}</td>
                      <td className="px-4 py-3">
                        <span className={`px-2 py-1 rounded-full text-xs ${app.appointment_status === 'Completed' ? 'bg-green-100 text-green-700' : 'bg-blue-100 text-blue-700'}`}>
                          {app.appointment_status}
                        </span>
                      </td>
                    </tr>
                  )) : (
                    <tr>
                      <td colSpan={5} className="px-4 py-12 text-center text-gray-500">
                        No appointments found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Medical History Tab */}
        {activeTab === 'medical' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Allergy</label>
                {editMode ? (
                  <textarea 
                    className="input-field" 
                    rows={3} 
                    value={editMedHistory.allergy || ''} 
                    onChange={e => setEditMedHistory({...editMedHistory, allergy: e.target.value})}
                  />
                ) : (
                  <p className="text-gray-900 bg-gray-50 p-3 rounded-md min-h-[80px]">{medicalHistory?.allergy || '-'}</p>
                )}
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Existing Diseases</label>
                {editMode ? (
                  <textarea 
                    className="input-field" 
                    rows={3} 
                    value={editMedHistory.existing_diseases || ''} 
                    onChange={e => setEditMedHistory({...editMedHistory, existing_diseases: e.target.value})}
                  />
                ) : (
                  <p className="text-gray-900 bg-gray-50 p-3 rounded-md min-h-[80px]">{medicalHistory?.existing_diseases || '-'}</p>
                )}
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Current Medication</label>
                {editMode ? (
                  <textarea 
                    className="input-field" 
                    rows={3} 
                    value={editMedHistory.current_medication || ''} 
                    onChange={e => setEditMedHistory({...editMedHistory, current_medication: e.target.value})}
                  />
                ) : (
                  <p className="text-gray-900 bg-gray-50 p-3 rounded-md min-h-[80px]">{medicalHistory?.current_medication || '-'}</p>
                )}
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Other Conditions</label>
                {editMode ? (
                  <textarea 
                    className="input-field" 
                    rows={3} 
                    value={editMedHistory.other_conditions || ''} 
                    onChange={e => setEditMedHistory({...editMedHistory, other_conditions: e.target.value})}
                  />
                ) : (
                  <p className="text-gray-900 bg-gray-50 p-3 rounded-md min-h-[80px]">{medicalHistory?.other_conditions || '-'}</p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* General Info Tab */}
        {activeTab === 'general' && (
          <div className="space-y-8">
            <div>
              <h3 className="text-lg font-medium text-gray-900 border-b pb-2 mb-4">Personal Information</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                <div>
                  <label className="block text-xs text-gray-500 mb-1">First Name *</label>
                  {editMode ? (
                    <input className="input-field py-1.5" value={editPatient.first_name || ''} onChange={e => setEditPatient({...editPatient, first_name: e.target.value})} />
                  ) : <p className="font-medium">{patient.first_name || '-'}</p>}
                </div>
                <div>
                  <label className="block text-xs text-gray-500 mb-1">Last Name</label>
                  {editMode ? (
                    <input className="input-field py-1.5" value={editPatient.last_name || ''} onChange={e => setEditPatient({...editPatient, last_name: e.target.value})} />
                  ) : <p className="font-medium">{patient.last_name || '-'}</p>}
                </div>
                <div>
                  <label className="block text-xs text-gray-500 mb-1">Gender</label>
                  {editMode ? (
                    <select 
                      className="input-field py-1.5 bg-white" 
                      value={editPatient.gender || ''} 
                      onChange={e => setEditPatient({...editPatient, gender: e.target.value})}
                    >
                      <option value="">Select Gender</option>
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                      <option value="Other">Other</option>
                    </select>
                  ) : <p className="font-medium">{patient.gender || '-'}</p>}
                </div>
                <div>
                  <label className="block text-xs text-gray-500 mb-1">Age</label>
                  {editMode ? (
                    <input 
                      type="number" 
                      min="0"
                      max="150"
                      placeholder="e.g. 28"
                      className="input-field py-1.5" 
                      value={editPatient.age !== undefined && editPatient.age !== null ? editPatient.age : ''} 
                      onChange={e => {
                        const val = e.target.value;
                        setEditPatient({
                          ...editPatient, 
                          age: val === '' ? undefined : (isNaN(parseInt(val, 10)) ? undefined : parseInt(val, 10))
                        });
                      }} 
                    />
                  ) : <p className="font-medium">{patient.age !== undefined && patient.age !== null ? `${patient.age} yrs` : '-'}</p>}
                </div>
                <div>
                  <label className="block text-xs text-gray-500 mb-1">Date of Birth</label>
                  {editMode ? (
                    <input type="date" className="input-field py-1.5" value={editPatient.date_of_birth || ''} onChange={e => setEditPatient({...editPatient, date_of_birth: e.target.value})} />
                  ) : <p className="font-medium">{patient.date_of_birth ? new Date(patient.date_of_birth).toLocaleDateString() : '-'}</p>}
                </div>
                <div>
                  <label className="block text-xs text-gray-500 mb-1">Blood Group</label>
                  {editMode ? (
                    <select 
                      className="input-field py-1.5 bg-white" 
                      value={editPatient.blood_group || ''} 
                      onChange={e => setEditPatient({...editPatient, blood_group: e.target.value})}
                    >
                      <option value="">Select Blood Group</option>
                      {['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map(bg => (
                        <option key={bg} value={bg}>{bg}</option>
                      ))}
                    </select>
                  ) : <p className="font-medium">{patient.blood_group || '-'}</p>}
                </div>
                <div>
                  <label className="block text-xs text-gray-500 mb-1">Aadhaar Number</label>
                  {editMode ? (
                    <input className="input-field py-1.5" placeholder="12-digit number" value={editPatient.aadhaar_number || ''} onChange={e => setEditPatient({...editPatient, aadhaar_number: e.target.value})} />
                  ) : (
                    <div className="flex items-center">
                      <p className="font-medium">
                        {patient.aadhaar_number ? (showAadhaar ? patient.aadhaar_number : patient.aadhaar_number.replace(/.(?=.{4})/g, 'X')) : '-'}
                      </p>
                      {patient.aadhaar_number && (
                        <button onClick={() => setShowAadhaar(!showAadhaar)} className="ml-2 text-xs text-primary hover:underline focus:outline-none">
                          {showAadhaar ? 'Hide' : 'Show'}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div>
              <h3 className="text-lg font-medium text-gray-900 border-b pb-2 mb-4">Contact Details</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                <div>
                  <label className="block text-xs text-gray-500 mb-1 flex items-center"><Phone size={12} className="mr-1"/> Phone Number</label>
                  {editMode ? (
                    <input className="input-field py-1.5" value={editPatient.mobile_number || ''} onChange={e => setEditPatient({...editPatient, mobile_number: e.target.value})} />
                  ) : <p className="font-medium">{patient.mobile_number || '-'}</p>}
                </div>
                <div>
                  <label className="block text-xs text-gray-500 mb-1 flex items-center"><Mail size={12} className="mr-1"/> Email</label>
                  {editMode ? (
                    <input type="email" className="input-field py-1.5" value={editPatient.email || ''} onChange={e => setEditPatient({...editPatient, email: e.target.value})} />
                  ) : <p className="font-medium">{patient.email || '-'}</p>}
                </div>
                <div>
                  <label className="block text-xs text-gray-500 mb-1 flex items-center"><MapPin size={12} className="mr-1"/> Nationality</label>
                  {editMode ? (
                    <input className="input-field py-1.5" value={editPatient.nationality || ''} onChange={e => setEditPatient({...editPatient, nationality: e.target.value})} />
                  ) : <p className="font-medium">{patient.nationality || '-'}</p>}
                </div>
                <div className="md:col-span-2 lg:col-span-3">
                  <label className="block text-xs text-gray-500 mb-1">Address</label>
                  {editMode ? (
                    <textarea rows={2} className="input-field py-1.5" value={editPatient.address || ''} onChange={e => setEditPatient({...editPatient, address: e.target.value})} />
                  ) : <p className="font-medium">{patient.address || '-'}</p>}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
