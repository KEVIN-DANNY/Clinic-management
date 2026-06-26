import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(process.cwd(), '.env.local') });

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseServiceKey = process.env.VITE_SUPABASE_SERVICE_ROLE_KEY;
const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);

async function main() {
  const { data, error } = await supabaseAdmin.from('appointments').select('*').limit(1);
  console.log('Appointments:', data);
  
  const { data: pData, error: pError } = await supabaseAdmin.from('prescriptions').select('*').limit(1);
  console.log('Prescriptions:', pData, pError ? pError.message : 'no error');
}

main();
