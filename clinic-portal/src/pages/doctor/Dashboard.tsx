import { useState, useEffect } from 'react';
import { supabase } from '../../supabaseClient';
import { useAuthStore } from '../../store/authStore';
import { Calendar, ArrowRight, XSquare, Users, Eye } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { Link } from 'react-router-dom';

const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#8b5cf6', '#ef4444'];

export default function Dashboard() {
  const { user } = useAuthStore();
  const [loading, setLoading] = useState(true);
  
  // KPIs
  const [todayAppts, setTodayAppts] = useState(0);
  const [upcomingAppts, setUpcomingAppts] = useState(0);
  const [cancelledAppts, setCancelledAppts] = useState(0);
  const [myPatients, setMyPatients] = useState(0);

  // Chart Data
  const [monthlyData, setMonthlyData] = useState<any[]>([]);
  const [ageData, setAgeData] = useState<any[]>([]);
  const [genderData, setGenderData] = useState({ male: 0, female: 0 });

  // Lists
  const [todayAppointmentsList, setTodayAppointmentsList] = useState<any[]>([]);
  const [newPatientsList, setNewPatientsList] = useState<any[]>([]);

  useEffect(() => {
    if (user?.id) fetchDashboardData();
  }, [user?.id]);

  const fetchDashboardData = async () => {
    setLoading(true);
    try {
      // Get today's local date
      const now = new Date();
      const today = new Date(now.getTime() - (now.getTimezoneOffset() * 60000)).toISOString().split('T')[0];

      // 1. Fetch Appointments for this doctor
      const { data: appointments, error: aptError } = await supabase
        .from('appointments')
        .select('*, patients(*)')
        .eq('doctor_id', user?.id);

      if (aptError) throw aptError;

      if (appointments) {
        let todayCount = 0;
        let upcomingCount = 0;
        let cancelledCount = 0;
        
        const todayList: any[] = [];
        const monthlyCounts = new Array(12).fill(0);
        const currentYear = now.getFullYear();

        // Use a Set to track unique patients
        const patientIds = new Set();

        appointments.forEach(apt => {
          if (apt.patient_id) patientIds.add(apt.patient_id);

          if (apt.appointment_status === 'Cancelled') {
            cancelledCount++;
          } else {
            if (apt.date === today) {
              todayCount++;
              todayList.push(apt);
            }
            if (apt.date > today) upcomingCount++;
          }

          // Bar chart data (Current year, non-cancelled)
          if (apt.appointment_status !== 'Cancelled' && apt.date) {
            const dateObj = new Date(apt.date);
            if (dateObj.getFullYear() === currentYear) {
              monthlyCounts[dateObj.getMonth()]++;
            }
          }
        });

        setTodayAppts(todayCount);
        setUpcomingAppts(upcomingCount);
        setCancelledAppts(cancelledCount);
        
        // Sort today's appointments by time
        setTodayAppointmentsList(todayList.sort((a, b) => a.time.localeCompare(b.time)).slice(0, 5));

        const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        setMonthlyData(monthlyCounts.map((val, idx) => ({ name: monthNames[idx], appointments: val })));

        // 2. Fetch Unique Patients Data
        const uniquePatientIds = Array.from(patientIds);
        setMyPatients(uniquePatientIds.length);

        if (uniquePatientIds.length > 0) {
          const { data: patients, error: patError } = await supabase
            .from('patients')
            .select('*')
            .in('id', uniquePatientIds);

          if (!patError && patients) {
            let mCount = 0;
            let fCount = 0;
            const ageGroups = { '0-20': 0, '21-40': 0, '41-60': 0, '61-80': 0, '80+': 0 };

            patients.forEach(pat => {
              if (pat.gender === 'Male') mCount++;
              if (pat.gender === 'Female') fCount++;
              
              const age = pat.age || 0;
              if (age <= 20) ageGroups['0-20']++;
              else if (age <= 40) ageGroups['21-40']++;
              else if (age <= 60) ageGroups['41-60']++;
              else if (age <= 80) ageGroups['61-80']++;
              else ageGroups['80+']++;
            });

            const totalGender = mCount + fCount || 1;
            setGenderData({ 
              male: Math.round((mCount / totalGender) * 100), 
              female: Math.round((fCount / totalGender) * 100) 
            });

            setAgeData(Object.entries(ageGroups).map(([name, value]) => ({ name, value })));

            // New patients (sort by created_at desc)
            setNewPatientsList(patients.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()).slice(0, 5));
          }
        }
      }
    } catch (error) {
      console.error('An error occurred during this operation');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <div className="flex justify-center items-center h-[80vh]"><div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary"></div></div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-gray-900">Doctor Dashboard</h1>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="card">
          <div className="flex justify-between items-center mb-4">
            <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center text-blue-500">
              <Calendar size={20} />
            </div>
          </div>
          <h3 className="text-3xl font-bold text-gray-900">{todayAppts}</h3>
          <p className="text-sm font-medium text-gray-500 mt-1">Today Appointments</p>
        </div>

        <div className="card">
          <div className="flex justify-between items-center mb-4">
            <div className="w-10 h-10 rounded-full bg-green-100 flex items-center justify-center text-green-500">
              <ArrowRight size={20} />
            </div>
          </div>
          <h3 className="text-3xl font-bold text-gray-900">{upcomingAppts}</h3>
          <p className="text-sm font-medium text-gray-500 mt-1">Upcoming Appointments</p>
        </div>

        <div className="card">
          <div className="flex justify-between items-center mb-4">
            <div className="w-10 h-10 rounded-full bg-red-100 flex items-center justify-center text-red-500">
              <XSquare size={20} />
            </div>
          </div>
          <h3 className="text-3xl font-bold text-gray-900">{cancelledAppts}</h3>
          <p className="text-sm font-medium text-gray-500 mt-1">Cancelled Appointments</p>
        </div>

        <div className="card">
          <div className="flex justify-between items-center mb-4">
            <div className="w-10 h-10 rounded-full bg-purple-100 flex items-center justify-center text-purple-500">
              <Users size={20} />
            </div>
          </div>
          <h3 className="text-3xl font-bold text-gray-900">{myPatients}</h3>
          <p className="text-sm font-medium text-gray-500 mt-1">My Patients</p>
        </div>
      </div>

      {/* Overview Section */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        <div className="card lg:col-span-3">
          <div className="flex justify-between items-center mb-6">
            <h3 className="text-lg font-bold text-gray-900">Appointments (Current Year)</h3>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fill: '#64748b', fontSize: 12}} dy={10} />
                <YAxis axisLine={false} tickLine={false} tick={{fill: '#64748b', fontSize: 12}} />
                <RechartsTooltip cursor={{fill: '#f1f5f9'}} contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} />
                <Bar dataKey="appointments" fill="#3b82f6" radius={[4, 4, 0, 0]} maxBarSize={40} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card lg:col-span-2 flex flex-col">
          <div className="flex justify-between items-center mb-6">
            <h3 className="text-lg font-bold text-gray-900">Today Appointments</h3>
            <Link to="/doctor/appointments" className="text-sm text-primary font-medium hover:underline">View All</Link>
          </div>
          <div className="flex-1 overflow-y-auto pr-2 space-y-3">
            {todayAppointmentsList.length === 0 ? (
              <p className="text-gray-500 text-sm italic text-center mt-10">No appointments today.</p>
            ) : (
              todayAppointmentsList.map(apt => (
                <div key={apt.id} className="flex items-center justify-between p-3 border border-gray-100 rounded-lg hover:bg-gray-50 transition-colors">
                  <div className="flex items-center space-x-3">
                    <div className="w-10 h-10 rounded-full bg-gray-200 flex items-center justify-center text-gray-600 font-bold">
                      {apt.patients?.first_name?.charAt(0) || 'U'}
                    </div>
                    <div>
                      <p className="text-sm font-bold text-gray-900">{apt.patients?.first_name} {apt.patients?.last_name}</p>
                      <div className="flex items-center text-xs text-gray-500 space-x-2 mt-0.5">
                        <span className="text-primary font-medium">{apt.patients?.clinic_patient_id}</span>
                        <span>•</span>
                        <span>{(() => {
                            try {
                              const date = new Date(`2000-01-01T${apt.time}`);
                              return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                            } catch {
                              return apt.time;
                            }
                          })()}</span>
                      </div>
                    </div>
                  </div>
                  <Link to="/doctor/appointments" className="p-2 text-gray-400 hover:text-primary transition-colors">
                    <Eye size={18} />
                  </Link>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Bottom Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="card">
          <h3 className="text-lg font-bold text-gray-900 mb-6">Patients by Age Group</h3>
          <div className="h-48 w-full relative">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={ageData}
                  cx="50%"
                  cy="50%"
                  innerRadius={50}
                  outerRadius={70}
                  paddingAngle={2}
                  dataKey="value"
                >
                  {ageData.map((_entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <RechartsTooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {ageData.map((item, index) => (
              <div key={item.name} className="flex items-center text-xs text-gray-600">
                <span className="w-2 h-2 rounded-full mr-1" style={{ backgroundColor: COLORS[index % COLORS.length] }}></span>
                {item.name} ({item.value})
              </div>
            ))}
          </div>
        </div>

        <div className="card">
          <h3 className="text-lg font-bold text-gray-900 mb-6">Patients by Gender</h3>
          <div className="space-y-6 mt-8">
            <div>
              <div className="flex justify-between text-sm mb-2">
                <span className="font-medium text-gray-700">Male</span>
                <span className="font-bold text-gray-900">{genderData.male}%</span>
              </div>
              <div className="w-full bg-gray-100 rounded-full h-2.5">
                <div className="bg-blue-500 h-2.5 rounded-full" style={{ width: `${genderData.male}%` }}></div>
              </div>
            </div>
            <div>
              <div className="flex justify-between text-sm mb-2">
                <span className="font-medium text-gray-700">Female</span>
                <span className="font-bold text-gray-900">{genderData.female}%</span>
              </div>
              <div className="w-full bg-gray-100 rounded-full h-2.5">
                <div className="bg-pink-500 h-2.5 rounded-full" style={{ width: `${genderData.female}%` }}></div>
              </div>
            </div>
          </div>
        </div>

        <div className="card flex flex-col">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-lg font-bold text-gray-900">New Patients</h3>
            <Link to="/doctor/patients" className="text-sm text-primary font-medium hover:underline">View All</Link>
          </div>
          <div className="flex-1 overflow-y-auto space-y-3">
            {newPatientsList.length === 0 ? (
              <p className="text-gray-500 text-sm italic text-center mt-6">No patients assigned yet.</p>
            ) : (
              newPatientsList.map(pat => (
                <div key={pat.id} className="flex items-center space-x-3 p-2 border-b border-gray-50 last:border-0">
                  <div className="w-8 h-8 rounded-full bg-gray-200 flex items-center justify-center text-gray-600 font-bold text-xs">
                    {pat.first_name.charAt(0)}
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-bold text-gray-900">{pat.first_name} {pat.last_name}</p>
                    <p className="text-xs text-gray-500">{pat.gender || 'Unknown'}</p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
