import { useState, useEffect, useRef } from 'react';
import { supabase } from '../../supabaseClient';
import { useAuthStore } from '../../store/authStore';
import { Phone, Mail, Edit2, Camera, Upload, Check, AlertCircle } from 'lucide-react';
import { format } from 'date-fns';

export default function Profile() {
  const { user } = useAuthStore();
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  
  // File inputs
  const photoInputRef = useRef<HTMLInputElement>(null);
  const signatureInputRef = useRef<HTMLInputElement>(null);

  // Form State
  const [formData, setFormData] = useState({
    first_name: '',
    last_name: '',
    mobile_number: '',
    email: '',
    gender: '',
    date_of_birth: '',
    speciality: '',
    education: '',
    clinic_name: 'AYUSHVAIDYA WELLNESS CENTER',
    experience_years: '',
    license_number: '',
    about_me: '',
    profile_photo_url: '',
    signature_url: ''
  });

  useEffect(() => {
    if (user?.id) fetchProfile();
  }, [user?.id]);

  const fetchProfile = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('doctors')
        .select('*')
        .eq('id', user?.id)
        .single();
        
      if (error) throw error;
      if (data) {
        setProfile(data);
        setFormData({
          first_name: data.first_name || '',
          last_name: data.last_name || '',
          mobile_number: data.mobile_number || '',
          email: data.email || '',
          gender: data.gender || '',
          date_of_birth: data.date_of_birth || '',
          speciality: data.speciality || '',
          education: data.education || '',
          clinic_name: data.clinic_name || 'AYUSHVAIDYA WELLNESS CENTER',
          experience_years: data.experience_years?.toString() || '',
          license_number: data.license_number || '',
          about_me: data.about_me || '',
          profile_photo_url: data.profile_photo_url || '',
          signature_url: data.signature_url || ''
        });
      }
    } catch (error) {
      console.error('An error occurred during this operation');
    } finally {
      setLoading(false);
    }
  };

  const calculateCompletion = () => {
    const fields = ['first_name', 'last_name', 'mobile_number', 'email', 'gender', 'date_of_birth', 'speciality', 'education', 'experience_years', 'license_number', 'about_me', 'profile_photo_url'];
    const filled = fields.filter(f => formData[f as keyof typeof formData] && formData[f as keyof typeof formData] !== '').length;
    return Math.round((filled / fields.length) * 100);
  };

  const handleSave = async () => {
    setSaving(true);
    setErrorMsg('');
    try {
      const allowedUpdateData = {
        first_name: formData.first_name,
        last_name: formData.last_name,
        mobile_number: formData.mobile_number,
        gender: formData.gender,
        date_of_birth: formData.date_of_birth,
        speciality: formData.speciality,
        education: formData.education,
        license_number: formData.license_number,
        about_me: formData.about_me,
        experience_years: formData.experience_years ? parseInt(formData.experience_years) : null
      };

      const { error } = await supabase
        .from('doctors')
        .update(allowedUpdateData)
        .eq('id', user?.id);

      if (error) throw error;
      
      setProfile({ ...profile, ...allowedUpdateData } as any);
      setIsEditing(false);
    } catch (error: any) {
      console.error('An error occurred during this operation');
      setErrorMsg(error.message || 'Failed to update profile');
    } finally {
      setSaving(false);
    }
  };

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>, fieldName: 'profile_photo_url' | 'signature_url') => {
    const file = event.target.files?.[0];
    if (!file || !profile?.id) return;

    const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
    const MAX_SIZE = 5 * 1024 * 1024; // 5MB

    if (!ALLOWED_TYPES.includes(file.type)) {
      setErrorMsg('Invalid file type. Only JPEG, PNG, and WebP images are allowed.');
      return;
    }
    if (file.size > MAX_SIZE) {
      setErrorMsg('File is too large. Maximum size is 5MB.');
      return;
    }

    setSaving(true);
    setErrorMsg('');
    try {
      const fileExt = file.name.split('.').pop();
      const fileName = `${profile.id}_${Date.now()}.${fileExt}`;
      const filePath = `${fieldName === 'profile_photo_url' ? 'photos' : 'signatures'}/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from('doctor-profiles')
        .upload(filePath, file, { upsert: true });

      if (uploadError) {
        if (uploadError.message.includes('Bucket not found')) {
          throw new Error('Storage bucket "doctor-profiles" does not exist. Please create it in your Supabase Dashboard and make it public.');
        }
        throw uploadError;
      }

      const { data: { publicUrl } } = supabase.storage
        .from('doctor-profiles')
        .getPublicUrl(filePath);

      // Save to database instantly
      const { error: updateError } = await supabase
        .from('doctors')
        .update({ [fieldName]: publicUrl })
        .eq('id', profile.id);

      if (updateError) throw updateError;

      setFormData(prev => ({ ...prev, [fieldName]: publicUrl }));
      setProfile((prev: any) => ({ ...prev, [fieldName]: publicUrl }));
      
    } catch (error: any) {
      console.error('An error occurred during this operation');
      setErrorMsg(error.message || 'Failed to upload file. Check storage permissions.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="flex justify-center items-center h-[80vh]"><div className="animate-spin rounded-full h-10 w-10 border-4 border-primary border-t-transparent"></div></div>;
  }

  const completion = calculateCompletion();
  const radius = 30;
  const circumference = radius * 2 * Math.PI;
  const strokeDashoffset = circumference - (completion / 100) * circumference;

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-10">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold text-gray-900">My Profile</h1>
        {!isEditing ? (
          <button onClick={() => setIsEditing(true)} className="btn-primary flex items-center shadow-sm">
            <Edit2 size={16} className="mr-2" />
            Edit Profile
          </button>
        ) : (
          <div className="flex space-x-3">
            <button onClick={() => setIsEditing(false)} className="btn-outline" disabled={saving}>
              Cancel
            </button>
            <button onClick={handleSave} className="btn-primary flex items-center" disabled={saving}>
              {saving ? 'Saving...' : <><Check size={16} className="mr-2" /> Save Changes</>}
            </button>
          </div>
        )}
      </div>

      {errorMsg && (
        <div className="bg-red-50 text-red-600 p-4 rounded-lg flex items-start text-sm font-medium">
          <AlertCircle size={18} className="mr-2 mt-0.5 shrink-0" />
          <p>{errorMsg}</p>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Panel - Personal Info */}
        <div className="card lg:col-span-1 space-y-6 relative overflow-hidden">
          {/* Top colored background stripe */}
          <div className="absolute top-0 left-0 w-full h-32 bg-gradient-to-r from-blue-500 to-primary opacity-10"></div>
          
          <div className="flex flex-col items-center pt-4 relative z-10">
            {/* Profile Photo */}
            <div className="relative mb-4 group">
              <div className="w-32 h-32 rounded-full overflow-hidden border-4 border-white shadow-lg bg-gray-100 flex items-center justify-center relative">
                {formData.profile_photo_url ? (
                  <img src={formData.profile_photo_url} alt="Profile" className="w-full h-full object-cover" />
                ) : (
                  <span className="text-4xl text-gray-400 font-bold uppercase">{formData.first_name?.charAt(0)}{formData.last_name?.charAt(0)}</span>
                )}
                
                {/* Upload Overlay */}
                <div className="absolute inset-0 bg-black/50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                     onClick={() => photoInputRef.current?.click()}>
                  <Camera size={24} className="text-white" />
                </div>
              </div>
              <input type="file" ref={photoInputRef} className="hidden" accept="image/*" onChange={(e) => handleFileUpload(e, 'profile_photo_url')} />
            </div>

            <h2 className="text-xl font-bold text-gray-900 text-center">Dr. {formData.first_name} {formData.last_name}</h2>
            <p className="text-primary font-medium text-sm mt-1">{formData.speciality}</p>

            <div className="flex flex-col items-center mt-4 space-y-2 text-sm text-gray-600">
              <div className="flex items-center"><Phone size={14} className="mr-2 text-gray-400" /> {formData.mobile_number}</div>
              <div className="flex items-center"><Mail size={14} className="mr-2 text-gray-400" /> {formData.email}</div>
            </div>

            {/* Completion Circle */}
            <div className="mt-8 flex items-center space-x-4 bg-gray-50 p-4 rounded-xl w-full border border-gray-100">
              <div className="relative w-16 h-16 flex items-center justify-center shrink-0">
                <svg className="w-full h-full transform -rotate-90" viewBox="0 0 80 80">
                  <circle cx="40" cy="40" r={radius} stroke="#e5e7eb" strokeWidth="6" fill="none" />
                  <circle 
                    cx="40" cy="40" r={radius} 
                    stroke="#10b981" 
                    strokeWidth="6" 
                    fill="none" 
                    strokeDasharray={circumference}
                    strokeDashoffset={strokeDashoffset}
                    className="transition-all duration-1000 ease-out"
                    strokeLinecap="round"
                  />
                </svg>
                <div className="absolute flex flex-col items-center justify-center">
                  <span className="text-[13px] font-bold text-gray-900">{completion}%</span>
                </div>
              </div>
              <div>
                <p className="text-sm font-bold text-gray-900">Profile Completion</p>
                <p className="text-xs text-gray-500 mt-0.5">Complete your profile to attract more patients.</p>
              </div>
            </div>
          </div>

          <hr className="border-gray-100" />

          {/* Details Form / View */}
          <div className="space-y-4">
            <h3 className="text-sm font-bold text-gray-900 uppercase tracking-wider mb-2">Personal Information</h3>
            
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-gray-500 mb-1">First Name</label>
                {isEditing ? (
                  <input type="text" maxLength={50} className="input-field py-1.5 text-sm" value={formData.first_name} onChange={e => setFormData({...formData, first_name: e.target.value})} />
                ) : <p className="text-sm font-semibold text-gray-900">{formData.first_name || '-'}</p>}
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-500 mb-1">Last Name</label>
                {isEditing ? (
                  <input type="text" maxLength={50} className="input-field py-1.5 text-sm" value={formData.last_name} onChange={e => setFormData({...formData, last_name: e.target.value})} />
                ) : <p className="text-sm font-semibold text-gray-900">{formData.last_name || '-'}</p>}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-gray-500 mb-1">Gender</label>
                {isEditing ? (
                  <select className="input-field py-1.5 text-sm" value={formData.gender} onChange={e => setFormData({...formData, gender: e.target.value})}>
                    <option value="">Select</option>
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                ) : <p className="text-sm font-semibold text-gray-900">{formData.gender || '-'}</p>}
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-500 mb-1">Date of Birth</label>
                {isEditing ? (
                  <input type="date" className="input-field py-1.5 text-sm" value={formData.date_of_birth} onChange={e => setFormData({...formData, date_of_birth: e.target.value})} />
                ) : <p className="text-sm font-semibold text-gray-900">{formData.date_of_birth ? format(new Date(formData.date_of_birth), 'dd MMM yyyy') : '-'}</p>}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-2">
                <label className="block text-xs font-medium text-gray-500 mb-1">Speciality</label>
                {isEditing ? (
                  <input type="text" maxLength={100} className="input-field py-1.5 text-sm" value={formData.speciality} onChange={e => setFormData({...formData, speciality: e.target.value})} />
                ) : <p className="text-sm font-semibold text-gray-900">{formData.speciality || '-'}</p>}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-2">
                <label className="block text-xs font-medium text-gray-500 mb-1">Education / Degrees</label>
                {isEditing ? (
                  <input type="text" maxLength={100} className="input-field py-1.5 text-sm" placeholder="e.g. BAMS, MD (Ayurveda)" value={formData.education} onChange={e => setFormData({...formData, education: e.target.value})} />
                ) : <p className="text-sm font-semibold text-gray-900">{formData.education || '-'}</p>}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-gray-500 mb-1">Experience (Years)</label>
                {isEditing ? (
                  <input type="number" min={0} max={60} className="input-field py-1.5 text-sm" value={formData.experience_years} onChange={e => setFormData({...formData, experience_years: e.target.value})} />
                ) : <p className="text-sm font-semibold text-gray-900">{formData.experience_years ? `${formData.experience_years} Years` : '-'}</p>}
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-500 mb-1">License Number</label>
                {isEditing ? (
                  <input type="text" maxLength={50} className="input-field py-1.5 text-sm" value={formData.license_number} onChange={e => setFormData({...formData, license_number: e.target.value})} />
                ) : <p className="text-sm font-semibold text-gray-900">{formData.license_number || '-'}</p>}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-500 mb-2">Doctor Signature</label>
              <div className="mt-1 border-2 border-dashed border-gray-200 rounded-lg p-4 flex flex-col items-center justify-center relative hover:bg-gray-50 transition-colors group"
                   onClick={() => signatureInputRef.current?.click()}
                   style={{ cursor: 'pointer' }}
              >
                {formData.signature_url ? (
                  <>
                    <img src={formData.signature_url} alt="Signature" className="h-16 object-contain" />
                    <div className="absolute inset-0 bg-black/50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity rounded-lg">
                      <span className="text-white text-xs font-medium flex items-center"><Upload size={14} className="mr-1"/> Change Signature</span>
                    </div>
                  </>
                ) : (
                  <div className="flex flex-col items-center text-gray-400">
                    <Upload size={24} className="mb-2" />
                    <span className="text-xs">Click to upload signature</span>
                  </div>
                )}
                <input type="file" ref={signatureInputRef} className="hidden" accept="image/*" onChange={(e) => handleFileUpload(e, 'signature_url')} />
              </div>
            </div>
          </div>
        </div>

        {/* Right Panel - About Me */}
        <div className="card lg:col-span-2 h-fit">
          <h3 className="text-lg font-bold text-gray-900 mb-4 pb-2 border-b border-gray-100">About Me</h3>
          
          {isEditing ? (
            <textarea 
              className="input-field min-h-[300px] resize-y"
              placeholder="Write a brief professional bio..."
              maxLength={1000}
              value={formData.about_me}
              onChange={e => setFormData({...formData, about_me: e.target.value})}
            />
          ) : (
            <div className="prose prose-sm max-w-none text-gray-700 whitespace-pre-wrap min-h-[200px]">
              {formData.about_me ? (
                formData.about_me
              ) : (
                <p className="text-gray-400 italic">No bio written yet. Click 'Edit Profile' to add your professional background.</p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
