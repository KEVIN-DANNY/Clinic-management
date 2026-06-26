import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../../supabaseClient';
import { useAuthStore } from '../../store/authStore';
import { Trash2, Calendar, Clock, AlertCircle } from 'lucide-react';
import { format, parse, addMinutes, isAfter } from 'date-fns';

export default function ManageSlots() {
  const { user } = useAuthStore();
  const navigate = useNavigate();
  const [selectedDate, setSelectedDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [consultationType, setConsultationType] = useState('Appointment');
  const [slots, setSlots] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);

  // Slot Generation State
  const [startTime, setStartTime] = useState('10:00');
  const [endTime, setEndTime] = useState('13:00');
  const [interval, setInterval] = useState('30');
  const [error, setError] = useState('');

  useEffect(() => {
    if (user?.id) fetchSlots();
  }, [selectedDate, user?.id]);

  const fetchSlots = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('doctor_slots')
        .select('*')
        .eq('doctor_id', user?.id)
        .eq('date', selectedDate)
        .order('start_time', { ascending: true });
        
      if (error) throw error;
      setSlots(data || []);
    } catch (err) {
      console.error('Error fetching slots:', err);
    } finally {
      setLoading(false);
    }
  };

  const formatToDisplayTime = (dbTimeStr: string) => {
    // "10:00:00" -> "10:00 AM"
    try {
      return format(parse(dbTimeStr, 'HH:mm:ss', new Date()), 'hh:mm a');
    } catch {
      return dbTimeStr;
    }
  };

  const handleGenerateSlots = async () => {
    setError('');
    
    if (!startTime || !endTime || !interval) {
      setError('Please provide start time, end time, and interval.');
      return;
    }

    try {
      setIsGenerating(true);
      
      const start = parse(startTime, 'HH:mm', new Date());
      const end = parse(endTime, 'HH:mm', new Date());
      const intervalMins = parseInt(interval);
      
      if (!isAfter(end, start)) {
        setError('End time must be after start time.');
        setIsGenerating(false);
        return;
      }

      const generatedSlots = [];
      let current = start;

      while (isAfter(end, current) || current.getTime() === end.getTime()) {
        const next = addMinutes(current, intervalMins);
        if (isAfter(next, end)) break;

        const slotStartTime = format(current, 'HH:mm:ss');
        const slotEndTime = format(next, 'HH:mm:ss');
        
        // Check if slot already exists in state
        const exists = slots.some(s => 
          s.start_time === slotStartTime && 
          s.consultation_type === consultationType
        );

        if (!exists) {
          generatedSlots.push({
            doctor_id: user?.id,
            date: selectedDate,
            start_time: slotStartTime,
            end_time: slotEndTime,
            duration_minutes: intervalMins,
            consultation_type: consultationType,
            is_available: true,
            is_booked: false
          });
        }
        current = next;
      }

      if (generatedSlots.length === 0) {
        setError('No new slots could be generated. They might already exist or time range is too short.');
        setIsGenerating(false);
        return;
      }

      const { error: insertError } = await supabase
        .from('doctor_slots')
        .insert(generatedSlots);

      if (insertError) throw insertError;
      
      await fetchSlots();
      
    } catch (err: any) {
      console.error('Error generating slots:', err);
      setError(err.message || 'Failed to generate slots.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDeleteSlot = async (id: string) => {
    try {
      const { error } = await supabase
        .from('doctor_slots')
        .delete()
        .eq('id', id);
        
      if (error) throw error;
      setSlots(slots.filter(s => s.id !== id));
    } catch (err) {
      console.error('Error deleting slot:', err);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-gray-900">Manage Availability Slots</h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Generator Panel */}
        <div className="card lg:col-span-1 h-fit">
          <h2 className="text-lg font-bold text-gray-900 mb-4 border-b pb-2">Generate Slots</h2>
          
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Select Date</label>
              <div className="relative">
                <input 
                  type="date" 
                  className="input-field pl-10 bg-gray-50"
                  value={selectedDate}
                  min={format(new Date(), 'yyyy-MM-dd')}
                  onChange={(e) => setSelectedDate(e.target.value)}
                />
                <Calendar size={16} className="absolute left-3 top-3 text-gray-400" />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Appointment Type</label>
              <select 
                className="input-field bg-gray-50"
                value={consultationType}
                onChange={(e) => setConsultationType(e.target.value)}
              >
                <option>Appointment</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Start Time</label>
                <input 
                  type="time" 
                  className="input-field bg-gray-50"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">End Time</label>
                <input 
                  type="time" 
                  className="input-field bg-gray-50"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Slot Duration (Mins)</label>
              <select 
                className="input-field bg-gray-50"
                value={interval}
                onChange={(e) => setInterval(e.target.value)}
              >
                <option value="15">15 Minutes</option>
                <option value="20">20 Minutes</option>
                <option value="30">30 Minutes</option>
                <option value="45">45 Minutes</option>
                <option value="60">60 Minutes</option>
              </select>
            </div>

            {error && (
              <div className="p-3 bg-red-50 text-red-600 text-sm rounded-lg flex items-start">
                <AlertCircle size={16} className="mr-2 mt-0.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <button 
              onClick={handleGenerateSlots}
              disabled={isGenerating}
              className="w-full btn-primary mt-2 disabled:opacity-70 disabled:cursor-not-allowed"
            >
              {isGenerating ? 'Generating...' : 'Generate Slots'}
            </button>
          </div>
        </div>

        {/* Existing Slots Viewer */}
        <div className="card lg:col-span-2">
          <div className="flex justify-between items-center mb-4 border-b pb-2">
            <h2 className="text-lg font-bold text-gray-900">Slots for {format(parse(selectedDate, 'yyyy-MM-dd', new Date()), 'MMMM do, yyyy')}</h2>
            <span className="bg-blue-100 text-blue-700 text-xs px-2 py-1 rounded-full font-medium">
              {slots.length} Slots
            </span>
          </div>

          {loading ? (
            <div className="flex justify-center items-center h-48">
              <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-primary"></div>
            </div>
          ) : slots.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-48 text-gray-400">
              <Clock size={40} className="mb-3 opacity-20" />
              <p>No slots generated for this date yet.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3 overflow-y-auto max-h-[500px] p-1">
              {slots.map(slot => (
                <div 
                  key={slot.id} 
                  onClick={() => {
                    if (slot.is_booked) {
                      navigate('/doctor/appointments', { state: { highlightDate: slot.date, highlightTime: slot.start_time } });
                    }
                  }}
                  className={`border rounded-lg p-3 flex justify-between items-center transition-all ${
                    slot.is_booked 
                      ? 'bg-red-50 border-red-100 cursor-pointer hover:shadow-md' 
                      : 'bg-white border-gray-200 hover:border-primary hover:shadow-sm'
                  }`}
                >
                  <div>
                    <p className="font-bold text-gray-900">{formatToDisplayTime(slot.start_time)}</p>
                    <div className="flex items-center space-x-2 mt-1">
                      <span className={`text-[10px] uppercase font-bold px-1.5 py-0.5 rounded ${
                        slot.consultation_type === 'Clinic Visit' ? 'bg-purple-100 text-purple-700' :
                        slot.consultation_type === 'Video Consultation' ? 'bg-blue-100 text-blue-700' :
                        'bg-amber-100 text-amber-700'
                      }`}>
                        {slot.consultation_type}
                      </span>
                      {slot.is_booked && (
                        <span className="text-[10px] uppercase font-bold px-1.5 py-0.5 rounded bg-red-100 text-red-700">
                          Booked
                        </span>
                      )}
                    </div>
                  </div>
                  
                  {!slot.is_booked && (
                    <button 
                      onClick={() => handleDeleteSlot(slot.id)}
                      className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-md transition-colors"
                      title="Delete Slot"
                    >
                      <Trash2 size={16} />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
