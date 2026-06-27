import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(process.env.VITE_SUPABASE_URL as string, process.env.VITE_SUPABASE_ANON_KEY as string);

async function check() {
  const { data: apps } = await supabase.from('appointments').select('*').eq('appointment_status', 'Cancelled');
  console.log('Cancelled Appointments:', apps);

  if (apps && apps.length > 0) {
    const app = apps[0];
    console.log('Checking slot for doctor:', app.doctor_id, 'date:', app.date, 'time:', app.time);
    const { data: slots } = await supabase.from('doctor_slots')
      .select('*')
      .eq('doctor_id', app.doctor_id)
      .eq('date', app.date);
    
    console.log('All slots for that day:', slots);
  }
}

check();
