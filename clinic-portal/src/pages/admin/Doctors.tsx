import { useState, useEffect } from 'react';
import { supabase } from '../../supabaseClient';
import { Search, RefreshCw, Plus, User as UserIcon, X, Check, Trash2, Edit2 } from 'lucide-react';
import type { Doctor } from '../../types';

export default function Doctors() {
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Edit / Delete State
  const [deleteModal, setDeleteModal] = useState<string | null>(null);
  const [editModal, setEditModal] = useState<{ id: string, email: string } | null>(null);
  const [editData, setEditData] = useState({ id: '', email: '', password: '' });

  const [specialities, setSpecialities] = useState<string[]>([
    'Ayurveda Consultant', 
    'Family Physician', 
    'Cardiologist', 
    'Dermatologist'
  ]);

  // Form State
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    email: '',
    password: '',
    speciality: 'Ayurveda Consultant',
    experience: '0',
    mobile: '',
    consultationTypes: ['Appointment'] as string[]
  });

  useEffect(() => {
    fetchDoctors();
    
    // Load specialities from settings
    const fetchSpecs = async () => {
      const { data } = await supabase.from('settings').select('value').eq('key', 'ayushvaidya_specialities').single();
      if (data?.value) {
        setSpecialities(data.value);
      }
    };
    fetchSpecs();
  }, []);

  const fetchDoctors = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase.from('doctors').select('*');
      if (error) throw error;
      setDoctors(data || []);
    } catch (error) {
      console.error('An error occurred during this operation');
    } finally {
      setLoading(false);
    }
  };

  const toggleStatus = async (id: string, currentStatus: boolean) => {
    const { error } = await supabase.from('doctors').update({ doctor_status: !currentStatus }).eq('id', id);
    if (!error) {
      setDoctors(prev => prev.map(d => d.id === id ? { ...d, doctor_status: !currentStatus } : d));
    }
  };

  const handleCreateDoctor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.email || !formData.password || !formData.firstName) {
      alert("Please fill all required fields");
      return;
    }
    if (formData.password.length < 12) {
      alert("Password must be at least 12 characters long.");
      return;
    }
    if (formData.mobile && !/^\+?[0-9\s\-()]{7,15}$/.test(formData.mobile)) {
      alert("Invalid phone number format.");
      return;
    }
    
    setIsSubmitting(true);
    try {
      // 1. Create Auth User via Edge Function
      const { data: edgeData, error: edgeError } = await supabase.functions.invoke('admin-user', {
        body: { action: 'createUser', email: formData.email, password: formData.password }
      });

      if (edgeError || edgeData?.error) {
        throw new Error(edgeData?.error || edgeError?.message || 'Failed to create user');
      }

      const userId = edgeData.user.id;

      // 2. Insert into custom users table
      const { error: userError } = await supabase.from('users').upsert({
        id: userId,
        email: formData.email,
        password_hash: 'managed-by-auth',
        role: 'doctor'
      }, { onConflict: 'id' });

      if (userError) throw userError;

      // 3. Insert into doctors table
      const { error: docError } = await supabase.from('doctors').upsert({
        id: userId,
        email: formData.email,
        first_name: formData.firstName,
        last_name: formData.lastName,
        speciality: formData.speciality,
        experience_years: parseInt(formData.experience) || 0,
        mobile_number: formData.mobile,
        consultation_types: formData.consultationTypes,
        doctor_status: true
      }, { onConflict: 'id' });

      if (docError) throw docError;

      // Success
      setShowCreateModal(false);
      setFormData({
        firstName: '',
        lastName: '',
        email: '',
        password: '',
        speciality: 'Ayurveda Consultant',
        experience: '0',
        mobile: '',
        consultationTypes: []
      });
      fetchDoctors();

    } catch (error: any) {
      console.error('An error occurred during this operation');
      alert('An error occurred while creating the doctor account. Please check the logs.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUpdateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editData.email) return;

    if (editData.password && editData.password.length < 12) {
      alert("Password must be at least 12 characters long.");
      return;
    }

    setIsSubmitting(true);
    try {
      const updates: any = { email: editData.email, email_confirm: true };
      if (editData.password) {
        updates.password = editData.password;
      }

      const { data: edgeData, error: edgeError } = await supabase.functions.invoke('admin-user', {
        body: { action: 'updateUser', userId: editData.id, ...updates }
      });

      if (edgeError || edgeData?.error) {
        throw new Error(edgeData?.error || edgeError?.message || 'Failed to update user');
      }

      // Sync custom tables
      await supabase.from('users').update({ email: editData.email }).eq('id', editData.id);
      await supabase.from('doctors').update({ email: editData.email }).eq('id', editData.id);

      setEditModal(null);
      fetchDoctors();
    } catch (error: any) {
      console.error('An error occurred during this operation');
      alert('An error occurred while updating the doctor account.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteDoctor = async (id: string) => {
    setIsSubmitting(true);
    try {
      // Check for upcoming appointments
      const { data: upcomingApts, error: aptCheckError } = await supabase
        .from('appointments')
        .select('id')
        .eq('doctor_id', id)
        .eq('appointment_status', 'Upcoming');
        
      if (aptCheckError) throw aptCheckError;
      
      if (upcomingApts && upcomingApts.length > 0) {
        alert(`Cannot delete doctor. They have ${upcomingApts.length} upcoming appointment(s). Please reassign or cancel them first.`);
        setIsSubmitting(false);
        return;
      }

      // Use RPC for atomic cascade delete
      const { error: rpcError } = await supabase.rpc('delete_doctor_cascade', { p_doctor_id: id });
      if (rpcError) throw rpcError;
      
      const { data: edgeData, error: edgeError } = await supabase.functions.invoke('admin-user', {
        body: { action: 'deleteUser', userId: id }
      });

      if (edgeError || edgeData?.error) {
        throw new Error(edgeData?.error || edgeError?.message || 'Failed to delete user from Auth');
      }

      setDeleteModal(null);
      fetchDoctors();
    } catch (error: any) {
      console.error('An error occurred during this operation');
      alert('An error occurred while deleting the doctor account.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-gray-900">Doctors</h1>
        <button 
          onClick={() => setShowCreateModal(true)}
          className="btn-primary flex items-center shadow-sm"
        >
          <Plus size={18} className="mr-2" />
          Create New Doctor
        </button>
      </div>

      <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 flex flex-wrap gap-4 items-center">
        <select className="input-field max-w-[200px] bg-gray-50 text-sm">
          <option>All Doctors</option>
          <option>Doctor with Profile</option>
        </select>

        <div className="relative flex-1 min-w-[200px] max-w-md">
          <input type="text" placeholder="Search by Doctor Name..." className="input-field pl-10 bg-gray-50" />
          <Search size={16} className="absolute left-3 top-3 text-gray-400" />
        </div>

        <button onClick={() => fetchDoctors()} className="p-2 border border-gray-200 text-gray-500 rounded-md hover:bg-gray-50 transition-colors ml-auto" title="Refresh">
          <RefreshCw size={18} />
        </button>
      </div>

      {loading ? (
        <div className="flex justify-center items-center h-64"><div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-primary"></div></div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {doctors.map(doctor => (
            <div key={doctor.id} className="card hover:shadow-md transition-shadow relative">
              <div className="flex justify-between items-start mb-4">
                <div className="flex items-center space-x-3">
                  <div className="w-14 h-14 rounded-full bg-blue-100 flex items-center justify-center overflow-hidden border-2 border-white shadow-sm">
                    {doctor.profile_photo_url ? (
                      <img src={doctor.profile_photo_url} alt="Profile" className="w-full h-full object-cover" />
                    ) : (
                      <UserIcon size={24} className="text-blue-500" />
                    )}
                  </div>
                  <div>
                    <h3 className="font-bold text-gray-900">{doctor.salutation || 'Dr.'} {doctor.first_name} {doctor.last_name}</h3>
                    <p className="text-primary text-sm font-medium">{doctor.speciality}</p>
                  </div>
                </div>
                
                <div className="flex flex-col items-end space-y-2">
                  <label className="relative inline-flex items-center cursor-pointer" title="Toggle Status">
                    <input type="checkbox" className="sr-only peer" checked={doctor.doctor_status} onChange={() => toggleStatus(doctor.id, doctor.doctor_status)} />
                    <div className="w-9 h-5 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-green-500"></div>
                  </label>
                  <div className="flex space-x-2 pt-1">
                    <button 
                      onClick={() => {
                        setEditData({ id: doctor.id, email: doctor.email, password: '' });
                        setEditModal({ id: doctor.id, email: doctor.email });
                      }}
                      className="p-1.5 text-blue-500 hover:bg-blue-50 rounded transition-colors" title="Edit Account"
                    >
                      <Edit2 size={16} />
                    </button>
                    <button 
                      onClick={() => setDeleteModal(doctor.id)}
                      className="p-1.5 text-red-500 hover:bg-red-50 rounded transition-colors" title="Delete Doctor"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 mb-4 text-sm bg-gray-50 p-3 rounded-lg">
                <div>
                  <p className="text-xs text-gray-500">Experience</p>
                  <p className="font-medium text-gray-900">{doctor.experience_years || 0} Years</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500">Mobile</p>
                  <p className="font-medium text-gray-900">{doctor.mobile_number}</p>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <p className="text-xs text-gray-500 font-medium">Mode of Consultation</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <span className="px-2 py-1 border border-gray-300 text-gray-600 rounded-full text-xs font-medium">Appointment</span>
                </div>
              </div>
            </div>
          ))}
          {doctors.length === 0 && (
            <div className="col-span-full py-12 text-center text-gray-500">No doctors found.</div>
          )}
        </div>
      )}

      {/* Create Doctor Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setShowCreateModal(false)}></div>
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-2xl z-10 overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-6 py-4 border-b border-gray-100 flex justify-between items-center bg-gray-50">
              <h2 className="text-xl font-bold text-gray-900">Create New Doctor</h2>
              <button onClick={() => setShowCreateModal(false)} className="text-gray-400 hover:text-gray-600 p-1">
                <X size={20} />
              </button>
            </div>
            
            <div className="p-6 overflow-y-auto">
              <form id="create-doctor-form" onSubmit={handleCreateDoctor} className="space-y-6">
                
                <div>
                  <h3 className="text-sm font-semibold text-gray-900 mb-3 border-b pb-2">Account Details</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Email *</label>
                      <input type="email" required className="input-field" value={formData.email} onChange={e => setFormData({...formData, email: e.target.value})} />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Password *</label>
                      <input type="password" required className="input-field" value={formData.password} onChange={e => setFormData({...formData, password: e.target.value})} />
                    </div>
                  </div>
                </div>

                <div>
                  <h3 className="text-sm font-semibold text-gray-900 mb-3 border-b pb-2">Personal Information</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">First Name *</label>
                      <input type="text" required className="input-field" value={formData.firstName} onChange={e => setFormData({...formData, firstName: e.target.value})} />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Last Name</label>
                      <input type="text" className="input-field" value={formData.lastName} onChange={e => setFormData({...formData, lastName: e.target.value})} />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Mobile Number</label>
                      <input type="text" className="input-field" value={formData.mobile} onChange={e => setFormData({...formData, mobile: e.target.value})} />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Experience (Years)</label>
                      <input type="number" min="0" className="input-field" value={formData.experience} onChange={e => setFormData({...formData, experience: e.target.value})} />
                    </div>
                    <div className="md:col-span-2">
                      <label className="block text-sm font-medium text-gray-700 mb-1">Speciality *</label>
                      <select className="input-field bg-white" value={formData.speciality} onChange={e => setFormData({...formData, speciality: e.target.value})}>
                        {specialities.map(spec => (
                          <option key={spec} value={spec}>{spec}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                {/* Consultation types removed */}
              </form>
            </div>

            <div className="px-6 py-4 border-t border-gray-100 bg-gray-50 flex justify-end space-x-3">
              <button 
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="btn-outline-danger"
                disabled={isSubmitting}
              >
                Cancel
              </button>
              <button 
                type="submit"
                form="create-doctor-form"
                className="btn-primary flex items-center"
                disabled={isSubmitting}
              >
                {isSubmitting ? 'Creating...' : (
                  <><Check size={16} className="mr-2"/> Create Doctor</>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Delete Confirmation Modal */}
      {deleteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-sm p-6 text-center transform transition-all">
            <div className="w-16 h-16 rounded-full bg-red-100 flex items-center justify-center mx-auto mb-4 text-red-600">
              <Trash2 size={32} />
            </div>
            <h3 className="text-xl font-bold text-gray-900 mb-2">Hard Delete Doctor?</h3>
            <p className="text-sm text-gray-500 mb-6">
              This action will permanently delete the doctor, and obliterate all their appointments, invoices, and prescriptions from the database. This cannot be undone.
            </p>
            <div className="flex space-x-3">
              <button 
                onClick={() => setDeleteModal(null)}
                className="flex-1 py-2 border border-gray-200 text-gray-600 rounded-lg hover:bg-gray-50 transition-colors"
                disabled={isSubmitting}
              >
                Cancel
              </button>
              <button 
                onClick={() => handleDeleteDoctor(deleteModal)}
                className="flex-1 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors disabled:opacity-50"
                disabled={isSubmitting}
              >
                {isSubmitting ? 'Deleting...' : 'Yes, Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Account Modal */}
      {editModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-md overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-100 flex justify-between items-center bg-gray-50">
              <h2 className="text-lg font-bold text-gray-900">Edit Account Credentials</h2>
              <button onClick={() => setEditModal(null)} className="text-gray-400 hover:text-gray-600">
                <X size={20} />
              </button>
            </div>
            <div className="p-6">
              <form id="edit-account-form" onSubmit={handleUpdateAccount} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Email Address</label>
                  <input 
                    type="email" 
                    required 
                    className="input-field" 
                    value={editData.email} 
                    onChange={e => setEditData({...editData, email: e.target.value})} 
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">New Password (optional)</label>
                  <input 
                    type="password" 
                    className="input-field" 
                    placeholder="Leave blank to keep current password"
                    value={editData.password} 
                    onChange={e => setEditData({...editData, password: e.target.value})} 
                  />
                </div>
              </form>
            </div>
            <div className="px-6 py-4 border-t border-gray-100 bg-gray-50 flex justify-end space-x-3">
              <button 
                type="button"
                onClick={() => setEditModal(null)}
                className="btn-outline"
                disabled={isSubmitting}
              >
                Cancel
              </button>
              <button 
                type="submit"
                form="edit-account-form"
                className="btn-primary"
                disabled={isSubmitting}
              >
                {isSubmitting ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
