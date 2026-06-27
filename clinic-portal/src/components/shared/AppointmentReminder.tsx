import { useState, useEffect } from 'react';
import { supabase } from '../../supabaseClient';
import { useAuthStore } from '../../store/authStore';
import { useNavigate } from 'react-router-dom';
import { Clock, X } from 'lucide-react';
import { format, differenceInMinutes, parse } from 'date-fns';

export default function AppointmentReminder() {
  const { user } = useAuthStore();
  const navigate = useNavigate();
  const [upcomingAppointment, setUpcomingAppointment] = useState<any>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (!user) return;
    
    const checkUpcomingAppointments = async () => {
      const todayStr = format(new Date(), 'yyyy-MM-dd');
      const now = new Date();
      
      try {
        const { data, error } = await supabase
          .from('appointments')
          .select('*, patients(*)')
          .eq('doctor_id', user.id)
          .eq('date', todayStr)
          .eq('appointment_status', 'Upcoming');

        if (error) throw error;

        if (data && data.length > 0) {
          // Find if any appointment is within 1 hour
          const upcoming = data.find(apt => {
            // Ensure time format matches by taking only HH:mm part
            const timePart = apt.time.substring(0, 5);
            const aptTime = parse(`${apt.date} ${timePart}`, 'yyyy-MM-dd HH:mm', new Date());
            
            const diff = differenceInMinutes(aptTime, now);
            // If appointment is in the future and within 60 minutes
            return diff > 0 && diff <= 60;
          });

          if (upcoming) {
            setUpcomingAppointment(upcoming);
          }
        }
      } catch (err) {
        console.error('Error fetching upcoming appointments for reminder', err);
      }
    };

    checkUpcomingAppointments();
    
    // Check every 5 minutes
    const interval = setInterval(checkUpcomingAppointments, 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, [user]);

  if (!upcomingAppointment || dismissed) return null;

  return (
    <div className="fixed bottom-4 right-4 z-50 animate-in slide-in-from-bottom-4 duration-300">
      <div className="bg-white rounded-lg shadow-2xl border-l-4 border-l-blue-500 p-4 max-w-sm relative">
        <button 
          onClick={() => setDismissed(true)}
          className="absolute top-2 right-2 text-gray-400 hover:text-gray-600"
        >
          <X size={16} />
        </button>
        
        <div className="flex items-start gap-3">
          <div className="p-2 bg-blue-50 text-blue-500 rounded-full">
            <Clock size={24} />
          </div>
          <div>
            <h3 className="font-bold text-gray-900">Upcoming Appointment</h3>
            <p className="text-sm text-gray-600 mt-1">
              You have an appointment with <strong>{upcomingAppointment.patients?.first_name ?? 'Patient'} {upcomingAppointment.patients?.last_name ?? ''}</strong> in less than an hour!
            </p>
            <p className="text-sm font-medium text-blue-600 mt-1">
              Time: {(() => {
                try {
                   return format(parse(upcomingAppointment.time.substring(0,5), 'HH:mm', new Date()), 'h:mm a')
                } catch(e) {
                   return upcomingAppointment.time;
                }
              })()}
            </p>
            
            <button
              onClick={() => {
                setDismissed(true);
                navigate('/doctor/appointments');
              }}
              className="mt-3 text-sm bg-blue-500 text-white px-4 py-1.5 rounded-md hover:bg-blue-600 transition-colors"
            >
              Go to Appointments
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
