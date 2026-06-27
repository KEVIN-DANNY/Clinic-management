import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useEffect } from 'react';
import { supabase } from './supabaseClient';
import { useAuthStore } from './store/authStore';
import type { User } from './types';
import Login from './pages/Login';
import ProtectedRoute from './routes/ProtectedRoute';
import AdminLayout from './components/layout/AdminLayout';
import DoctorLayout from './components/layout/DoctorLayout';
// Admin pages
import AdminDashboard from './pages/admin/Dashboard';
import AdminPatients from './pages/admin/Patients';
import AdminPatientView from './pages/admin/PatientView';
import AdminAppointments from './pages/admin/Appointments';
import AdminDoctors from './pages/admin/Doctors';
import AdminReports from './pages/admin/Reports';
import AdminSettings from './pages/admin/Settings';
// Doctor pages
import DoctorDashboard from './pages/doctor/Dashboard';
import DoctorAppointments from './pages/doctor/Appointments';
import DoctorMyPatients from './pages/doctor/MyPatients';
import DoctorInvoices from './pages/doctor/Invoices';
import DoctorProfile from './pages/doctor/Profile';
import DoctorManageSlots from './pages/doctor/ManageSlots';

function App() {
  const { setUser, setIsLoading, user } = useAuthStore();

  useEffect(() => {
    let subscription: any;

    const initAuth = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      
      if (session?.user) {
        // Fetch role from users table
        const { data, error } = await supabase
          .from('users')
          .select('*')
          .eq('id', session.user.id)
          .single();
          
        if (data && !error) {
          setUser(data as User);
        } else {
          setUser(null);
        }
      } else {
        setUser(null);
      }
      setIsLoading(false);

      const { data } = supabase.auth.onAuthStateChange(async (_event, session) => {
        setIsLoading(true);
        if (session?.user) {
          try {
            const { data, error } = await supabase
              .from('users')
              .select('*')
              .eq('id', session.user.id)
              .single();
              
            if (error) throw error;
            setUser(data as User);
          } catch (error) {
            // Failed to fetch role, reset user so they are sent to login
            setUser(null);
          }
        } else {
          setUser(null);
        }
        setIsLoading(false);
      });
      
      subscription = data.subscription;
    };

    initAuth();

    return () => {
      subscription?.unsubscribe();
    };
  }, [setUser, setIsLoading]);

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={user ? <Navigate to={user.role === 'admin' ? '/admin/dashboard' : '/doctor/dashboard'} replace /> : <Login />} />
        
        {/* Admin Routes */}
        <Route path="/admin" element={<ProtectedRoute allowedRoles={['admin']}><AdminLayout /></ProtectedRoute>}>
          <Route index element={<Navigate to="/admin/dashboard" replace />} />
          <Route path="dashboard" element={<AdminDashboard />} />
          <Route path="patients" element={<AdminPatients />} />
          <Route path="patients/:id" element={<AdminPatientView />} />
          <Route path="appointments" element={<AdminAppointments />} />
          <Route path="doctors" element={<AdminDoctors />} />
          <Route path="reports" element={<AdminReports />} />
          <Route path="settings" element={<AdminSettings />} />
        </Route>

        {/* Doctor Routes */}
        <Route path="/doctor" element={<ProtectedRoute allowedRoles={['doctor']}><DoctorLayout /></ProtectedRoute>}>
          <Route index element={<Navigate to="/doctor/dashboard" replace />} />
          <Route path="dashboard" element={<DoctorDashboard />} />
          <Route path="appointments" element={<DoctorAppointments />} />
          <Route path="patients" element={<DoctorMyPatients />} />
          <Route path="invoices" element={<DoctorInvoices />} />
          <Route path="profile" element={<DoctorProfile />} />
          <Route path="manageslots" element={<DoctorManageSlots />} />
        </Route>

        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
