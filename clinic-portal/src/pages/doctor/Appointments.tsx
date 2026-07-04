import { useState, useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { supabase } from '../../supabaseClient';
import { useAuthStore } from '../../store/authStore';
import { Search, RotateCcw, CheckCircle2, Calendar, Clock, FileText, Plus } from 'lucide-react';
import { format, parse } from 'date-fns';
import PrescriptionBuilderModal from '../../components/shared/PrescriptionBuilderModal';
import PrescriptionModal from '../../components/shared/PrescriptionModal';

type TabType = 'Today' | 'Upcoming' | 'Past' | 'Cancelled';

export default function Appointments() {
  const { user } = useAuthStore();
  const location = useLocation();
  const highlightDate = location.state?.highlightDate;
  const highlightTime = location.state?.highlightTime;
  
  // If navigating from Manage Slots, default to 'Today' or 'Upcoming' based on date
  const [activeTab, setActiveTab] = useState<TabType>(() => {
    if (highlightDate) {
      const todayStr = format(new Date(), 'yyyy-MM-dd');
      return highlightDate === todayStr ? 'Today' : 'Upcoming';
    }
    return 'Today';
  });
  
  // Ref for scrolling to highlighted row
  const rowRefs = useRef<{ [key: string]: HTMLTableRowElement | null }>({});
  
  // Data
  const [appointments, setAppointments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [paymentStatusFilter, setPaymentStatusFilter] = useState('All');
  
  // Completion Modal
  const [completionModalState, setCompletionModalState] = useState<{isOpen: boolean, apt: any | null}>({ isOpen: false, apt: null });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isSubmittingRef = useRef(false);
  const [followUpType, setFollowUpType] = useState('Follow-up');

  // Follow-up State
  const [showFollowUp, setShowFollowUp] = useState(false);
  const [followUpDate, setFollowUpDate] = useState('');
  const [followUpTime, setFollowUpTime] = useState('');
  const [availableSlots, setAvailableSlots] = useState<any[]>([]);
  const [fetchingSlots, setFetchingSlots] = useState(false);
  const [selectedSlotId, setSelectedSlotId] = useState('');

  // Prescription Modals
  const [builderState, setBuilderState] = useState<{isOpen: boolean, appointment: any | null, existingPrescription?: any}>({ isOpen: false, appointment: null });
  const [pdfState, setPdfState] = useState<{isOpen: boolean, prescription: any}>({ isOpen: false, prescription: null });

  useEffect(() => {
    if (user?.id) fetchAppointments();
  }, [user?.id, activeTab]);

  useEffect(() => {
    if (showFollowUp && completionModalState.apt && followUpDate && followUpType) {
      const fetchAvailableSlots = async () => {
        setFetchingSlots(true);
        const { data, error } = await supabase
          .from('doctor_slots')
          .select('*')
          .eq('doctor_id', completionModalState.apt.doctor_id)
          .eq('date', followUpDate)
          .eq('consultation_type', followUpType)
          .eq('is_available', true)
          .eq('is_booked', false)
          .order('start_time', { ascending: true });
          
        if (!error && data) {
          setAvailableSlots(data);
          if (data.length > 0) {
            setFollowUpTime(data[0].start_time);
            setSelectedSlotId(data[0].id);
          } else {
            setFollowUpTime('');
            setSelectedSlotId('');
          }
        }
        setFetchingSlots(false);
      };
      fetchAvailableSlots();
    } else {
      setAvailableSlots([]);
      setFollowUpTime('');
      setSelectedSlotId('');
    }
  }, [showFollowUp, followUpDate, followUpType, completionModalState.apt]);

  const fetchAppointments = async () => {
    setLoading(true);
    try {
      const now = new Date();
      const todayString = new Date(now.getTime() - (now.getTimezoneOffset() * 60000)).toISOString().split('T')[0];

      let query = supabase
        .from('appointments')
        .select('*, patients(*), prescriptions(*)')
        .eq('doctor_id', user?.id)
        .order('date', { ascending: activeTab === 'Upcoming' || activeTab === 'Today' })
        .order('time', { ascending: true });

      if (activeTab === 'Today') {
        query = query.eq('date', todayString).neq('appointment_status', 'Cancelled').neq('appointment_status', 'Completed');
      } else if (activeTab === 'Upcoming') {
        query = query.gt('date', todayString).neq('appointment_status', 'Cancelled').neq('appointment_status', 'Completed');
      } else if (activeTab === 'Past') {
        // Use a filter to show past dates OR any Completed appointments
        query = query.or(`date.lt.${todayString},appointment_status.eq.Completed`).neq('appointment_status', 'Cancelled');
      } else if (activeTab === 'Cancelled') {
        query = query.eq('appointment_status', 'Cancelled');
      }

      const { data, error } = await query;
      if (error) throw error;
      if (data) {
        setAppointments(data);
        
        // Scroll to highlighted row if exists
        if (highlightDate && highlightTime) {
          setTimeout(() => {
            const targetApt = data.find(a => a.date === highlightDate && a.time === highlightTime);
            if (targetApt && rowRefs.current[targetApt.id]) {
              rowRefs.current[targetApt.id]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
          }, 500);
        }
      }
    } catch (error) {
      console.error('An error occurred during this operation');
    } finally {
      setLoading(false);
    }
  };

  const filteredAppointments = appointments.filter(apt => {
    // Search
    const searchLower = searchQuery.toLowerCase();
    const patientName = `${apt.patients?.first_name || ''} ${apt.patients?.last_name || ''}`.toLowerCase();
    const matchesSearch = apt.appointment_id?.toLowerCase().includes(searchLower) || 
                          apt.patients?.clinic_patient_id?.toLowerCase().includes(searchLower) ||
                          patientName.includes(searchLower);
                          
    // Status
    const matchesPayment = paymentStatusFilter === 'All' || apt.payment_status === paymentStatusFilter;

    return matchesSearch && matchesPayment;
  });

  const resetFilters = () => {
    setSearchQuery('');
    setPaymentStatusFilter('All');
  };

  const handleMarkComplete = async () => {
    if (isSubmittingRef.current) return;
    const apt = completionModalState.apt;
    if (!apt) return;

    // Prevent marking future appointments as completed
    const appointmentDateTime = new Date(`${apt.date}T${apt.time || '00:00:00'}`);
    if (appointmentDateTime > new Date()) {
      alert('Cannot mark this appointment as completed — the scheduled date/time has not occurred yet.');
      return;
    }
    
    if (showFollowUp && (!followUpDate || !followUpTime || !selectedSlotId)) {
      alert("Please select a date and time for the follow-up appointment.");
      return;
    }

    isSubmittingRef.current = true;
    setIsSubmitting(true);
    try {
      // 1. Mark current as completed
      const { error } = await supabase
        .from('appointments')
        .update({ appointment_status: 'Completed' })
        .eq('id', apt.id)
        .eq('doctor_id', user?.id);
        
      if (error) throw error;

      // 2. Schedule follow-up if requested
      if (showFollowUp) {
        const generatedAptId = `APT-${crypto.randomUUID().split('-')[0].toUpperCase()}`;
        
        let fee = 500;
        const { data: settingsData } = await supabase.from('settings').select('value').eq('key', 'ayushvaidya_pricing').single();
        if (settingsData?.value) {
          fee = settingsData.value[followUpType] || settingsData.value['Appointment'] || 500;
        }

        const { error: rpcError } = await supabase.rpc('book_appointment_with_invoice', {
          p_appointment_id: generatedAptId,
          p_patient_id: apt.patient_id,
          p_doctor_id: apt.doctor_id,
          p_date: followUpDate,
          p_time: followUpTime,
          p_consultation_type: followUpType,
          p_location: 'Madurai',
          p_fees: fee,
          p_is_follow_up: true,
          p_parent_appointment_id: apt.id,
          p_slot_id: selectedSlotId
        });

        if (rpcError) {
          if (rpcError.message.includes('Slot is already booked')) {
            alert("This slot was just booked by someone else! Please choose another time.");
            setIsSubmitting(false);
            return;
          }
          throw rpcError;
        }
      }
      
      setCompletionModalState({ isOpen: false, apt: null });
      setShowFollowUp(false);
      setFollowUpDate('');
      setFollowUpTime('');
      setSelectedSlotId('');
      fetchAppointments();
      
    } catch (error) {
      console.error('An error occurred during this operation');
      alert('Failed to mark appointment as completed.');
    } finally {
      setIsSubmitting(false);
      isSubmittingRef.current = false;
    }
  };

  const handleSavePrescription = (prescription: any) => {
    setBuilderState({ isOpen: false, appointment: null });
    setAppointments(prev => prev.map(a => 
      a.id === prescription.appointment_id ? { ...a, prescriptions: [prescription] } : a
    ));
    setPdfState({ isOpen: true, prescription });
  };

  const handleViewPrescription = async (prescription: any) => {
    if (!prescription.doctors) {
      const { data } = await supabase
        .from('prescriptions')
        .select('*, patients(*), doctors(*)')
        .eq('id', prescription.id)
        .eq('doctor_id', user?.id)
        .single();
      if (data) setPdfState({ isOpen: true, prescription: data });
    } else {
      setPdfState({ isOpen: true, prescription });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-gray-900">Doctor Appointments</h1>
      </div>

      <div className="card">
        {/* Tabs */}
        <div className="flex space-x-1 border-b border-gray-200 mb-6 overflow-x-auto">
          {['Today', 'Upcoming', 'Past', 'Cancelled'].map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab as TabType)}
              className={`px-6 py-3 text-sm font-medium whitespace-nowrap transition-colors ${
                activeTab === tab
                  ? 'border-b-2 border-primary text-primary'
                  : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
              }`}
            >
              {tab === 'Today' ? "Today's" : tab}
            </button>
          ))}
        </div>

        {/* Filters */}
        <div className="flex flex-wrap gap-4 items-end mb-6">
          <div className="flex-1 min-w-[200px]">
             <label className="block text-xs font-medium text-gray-500 mb-1">Search by ID or Name</label>
             <div className="relative">
               <input 
                 type="text" 
                 placeholder="Search appointments..." 
                 className="input-field pl-10"
                 value={searchQuery}
                 onChange={(e) => setSearchQuery(e.target.value)}
               />
               <Search size={18} className="absolute left-3 top-2.5 text-gray-400" />
             </div>
          </div>
          
          <div className="w-48">
            <label className="block text-xs font-medium text-gray-500 mb-1">Payment Status</label>
            <select 
              className="input-field"
              value={paymentStatusFilter}
              onChange={(e) => setPaymentStatusFilter(e.target.value)}
            >
              <option value="All">All</option>
              <option value="Paid">Paid</option>
              <option value="Unpaid">Unpaid</option>
              <option value="Free">Free</option>
            </select>
          </div>

          <div className="flex space-x-2">
            <button className="btn-primary flex items-center">
              <CheckCircle2 size={18} className="mr-2" /> Apply
            </button>
            <button 
              onClick={resetFilters}
              className="px-4 py-2 border border-red-200 text-red-600 rounded-lg hover:bg-red-50 transition-colors"
              title="Reset Filters"
            >
              <RotateCcw size={18} />
            </button>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-gray-50 text-gray-600 text-xs uppercase font-semibold">
              <tr>
                <th className="px-4 py-3 rounded-tl-lg">Patient ID</th>
                <th className="px-4 py-3">Patient Name</th>
                <th className="px-4 py-3">Appt ID</th>
                <th className="px-4 py-3">Date & Time</th>
                <th className="px-4 py-3">Consultation Type</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-center rounded-tr-lg">Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="text-center py-12">
                    <div className="inline-block animate-spin rounded-full h-8 w-8 border-4 border-primary border-t-transparent"></div>
                    <p className="mt-2 text-gray-500">Loading appointments...</p>
                  </td>
                </tr>
              ) : filteredAppointments.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-12">
                    <div className="flex flex-col items-center justify-center text-gray-400">
                      <Calendar size={48} className="mb-4 opacity-20" />
                      <p className="text-lg font-medium text-gray-900 mb-1">No appointments found</p>
                      <p className="text-sm">Try adjusting your filters or check a different tab.</p>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredAppointments.map((apt) => {
                  const isHighlighted = highlightDate === apt.date && highlightTime === apt.time;
                  return (
                  <tr 
                    key={apt.id} 
                    ref={el => { rowRefs.current[apt.id] = el; }}
                    className={`border-b transition-colors ${
                      isHighlighted 
                        ? 'bg-yellow-50 border-yellow-200 animate-pulse-slow' 
                        : 'border-gray-100 hover:bg-gray-50'
                    }`}
                  >
                    <td className="px-4 py-3 font-medium text-primary">
                      {apt.patients?.clinic_patient_id}
                    </td>
                    <td className="px-4 py-3 font-bold text-gray-900">
                      {apt.patients?.first_name} {apt.patients?.last_name}
                    </td>
                    <td className="px-4 py-3 text-gray-500">
                      {apt.appointment_id}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-gray-900">
                         {(() => {
                           try {
                             return format(parse(apt.date, 'yyyy-MM-dd', new Date()), 'MMM dd, yyyy');
                           } catch { return apt.date; }
                         })()}
                      </div>
                      <div className="text-xs text-gray-500 mt-0.5 flex items-center">
                        <Clock size={12} className="mr-1" />
                        {(() => {
                           try {
                             return format(parse(apt.time, 'HH:mm:ss', new Date()), 'hh:mm a');
                           } catch { return apt.time; }
                         })()}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-1 rounded text-xs font-medium uppercase tracking-wider ${
                        apt.consultation_type === 'Video Consultation' ? 'bg-blue-100 text-blue-700' :
                        apt.consultation_type === 'Clinic Visit' ? 'bg-purple-100 text-purple-700' :
                        'bg-amber-100 text-amber-700'
                      }`}>
                        {apt.consultation_type}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-col space-y-1">
                        <span className={`inline-flex w-fit px-2 py-0.5 rounded-full text-xs font-medium ${
                          apt.appointment_status === 'Completed' ? 'bg-green-100 text-green-700' :
                          apt.appointment_status === 'Scheduled' ? 'bg-blue-100 text-blue-700' :
                          apt.appointment_status === 'Upcoming' && new Date(`${apt.date}T${apt.time}`) < new Date() ? 'bg-orange-100 text-orange-700' :
                          apt.appointment_status === 'Upcoming' ? 'bg-blue-100 text-blue-700' :
                          'bg-red-100 text-red-700'
                        }`}>
                          {apt.appointment_status === 'Upcoming' && new Date(`${apt.date}T${apt.time}`) < new Date() ? 'Past Due' : apt.appointment_status}
                        </span>
                        <span className={`inline-flex w-fit px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                          apt.payment_status === 'Paid' 
                            ? 'bg-green-100 text-green-700' 
                            : apt.payment_status === 'Free'
                              ? 'bg-blue-100 text-blue-700'
                              : 'bg-red-100 text-red-700'
                        }`}>
                          {apt.payment_status}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-center space-x-2">
                        {apt.appointment_status !== 'Cancelled' && (
                          apt.prescriptions && apt.prescriptions.length > 0 ? (
                            <div className="flex space-x-1">
                              <button 
                                onClick={() => handleViewPrescription(apt.prescriptions[0])}
                                className="p-1.5 text-indigo-600 hover:bg-indigo-50 rounded transition-colors"
                                title="View Prescription"
                              >
                                <FileText size={18} />
                              </button>
                              <button 
                                onClick={() => setBuilderState({ isOpen: true, appointment: apt, existingPrescription: apt.prescriptions[0] })}
                                className="p-1.5 text-orange-600 hover:bg-orange-50 rounded transition-colors"
                                title="Edit Prescription"
                              >
                                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9"></path><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path></svg>
                              </button>
                            </div>
                          ) : (
                            <button 
                              onClick={() => setBuilderState({ isOpen: true, appointment: apt })}
                              className="p-1.5 text-blue-600 hover:bg-blue-50 rounded transition-colors"
                              title="Prepare Prescription"
                            >
                              <Plus size={18} />
                            </button>
                          )
                        )}
                        
                        {(activeTab === 'Today' || activeTab === 'Upcoming') && apt.appointment_status !== 'Completed' && (() => {
                          const aptTime = new Date(`${apt.date}T${apt.time || '00:00:00'}`);
                          const isFuture = aptTime > new Date();
                          return (
                          <button 
                            onClick={() => {
                              if (isFuture) {
                                alert('Cannot mark this appointment as completed — the scheduled date/time has not occurred yet.');
                                return;
                              }
                              setCompletionModalState({ isOpen: true, apt });
                              setFollowUpType(apt.consultation_type);
                            }}
                            disabled={isFuture}
                            className={`p-1.5 rounded transition-colors ${
                              isFuture
                                ? 'text-gray-300 cursor-not-allowed'
                                : 'text-green-600 hover:bg-green-50'
                            }`}
                            title={isFuture ? 'Cannot complete before scheduled time' : 'Mark as Completed'}
                          >
                            <CheckCircle2 size={18} />
                          </button>
                        );})()}
                      </div>
                    </td>
                  </tr>
                );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Completion Confirmation Modal */}
      {completionModalState.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md overflow-hidden transform transition-all flex flex-col max-h-[90vh]">
            <div className="p-6 overflow-y-auto">
              <div className="w-12 h-12 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-4 text-green-600">
                <CheckCircle2 size={24} />
              </div>
              <h3 className="text-xl font-bold text-center text-gray-900 mb-2">Mark as Completed?</h3>
              <p className="text-gray-500 text-center mb-6">
                Are you sure you want to mark this appointment as completed?
              </p>
              
              <div className="mb-6 p-4 bg-blue-50/50 border border-blue-100 rounded-lg">
                <label className="flex items-center space-x-2 cursor-pointer mb-2">
                  <input 
                    type="checkbox" 
                    className="rounded text-primary focus:ring-primary w-4 h-4"
                    checked={showFollowUp}
                    onChange={(e) => setShowFollowUp(e.target.checked)}
                  />
                  <span className="font-medium text-gray-900">Schedule Follow-up Appointment?</span>
                </label>
                
                {showFollowUp && (
                  <div className="mt-4 space-y-4 border-t border-blue-100 pt-4">
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">Type</label>
                      <select 
                        className="input-field bg-white text-sm py-2"
                        value={followUpType}
                        onChange={(e) => setFollowUpType(e.target.value)}
                      >
                        <option>Appointment</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-500 mb-1">Date</label>
                      <input 
                        type="date" 
                        className="input-field py-2 text-sm bg-white"
                        value={followUpDate}
                        onChange={(e) => setFollowUpDate(e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-500 mb-1">Time Slot</label>
                      <select 
                        className="input-field py-2 text-sm bg-white"
                        value={selectedSlotId}
                        onChange={(e) => {
                          const slot = availableSlots.find(s => s.id === e.target.value);
                          if (slot) {
                            setSelectedSlotId(slot.id);
                            setFollowUpTime(slot.start_time);
                          }
                        }}
                        disabled={!followUpDate || fetchingSlots}
                      >
                        {!followUpDate ? (
                          <option value="">Select Date first</option>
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
                )}
              </div>
              
              <div className="flex space-x-3">
                <button 
                  onClick={() => {
                    setCompletionModalState({ isOpen: false, apt: null });
                    setShowFollowUp(false);
                  }}
                  className="flex-1 py-2.5 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 font-medium transition-colors"
                  disabled={isSubmitting}
                >
                  Cancel
                </button>
                <button 
                  onClick={handleMarkComplete}
                  className="flex-1 py-2.5 bg-green-600 text-white rounded-lg hover:bg-green-700 font-medium transition-colors disabled:opacity-50"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? 'Saving...' : showFollowUp ? 'Complete & Book Follow-up' : 'Yes, Complete'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Prescription Modals */}
      {builderState.isOpen && builderState.appointment && (
        <PrescriptionBuilderModal
          appointment={builderState.appointment}
          existingPrescription={builderState.existingPrescription}
          onClose={() => setBuilderState({ isOpen: false, appointment: null })}
          onSave={handleSavePrescription}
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
