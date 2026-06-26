import { useState, useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { supabase } from '../../supabaseClient';
import { Plus, Search, RefreshCw, X, Eye, Check, FileText } from 'lucide-react';
import InvoiceModal from '../../components/shared/InvoiceModal';
import PrescriptionModal from '../../components/shared/PrescriptionModal';
import type { Doctor, Patient } from '../../types';

export default function Appointments() {
  const [activeTab, setActiveTab] = useState('upcoming');
  const [appointments, setAppointments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showBookPanel, setShowBookPanel] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState<any | null>(null);
  const [pdfState, setPdfState] = useState<{isOpen: boolean, prescription: any}>({ isOpen: false, prescription: null });

  // Filter State
  const [filterQuery, setFilterQuery] = useState('');
  const [filterDoctor, setFilterDoctor] = useState('');
  const [filterPayment, setFilterPayment] = useState('');
  const [filterDate, setFilterDate] = useState('');

  const [specialities, setSpecialities] = useState<string[]>([
    'Ayurveda Consultant', 
    'Family Physician', 
    'Cardiologist', 
    'Dermatologist'
  ]);

  // Book Appointment State
  const [patientQuery, setPatientQuery] = useState('');
  const [patientResults, setPatientResults] = useState<Patient[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);
  
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  
  // Form State
  const [formData, setFormData] = useState({
    speciality: 'Ayurveda Consultant',
    doctor_id: '',
    consultation_type: 'Appointment',
    date: '',
    time: ''
  });
  
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  // Dynamic Slots State
  const [availableSlots, setAvailableSlots] = useState<any[]>([]);
  const [fetchingSlots, setFetchingSlots] = useState(false);
  const [selectedSlotId, setSelectedSlotId] = useState('');
  
  const searchTimeoutRef = useRef<number | null>(null);
  
  const location = useLocation();

  useEffect(() => {
    if (location.state?.preselectPatient) {
      const p = location.state.preselectPatient;
      setSelectedPatient(p);
      setPatientQuery(`${p.first_name} ${p.last_name}`);
      setShowBookPanel(true);
      // Clear the router state so it doesn't reopen if they refresh
      window.history.replaceState({}, document.title);
    }
  }, [location.state]);

  useEffect(() => {
    fetchAppointments();
    
    // Load specialities from settings
    const fetchSpecs = async () => {
      const { data } = await supabase.from('settings').select('value').eq('key', 'ayushvaidya_specialities').single();
      if (data?.value) {
        setSpecialities(data.value);
      }
    };
    fetchSpecs();
  }, [activeTab]);
  
  useEffect(() => {
    // Fetch doctors for the dropdown
    const fetchDoctors = async () => {
      const { data } = await supabase.from('doctors').select('*');
      if (data) setDoctors(data);
    };
    fetchDoctors();
  }, []);

  // Fetch Available Slots when Doctor, Date, or Type changes
  useEffect(() => {
    if (formData.doctor_id && formData.date && formData.consultation_type) {
      const fetchAvailableSlots = async () => {
        setFetchingSlots(true);
        const { data, error } = await supabase
          .from('doctor_slots')
          .select('*')
          .eq('doctor_id', formData.doctor_id)
          .eq('date', formData.date)
          .eq('consultation_type', formData.consultation_type)
          .eq('is_available', true)
          .eq('is_booked', false)
          .order('start_time', { ascending: true });
          
        if (!error && data) {
          setAvailableSlots(data);
          if (data.length > 0) {
            setFormData(prev => ({ ...prev, time: data[0].start_time }));
            setSelectedSlotId(data[0].id);
          } else {
            setFormData(prev => ({ ...prev, time: '' }));
            setSelectedSlotId('');
          }
        }
        setFetchingSlots(false);
      };
      fetchAvailableSlots();
    } else {
      setAvailableSlots([]);
      setFormData(prev => ({ ...prev, time: '' }));
      setSelectedSlotId('');
    }
  }, [formData.doctor_id, formData.date, formData.consultation_type]);

  const fetchAppointments = async () => {
    setLoading(true);
    try {
      // Get today's date in local timezone instead of UTC
      const now = new Date();
      const today = new Date(now.getTime() - (now.getTimezoneOffset() * 60000)).toISOString().split('T')[0];
      
      let query = supabase.from('appointments').select('*, patients(*), doctors(*), prescriptions(*)');
      
      if (activeTab === 'today') {
        query = query.eq('date', today);
      } else if (activeTab === 'upcoming') {
        query = query.gte('date', today).not('appointment_status', 'eq', 'Cancelled').not('appointment_status', 'eq', 'Completed');
      } else if (activeTab === 'past') {
        query = query.or(`date.lt.${today},appointment_status.eq.Completed`);
      } else if (activeTab === 'cancelled') {
        query = query.eq('appointment_status', 'Cancelled');
      }

      const { data, error } = await query;
      if (error) throw error;
      setAppointments(data || []);
    } catch (error) {
      console.error('Error fetching appointments:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleMarkComplete = async (id: string) => {
    const { error } = await supabase.from('appointments').update({ appointment_status: 'Completed' }).eq('id', id);
    if (!error) fetchAppointments();
  };
  
  const handleCancelAppointment = async (app: any) => {
    const { error } = await supabase.from('appointments').update({ appointment_status: 'Cancelled' }).eq('id', app.id);
    if (!error) {
      // Free up the doctor slot
      await supabase.from('doctor_slots')
        .update({ is_booked: false })
        .eq('doctor_id', app.doctor_id)
        .eq('date', app.date)
        .eq('start_time', app.time);
      fetchAppointments();
    }
  };

  const handleTogglePayment = async (id: string, currentStatus: string) => {
    let newStatus = 'Paid';
    if (currentStatus === 'Paid') newStatus = 'Free';
    if (currentStatus === 'Free') newStatus = 'Unpaid';
    // Optimistic UI update
    setAppointments(appointments.map(a => a.id === id ? { ...a, payment_status: newStatus } : a));
    
    // Update appointment
    const { error } = await supabase.from('appointments').update({ payment_status: newStatus }).eq('id', id);
    if (error) {
      // Revert if error
      fetchAppointments();
      console.error('Error toggling payment:', error);
    } else {
      // Sync payment status with the auto-generated invoice
      const { error: invError } = await supabase.from('invoices').update({ payment_status: newStatus }).eq('appointment_id', id);
      if (invError) {
        console.error('Error syncing invoice payment status:', invError);
      }
    }
  };

  const handleViewPrescription = async (prescription: any) => {
    // Ensure doctor details are present
    if (!prescription.doctors) {
      const { data } = await supabase.from('prescriptions').select('*, patients(*), doctors(*)').eq('id', prescription.id).single();
      if (data) setPdfState({ isOpen: true, prescription: data });
    } else {
      setPdfState({ isOpen: true, prescription });
    }
  };

  // Patient Search Logic
  const handlePatientSearch = (query: string) => {
    setPatientQuery(query);
    if (selectedPatient) setSelectedPatient(null);
    
    if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
    
    if (!query.trim()) {
      setPatientResults([]);
      return;
    }
    
    setIsSearching(true);
    searchTimeoutRef.current = setTimeout(async () => {
      const safeQuery = query.replace(/[^a-zA-Z0-9\s-]/g, '').trim();
      if (!safeQuery) {
        setPatientResults([]);
        setIsSearching(false);
        return;
      }
      
      const { data } = await supabase
        .from('patients')
        .select('*')
        .or(`first_name.ilike.%${safeQuery}%,last_name.ilike.%${safeQuery}%,mobile_number.ilike.%${safeQuery}%`)
        .limit(5);
        
      setPatientResults(data || []);
      setIsSearching(false);
    }, 500);
  };
  
  const selectPatient = (patient: Patient) => {
    setSelectedPatient(patient);
    setPatientQuery(`${patient.first_name} ${patient.last_name || ''} - ${patient.mobile_number}`);
    setPatientResults([]);
  };

  const handleBookAppointment = async () => {
    if (!selectedPatient || !formData.doctor_id || !formData.date || !formData.time || !selectedSlotId) {
      alert("Please fill all required fields and ensure a time slot is selected.");
      return;
    }
    
    setIsSubmitting(true);
    try {
      // 1. Double Booking Prevention: Check if slot is still available
      const { data: slotCheck } = await supabase
        .from('doctor_slots')
        .select('is_booked')
        .eq('id', selectedSlotId)
        .single();
        
      if (slotCheck?.is_booked) {
        alert("This slot was just booked by someone else! Please choose another time.");
        // Force a re-fetch of slots by toggling state
        setFormData(prev => ({ ...prev }));
        setIsSubmitting(false);
        return;
      }

      const appointmentId = `APT-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;

      // 2. Insert Appointment
      const { data: newAppointment, error } = await supabase.from('appointments').insert({
        appointment_id: appointmentId,
        patient_id: selectedPatient.id,
        doctor_id: formData.doctor_id,
        date: formData.date,
        time: formData.time,
        consultation_type: formData.consultation_type,
        appointment_status: 'Upcoming',
        payment_status: 'Unpaid'
      }).select().single();
      
      if (error) throw error;

      // 2.5 Generate Auto-Invoice
      const { data: pricingData } = await supabase.from('settings').select('value').eq('key', 'ayushvaidya_pricing').single();
      const pricingSettings = pricingData?.value || {};
      
      const amount = pricingSettings[formData.consultation_type] || 0;

      // Get max invoice number to increment
      const { data: maxInvoiceData } = await supabase
        .from('invoices')
        .select('invoice_no')
        .order('invoice_no', { ascending: false })
        .limit(1)
        .maybeSingle();

      const nextInvoiceNo = (maxInvoiceData?.invoice_no || 0) + 1;

      const { error: invoiceError } = await supabase.from('invoices').insert({
        invoice_no: nextInvoiceNo,
        appointment_id: newAppointment.id,
        patient_id: selectedPatient.id,
        doctor_id: formData.doctor_id,
        invoice_date: formData.date,
        consultation_type: formData.consultation_type,
        quantity: 1,
        amount: amount,
        total: amount,
        payment_status: 'Unpaid'
      });
      
      if (invoiceError) console.error("Error creating auto-invoice:", invoiceError);
      
      // 3. Mark Slot as Booked
      await supabase.from('doctor_slots').update({ is_booked: true }).eq('id', selectedSlotId);
      
      // Success
      setShowBookPanel(false);
      
      // Reset form
      setPatientQuery('');
      setSelectedPatient(null);
      setFormData({
        speciality: 'Ayurveda Consultant',
        doctor_id: '',
        consultation_type: 'Clinic Visit',
        date: '',
        time: ''
      });
      setSelectedSlotId('');
      
      fetchAppointments();
      
    } catch (error: any) {
      console.error('Error booking appointment:', error);
      alert(`Error booking appointment: ${error.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 relative h-full">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-gray-900">Appointments</h1>
        <button 
          onClick={() => setShowBookPanel(true)}
          className="btn-primary flex items-center shadow-sm"
        >
          <Plus size={18} className="mr-2" />
          Create New Appointment
        </button>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
        {/* Tabs */}
        <div className="flex border-b border-gray-100 px-2 overflow-x-auto">
          {['today', 'upcoming', 'past', 'cancelled'].map(tab => (
            <button
              key={tab}
              onClick={() => {
                setActiveTab(tab);
                setFilterQuery('');
                setFilterDoctor('');
                setFilterPayment('');
                setFilterDate('');
              }}
              className={`px-6 py-4 text-sm font-medium border-b-2 whitespace-nowrap transition-colors ${
                activeTab === tab 
                  ? 'border-primary text-primary' 
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-200'
              }`}
            >
              {tab.charAt(0).toUpperCase() + tab.slice(1)}
            </button>
          ))}
        </div>

        {/* Filters */}
        <div className="p-4 border-b border-gray-50 bg-gray-50/50 flex flex-wrap gap-4 items-center">
          <div className="relative flex-1 min-w-[200px]">
            <input 
              type="text" 
              placeholder="Search by ID or Patient Name..." 
              className="input-field pl-10 bg-white" 
              value={filterQuery}
              onChange={(e) => setFilterQuery(e.target.value)}
            />
            <Search size={16} className="absolute left-3 top-3 text-gray-400" />
          </div>
          <select 
            className="input-field max-w-[200px] bg-white text-sm"
            value={filterDoctor}
            onChange={(e) => setFilterDoctor(e.target.value)}
          >
            <option value="">All Doctors</option>
            {doctors.map(doc => (
              <option key={doc.id} value={doc.id}>Dr. {doc.first_name} {doc.last_name}</option>
            ))}
          </select>
          <select 
            className="input-field max-w-[150px] bg-white text-sm"
            value={filterPayment}
            onChange={(e) => setFilterPayment(e.target.value)}
          >
            <option value="">Payment Status</option>
            <option value="Paid">Paid</option>
            <option value="Unpaid">Unpaid</option>
            <option value="Free">Free</option>
          </select>
          <div className="flex-1 max-w-[180px]">
             <input 
               type="date" 
               className="input-field bg-white text-sm" 
               value={filterDate}
               onChange={(e) => setFilterDate(e.target.value)}
             />
          </div>
          <button 
            onClick={() => {
              setFilterQuery('');
              setFilterDoctor('');
              setFilterPayment('');
              setFilterDate('');
            }} 
            className="btn-primary px-3 py-2 bg-gray-600 hover:bg-gray-700" 
            title="Clear Filters"
          >
            <X size={18} />
          </button>
          <button onClick={() => fetchAppointments()} className="p-2 border border-blue-200 text-primary rounded-md hover:bg-blue-50 transition-colors" title="Refresh">
            <RefreshCw size={18} />
          </button>
        </div>

        {/* Table */}
        <div className="overflow-x-auto min-h-[400px]">
          {loading ? (
            <div className="flex justify-center items-center h-64"><div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-primary"></div></div>
          ) : (
            <table className="w-full text-sm text-left">
              <thead className="text-xs text-gray-500 bg-gray-50/50 border-b border-gray-100 uppercase tracking-wider">
                <tr>
                  <th className="px-6 py-4 font-medium">Patient Details</th>
                  <th className="px-6 py-4 font-medium">Appt ID & Type</th>
                  <th className="px-6 py-4 font-medium">Date & Time</th>
                  <th className="px-6 py-4 font-medium">Doctor</th>
                  <th className="px-6 py-4 font-medium">Status</th>
                  <th className="px-6 py-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {appointments.filter(app => {
                  const queryLower = filterQuery.toLowerCase();
                  const matchesQuery = !filterQuery || 
                    app.appointment_id.toLowerCase().includes(queryLower) ||
                    `${app.patients?.first_name} ${app.patients?.last_name}`.toLowerCase().includes(queryLower) ||
                    app.patients?.clinic_patient_id?.toLowerCase().includes(queryLower);
                  
                  const matchesDoctor = !filterDoctor || app.doctor_id === filterDoctor;
                  const matchesPayment = !filterPayment || app.payment_status === filterPayment;
                  const matchesDate = !filterDate || app.date === filterDate;
                  
                  return matchesQuery && matchesDoctor && matchesPayment && matchesDate;
                }).map(app => (
                  <tr key={app.id} className="hover:bg-blue-50/30 transition-colors">
                    <td className="px-6 py-4">
                      <p className="font-semibold text-gray-900">{app.patients?.first_name} {app.patients?.last_name}</p>
                      <p className="text-xs text-gray-500">{app.patients?.clinic_patient_id}</p>
                    </td>
                    <td className="px-6 py-4">
                      <p className="font-medium text-primary mb-1">{app.appointment_id}</p>
                      <span className="px-2 py-0.5 bg-blue-100 text-blue-700 rounded text-xs">{app.consultation_type}</span>
                    </td>
                    <td className="px-6 py-4">
                      <p className="text-gray-900 font-medium font-semibold">{app.date}</p>
                      <p className="text-gray-500 text-xs font-medium">{app.time}</p>
                    </td>
                    <td className="px-6 py-4 text-gray-700">Dr. {app.doctors?.first_name} {app.doctors?.last_name}</td>
                    <td className="px-6 py-4">
                      <div className="flex flex-col gap-1">
                        <span className={`inline-block px-2 py-1 rounded-full text-xs text-center font-medium ${app.appointment_status === 'Completed' ? 'bg-green-100 text-green-700' : app.appointment_status === 'Cancelled' ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'}`}>
                          {app.appointment_status}
                        </span>
                        <button 
                          onClick={() => handleTogglePayment(app.id, app.payment_status)}
                          className={`inline-block px-2 py-1 rounded-full text-xs text-center font-medium cursor-pointer transition-colors ${
                            app.payment_status === 'Paid' 
                              ? 'bg-green-100 text-green-700 hover:bg-green-200' 
                              : app.payment_status === 'Free'
                                ? 'bg-blue-100 text-blue-700 hover:bg-blue-200'
                                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                          }`}
                          title="Click to toggle payment status"
                        >
                          {app.payment_status}
                        </button>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end space-x-2">
                        {app.prescriptions && app.prescriptions.length > 0 && (
                          <button 
                            onClick={() => handleViewPrescription(app.prescriptions[0])}
                            className="p-1.5 text-indigo-600 hover:text-indigo-800 transition-colors bg-white rounded-md border border-indigo-200" 
                            title="View Prescription"
                          >
                            <FileText size={16} />
                          </button>
                        )}
                        <button 
                          onClick={() => setSelectedInvoice(app)}
                          className="p-1.5 text-gray-400 hover:text-primary transition-colors bg-white rounded-md border border-gray-200" 
                          title="View Invoice"
                        >
                          <Eye size={16} />
                        </button>
                        {app.appointment_status !== 'Completed' && app.appointment_status !== 'Cancelled' && (
                          <button onClick={() => handleMarkComplete(app.id)} className="p-1.5 text-green-500 hover:text-white hover:bg-green-500 transition-colors bg-white rounded-md border border-green-200" title="Mark Complete">
                            <Check size={16} />
                          </button>
                        )}
                        {app.appointment_status !== 'Cancelled' && (
                          <button onClick={() => handleCancelAppointment(app)} className="p-1.5 text-red-500 hover:text-white hover:bg-red-500 transition-colors bg-white rounded-md border border-red-200" title="Cancel">
                            <X size={16} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
                {appointments.length === 0 && !loading && (
                  <tr><td colSpan={6} className="px-6 py-12 text-center text-gray-500">No appointments found for this category.</td></tr>
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Book Appointment Side Panel */}
      {showBookPanel && (
        <>
          <div className="fixed inset-0 bg-black/20 backdrop-blur-sm z-40" onClick={() => setShowBookPanel(false)}></div>
          <div className="fixed top-0 right-0 h-full w-full max-w-md bg-white shadow-2xl z-50 animate-in slide-in-from-right duration-300 flex flex-col">
            <div className="p-6 border-b border-gray-100 flex justify-between items-center bg-gray-50">
              <h2 className="text-xl font-bold text-gray-900">Book Appointment</h2>
              <button onClick={() => setShowBookPanel(false)} className="p-2 hover:bg-gray-200 rounded-full text-gray-500 transition-colors">
                <X size={20} />
              </button>
            </div>
            
            <div className="p-6 flex-1 overflow-y-auto space-y-6">
              
              {/* Patient Search */}
              <div className="relative">
                <label className="block text-sm font-medium text-gray-700 mb-1">Patient Name *</label>
                <div className="relative">
                  <input 
                    type="text" 
                    className="input-field" 
                    placeholder="Search patient by name or phone..." 
                    value={patientQuery}
                    onChange={(e) => handlePatientSearch(e.target.value)}
                  />
                  {isSearching && (
                    <div className="absolute right-3 top-2.5">
                      <div className="animate-spin rounded-full h-4 w-4 border-t-2 border-b-2 border-primary"></div>
                    </div>
                  )}
                </div>
                
                {/* Search Dropdown */}
                {patientResults.length > 0 && !selectedPatient && (
                  <div className="absolute z-10 w-full mt-1 bg-white border border-gray-200 rounded-md shadow-lg max-h-60 overflow-y-auto">
                    {patientResults.map(p => (
                      <div 
                        key={p.id} 
                        className="px-4 py-3 hover:bg-blue-50 cursor-pointer border-b border-gray-50 last:border-0"
                        onClick={() => selectPatient(p)}
                      >
                        <div className="font-medium text-gray-900">{p.first_name} {p.last_name || ''}</div>
                        <div className="text-xs text-gray-500 mt-1 flex justify-between">
                          <span>{p.clinic_patient_id}</span>
                          <span>{p.mobile_number}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                {patientQuery && !isSearching && patientResults.length === 0 && !selectedPatient && (
                   <div className="absolute z-10 w-full mt-1 bg-white border border-gray-200 rounded-md shadow-lg px-4 py-3 text-sm text-gray-500">
                     No patients found.
                   </div>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Speciality *</label>
                <select 
                  className="input-field bg-white"
                  value={formData.speciality}
                  onChange={(e) => setFormData({...formData, speciality: e.target.value})}
                >
                  {specialities.map(spec => (
                    <option key={spec} value={spec}>{spec}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Doctor *</label>
                <select 
                  className="input-field bg-white"
                  value={formData.doctor_id}
                  onChange={(e) => setFormData({...formData, doctor_id: e.target.value})}
                >
                  <option value="">Select Doctor</option>
                  {doctors.map(d => (
                    <option key={d.id} value={d.id}>Dr. {d.first_name} {d.last_name} ({d.speciality})</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Appointment Type *</label>
                <select 
                  className="input-field bg-white"
                  value={formData.consultation_type}
                  onChange={(e) => setFormData({...formData, consultation_type: e.target.value})}
                >
                  <option>Appointment</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Date *</label>
                  <input 
                    type="date" 
                    className="input-field" 
                    value={formData.date}
                    onChange={(e) => setFormData({...formData, date: e.target.value})}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Time *</label>
                  <select 
                    className="input-field bg-white"
                    value={selectedSlotId}
                    onChange={(e) => {
                      const slot = availableSlots.find(s => s.id === e.target.value);
                      if (slot) {
                        setSelectedSlotId(slot.id);
                        setFormData({...formData, time: slot.start_time});
                      }
                    }}
                    disabled={fetchingSlots || availableSlots.length === 0 || !formData.date || !formData.doctor_id}
                  >
                    {!formData.date || !formData.doctor_id ? (
                      <option value="">Select Date & Doctor first</option>
                    ) : fetchingSlots ? (
                      <option value="">Loading slots...</option>
                    ) : availableSlots.length === 0 ? (
                      <option value="">No slots available</option>
                    ) : (
                      availableSlots.map(slot => (
                        <option key={slot.id} value={slot.id}>
                          {(() => {
                            try {
                              const date = new Date(`2000-01-01T${slot.start_time}`);
                              return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                            } catch {
                              return slot.start_time;
                            }
                          })()}
                        </option>
                      ))
                    )}
                  </select>
                </div>
              </div>
            </div>
            
            <div className="p-6 border-t border-gray-100 flex space-x-4 bg-gray-50">
              <button 
                onClick={() => setShowBookPanel(false)} 
                className="flex-1 btn-outline-danger"
                disabled={isSubmitting}
              >
                Cancel
              </button>
              <button 
                onClick={handleBookAppointment} 
                className="flex-1 btn-primary disabled:opacity-70 disabled:cursor-not-allowed"
                disabled={isSubmitting}
              >
                {isSubmitting ? 'Booking...' : 'Book Now'}
              </button>
            </div>
          </div>
        </>
      )}

      {/* Invoice Modal */}
      {selectedInvoice && (
        <InvoiceModal 
          appointment={selectedInvoice} 
          onClose={() => setSelectedInvoice(null)} 
        />
      )}

      {pdfState.isOpen && pdfState.prescription && (
        <PrescriptionModal
          prescription={pdfState.prescription}
          onClose={() => setPdfState({ isOpen: false, prescription: null })}
        />
      )}
    </div>
  );
}
