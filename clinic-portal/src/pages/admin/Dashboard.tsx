import { useEffect, useState } from 'react';
import { supabase } from '../../supabaseClient';
import { 
  Users, 
  Calendar as CalendarIcon, 
  Stethoscope, 
  FileText,
  TrendingUp
} from 'lucide-react';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip as RechartsTooltip, 
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend
} from 'recharts';
import { format, subDays } from 'date-fns';

interface DashboardStats {
  totalPatients: number;
  totalAppointments: number;
  totalDoctors: number;
  unpaidAmount: number;
}

export default function Dashboard() {
  const [stats, setStats] = useState<DashboardStats>({
    totalPatients: 0,
    totalAppointments: 0,
    totalDoctors: 0,
    unpaidAmount: 0,
  });
  
  const [filter, setFilter] = useState('30'); // days
  const [appointmentData, setAppointmentData] = useState<any[]>([]);
  const [doctorData, setDoctorData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchDashboardData();
  }, [filter]);

  const fetchDashboardData = async () => {
    setLoading(true);
    try {
      // Fetch total patients
      const { count: patientCount } = await supabase
        .from('patients')
        .select('*', { count: 'exact', head: true });

      // Fetch total doctors
      const { count: doctorCount } = await supabase
        .from('doctors')
        .select('*', { count: 'exact', head: true });

      // Fetch total appointments (excluding cancelled)
      const { count: appointmentCount } = await supabase
        .from('appointments')
        .select('*', { count: 'exact', head: true })
        .neq('appointment_status', 'Cancelled');

      // Fetch unpaid invoices
      const { data: unpaidInvoices } = await supabase
        .from('invoices')
        .select('total, paid_amount, appointments!inner(appointment_status)')
        .eq('payment_status', 'Unpaid')
        .neq('appointments.appointment_status', 'Cancelled');
      
      const unpaidAmount = unpaidInvoices?.reduce((sum, inv) => sum + (Number(inv.total) - Number(inv.paid_amount)), 0) || 0;

      setStats({
        totalPatients: patientCount || 0,
        totalAppointments: appointmentCount || 0,
        totalDoctors: doctorCount || 0,
        unpaidAmount: unpaidAmount,
      });

      // Calculate date filter
      let days = 30;
      if (filter === '7') days = 7;
      if (filter === '365') days = 365;
      
      const cutoffDate = subDays(new Date(), days);

      // Fetch appointments for charts
      const { data: appointments } = await supabase
        .from('appointments')
        .select('date, doctor_id, doctors(first_name, last_name)')
        .gte('date', cutoffDate.toISOString().split('T')[0])
        .neq('appointment_status', 'Cancelled');

      if (appointments) {
        // Process data for Bar Chart (Appointments by Date)
        const dateMap: Record<string, number> = {};
        
        // Initialize dates
        for (let i = days - 1; i >= 0; i--) {
          const d = format(subDays(new Date(), i), 'MMM dd');
          dateMap[d] = 0;
        }

        const docMap: Record<string, number> = {};

        appointments.forEach(app => {
          const formattedDate = format(new Date(app.date), 'MMM dd');
          if (dateMap[formattedDate] !== undefined) {
            dateMap[formattedDate]++;
          }

          // Process data for Donut Chart (Appointments by Doctor)
          if (app.doctors) {
            const doc: any = Array.isArray(app.doctors) ? app.doctors[0] : app.doctors;
            const docName = `Dr. ${doc.first_name} ${doc.last_name}`;
            docMap[docName] = (docMap[docName] || 0) + 1;
          }
        });

        const barData = Object.keys(dateMap).map(date => ({
          name: date,
          Appointments: dateMap[date],
        }));

        const pieData = Object.keys(docMap).map(name => ({
          name,
          value: docMap[name],
        }));

        setAppointmentData(barData);
        setDoctorData(pieData);
      }
    } catch (error) {
      console.error('An error occurred during this operation');
    } finally {
      setLoading(false);
    }
  };

  const COLORS = ['#1a56db', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#06b6d4'];

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center mb-2">
        <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard 
          title="Total Patients" 
          value={loading ? '...' : stats.totalPatients} 
          icon={<Users className="w-6 h-6 text-primary" />} 
          color="border-blue-200 bg-blue-50/50"
        />
        <StatCard 
          title="Total Appointments" 
          value={loading ? '...' : stats.totalAppointments} 
          icon={<CalendarIcon className="w-6 h-6 text-primary" />} 
          color="border-blue-200 bg-blue-50/50"
        />
        <StatCard 
          title="Total Doctors" 
          value={loading ? '...' : stats.totalDoctors} 
          icon={<Stethoscope className="w-6 h-6 text-primary" />} 
          color="border-blue-200 bg-blue-50/50"
        />
        <StatCard 
          title="Unpaid Invoices" 
          value={loading ? '...' : `₹${stats.unpaidAmount.toFixed(2)}`} 
          icon={<FileText className="w-6 h-6 text-primary" />} 
          color="border-blue-200 bg-blue-50/50"
        />
      </div>

      {/* Charts Row */}
      <div className="flex justify-end mb-4 mt-6">
        <select 
          className="input-field max-w-xs text-sm"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          <option value="7">Last 7 Days</option>
          <option value="30">Last 30 Days</option>
          <option value="365">Last 12 Months</option>
        </select>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Bar Chart - 60% */}
        <div className="card lg:col-span-3">
          <h2 className="text-lg font-semibold text-gray-800 mb-6 flex items-center">
            <TrendingUp className="w-5 h-5 mr-2 text-primary" />
            Appointments
          </h2>
          <div className="h-80">
            {loading ? (
              <div className="h-full flex items-center justify-center text-gray-400">Loading chart data...</div>
            ) : appointmentData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={appointmentData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" />
                  <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#6b7280' }} dy={10} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#6b7280' }} />
                  <RechartsTooltip 
                    cursor={{ fill: '#f3f4f6' }}
                    contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)' }}
                  />
                  <Bar dataKey="Appointments" fill="#1a56db" radius={[4, 4, 0, 0]} maxBarSize={40} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-gray-400">No data available</div>
            )}
          </div>
        </div>

        {/* Donut Chart - 40% */}
        <div className="card lg:col-span-2">
          <h2 className="text-lg font-semibold text-gray-800 mb-6 flex items-center">
            <Stethoscope className="w-5 h-5 mr-2 text-primary" />
            Appointments by Doctors
          </h2>
          <div className="h-80">
            {loading ? (
              <div className="h-full flex items-center justify-center text-gray-400">Loading chart data...</div>
            ) : doctorData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={doctorData}
                    cx="50%"
                    cy="45%"
                    innerRadius={80}
                    outerRadius={110}
                    paddingAngle={2}
                    dataKey="value"
                  >
                    {doctorData.map((_entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <RechartsTooltip 
                    contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)' }}
                  />
                  <Legend 
                    verticalAlign="bottom" 
                    height={36} 
                    iconType="circle"
                    formatter={(value) => <span className="text-gray-600 text-sm">{value}</span>}
                  />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-gray-400">No data available</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function StatCard({ title, value, icon, color }: { title: string, value: string | number, icon: React.ReactNode, color: string }) {
  return (
    <div className={`bg-white rounded-xl p-6 border ${color} shadow-sm hover:shadow-md transition-shadow relative overflow-hidden group`}>
      <div className="flex items-center justify-between z-10 relative">
        <div>
          <p className="text-sm font-medium text-gray-500 mb-1">{title}</p>
          <h3 className="text-2xl font-bold text-gray-900">{value}</h3>
        </div>
        <div className="w-12 h-12 rounded-full bg-white flex items-center justify-center shadow-sm border border-gray-100 group-hover:scale-110 transition-transform">
          {icon}
        </div>
      </div>
      <div className="absolute -bottom-4 -right-4 w-24 h-24 bg-primary/5 rounded-full blur-2xl group-hover:bg-primary/10 transition-colors"></div>
    </div>
  );
}
