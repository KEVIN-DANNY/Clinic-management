import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';
import { supabase } from '../../supabaseClient';
import { 
  LayoutDashboard, 
  Calendar, 
  Users, 
  FileText,
  Settings,
  UserCircle,
  Power
} from 'lucide-react';
import AppointmentReminder from '../shared/AppointmentReminder';

export default function DoctorLayout() {
  const { logout, user } = useAuthStore();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await supabase.auth.signOut();
    logout();
    navigate('/login');
  };

  const navItems = [
    { path: '/doctor/dashboard', icon: <LayoutDashboard size={24} />, title: 'Dashboard' },
    { path: '/doctor/appointments', icon: <Calendar size={24} />, title: 'Appointments' },
    { path: '/doctor/patients', icon: <Users size={24} />, title: 'My Patients' },
    { path: '/doctor/invoices', icon: <FileText size={24} />, title: 'Invoices' },
    { path: '/doctor/manageslots', icon: <Settings size={24} />, title: 'Manage Slots' },
    { path: '/doctor/profile', icon: <UserCircle size={24} />, title: 'My Profile' },
  ];

  return (
    <div className="min-h-screen bg-gray-100 flex flex-col md:flex-row">
      {/* Icon-only Sidebar */}
      <aside className="w-full md:w-20 bg-white border-r border-gray-200 flex flex-row md:flex-col items-center py-4 px-2 md:px-0 shadow-sm z-20">
        <div className="mb-0 md:mb-8 flex justify-center w-full">
           <img src="/logo.png" alt="Logo" className="w-10 h-10 object-contain" />
        </div>

        <nav className="flex-1 flex flex-row md:flex-col w-full items-center justify-center space-x-2 md:space-x-0 md:space-y-4 overflow-x-auto md:overflow-visible">
          {navItems.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              title={item.title}
              className={({ isActive }) =>
                `p-3 rounded-xl transition-all duration-200 ${
                  isActive 
                    ? 'bg-primary text-white shadow-md transform scale-105' 
                    : 'text-gray-500 hover:bg-gray-100 hover:text-primary'
                }`
              }
            >
              {item.icon}
            </NavLink>
          ))}
        </nav>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col h-screen overflow-hidden">
        {/* Top bar */}
        <header className="bg-white h-16 border-b border-gray-200 flex items-center justify-between px-6 shadow-sm z-10">
          <div className="font-medium text-gray-800">
            AyushVaidya Wellness Center
          </div>
          <div className="flex items-center space-x-6">
            <div className="flex items-center space-x-2">
               <span className="text-sm text-gray-500">EN</span>
               <ChevronDown size={14} className="text-gray-400" />
            </div>
            <div className="flex items-center space-x-3 border-l pl-6 border-gray-200">
              <span className="text-sm font-medium text-gray-700">{user?.email}</span>
              <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center font-bold text-xs">
                DR
              </div>
              <button 
                onClick={handleLogout}
                className="text-gray-400 hover:text-red-500 transition-colors ml-4"
                title="Logout"
              >
                <Power size={20} />
              </button>
            </div>
          </div>
        </header>
        
        <div className="p-6 md:p-8 flex-1 overflow-auto bg-[var(--page-bg)]">
          <Outlet />
        </div>
      </main>
      <AppointmentReminder />
    </div>
  );
}

// Temporary ChevronDown component inline if not imported
const ChevronDown = ({size, className}: {size:number, className:string}) => (
  <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="m6 9 6 6 6-6"/></svg>
);
