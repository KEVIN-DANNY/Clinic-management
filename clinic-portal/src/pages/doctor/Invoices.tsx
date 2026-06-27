import { useState, useEffect } from 'react';
import { supabase } from '../../supabaseClient';
import { useAuthStore } from '../../store/authStore';
import { Search, RotateCcw, Filter, FileText, Eye } from 'lucide-react';
import { format, parse } from 'date-fns';
import InvoiceModal from '../../components/shared/InvoiceModal';

export default function Invoices() {
  const { user } = useAuthStore();
  const [invoices, setInvoices] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [locationFilter, setLocationFilter] = useState('All');
  
  // Modal
  const [selectedInvoice, setSelectedInvoice] = useState<any>(null);

  useEffect(() => {
    if (user?.id) fetchInvoices();
  }, [user?.id]);

  const fetchInvoices = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('invoices')
        .select(`
          *,
          patients (clinic_patient_id, first_name, last_name, age, mobile_number),
          appointments (appointment_id, time),
          doctors (first_name, last_name)
        `)
        .eq('doctor_id', user?.id)
        .order('created_at', { ascending: false });
        
      if (error) throw error;
      setInvoices(data || []);
    } catch (error) {
      console.error('An error occurred during this operation');
    } finally {
      setLoading(false);
    }
  };

  const filteredInvoices = invoices.filter(inv => {
    const searchLower = searchQuery.toLowerCase();
    const patientName = `${inv.patients?.first_name || ''} ${inv.patients?.last_name || ''}`.toLowerCase();
    const matchesSearch = inv.patients?.clinic_patient_id?.toLowerCase().includes(searchLower) || 
                          patientName.includes(searchLower) ||
                          inv.invoice_no?.toString().includes(searchLower);
                          
    const matchesDate = dateFilter === '' || inv.invoice_date === dateFilter;
    const matchesLocation = locationFilter === 'All' || inv.location === locationFilter;

    return matchesSearch && matchesDate && matchesLocation;
  });

  const resetFilters = () => {
    setSearchQuery('');
    setDateFilter('');
    setLocationFilter('All');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-gray-900">Invoices</h1>
      </div>

      <div className="card">
        {/* Filters */}
        <div className="flex flex-wrap gap-4 items-end mb-6">
          <div className="flex-1 min-w-[200px]">
             <label className="block text-xs font-medium text-gray-500 mb-1">Search Patients / Invoice No</label>
             <div className="relative">
               <input 
                 type="text" 
                 placeholder="Search invoices..." 
                 className="input-field pl-10"
                 value={searchQuery}
                 onChange={(e) => setSearchQuery(e.target.value)}
               />
               <Search size={18} className="absolute left-3 top-2.5 text-gray-400" />
             </div>
          </div>
          
          <div className="w-40">
            <label className="block text-xs font-medium text-gray-500 mb-1">Date</label>
            <input 
              type="date" 
              className="input-field"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
            />
          </div>

          <div className="w-40">
            <label className="block text-xs font-medium text-gray-500 mb-1">Location</label>
            <select 
              className="input-field"
              value={locationFilter}
              onChange={(e) => setLocationFilter(e.target.value)}
            >
              <option value="All">All Locations</option>
              <option value="Madurai">Madurai</option>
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

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-gray-50 text-gray-600 text-xs uppercase font-semibold">
              <tr>
                <th className="px-4 py-3 rounded-tl-lg">Patient ID</th>
                <th className="px-4 py-3">Patient Name</th>
                <th className="px-4 py-3">Invoice No</th>
                <th className="px-4 py-3">Appt ID</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Consultation</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Fees (₹)</th>
                <th className="px-4 py-3 text-center rounded-tr-lg">Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={9} className="text-center py-12">
                    <div className="inline-block animate-spin rounded-full h-8 w-8 border-4 border-primary border-t-transparent"></div>
                  </td>
                </tr>
              ) : filteredInvoices.length === 0 ? (
                <tr>
                  <td colSpan={9} className="text-center py-12">
                    <div className="flex flex-col items-center justify-center text-gray-400">
                      <FileText size={48} className="mb-4 opacity-20" />
                      <p className="text-lg font-medium text-gray-900 mb-1">No invoices found</p>
                      <p className="text-sm">Invoices are automatically generated when appointments are booked.</p>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredInvoices.map((inv) => (
                  <tr key={inv.id} className="border-b border-gray-100 hover:bg-gray-50 transition-colors">
                    <td className="px-4 py-3 font-medium text-primary">
                      {inv.patients?.clinic_patient_id}
                    </td>
                    <td className="px-4 py-3 font-bold text-gray-900">
                      {inv.patients?.first_name} {inv.patients?.last_name}
                    </td>
                    <td className="px-4 py-3 font-mono text-gray-500">
                      INV-{inv.invoice_no?.toString().padStart(5, '0')}
                    </td>
                    <td className="px-4 py-3 text-gray-500">
                      {inv.appointments?.appointment_id}
                    </td>
                    <td className="px-4 py-3 text-gray-900 font-medium">
                      {(() => {
                        try {
                          return format(parse(inv.invoice_date, 'yyyy-MM-dd', new Date()), 'MMM dd, yyyy');
                        } catch { return inv.invoice_date; }
                      })()}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`text-[10px] uppercase font-bold px-2 py-1 rounded ${
                        inv.consultation_type === 'Video Consultation' ? 'bg-blue-100 text-blue-700' :
                        inv.consultation_type === 'Clinic Visit' ? 'bg-purple-100 text-purple-700' :
                        'bg-amber-100 text-amber-700'
                      }`}>
                        {inv.consultation_type}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex px-2 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${
                        inv.payment_status === 'Paid' 
                          ? 'bg-green-100 text-green-700' 
                          : inv.payment_status === 'Free'
                            ? 'bg-blue-100 text-blue-700'
                            : 'bg-red-100 text-red-700'
                      }`}>
                        {inv.payment_status}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-bold text-gray-900">
                      ₹{Number(inv.total).toFixed(2)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-center">
                        <button 
                          onClick={() => setSelectedInvoice(inv)}
                          className="p-1.5 text-blue-600 hover:bg-blue-50 rounded transition-colors"
                          title="View Invoice"
                        >
                          <Eye size={18} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {selectedInvoice && (
        <InvoiceModal 
          appointment={{
            ...selectedInvoice,
            appointment_id: `INV-${selectedInvoice.invoice_no?.toString().padStart(5, '0')}`,
            payment_status: selectedInvoice.payment_status,
            consultation_type: selectedInvoice.consultation_type,
            patients: selectedInvoice.patients,
            doctors: selectedInvoice.doctors
          }}
          onClose={() => setSelectedInvoice(null)} 
        />
      )}
    </div>
  );
}
