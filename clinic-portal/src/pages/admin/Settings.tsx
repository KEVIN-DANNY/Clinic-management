import { useState, useEffect } from 'react';
import { Save, Check, Plus, Trash2 } from 'lucide-react';
import { supabase } from '../../supabaseClient';

export default function Settings() {
  const [pricing, setPricing] = useState({
    'Appointment': 500
  });

  const [specialities, setSpecialities] = useState<string[]>([
    'Ayurveda Consultant', 
    'Family Physician', 
    'Cardiologist', 
    'Dermatologist'
  ]);
  const [newSpeciality, setNewSpeciality] = useState('');
  
  const [isSaved, setIsSaved] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    try {
      const { data, error } = await supabase.from('settings').select('*');
      if (error) throw error;
      
      if (data) {
        const pricingRow = data.find(r => r.key === 'ayushvaidya_pricing');
        if (pricingRow && pricingRow.value) setPricing(pricingRow.value);
        
        const specRow = data.find(r => r.key === 'ayushvaidya_specialities');
        if (specRow && specRow.value) setSpecialities(specRow.value);
      }
    } catch (error) {
      console.error('An error occurred during this operation');
    }
  };

  const handleSave = async () => {
    if (isSaving) return;
    setIsSaving(true);
    try {
      await supabase.from('settings').upsert([
        { key: 'ayushvaidya_pricing', value: pricing },
        { key: 'ayushvaidya_specialities', value: specialities }
      ], { onConflict: 'key' });
      
      setIsSaved(true);
      setTimeout(() => setIsSaved(false), 3000);
    } catch (error) {
      console.error('An error occurred during this operation');
      alert('Error saving settings');
    } finally {
      setIsSaving(false);
    }
  };

  const handlePriceChange = (type: string, value: string) => {
    setPricing({
      ...pricing,
      [type]: parseInt(value) || 0
    });
  };

  const handleAddSpeciality = () => {
    if (newSpeciality.trim() && !specialities.includes(newSpeciality.trim())) {
      setSpecialities([...specialities, newSpeciality.trim()]);
      setNewSpeciality('');
    }
  };

  const handleRemoveSpeciality = (spec: string) => {
    setSpecialities(specialities.filter(s => s !== spec));
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-gray-900">Settings</h1>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="p-6 border-b border-gray-100">
          <h2 className="text-lg font-bold text-gray-900">Consultation Pricing</h2>
          <p className="text-sm text-gray-500 mt-1">Configure the default prices for each consultation type. These prices will automatically populate on generated invoices.</p>
        </div>
        
        <div className="p-6 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Appointment Fee (₹)</label>
              <input 
                type="number" 
                className="input-field" 
                value={pricing['Appointment'] || 0} 
                onChange={(e) => handlePriceChange('Appointment', e.target.value)}
              />
            </div>
          </div>
        </div>

        <div className="border-t border-gray-100 p-6">
          <h2 className="text-lg font-bold text-gray-900 mb-1">Doctor Specialities</h2>
          <p className="text-sm text-gray-500 mb-4">Manage the list of specialities available when creating doctors and booking appointments.</p>
          
          <div className="flex gap-3 mb-4">
            <input 
              type="text" 
              className="input-field max-w-sm" 
              placeholder="e.g. Neurologist"
              value={newSpeciality}
              onChange={(e) => setNewSpeciality(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleAddSpeciality()}
            />
            <button onClick={handleAddSpeciality} className="btn-primary whitespace-nowrap flex items-center">
              <Plus size={18} className="mr-1" /> Add
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            {specialities.map(spec => (
              <div key={spec} className="flex items-center bg-blue-50 text-blue-700 px-3 py-1.5 rounded-full text-sm font-medium border border-blue-100">
                {spec}
                <button 
                  onClick={() => handleRemoveSpeciality(spec)}
                  className="ml-2 text-blue-400 hover:text-red-500 transition-colors focus:outline-none"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
            {specialities.length === 0 && <span className="text-sm text-gray-500 italic">No specialities defined.</span>}
          </div>
        </div>
        
        <div className="p-6 border-t border-gray-100 bg-gray-50 flex justify-end">
          <button 
            onClick={handleSave} 
            disabled={isSaving}
            className={`btn-primary flex items-center transition-all ${isSaved ? 'bg-green-600 hover:bg-green-700' : ''} disabled:opacity-70`}
          >
            {isSaved ? <Check size={18} className="mr-2" /> : (isSaving ? null : <Save size={18} className="mr-2" />)}
            {isSaved ? 'Saved Successfully' : (isSaving ? 'Saving...' : 'Save Changes')}
          </button>
        </div>
      </div>
    </div>
  );
}
