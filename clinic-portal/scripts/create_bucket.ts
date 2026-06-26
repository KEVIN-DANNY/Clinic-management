import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';
import path from 'path';

// Load env
dotenv.config({ path: path.resolve(process.cwd(), '.env.local') });

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseServiceKey = process.env.VITE_SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
  console.error('Missing Supabase URL or Service Key');
  process.exit(1);
}

const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);

async function main() {
  console.log('Creating storage bucket: doctor-profiles...');
  
  const { data, error } = await supabaseAdmin.storage.createBucket('doctor-profiles', {
    public: true,
    allowedMimeTypes: ['image/*'],
    fileSizeLimit: 10485760, // 10MB
  });

  if (error) {
    if (error.message.includes('already exists') || error.message.includes('Duplicate')) {
      console.log('Bucket already exists! Updating to be public...');
      const { error: updateError } = await supabaseAdmin.storage.updateBucket('doctor-profiles', {
        public: true,
        allowedMimeTypes: ['image/*'],
        fileSizeLimit: 10485760,
      });
      if (updateError) {
        console.error('Failed to update bucket:', updateError);
        process.exit(1);
      }
      console.log('Bucket updated to public successfully.');
      return;
    }
    console.error('Error creating bucket:', error);
    process.exit(1);
  }

  console.log('Bucket created successfully!');
}

main().catch(console.error);
