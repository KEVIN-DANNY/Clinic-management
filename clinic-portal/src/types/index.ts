export type Role = 'admin' | 'doctor';

export interface User {
  id: string;
  email: string;
  role: Role;
  created_at: string;
}

export interface Doctor {
  id: string;
  user_id: string;
  first_name: string;
  last_name: string;
  salutation: string;
  speciality: string;
  mobile_number: string;
  email: string;
  date_of_birth: string;
  gender: string;
  education: string;
  experience_years: number;
  license_number: string;
  clinic_name: string;
  about_me: string;
  consultation_types: string[];
  doctor_status: boolean;
  profile_photo_url: string;
  signature_url: string;
  created_at: string;
}

export interface Patient {
  id: string;
  clinic_patient_id: string;
  first_name: string;
  last_name: string;
  gender: string;
  age: number;
  date_of_birth: string;
  blood_group: string;
  mobile_number: string;
  nationality: string;
  email: string;
  address: string;
  street: string;
  city: string;
  state: string;
  country: string;
  pincode: string;
  aadhaar_number: string;
  referral: string;
  created_at: string;
}

export interface MedicalHistory {
  id: string;
  patient_id: string;
  recorded_at: string;
  allergy: string;
  existing_diseases: string;
  current_medication: string;
  other_conditions: string;
}

export interface Appointment {
  id: string;
  appointment_id: string;
  patient_id: string;
  doctor_id: string;
  date: string;
  time: string;
  consultation_type: string;
  location: string;
  appointment_status: string;
  payment_status: string;
  fees: number;
  is_follow_up: boolean;
  parent_appointment_id: string;
  google_calendar_event_id: string;
  created_at: string;
  patient?: Patient;
  doctor?: Doctor;
}

export interface Invoice {
  id: string;
  invoice_no: number;
  appointment_id: string;
  patient_id: string;
  doctor_id: string;
  invoice_date: string;
  consultation_type: string;
  quantity: number;
  amount: number;
  discount: number;
  tax_percent: number;
  total: number;
  paid_amount: number;
  payment_status: string;
  location: string;
  created_at: string;
  patient?: Patient;
  doctor?: Doctor;
}

export interface DoctorSlot {
  id: string;
  doctor_id: string;
  date: string;
  start_time: string;
  end_time: string;
  duration_minutes: number;
  consultation_type: string;
  is_available: boolean;
  is_booked: boolean;
  created_at: string;
}
