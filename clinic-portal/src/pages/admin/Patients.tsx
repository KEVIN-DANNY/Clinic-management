import { useState, useEffect } from 'react';
import { supabase } from '../../supabaseClient';
import type { Patient } from '../../types';
import ExcelJS from 'exceljs';
import NewPatientModal from '../../components/shared/NewPatientModal';
import { Search, Plus, RefreshCw, Download } from 'lucide-react';
import PatientCard from '../../components/shared/PatientCard';

export default function Patients() {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [sortOrder, setSortOrder] = useState('Name');
  const [isNewPatientModalOpen, setIsNewPatientModalOpen] = useState(false);
  const [totalCount, setTotalCount] = useState(0);

  // Pagination
  const [page, setPage] = useState(1);
  const itemsPerPage = 12;

  const fetchPatients = async () => {
    setLoading(true);
    try {
      let query = supabase.from('patients').select('*', { count: 'exact' });

      // Apply search
      if (searchTerm) {
        const safeSearch = searchTerm.replace(/[^a-zA-Z0-9\s-]/g, '').trim();
        if (safeSearch) {
          query = query.or(`first_name.ilike.%${safeSearch}%,last_name.ilike.%${safeSearch}%,clinic_patient_id.ilike.%${safeSearch}%,mobile_number.ilike.%${safeSearch}%`);
        }
      }

      // Apply sort
      if (sortOrder === 'Name') {
        query = query.order('first_name', { ascending: true });
      } else if (sortOrder === 'Newest') {
        query = query.order('created_at', { ascending: false });
      } else if (sortOrder === 'ID') {
        query = query.order('clinic_patient_id', { ascending: true });
      }

      // Apply pagination
      const from = (page - 1) * itemsPerPage;
      const to = from + itemsPerPage - 1;
      query = query.range(from, to);

      const { data, count, error } = await query;
      
      if (error) throw error;
      
      setPatients(data as Patient[]);
      setTotalCount(count || 0);
    } catch (error) {
      console.error('An error occurred during this operation');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPatients();
  }, [page, sortOrder, searchTerm]); // Warning: typing in search will trigger fetch on every keystroke. Better to debounce or only trigger on form submit.

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    fetchPatients();
  };

  const handleDownloadAll = async () => {
    try {
      const { data, error } = await supabase.from('patients').select('*');
      if (error) throw error;
      
      if (data) {
        const exportData = data.map(p => ({
          'Clinic Patient ID': p.clinic_patient_id,
          'First Name': p.first_name,
          'Last Name': p.last_name,
          'Age': p.age,
          'Gender': p.gender,
          'Mobile': p.mobile_number,
          'Nationality': p.nationality,
          'Blood Group': p.blood_group,
          'Email': p.email
        }));
        
        const workbook = new ExcelJS.Workbook();
        const worksheet = workbook.addWorksheet('Patients');
        
        if (exportData.length > 0) {
          worksheet.columns = Object.keys(exportData[0]).map(key => ({ header: key, key: key }));
          exportData.forEach(row => worksheet.addRow(row));
        }
        
        const buffer = await workbook.xlsx.writeBuffer();
        const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'Patients_List.xlsx';
        a.click();
        window.URL.revokeObjectURL(url);
      }
    } catch (error) {
      console.error('An error occurred during this operation');
    }
  };

  const totalPages = Math.ceil(totalCount / itemsPerPage);

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-gray-900">
          Patients <span className="text-gray-500 text-lg font-normal">({totalCount})</span>
        </h1>
        <button 
          onClick={() => setIsNewPatientModalOpen(true)}
          className="btn-primary flex items-center shadow-sm"
        >
          <Plus size={18} className="mr-2" />
          Create New Patient
        </button>
      </div>

      <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 flex flex-col lg:flex-row gap-4 items-center justify-between">
        <div className="flex items-center space-x-3 w-full lg:w-auto">
          <select 
            className="input-field max-w-[150px] bg-gray-50"
            value={sortOrder}
            onChange={(e) => { setSortOrder(e.target.value); setPage(1); }}
          >
            <option value="Name">Name</option>
            <option value="Newest">Newest</option>
            <option value="ID">Patient ID</option>
          </select>

          <form onSubmit={handleSearchSubmit} className="relative flex-1 lg:w-[300px]">
            <input 
              type="text" 
              placeholder="Search patients..."
              className="input-field pl-10 bg-gray-50"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
            <button type="submit" className="absolute left-3 top-2.5 text-gray-400 hover:text-primary">
              <Search size={18} />
            </button>
          </form>

          <button 
            onClick={() => fetchPatients()}
            className="p-2.5 rounded-md border border-orange-200 text-orange-500 hover:bg-orange-50 transition-colors"
            title="Refresh"
          >
            <RefreshCw size={18} />
          </button>
        </div>

        <button 
          onClick={handleDownloadAll}
          className="btn-outline flex items-center justify-center w-full lg:w-auto text-sm"
        >
          <Download size={16} className="mr-2" />
          Download All
        </button>
      </div>

      {loading ? (
        <div className="flex justify-center items-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary"></div>
        </div>
      ) : patients.length === 0 ? (
        <div className="bg-white p-12 rounded-xl border border-gray-100 text-center">
          <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4 text-gray-400">
            <Search size={32} />
          </div>
          <h3 className="text-lg font-medium text-gray-900 mb-1">No patients found</h3>
          <p className="text-gray-500">Try adjusting your search or create a new patient.</p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {patients.map(patient => (
              <PatientCard key={patient.id} patient={patient} />
            ))}
          </div>
          
          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex justify-between items-center bg-white p-4 rounded-xl border border-gray-100 mt-6">
              <span className="text-sm text-gray-500">
                Showing {(page - 1) * itemsPerPage + 1} to {Math.min(page * itemsPerPage, totalCount)} of {totalCount} patients
              </span>
              <div className="flex space-x-1">
                <button 
                  onClick={() => setPage(p => Math.max(1, p - 1))}
                  disabled={page === 1}
                  className="px-3 py-1 border border-gray-300 rounded-md disabled:opacity-50 hover:bg-gray-50"
                >
                  Previous
                </button>
                <button 
                  onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                  disabled={page === totalPages}
                  className="px-3 py-1 border border-gray-300 rounded-md disabled:opacity-50 hover:bg-gray-50"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </>
      )}

      <NewPatientModal
        isOpen={isNewPatientModalOpen}
        onClose={() => setIsNewPatientModalOpen(false)}
        onSuccess={() => {
          setPage(1);
          fetchPatients();
        }}
      />
    </div>
  );
}
