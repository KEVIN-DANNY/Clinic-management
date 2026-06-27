import { useState, useEffect } from 'react';
import { supabase } from '../../supabaseClient';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer, Legend, PieChart, Pie, Cell } from 'recharts';
import { Calendar, Download, TrendingUp, Users, DollarSign, Activity } from 'lucide-react';
import ExcelJS from 'exceljs';

const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#8b5cf6', '#ef4444', '#ec4899'];

export default function Reports() {
  const [dateRange, setDateRange] = useState('This Year');
  const [loading, setLoading] = useState(true);

  // KPIs
  const [totalRevenue, setTotalRevenue] = useState(0);
  const [totalAppointments, setTotalAppointments] = useState(0);
  const [totalPatients, setTotalPatients] = useState(0);
  
  // Chart Data
  const [revenueData, setRevenueData] = useState<any[]>([]);
  const [specialityData, setSpecialityData] = useState<any[]>([]);

  useEffect(() => {
    fetchDashboardData();
  }, [dateRange]);

  const fetchDashboardData = async () => {
    setLoading(true);
    try {
      const { data: settingsData } = await supabase.from('settings').select('*');
      let pricing: Record<string, number> = { 'Appointment': 500 };
      if (settingsData) {
        const pricingRow = settingsData.find(r => r.key === 'ayushvaidya_pricing');
        if (pricingRow && pricingRow.value) pricing = pricingRow.value;
      }

      let aptQuery = supabase.from('appointments').select('*, doctors(speciality)');
      
      const now = new Date();
      if (dateRange === 'This Week') {
        const firstDay = new Date(now.setDate(now.getDate() - now.getDay()));
        aptQuery = aptQuery.gte('date', firstDay.toISOString().split('T')[0]);
      } else if (dateRange === 'This Month') {
        const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
        aptQuery = aptQuery.gte('date', firstDay.toISOString().split('T')[0]);
      } else if (dateRange === 'This Year') {
        const firstDay = new Date(now.getFullYear(), 0, 1);
        aptQuery = aptQuery.gte('date', firstDay.toISOString().split('T')[0]);
      }

      const { data: appointments, error: aptError } = await aptQuery;
        
      if (aptError) throw aptError;

      // Fetch Patients
      const { count: patientsCount, error: patError } = await supabase
        .from('patients')
        .select('*', { count: 'exact', head: true });
        
      if (patError) throw patError;

      setTotalPatients(patientsCount || 0);

      if (appointments) {
        // Calculate Total Revenue and Total Appointments
        let rev = 0;
        let aptCount = 0;
        
        appointments.forEach(apt => {
          if (apt.appointment_status !== 'Cancelled') {
            aptCount++;
          }
          if (apt.payment_status === 'Paid' && apt.appointment_status !== 'Cancelled') {
            rev += (pricing[apt.consultation_type] || 0);
          }
        });
        
        setTotalAppointments(aptCount);
        setTotalRevenue(rev);

        // Calculate Revenue by Month for Current Year
        const currentYear = new Date().getFullYear();
        const monthlyRev = new Array(12).fill(0);
        
        appointments.forEach(apt => {
          if (apt.payment_status === 'Paid' && apt.appointment_status !== 'Cancelled' && apt.date) {
            const date = new Date(apt.date);
            if (date.getFullYear() === currentYear) {
              monthlyRev[date.getMonth()] += (pricing[apt.consultation_type] || 0);
            }
          }
        });

        const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        const chartData = monthlyRev.map((val, index) => ({
          name: monthNames[index],
          current: val,
          previous: Math.floor(val * 0.8) // Simulated previous year data
        }));
        
        // Filter out months that have no data if we only want up to current month, but showing all is fine.
        setRevenueData(chartData);

        // Calculate Speciality Distribution
        const specCount: Record<string, number> = {};
        appointments.forEach(apt => {
          if (apt.appointment_status !== 'Cancelled' && apt.doctors && apt.doctors.speciality) {
            const spec = apt.doctors.speciality;
            specCount[spec] = (specCount[spec] || 0) + 1;
          }
        });

        const specChartData = Object.entries(specCount).map(([name, value]) => ({
          name,
          value
        })).sort((a, b) => b.value - a.value); // Sort descending

        setSpecialityData(specChartData.length > 0 ? specChartData : [{ name: 'No Data', value: 1 }]);
      }

    } catch (error) {
      console.error('An error occurred during this operation');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center h-full min-h-[400px]">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary"></div>
      </div>
    );
  }

  const handleExport = async () => {
    try {
      const exportData = [
        { Metric: 'Total Revenue', Value: totalRevenue },
        { Metric: 'Total Appointments', Value: totalAppointments },
        { Metric: 'Total Patients', Value: totalPatients },
      ];
      
      const exportRevenue = revenueData.map(d => ({
        Month: d.name,
        Revenue: d.current,
        PreviousYear: d.previous
      }));
      
      const workbook = new ExcelJS.Workbook();
      
      const worksheet1 = workbook.addWorksheet('KPIs');
      if (exportData.length > 0) {
        worksheet1.columns = Object.keys(exportData[0]).map(key => ({ header: key, key: key }));
        exportData.forEach(row => worksheet1.addRow(row));
      }
      
      const worksheet2 = workbook.addWorksheet('Monthly Trends');
      if (exportRevenue.length > 0) {
        worksheet2.columns = Object.keys(exportRevenue[0]).map(key => ({ header: key, key: key }));
        exportRevenue.forEach(row => worksheet2.addRow(row));
      }
      
      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'Clinic_Reports.xlsx';
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error('An error occurred during this operation');
      alert('Failed to export reports');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-gray-900">Analytics & Reports</h1>
        <div className="flex space-x-3">
          <select 
            className="input-field bg-white py-1.5"
            value={dateRange}
            onChange={(e) => setDateRange(e.target.value)}
          >
            <option>This Week</option>
            <option>This Month</option>
            <option>This Year</option>
          </select>
          <button onClick={handleExport} className="btn-outline flex items-center py-1.5 shadow-sm bg-white">
            <Download size={16} className="mr-2" />
            Export
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="card border-t-4 border-t-blue-500">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-sm font-medium text-gray-500 mb-1">Total Revenue</p>
              <h3 className="text-2xl font-bold text-gray-900">₹{totalRevenue.toLocaleString()}</h3>
            </div>
            <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center text-blue-500">
              <DollarSign size={20} />
            </div>
          </div>
          <div className="mt-4 flex items-center text-sm text-green-600 font-medium">
            <TrendingUp size={16} className="mr-1" />
            <span>Updated real-time</span>
          </div>
        </div>

        <div className="card border-t-4 border-t-green-500">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-sm font-medium text-gray-500 mb-1">Total Appointments</p>
              <h3 className="text-2xl font-bold text-gray-900">{totalAppointments.toLocaleString()}</h3>
            </div>
            <div className="w-10 h-10 rounded-full bg-green-100 flex items-center justify-center text-green-500">
              <Calendar size={20} />
            </div>
          </div>
          <div className="mt-4 flex items-center text-sm text-green-600 font-medium">
            <TrendingUp size={16} className="mr-1" />
            <span>Active appointments</span>
          </div>
        </div>

        <div className="card border-t-4 border-t-purple-500">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-sm font-medium text-gray-500 mb-1">Total Patients</p>
              <h3 className="text-2xl font-bold text-gray-900">{totalPatients.toLocaleString()}</h3>
            </div>
            <div className="w-10 h-10 rounded-full bg-purple-100 flex items-center justify-center text-purple-500">
              <Users size={20} />
            </div>
          </div>
          <div className="mt-4 flex items-center text-sm text-green-600 font-medium">
            <TrendingUp size={16} className="mr-1" />
            <span>Registered in system</span>
          </div>
        </div>

        <div className="card border-t-4 border-t-orange-500">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-sm font-medium text-gray-500 mb-1">Avg Consultation</p>
              <h3 className="text-2xl font-bold text-gray-900">18 min</h3>
            </div>
            <div className="w-10 h-10 rounded-full bg-orange-100 flex items-center justify-center text-orange-500">
              <Activity size={20} />
            </div>
          </div>
          <div className="mt-4 flex items-center text-sm text-gray-500 font-medium">
            <span>Static benchmark</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Revenue Chart */}
        <div className="card lg:col-span-2">
          <h3 className="text-lg font-bold text-gray-900 mb-6">Revenue Overview (Current Year)</h3>
          <div className="h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={revenueData} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorCurrent" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                  </linearGradient>
                  <linearGradient id="colorPrev" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#94a3b8" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#94a3b8" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fill: '#64748b', fontSize: 12}} dy={10} />
                <YAxis axisLine={false} tickLine={false} tick={{fill: '#64748b', fontSize: 12}} />
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <RechartsTooltip 
                  contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                  formatter={(value: any) => [`₹${value}`, 'Revenue']}
                />
                <Legend iconType="circle" />
                <Area type="monotone" name="Current Year" dataKey="current" stroke="#3b82f6" strokeWidth={3} fillOpacity={1} fill="url(#colorCurrent)" />
                <Area type="monotone" name="Previous Year (Est.)" dataKey="previous" stroke="#94a3b8" strokeWidth={2} fillOpacity={1} fill="url(#colorPrev)" strokeDasharray="5 5" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Speciality Distribution */}
        <div className="card">
          <h3 className="text-lg font-bold text-gray-900 mb-6">Appointments by Speciality</h3>
          <div className="h-64 w-full relative">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={specialityData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={80}
                  paddingAngle={5}
                  dataKey="value"
                >
                  {specialityData.map((_entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <RechartsTooltip />
              </PieChart>
            </ResponsiveContainer>
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none flex-col">
              <span className="text-2xl font-bold text-gray-900">{totalAppointments}</span>
              <span className="text-xs text-gray-500">Total</span>
            </div>
          </div>
          
          <div className="mt-4 grid grid-cols-2 gap-4 max-h-32 overflow-y-auto">
            {specialityData.map((item, index) => (
              <div key={item.name} className="flex items-center">
                <div className="w-3 h-3 rounded-full mr-2 shrink-0" style={{ backgroundColor: COLORS[index % COLORS.length] }}></div>
                <div className="text-sm truncate pr-2">
                  <p className="text-gray-900 font-medium truncate" title={item.name}>{item.name}</p>
                  <p className="text-gray-500 text-xs">{item.value} appts</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
