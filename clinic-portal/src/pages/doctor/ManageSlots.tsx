import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../../supabaseClient';
import { useAuthStore } from '../../store/authStore';
import { Trash2, Calendar, Clock, AlertCircle, CheckCircle2 } from 'lucide-react';
import { format, parse, addMinutes, isAfter, getDaysInMonth, addDays, startOfDay, isBefore } from 'date-fns';

export default function ManageSlots() {
  const { user } = useAuthStore();
  const navigate = useNavigate();
  
  const [selectedMonth, setSelectedMonth] = useState(format(new Date(), 'yyyy-MM'));
  const [availableDays, setAvailableDays] = useState<string[]>([]);
  
  // For viewing existing slots
  const [viewDate, setViewDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  
  const [consultationType, setConsultationType] = useState('Appointment');
  const [slots, setSlots] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const isGeneratingRef = useRef(false);

  // Slot Generation State
  const [startTime, setStartTime] = useState('10:00');
  const [endTime, setEndTime] = useState('13:00');
  const [interval, setInterval] = useState('30');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Update available days when month changes
  useEffect(() => {
    try {
      const start = parse(selectedMonth, 'yyyy-MM', new Date());
      const daysCount = getDaysInMonth(start);
      const daysArray = [];
      const today = startOfDay(new Date());
      
      for (let i = 0; i < daysCount; i++) {
        const d = addDays(start, i);
        // Only allow selecting dates from today onwards
        if (!isBefore(d, today)) {
          daysArray.push(format(d, 'yyyy-MM-dd'));
        }
      }
      setAvailableDays(daysArray);
    } catch {
      setAvailableDays([]);
    }
  }, [selectedMonth]);

  useEffect(() => {
    if (user?.id) fetchSlotsForViewDate();
  }, [viewDate, user?.id]);

  const fetchSlotsForViewDate = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('doctor_slots')
        .select('*')
        .eq('doctor_id', user?.id)
        .eq('date', viewDate)
        .order('start_time', { ascending: true });
        
      if (error) throw error;
      
      let fetchedSlots = data || [];
      
      // Auto-reconcile ghost slots (slots marked booked but no active appointment exists)
      if (fetchedSlots.length > 0) {
        const bookedSlots = fetchedSlots.filter(s => s.is_booked);
        if (bookedSlots.length > 0) {
          const { data: activeAppointments } = await supabase
            .from('appointments')
            .select('time, appointment_status')
            .eq('doctor_id', user?.id)
            .eq('date', viewDate)
            .neq('appointment_status', 'Cancelled');
            
          const activeTimes = activeAppointments?.map(a => a.time) || [];
          
          let needsStateUpdate = false;
          const slotsToUpdate: string[] = [];
          for (const slot of bookedSlots) {
             // If slot is marked as booked but there is no active appointment at that time
             if (!activeTimes.includes(slot.start_time)) {
                slot.is_booked = false;
                needsStateUpdate = true;
                slotsToUpdate.push(slot.id);
             }
          }
          
          if (slotsToUpdate.length > 0) {
            await supabase.from('doctor_slots')
              .update({ is_booked: false })
              .in('id', slotsToUpdate)
              .eq('doctor_id', user?.id);
          }
          
          if (needsStateUpdate) {
            fetchedSlots = [...fetchedSlots]; // trigger re-render
          }
        }
      }

      setSlots(fetchedSlots);
    } catch (err) {
      console.error('An error occurred during this operation');
    } finally {
      setLoading(false);
    }
  };

  const formatToDisplayTime = (dbTimeStr: string) => {
    try {
      return format(parse(dbTimeStr, 'HH:mm:ss', new Date()), 'hh:mm a');
    } catch {
      return dbTimeStr;
    }
  };

  const toggleDaySelection = (day: string) => {
    setAvailableDays(prev => 
      prev.includes(day) 
        ? prev.filter(d => d !== day) 
        : [...prev, day].sort()
    );
  };

  const selectAllDays = () => {
    try {
      const start = parse(selectedMonth, 'yyyy-MM', new Date());
      const daysCount = getDaysInMonth(start);
      const daysArray = [];
      const today = startOfDay(new Date());
      
      for (let i = 0; i < daysCount; i++) {
        const d = addDays(start, i);
        if (!isBefore(d, today)) {
          daysArray.push(format(d, 'yyyy-MM-dd'));
        }
      }
      setAvailableDays(daysArray);
    } catch {}
  };

  const deselectAllDays = () => {
    setAvailableDays([]);
  };

  const handleGenerateSlots = async () => {
    if (isGeneratingRef.current) return;
    setError('');
    setSuccess('');
    
    if (!startTime || !endTime || !interval) {
      setError('Please provide start time, end time, and interval.');
      return;
    }

    if (availableDays.length === 0) {
      setError('Please select at least one day to generate slots.');
      return;
    }

    try {
      isGeneratingRef.current = true;
      setIsGenerating(true);
      
      const start = parse(startTime, 'HH:mm', new Date());
      const end = parse(endTime, 'HH:mm', new Date());
      const intervalMins = parseInt(interval);
      
      if (!isAfter(end, start)) {
        setError('End time must be after start time.');
        setIsGenerating(false);
        return;
      }

      // Fetch existing slots for all selected days to prevent duplicates
      const { data: existingSlots } = await supabase
        .from('doctor_slots')
        .select('date, start_time, consultation_type')
        .eq('doctor_id', user?.id)
        .in('date', availableDays);

      const generatedSlots = [];

      // Generate for each selected day
      for (const day of availableDays) {
        let current = start;
        while (isAfter(end, current) || current.getTime() === end.getTime()) {
          const next = addMinutes(current, intervalMins);
          if (isAfter(next, end)) break;

          const slotStartTime = format(current, 'HH:mm:ss');
          const slotEndTime = format(next, 'HH:mm:ss');
          
          // Check if slot already exists in DB for this day
          const exists = existingSlots?.some(s => 
            s.date === day &&
            s.start_time === slotStartTime && 
            s.consultation_type === consultationType
          );

          if (!exists) {
            generatedSlots.push({
              doctor_id: user?.id,
              date: day,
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
      
      setSuccess(`Successfully generated ${generatedSlots.length} slots across ${availableDays.length} days!`);
      
      // If the currently viewed date was included, refresh its view
      if (availableDays.includes(viewDate)) {
        await fetchSlotsForViewDate();
      }
      
    } catch (err: any) {
      console.error('An error occurred during this operation');
      setError(err.message || 'Failed to generate slots.');
    } finally {
      isGeneratingRef.current = false;
      setIsGenerating(false);
    }
  };

  const handleDeleteSlot = async (id: string) => {
    try {
      const { error } = await supabase
        .from('doctor_slots')
        .delete()
        .eq('id', id)
        .eq('doctor_id', user?.id)
        .eq('is_booked', false);
        
      if (error) throw error;
      setSlots(prev => prev.filter(s => s.id !== id));
    } catch (err) {
      console.error('An error occurred during this operation');
    }
  };

  const monthDaysArray = (() => {
    try {
      const start = parse(selectedMonth, 'yyyy-MM', new Date());
      const daysCount = getDaysInMonth(start);
      const daysArray = [];
      const today = startOfDay(new Date());
      
      for (let i = 0; i < daysCount; i++) {
        const d = addDays(start, i);
        daysArray.push({
          dateStr: format(d, 'yyyy-MM-dd'),
          display: format(d, 'd'),
          dayName: format(d, 'EEE'),
          isPast: isBefore(d, today)
        });
      }
      return daysArray;
    } catch {
      return [];
    }
  })();

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-gray-900">Manage Availability Slots</h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Bulk Generator Panel */}
        <div className="card h-fit">
          <h2 className="text-lg font-bold text-gray-900 mb-4 border-b pb-2">Bulk Generate Slots</h2>
          
          <div className="space-y-5">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Select Month</label>
              <div className="relative">
                <input 
                  type="month" 
                  className="input-field pl-10 bg-gray-50"
                  value={selectedMonth}
                  min={format(new Date(), 'yyyy-MM')}
                  onChange={(e) => setSelectedMonth(e.target.value)}
                />
                <Calendar size={16} className="absolute left-3 top-3 text-gray-400" />
              </div>
            </div>

            {/* Days Grid */}
            <div>
              <div className="flex justify-between items-center mb-2">
                <label className="block text-sm font-medium text-gray-700">Select Available Days</label>
                <div className="flex space-x-3 text-xs">
                  <button onClick={selectAllDays} className="text-primary hover:underline">Select All</button>
                  <button onClick={deselectAllDays} className="text-gray-500 hover:underline">Clear</button>
                </div>
              </div>
              <div className="grid grid-cols-7 gap-2 bg-gray-50 p-3 rounded-lg border border-gray-100 max-h-[220px] overflow-y-auto">
                {monthDaysArray.map((day, idx) => {
                  const isSelected = availableDays.includes(day.dateStr);
                  return (
                    <button
                      key={idx}
                      disabled={day.isPast}
                      onClick={() => toggleDaySelection(day.dateStr)}
                      className={`flex flex-col items-center justify-center p-2 rounded border transition-all ${
                        day.isPast 
                          ? 'opacity-40 cursor-not-allowed bg-gray-100 border-gray-200' 
                          : isSelected
                            ? 'bg-primary text-white border-primary shadow-sm'
                            : 'bg-white text-gray-700 border-gray-200 hover:border-primary'
                      }`}
                      title={day.isPast ? 'Past Date' : day.dateStr}
                    >
                      <span className="text-[10px] uppercase font-bold opacity-80">{day.dayName}</span>
                      <span className="text-sm font-semibold">{day.display}</span>
                    </button>
                  );
                })}
              </div>
              <p className="text-xs text-gray-500 mt-2 text-right">{availableDays.length} days selected</p>
            </div>

            <div className="grid grid-cols-2 gap-4">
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

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Slot Duration</label>
                <select 
                  className="input-field bg-gray-50"
                  value={interval}
                  onChange={(e) => setInterval(e.target.value)}
                >
                  <option value="15">15 Mins</option>
                  <option value="20">20 Mins</option>
                  <option value="30">30 Mins</option>
                  <option value="45">45 Mins</option>
                  <option value="60">60 Mins</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Consultation Type</label>
                <select 
                  className="input-field bg-gray-50"
                  value={consultationType}
                  onChange={(e) => setConsultationType(e.target.value)}
                >
                  <option>Appointment</option>
                  <option>Clinic Visit</option>
                  <option>Video Consultation</option>
                </select>
              </div>
            </div>

            {error && (
              <div className="p-3 bg-red-50 text-red-600 text-sm rounded-lg flex items-start">
                <AlertCircle size={16} className="mr-2 mt-0.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}
            
            {success && (
              <div className="p-3 bg-green-50 text-green-700 text-sm rounded-lg flex items-start border border-green-100">
                <CheckCircle2 size={16} className="mr-2 mt-0.5 shrink-0" />
                <span>{success}</span>
              </div>
            )}

            <button 
              onClick={handleGenerateSlots}
              disabled={isGenerating || availableDays.length === 0}
              className="w-full btn-primary py-3 mt-2 disabled:opacity-70 disabled:cursor-not-allowed text-base font-semibold"
            >
              {isGenerating ? 'Generating...' : `Generate for ${availableDays.length} Days`}
            </button>
          </div>
        </div>

        {/* Existing Slots Viewer */}
        <div className="card h-fit flex flex-col max-h-full">
          <div className="flex flex-col mb-4 border-b pb-4 gap-3">
            <h2 className="text-lg font-bold text-gray-900">View Generated Slots</h2>
            <div className="relative">
              <input 
                type="date" 
                className="input-field pl-10 bg-gray-50"
                value={viewDate}
                onChange={(e) => setViewDate(e.target.value)}
              />
              <Calendar size={16} className="absolute left-3 top-3 text-gray-400" />
            </div>
            <div className="flex justify-between items-center text-sm">
              <span className="text-gray-500">Showing slots for: <span className="font-semibold text-gray-900">{format(parse(viewDate, 'yyyy-MM-dd', new Date()), 'MMM do, yyyy')}</span></span>
              <span className="bg-blue-100 text-blue-700 text-xs px-2 py-1 rounded-full font-bold">
                {slots.length} Slots
              </span>
            </div>
          </div>

          {loading ? (
            <div className="flex justify-center items-center h-48">
              <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-primary"></div>
            </div>
          ) : slots.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-48 text-gray-400">
              <Clock size={40} className="mb-3 opacity-20" />
              <p>No slots generated for {format(parse(viewDate, 'yyyy-MM-dd', new Date()), 'MMM d')}.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 overflow-y-auto max-h-[500px] p-1">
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
                      onClick={(e) => { e.stopPropagation(); handleDeleteSlot(slot.id); }}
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
