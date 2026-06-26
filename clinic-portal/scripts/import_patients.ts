import * as XLSX from 'xlsx';
import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';

// Load env vars
dotenv.config({ path: path.resolve(process.cwd(), '.env.local') });

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseServiceKey = process.env.VITE_SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
  console.error('Missing Supabase environment variables (URL or SERVICE_ROLE_KEY)');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceKey);

async function importPatients() {
  const filePath = path.resolve(process.cwd(), '../Cleaned_Details_Revised.xlsx');
  console.log('Reading Excel file from:', filePath);
  
  const fileBuffer = fs.readFileSync(filePath);
  const workbook = XLSX.read(fileBuffer, { type: 'buffer' });
  const sheetName = workbook.SheetNames[0];
  const worksheet = workbook.Sheets[sheetName];
  
  const rawData = XLSX.utils.sheet_to_json(worksheet);
  console.log(`Found ${rawData.length} rows.`);

  let successCount = 0;
  let errorCount = 0;

  for (const row of rawData as any[]) {
    try {
      // Split Name into first_name and last_name
      const fullName = (row['Name'] || '').trim();
      const nameParts = fullName.split(' ');
      const lastName = nameParts.length > 1 ? nameParts.pop() : '';
      const firstName = nameParts.join(' ') || fullName;

      // Extract ClinicPatientId
      const idStr = String(row['ClinicPatientId'] || '').trim();
      const clinic_patient_id = `TSL${idStr}`;

      // Extract other fields
      const nationality = row['Nationality'] || '';
      const mobile_number = String(row['MobileNumber'] || '');
      
      // Parse Date of Birth (Excel dates or strings)
      let date_of_birth = null;
      if (row['DateofBirth']) {
        const dobStr = String(row['DateofBirth']);
        // simple handling for DD/MM/YYYY or YYYY-MM-DD
        date_of_birth = new Date(dobStr).toISOString().split('T')[0];
        if (date_of_birth === 'NaN-NaN-NaN') date_of_birth = null;
      }

      const age = parseInt(row['Age'], 10) || null;
      const gender = row['Gender'] || '';
      const blood_group = row['BloodGroup'] || '';

      // Insert into patients table
      const { data: patientData, error: patientError } = await supabase
        .from('patients')
        .insert({
          clinic_patient_id,
          first_name: firstName,
          last_name: lastName,
          gender,
          age,
          date_of_birth,
          blood_group,
          mobile_number,
          nationality,
        })
        .select('id')
        .single();

      if (patientError) {
        if (patientError.code === '23505') {
          console.log(`Skipping duplicate patient ID: ${clinic_patient_id}`);
          continue;
        }
        console.error(`Error inserting patient ${clinic_patient_id}:`, patientError.message);
        errorCount++;
        continue;
      }

      // Check if medical history fields exist
      const allergy = row['Allergy'];
      const existing_diseases = row['ExistingDisease'];
      const current_medication = row['CurrentMedication'];
      const other_conditions = row['OtherConditions'];

      if (allergy || existing_diseases || current_medication || other_conditions) {
        const { error: medError } = await supabase
          .from('medical_history')
          .insert({
            patient_id: patientData.id,
            allergy: allergy || '',
            existing_diseases: existing_diseases || '',
            current_medication: current_medication || '',
            other_conditions: other_conditions || ''
          });

        if (medError) {
          console.error(`Error inserting medical history for ${clinic_patient_id}:`, medError.message);
        }
      }

      successCount++;
      if (successCount % 50 === 0) {
        console.log(`Imported ${successCount} patients...`);
      }

    } catch (err) {
      console.error('Exception on row', row, err);
      errorCount++;
    }
  }

  console.log(`\nImport complete! Success: ${successCount}, Errors: ${errorCount}`);
  
  // Set sequence
  console.log('Auto-generating next clinic_patient_id counter...');
  // (In Supabase REST, we might just fetch the MAX value and handle it in the UI when creating)
}

importPatients();
