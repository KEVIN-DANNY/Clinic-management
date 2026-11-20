import { useState, useEffect } from 'react';
import { supabase } from '../../supabaseClient';
import { useAuthStore } from '../../store/authStore';
import { Search, RotateCcw, Filter, User } from 'lucide-react';
import PatientDetailsModal from '../../components/shared/PatientDetailsModal';

export default function MyPatients() {
  const { user } = useAuthStore();
  const [patients, setPatients] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedPatient, setSelectedPatient] = useState<any | null>(null);
  
  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('name-asc');
  
  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 12;

  useEffect(() => {
    if (user?.id) fetchMyPatients();
  }, [user?.id]);

  const fetchMyPatients = async () => {
    setLoading(true);
    try {
      // Fetch all appointments for this doctor, including patient details
      const { data: appointments, error } = await supabase
        .from('appointments')
        .select('patient_id, patients(*)')
        .eq('doctor_id', user?.id);
        
      if (error) throw error;
      
      // Deduplicate to get unique patients
      const patientsMap = new Map();
      appointments?.forEach(apt => {
        if (apt.patients && !patientsMap.has(apt.patient_id)) {
          patientsMap.set(apt.patient_id, apt.patients);
        }
      });
      
      setPatients(Array.from(patientsMap.values()));
    } catch (error) {
      console.error('An error occurred during this operation');
    } finally {
      setLoading(false);
    }
  };

  const filteredAndSortedPatients = patients
    .filter(pat => {
      const searchLower = searchQuery.toLowerCase();
      const fullName = `${pat.first_name} ${pat.last_name || ''}`.toLowerCase();
      return pat.clinic_patient_id?.toLowerCase().includes(searchLower) || 
             fullName.includes(searchLower) ||
             pat.mobile_number?.includes(searchLower);
    })
    .sort((a, b) => {
      const nameA = `${a.first_name} ${a.last_name || ''}`.toLowerCase();
      const nameB = `${b.first_name} ${b.last_name || ''}`.toLowerCase();
      
      if (sortBy === 'name-asc') return nameA.localeCompare(nameB);
      if (sortBy === 'name-desc') return nameB.localeCompare(nameA);
      if (sortBy === 'newest') return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      return 0;
    });

  const totalPages = Math.ceil(filteredAndSortedPatients.length / itemsPerPage);
  const currentPatients = filteredAndSortedPatients.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  const resetFilters = () => {
    setSearchQuery('');
    setSortBy('name-asc');
    setCurrentPage(1);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-gray-900">My Patients <span className="text-gray-500 text-lg font-normal">({filteredAndSortedPatients.length})</span></h1>
      </div>

      {/* Filters Card */}
      <div className="card p-4">
        <div className="flex flex-wrap gap-4 items-end">
          <div className="flex-1 min-w-[200px]">
             <label className="block text-xs font-medium text-gray-500 mb-1">Search Patients</label>
             <div className="relative">
               <input 
                 type="text" 
                 placeholder="Search by name, ID or mobile..." 
                 className="input-field pl-10"
                 value={searchQuery}
                 onChange={(e) => setSearchQuery(e.target.value)}
               />
               <Search size={18} className="absolute left-3 top-2.5 text-gray-400" />
             </div>
          </div>
          
          <div className="w-48">
            <label className="block text-xs font-medium text-gray-500 mb-1">Sort By</label>
            <select 
              className="input-field"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
            >
              <option value="name-asc">Name (A-Z)</option>
              <option value="name-desc">Name (Z-A)</option>
              <option value="newest">Recently Added</option>
            </select>
          </div>

          <div className="flex space-x-2">
            <button className="btn-primary flex items-center">
              <Filter size={18} className="mr-2" /> Apply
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
      </div>

      {/* Patients Grid */}
      {loading ? (
        <div className="flex justify-center items-center h-48">
          <div className="animate-spin rounded-full h-10 w-10 border-4 border-primary border-t-transparent"></div>
        </div>
      ) : currentPatients.length === 0 ? (
        <div className="card flex flex-col items-center justify-center py-16 text-gray-400">
          <User size={64} className="mb-4 opacity-20" />
          <p className="text-xl font-bold text-gray-900 mb-2">No patients found</p>
          <p className="text-sm">You haven't been assigned any patients yet, or your search didn't match.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {currentPatients.map((pat) => (
            <div key={pat.id} className="card p-5 hover:shadow-lg transition-all duration-300 border-t-4 border-t-transparent hover:border-t-primary group">
              <div className="flex justify-between items-start mb-4">
                <div className="w-14 h-14 rounded-full bg-blue-50 text-primary flex items-center justify-center font-bold text-xl uppercase ring-4 ring-white shadow-sm">
                  {pat.first_name.charAt(0)}{pat.last_name ? pat.last_name.charAt(0) : ''}
                </div>
                <span className="text-xs font-bold text-primary bg-blue-50 px-2 py-1 rounded-full">
                  {pat.clinic_patient_id}
                </span>
              </div>
              
              <h3 className="text-lg font-bold text-gray-900 mb-1 group-hover:text-primary transition-colors">
                {pat.first_name} {pat.last_name}
              </h3>
              <p className="text-sm text-gray-500 mb-4">{pat.gender || 'Not specified'}</p>
              
              <div className="grid grid-cols-3 gap-2 py-3 border-y border-gray-100 mb-4">
                <div className="text-center">
                  <p className="text-[10px] text-gray-500 uppercase tracking-wider mb-1">Age</p>
                  <p className="text-sm font-semibold text-gray-900">{pat.age || '-'}</p>
                </div>
                <div className="text-center border-l border-r border-gray-100">
                  <p className="text-[10px] text-gray-500 uppercase tracking-wider mb-1">Blood</p>
                  <p className="text-sm font-semibold text-gray-900">{pat.blood_group || '-'}</p>
                </div>
                <div className="text-center">
                  <p className="text-[10px] text-gray-500 uppercase tracking-wider mb-1">Mobile</p>
                  <p className="text-sm font-semibold text-gray-900 truncate px-1" title={pat.mobile_number}>{pat.mobile_number}</p>
                </div>
              </div>
              
              <button 
                onClick={() => setSelectedPatient(pat)}
                className="w-full py-2.5 rounded-lg border border-primary text-primary font-medium text-sm hover:bg-primary hover:text-white transition-colors"
                title="View Patient Details"
              >
                View Patient
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between border-t border-gray-200 bg-white px-4 py-3 sm:px-6 rounded-xl shadow-sm">
          <div className="hidden sm:flex sm:flex-1 sm:items-center sm:justify-between">
            <div>
              <p className="text-sm text-gray-700">
                Showing <span className="font-medium">{(currentPage - 1) * itemsPerPage + 1}</span> to <span className="font-medium">{Math.min(currentPage * itemsPerPage, filteredAndSortedPatients.length)}</span> of <span className="font-medium">{filteredAndSortedPatients.length}</span> patients
              </p>
            </div>
            <div>
              <nav className="isolate inline-flex -space-x-px rounded-md shadow-sm" aria-label="Pagination">
                <button
                  onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                  disabled={currentPage === 1}
                  className="relative inline-flex items-center rounded-l-md px-2 py-2 text-gray-400 ring-1 ring-inset ring-gray-300 hover:bg-gray-50 focus:z-20 focus:outline-offset-0 disabled:opacity-50"
                >
                  <span className="sr-only">Previous</span>
                  &larr;
                </button>
                {[...Array(totalPages)].map((_, i) => (
                  <button
                    key={i + 1}
                    onClick={() => setCurrentPage(i + 1)}
                    className={`relative inline-flex items-center px-4 py-2 text-sm font-semibold ${
                      currentPage === i + 1
                        ? 'z-10 bg-primary text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary'
                        : 'text-gray-900 ring-1 ring-inset ring-gray-300 hover:bg-gray-50 focus:z-20 focus:outline-offset-0'
                    }`}
                  >
                    {i + 1}
                  </button>
                ))}
                <button
                  onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                  disabled={currentPage === totalPages}
                  className="relative inline-flex items-center rounded-r-md px-2 py-2 text-gray-400 ring-1 ring-inset ring-gray-300 hover:bg-gray-50 focus:z-20 focus:outline-offset-0 disabled:opacity-50"
                >
                  <span className="sr-only">Next</span>
                  &rarr;
                </button>
              </nav>
            </div>
          </div>
        </div>
      )}

      {selectedPatient && user?.id && (
        <PatientDetailsModal
          patient={selectedPatient}
          isOpen={!!selectedPatient}
          onClose={() => setSelectedPatient(null)}
          doctorId={user.id}
          onPatientUpdated={(updated) => {
            setSelectedPatient(updated);
            fetchMyPatients();
          }}
        />
      )}
    </div>
  );
}
