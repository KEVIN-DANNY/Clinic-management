import { useState, useEffect } from 'react';
import { supabase } from '../../supabaseClient';
import { X, Calendar, Clock, FileText, Activity, MapPin, Edit2, Check } from 'lucide-react';
import { format, parse } from 'date-fns';
import PrescriptionModal from './PrescriptionModal';
import PrescriptionBuilderModal from './PrescriptionBuilderModal';

interface PatientDetailsModalProps {
  patient: any | null;
  isOpen: boolean;
  onClose: () => void;
  doctorId: string;
  onPatientUpdated?: (updatedPatient: any) => void;
}

export default function PatientDetailsModal({ patient, isOpen, onClose, doctorId, onPatientUpdated }: PatientDetailsModalProps) {
  const [appointments, setAppointments] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [pdfState, setPdfState] = useState<{ isOpen: boolean, prescription: any | null }>({ isOpen: false, prescription: null });
  const [builderState, setBuilderState] = useState<{ isOpen: boolean, appointment: any | null, existingPrescription?: any }>({ isOpen: false, appointment: null });

  const [currentPatient, setCurrentPatient] = useState<any>(patient);
  const [isEditingPatient, setIsEditingPatient] = useState(false);
  const [editFormData, setEditFormData] = useState<any>({ ...patient });
  const [isSavingPatient, setIsSavingPatient] = useState(false);

  useEffect(() => {
    setCurrentPatient(patient);
    setEditFormData({ ...patient });
    setIsEditingPatient(false);
  }, [patient]);

  useEffect(() => {
    if (isOpen && patient?.id && doctorId) {
      fetchHistory();
    }
  }, [isOpen, patient?.id, doctorId]);

  const fetchHistory = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('appointments')
        .select('*, patients(*), prescriptions(*)')
        .eq('patient_id', patient.id)
        .eq('doctor_id', doctorId)
        .order('date', { ascending: false })
        .order('time', { ascending: false });

      if (error) throw error;
      setAppointments(data || []);
    } catch (error) {
      console.error('An error occurred during this operation');
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen || !patient) return null;

  const handleViewPrescription = async (prescription: any) => {
    if (!prescription.doctors) {
      const { data } = await supabase
        .from('prescriptions')
        .select('*, patients(*), doctors(*)')
        .eq('id', prescription.id)
        .single();
      if (data) setPdfState({ isOpen: true, prescription: data });
    } else {
      setPdfState({ isOpen: true, prescription });
    }
  };

  const handleSavePrescription = () => {
    setBuilderState({ isOpen: false, appointment: null });
    fetchHistory();
  };

  const handleSavePatient = async () => {
    if (!editFormData.first_name?.trim()) {
      alert("First name is required.");
      return;
    }
    if (!editFormData.mobile_number?.trim()) {
      alert("Mobile number is required.");
      return;
    }
    if (editFormData.age !== undefined && editFormData.age !== null && (editFormData.age as any) !== '') {
      const ageNum = Number(editFormData.age);
      if (isNaN(ageNum) || ageNum < 0 || ageNum > 150) {
        alert("Please enter a valid age between 0 and 150.");
        return;
      }
    }

    setIsSavingPatient(true);
    try {
      const updates = {
        first_name: editFormData.first_name.trim(),
        last_name: editFormData.last_name?.trim() || null,
        gender: editFormData.gender || null,
        age: editFormData.age !== undefined && editFormData.age !== null && (editFormData.age as any) !== '' ? Number(editFormData.age) : null,
        blood_group: editFormData.blood_group || null,
        mobile_number: editFormData.mobile_number.trim(),
        email: editFormData.email?.trim() || null,
        address: editFormData.address?.trim() || null,
      };

      const { error } = await supabase.from('patients').update(updates).eq('id', currentPatient.id);
      if (error) throw error;

      const updated = { ...currentPatient, ...updates };
      setCurrentPatient(updated);
      setIsEditingPatient(false);
      if (onPatientUpdated) {
        onPatientUpdated(updated);
      }
    } catch (err: any) {
      console.error('An error occurred during this operation');
      alert(err.message || 'Failed to update patient details.');
    } finally {
      setIsSavingPatient(false);
    }
  };

  return (
    <>
      <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 sm:p-6 bg-black/50 backdrop-blur-sm">
        <div className="bg-white w-full max-w-4xl max-h-[90vh] flex flex-col rounded-xl shadow-2xl overflow-hidden">
          
          {/* Header */}
          <div className="flex justify-between items-center p-4 sm:px-6 border-b border-gray-100 bg-gray-50">
            <h2 className="text-lg font-bold text-gray-900">Patient Details & History</h2>
            <button onClick={onClose} className="p-2 text-gray-500 hover:bg-gray-200 rounded-full transition-colors">
              <X size={20} />
            </button>
          </div>

          <div className="p-4 sm:p-6 overflow-y-auto flex-1 space-y-6">
            
            {/* Patient Personal Information */}
            <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm">
              <div className="flex justify-between items-center pb-3 mb-4 border-b border-gray-100">
                <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">Patient Information</span>
                {!isEditingPatient ? (
                  <button 
                    onClick={() => { setEditFormData({ ...currentPatient }); setIsEditingPatient(true); }}
                    className="text-xs text-primary hover:text-primary/80 font-medium flex items-center bg-blue-50 px-2.5 py-1 rounded-md transition-colors border border-blue-100"
                  >
                    <Edit2 size={13} className="mr-1" /> Edit Info
                  </button>
                ) : (
                  <div className="flex space-x-2">
                    <button 
                      onClick={() => { setEditFormData({ ...currentPatient }); setIsEditingPatient(false); }}
                      className="text-xs text-gray-500 hover:text-gray-700 px-2.5 py-1 rounded border border-gray-200"
                      disabled={isSavingPatient}
                    >
                      Cancel
                    </button>
                    <button 
                      onClick={handleSavePatient}
                      className="text-xs bg-primary text-white px-3 py-1 rounded hover:bg-primary/90 font-medium flex items-center"
                      disabled={isSavingPatient}
                    >
                      {isSavingPatient ? 'Saving...' : <><Check size={13} className="mr-1" /> Save</>}
                    </button>
                  </div>
                )}
              </div>

              {!isEditingPatient ? (
                <div className="flex flex-col sm:flex-row gap-6 items-start sm:items-center">
                  <div className="w-20 h-20 rounded-full bg-blue-50 text-primary flex items-center justify-center font-bold text-3xl shrink-0 ring-4 ring-blue-100">
                    {currentPatient.first_name?.charAt(0)}{currentPatient.last_name ? currentPatient.last_name.charAt(0) : ''}
                  </div>
                  <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                    <div>
                      <p className="text-xs text-gray-500 uppercase tracking-wider mb-1">Full Name</p>
                      <p className="font-bold text-gray-900 text-lg">{currentPatient.first_name} {currentPatient.last_name || ''}</p>
                      <p className="text-xs text-primary font-medium">{currentPatient.clinic_patient_id}</p>
                    </div>
                    <div>
                      <p className="text-xs text-gray-500 uppercase tracking-wider mb-1">Contact</p>
                      <p className="font-medium text-gray-900">{currentPatient.mobile_number}</p>
                      <p className="text-sm text-gray-500 truncate" title={currentPatient.email}>{currentPatient.email || '-'}</p>
                    </div>
                    <div>
                      <p className="text-xs text-gray-500 uppercase tracking-wider mb-1">Demographics</p>
                      <p className="font-medium text-gray-900">{currentPatient.gender || 'N/A'}, {currentPatient.age !== undefined && currentPatient.age !== null ? `${currentPatient.age} yrs` : 'N/A'}</p>
                      <p className="text-sm text-gray-500">Blood: {currentPatient.blood_group || 'N/A'}</p>
                    </div>
                    <div>
                      <p className="text-xs text-gray-500 uppercase tracking-wider mb-1">Location</p>
                      <p className="font-medium text-gray-900 truncate" title={currentPatient.address}>{currentPatient.address || 'N/A'}</p>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 pt-1">
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">First Name *</label>
                    <input 
                      type="text" 
                      className="input-field py-1.5 text-sm" 
                      value={editFormData.first_name || ''} 
                      onChange={e => setEditFormData({ ...editFormData, first_name: e.target.value })} 
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">Last Name</label>
                    <input 
                      type="text" 
                      className="input-field py-1.5 text-sm" 
                      value={editFormData.last_name || ''} 
                      onChange={e => setEditFormData({ ...editFormData, last_name: e.target.value })} 
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">Gender</label>
                    <select 
                      className="input-field py-1.5 text-sm bg-white" 
                      value={editFormData.gender || ''} 
                      onChange={e => setEditFormData({ ...editFormData, gender: e.target.value })}
                    >
                      <option value="">Select Gender</option>
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">Age</label>
                    <input 
                      type="number" 
                      min="0"
                      max="150"
                      placeholder="e.g. 28"
                      className="input-field py-1.5 text-sm" 
                      value={editFormData.age !== undefined && editFormData.age !== null ? editFormData.age : ''} 
                      onChange={e => {
                        const val = e.target.value;
                        setEditFormData({ 
                          ...editFormData, 
                          age: val === '' ? undefined : (isNaN(parseInt(val, 10)) ? undefined : parseInt(val, 10)) 
                        });
                      }} 
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">Blood Group</label>
                    <select 
                      className="input-field py-1.5 text-sm bg-white" 
                      value={editFormData.blood_group || ''} 
                      onChange={e => setEditFormData({ ...editFormData, blood_group: e.target.value })}
                    >
                      <option value="">Select Blood Group</option>
                      {['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map(bg => (
                        <option key={bg} value={bg}>{bg}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">Mobile Number *</label>
                    <input 
                      type="text" 
                      className="input-field py-1.5 text-sm" 
                      value={editFormData.mobile_number || ''} 
                      onChange={e => setEditFormData({ ...editFormData, mobile_number: e.target.value })} 
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">Email</label>
                    <input 
                      type="email" 
                      className="input-field py-1.5 text-sm" 
                      value={editFormData.email || ''} 
                      onChange={e => setEditFormData({ ...editFormData, email: e.target.value })} 
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">Address</label>
                    <input 
                      type="text" 
                      className="input-field py-1.5 text-sm" 
                      value={editFormData.address || ''} 
                      onChange={e => setEditFormData({ ...editFormData, address: e.target.value })} 
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Appointment History */}
            <div>
              <h3 className="text-lg font-bold text-gray-900 mb-4 flex items-center">
                <Activity size={20} className="mr-2 text-primary" /> Appointment History
              </h3>
              
              {loading ? (
                <div className="flex justify-center items-center h-32 bg-gray-50 rounded-xl border border-gray-100">
                  <div className="animate-spin rounded-full h-8 w-8 border-4 border-primary border-t-transparent"></div>
                </div>
              ) : appointments.length === 0 ? (
                <div className="bg-gray-50 rounded-xl border border-gray-100 py-12 flex flex-col items-center justify-center text-gray-500">
                  <Calendar size={48} className="mb-3 opacity-20" />
                  <p className="font-medium">No previous appointments found with you.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {appointments.map(apt => (
                    <div key={apt.id} className="bg-white border border-gray-200 rounded-xl p-4 sm:p-5 hover:border-primary/30 transition-colors shadow-sm">
                      <div className="flex flex-col sm:flex-row justify-between gap-4">
                        
                        <div className="space-y-3 flex-1">
                          <div className="flex items-center gap-3">
                            <span className="bg-blue-50 text-primary text-xs font-bold px-2 py-1 rounded-md uppercase tracking-wide border border-blue-100">
                              {apt.appointment_id}
                            </span>
                            <span className={`text-xs font-bold px-2 py-1 rounded-full uppercase tracking-wider ${
                              apt.appointment_status === 'Completed' ? 'bg-green-100 text-green-700' :
                              apt.appointment_status === 'Cancelled' ? 'bg-red-100 text-red-700' :
                              'bg-amber-100 text-amber-700'
                            }`}>
                              {apt.appointment_status}
                            </span>
                            {apt.is_follow_up && (
                              <span className="bg-purple-100 text-purple-700 text-xs font-bold px-2 py-1 rounded-full uppercase tracking-wider">
                                Follow-up
                              </span>
                            )}
                          </div>
                          
                          <div className="grid grid-cols-2 gap-4">
                            <div className="flex items-center text-sm text-gray-700">
                              <Calendar size={16} className="mr-2 text-gray-400" />
                              <span className="font-medium">
                                {(() => {
                                  try {
                                    return format(parse(apt.date, 'yyyy-MM-dd', new Date()), 'MMM dd, yyyy');
                                  } catch { return apt.date; }
                                })()}
                              </span>
                            </div>
                            <div className="flex items-center text-sm text-gray-700">
                              <Clock size={16} className="mr-2 text-gray-400" />
                              <span className="font-medium">
                                {(() => {
                                  try {
                                    return format(parse(apt.time, 'HH:mm:ss', new Date()), 'hh:mm a');
                                  } catch { return apt.time; }
                                })()}
                              </span>
                            </div>
                            <div className="flex items-center text-sm text-gray-700 col-span-2">
                              <MapPin size={16} className="mr-2 text-gray-400" />
                              <span>{apt.consultation_type} • {apt.location}</span>
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-row sm:flex-col items-center justify-end gap-3 border-t sm:border-t-0 sm:border-l border-gray-100 pt-3 sm:pt-0 sm:pl-4">
                           {apt.prescriptions && apt.prescriptions.length > 0 ? (
                             <div className="flex space-x-2 w-full">
                               <button 
                                 onClick={() => handleViewPrescription(apt.prescriptions[0])}
                                 className="btn-outline flex-1 py-2 px-2 flex items-center justify-center text-sm"
                               >
                                 <FileText size={16} className="mr-1 text-indigo-600" /> View
                               </button>
                               <button 
                                 onClick={() => setBuilderState({ isOpen: true, appointment: apt, existingPrescription: apt.prescriptions[0] })}
                                 className="btn-outline flex-1 py-2 px-2 flex items-center justify-center text-sm"
                               >
                                 <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mr-1 text-orange-600"><path d="M12 20h9"></path><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path></svg> Edit
                               </button>
                             </div>
                           ) : (
                             <div className="text-sm text-gray-400 italic flex items-center">
                               <FileText size={16} className="mr-1 opacity-50" /> No Prescription
                             </div>
                           )}
                        </div>

                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

          </div>
        </div>
      </div>

      {pdfState.isOpen && pdfState.prescription && (
        <PrescriptionModal
          prescription={pdfState.prescription}
          onClose={() => setPdfState({ isOpen: false, prescription: null })}
        />
      )}

      {builderState.isOpen && builderState.appointment && (
        <PrescriptionBuilderModal 
          appointment={builderState.appointment}
          existingPrescription={builderState.existingPrescription}
          onClose={() => setBuilderState({ isOpen: false, appointment: null })}
          onSave={handleSavePrescription}
        />
      )}
    </>
  );
}
