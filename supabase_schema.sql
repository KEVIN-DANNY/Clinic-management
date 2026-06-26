-- USERS TABLE (both admins and doctors share this table, distinguished by role)
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin', 'doctor')),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- DOCTORS TABLE
CREATE TABLE doctors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  salutation TEXT, -- Dr., Ms., Mr.
  speciality TEXT NOT NULL,
  mobile_number TEXT NOT NULL,
  email TEXT NOT NULL,
  date_of_birth DATE,
  gender TEXT,
  education TEXT,
  experience_years INTEGER,
  license_number TEXT,
  clinic_name TEXT DEFAULT 'AYUSHVAIDYA WELLNESS CENTER',
  about_me TEXT,
  consultation_types TEXT[] DEFAULT '{}', -- ['Video Consultation', 'Clinic Visit', 'Walk In']
  doctor_status BOOLEAN DEFAULT TRUE,
  profile_photo_url TEXT,
  signature_url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- PATIENTS TABLE
CREATE TABLE patients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_patient_id TEXT UNIQUE NOT NULL, -- Auto-generated: TSL001, TSL002...
  first_name TEXT NOT NULL,
  last_name TEXT,
  gender TEXT,
  age INTEGER,
  date_of_birth DATE,
  blood_group TEXT,
  mobile_number TEXT NOT NULL,
  nationality TEXT, -- Auto-detected from phone dial code
  email TEXT,
  address TEXT,
  street TEXT,
  city TEXT,
  state TEXT,
  country TEXT,
  pincode TEXT,
  aadhaar_number TEXT,
  referral TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- MEDICAL HISTORY TABLE
CREATE TABLE medical_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id UUID REFERENCES patients(id) ON DELETE CASCADE,
  recorded_at TIMESTAMPTZ DEFAULT NOW(),
  allergy TEXT,
  existing_diseases TEXT,
  current_medication TEXT,
  other_conditions TEXT
);

-- APPOINTMENTS TABLE
CREATE TABLE appointments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  appointment_id TEXT UNIQUE NOT NULL, -- Auto-generated numeric ID e.g. 67797
  patient_id UUID REFERENCES patients(id),
  doctor_id UUID REFERENCES doctors(id),
  date DATE NOT NULL,
  time TIME NOT NULL,
  consultation_type TEXT NOT NULL, -- 'Video Consultation', 'Clinic Visit', 'Walk In'
  location TEXT DEFAULT 'Madurai',
  appointment_status TEXT DEFAULT 'Scheduled', -- 'Scheduled', 'Completed', 'Cancelled'
  payment_status TEXT DEFAULT 'Unpaid', -- 'Paid', 'Unpaid'
  fees NUMERIC(10,2) DEFAULT 0,
  is_follow_up BOOLEAN DEFAULT FALSE,
  parent_appointment_id UUID REFERENCES appointments(id),
  google_calendar_event_id TEXT, -- Store Google Calendar event ID for updates
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- INVOICES TABLE
CREATE TABLE invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_no INTEGER UNIQUE NOT NULL, -- Auto-increment starting from 1
  appointment_id UUID REFERENCES appointments(id),
  patient_id UUID REFERENCES patients(id),
  doctor_id UUID REFERENCES doctors(id),
  invoice_date DATE DEFAULT CURRENT_DATE,
  consultation_type TEXT,
  quantity INTEGER DEFAULT 1,
  amount NUMERIC(10,2) DEFAULT 0,
  discount NUMERIC(10,2) DEFAULT 0,
  tax_percent NUMERIC(5,2) DEFAULT 0,
  total NUMERIC(10,2) DEFAULT 0,
  paid_amount NUMERIC(10,2) DEFAULT 0,
  payment_status TEXT DEFAULT 'Unpaid',
  location TEXT DEFAULT 'Madurai',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- DOCTOR SLOTS TABLE
CREATE TABLE doctor_slots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  doctor_id UUID REFERENCES doctors(id) ON DELETE CASCADE,
  date DATE NOT NULL,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  duration_minutes INTEGER DEFAULT 30,
  consultation_type TEXT NOT NULL,
  is_available BOOLEAN DEFAULT TRUE,
  is_booked BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create a sequence for invoice numbers
CREATE SEQUENCE invoice_number_seq START 1;
-- Create a sequence for appointment IDs
CREATE SEQUENCE appointment_id_seq START 60000;
