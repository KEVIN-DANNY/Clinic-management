# CLINIC MANAGEMENT SYSTEM — COMPLETE BUILD PROMPT

## PROJECT OVERVIEW

Build a full-stack **Clinic Appointment & Management System** called **AyushVaidya Wellness Clinic Portal**. It has two separate portals — a **Clinic Admin Portal** (for front-desk staff) and a **Doctor Portal** (for doctors). Login is role-based: the system detects whether the email belongs to an admin or a doctor and redirects accordingly. No manual role selection needed. The UI design must closely match the reference screenshots (blue-accent, clean white card layout with a left sidebar for admin, and icon-only vertical sidebar for the doctor portal).

---

## TECH STACK (100% FREE, HOSTABLE ON CLOUDFLARE PAGES)

### Frontend
- **Framework:** React 18 + TypeScript + Vite
- **Styling:** Tailwind CSS v3
- **Charts:** Recharts
- **Icons:** Lucide React
- **Date Picker:** React Day Picker
- **Phone Input with Flag:** `react-phone-number-input` (auto-detects country/nationality from dial code)
- **PDF Generation (Invoices):** `@react-pdf/renderer`
- **Excel Export:** `xlsx` (SheetJS)
- **Forms:** React Hook Form + Zod (validation)
- **Routing:** React Router v6
- **State Management:** Zustand
- **HTTP Client:** Axios
- **Google Calendar Integration:** Google Calendar API via OAuth2 (`gapi` script)

### Backend (Serverless — runs on Cloudflare Workers)
- **Runtime:** Cloudflare Workers (free tier: 100,000 requests/day)
- **Framework:** Hono.js (lightweight, runs natively on Cloudflare Workers)
- **Authentication:** JWT tokens (stored in localStorage), bcrypt for password hashing via `bcryptjs`

### Database (Free)
- **Primary Database:** Supabase (PostgreSQL — free tier: 500MB, unlimited API calls)
  - Use Supabase's JavaScript client (`@supabase/supabase-js`) directly from the frontend for most reads/writes
  - Use Supabase Row-Level Security (RLS) to separate admin vs. doctor data access
- **File Storage:** Supabase Storage (for doctor profile photos)
- **Auth:** Supabase Auth (handles email/password login + JWT issuance)

### Hosting
- **Frontend:** Cloudflare Pages (free, connect GitHub repo, auto-deploy)
- **Backend API:** Cloudflare Workers (free tier) — OR use Supabase Edge Functions (also free)
- **Database:** Supabase (free tier)

> ✅ FULL STACK IS FREE. No credit card required for any of these services.

---

## DATABASE SCHEMA (Supabase PostgreSQL)

Create these tables in Supabase:

```sql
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
```

### Supabase Row Level Security (RLS)

Enable RLS on all tables. Key policies:
- Admins (role = 'admin') can read/write everything
- Doctors (role = 'doctor') can only read their own appointments, their own patients (patients who have had appointments with them), and their own slots
- All authenticated users can read the doctors list

---

## DATA IMPORT: EXISTING 695 PATIENTS FROM EXCEL

The existing patient data from `Cleaned_Details_Revised.xlsx` has these columns:
`Name, ClinicPatientId, Nationality, MobileNumber, DateofBirth, Age, Gender, BloodGroup, Allergy, ExistingDisease, CurrentMedication, OtherConditions`

**Build a one-time data migration script (`scripts/import_patients.ts`)** that:
1. Reads the Excel file using SheetJS
2. Splits `Name` into `first_name` (everything before last space) and `last_name` (last word)
3. Maps `ClinicPatientId` → `clinic_patient_id` prefixed as `TSL{id}` (e.g., 799 → TSL799)
4. Detects `nationality` from `Nationality` column directly (already present)
5. Inserts all 695 rows into the `patients` table
6. For patients with medical history fields (Allergy, ExistingDisease, etc.), also inserts into `medical_history` table
7. Auto-generates next `clinic_patient_id` counter starting from 800 (after existing data)

Run this script once during setup:
```bash
npx tsx scripts/import_patients.ts
```

---

## CLINIC PATIENT ID AUTO-GENERATION

- Format: `TSL` + sequential number (e.g., TSL800, TSL801...)
- On patient creation, query `SELECT MAX(CAST(SUBSTRING(clinic_patient_id, 4) AS INTEGER)) FROM patients` and increment by 1
- Always display with `TSL` prefix in the UI

---

## PHONE NUMBER → NATIONALITY AUTO-DETECTION

Use the `react-phone-number-input` library. When the admin selects the country dial code (e.g., +60 = Malaysia, +65 = Singapore, +91 = India), automatically populate the `Nationality` field with the country name. Maintain a mapping object:

```typescript
const DIAL_CODE_TO_NATIONALITY: Record<string, string> = {
  'IN': 'India',
  'MY': 'Malaysia',
  'SG': 'Singapore',
  'AE': 'UAE',
  'GB': 'United Kingdom',
  'US': 'United States',
  // ... add all major countries
};
```

---

## AUTHENTICATION FLOW

Use **Supabase Auth**:

1. **Login Page** (`/login`): Single login form (email + password). On submit:
   - Call `supabase.auth.signInWithPassword({ email, password })`
   - After login, fetch the user's role from the `users` table using their UUID
   - If `role === 'admin'` → redirect to `/admin/dashboard`
   - If `role === 'doctor'` → redirect to `/doctor/dashboard`
   - No manual role toggle needed

2. **Route Protection**: Use a `ProtectedRoute` component that checks Supabase session + role

3. **Session Persistence**: Supabase handles this automatically via localStorage tokens

---

## CLINIC ADMIN PORTAL (Screenshots 1–11)

### Layout
- **Left sidebar** (160px wide, white background, blue active state)
- **Top area**: Clinic logo (circle with tree icon) + "Dashboard" heading
- **Sidebar nav items** (with icons): Dashboard, Patients, Appointments, Doctors, Reports
- **Bottom of sidebar**: "Center" label with dropdown arrow

---

### 1. ADMIN DASHBOARD (`/admin/dashboard`)

**4 stat cards** in a row:
| Card | Icon | Color |
|------|------|-------|
| Total Patients | Person icon | Blue outline |
| Total Appointments | Calendar icon | Blue outline |
| Total Doctors | Stethoscope icon | Blue outline |
| Unpaid Invoices (amount in ₹) | File icon | Blue outline |

**Overview Section** (filter: Last 30 Days / Last 7 Days / Last 12 Months dropdown):
- **Left panel (60%)**: Bar chart titled "Appointments" — show appointment count by date (use Recharts `BarChart`)
- **Right panel (40%)**: Donut chart titled "Appointments by Doctors" — breakdown by doctor (use Recharts `PieChart` with `innerRadius`)

Both charts fetch real data from Supabase.

---

### 2. PATIENTS PAGE (`/admin/patients`)

**Header**: `Patients (695)` — live count from DB

**Controls** (top row):
- Sort dropdown (default: "Name")
- Search input with magnifier icon button
- Refresh button (circular arrow icon, outlined in red/orange)
- `Download All` button (blue, with download icon) — exports all patient data as Excel (.xlsx)
- `+ Create New Patient` button (blue)

**Patient Cards Grid** (4 columns):
Each card shows:
- Grey avatar (top-left)
- `TSL799` ID (top-right)
- Eye icon + count (visits) top-right
- `Reset Password` link (small, with lock icon)
- **Full Name** (bold)
- Age | Date of Birth (two-column row)
- Blood Group | Mobile No (two-column row)
- `View Patient` button (full-width, blue outline)

Pagination at the bottom.

---

### 3. VIEW PATIENT (`/admin/patients/:id`)

**Header**: "Patient" | right side: "Change Patient:" dropdown

**Breadcrumb**: Patients List > [Patient Name]

**Patient Header Block**:
- Avatar (left)
- Name + Clinic Patient ID below name
- Right side info grid:
  - Gender | Age | Blood Group
  - Mobile No | Referral Name | Email
- **Upcoming appointments banner**: calendar-X icon + "No Upcoming Appointments" OR shows next appointment

**Tabs** (horizontal): Appointment | Medical History | General Info

#### Tab: Appointment
- Search by Appointment ID input
- Date range picker (Start date – End date)
- Payment Status dropdown
- Apply (blue check) + Reset (circular arrow) buttons
- `Book Appointment` button (blue, top-right of filter row)
- **Table**: Appointment ID | Date | Time | Doctor | Consultation Type | Location | Appointment Status | Payment Status | Actions
- Empty state: "Sorry! No result found" with illustration

#### Tab: Medical History
- Edit button (top-right, blue)
- Shows timestamped entries (e.g., "21 May 2026 - 9:13 AM")
- Fields: Allergy | Existing Diseases | Current Medication | Other Conditions You Like To Specify
- Each field shows value or "-" if empty
- Edit mode: text area inputs for all 4 fields, Save button

#### Tab: General Info
- **Patient Personal Information section**:
  - First Name | Last Name
  - Gender | Date Of Birth
  - Age | Blood Group
  - Aadhaar Number | Clinic Patient ID
- **Contact Details section**:
  - Phone Number | City
  - Email | State
  - Address | Country
  - Street | Pincode
- Edit button (top-right, blue) — opens all fields as editable inputs, Save on submit

---

### 4. CREATE NEW PATIENT MODAL

Triggered by `+ Create New Patient` button. Modal dialog:

**Fields**:
- First Name* (required, red error: "First Name is Required")
- Last Name
- Gender (dropdown: Male / Female / Other)
- Age (number input)
- Mobile No* — phone input with country flag + dial code selector. On country change, auto-fill Nationality
- Aadhaar Number
- Email ID (pre-filled with clinic email, editable)
- Clinic Patient ID* — **Auto-generated, shown as read-only** (format: TSL800, TSL801...)
- Referral (text input)
- Password* (hidden, with eye toggle) — for patient's portal login if needed
- Generate Password checkbox — if checked, auto-generate random password

**Buttons**: Reset (red outline) | Save (blue)

---

### 5. APPOINTMENTS PAGE (`/admin/appointments`)

**Header**: "Appointments" | `+ Create New Appointment` button (blue, top-right)

**Tabs**: Today's | Upcoming | Past | Cancelled

**Filters** (below tabs):
- Search by Appointment ID / Patient Name
- Doctor dropdown
- Payment Status dropdown
- Apply button (blue check icon)
- Reset button (circular arrow, red/orange outline)
- Calendar view button (icon, right side)

**Table columns**: Patient ID | Patient Name | Appointment ID | Date | Time | Doctor Name | Location | Consultation Type | Payment Status | Actions

**Actions column** (icon buttons only, no text):
- 👁 View (eye icon)
- ✓ Complete (check icon) — marks appointment as completed
- Cancel (X icon, red)

**Pagination**: Items per page dropdown + navigation arrows

---

### 6. BOOK APPOINTMENT (Side Panel)

Clicking `+ Create New Appointment` slides in a **right-side panel** (not a modal):

**Panel header**: "Book Appointment" + expand icon (top-right)

**Fields**:
- Patient Name* — searchable autocomplete (type to search existing patients)
- Speciality* — dropdown (Ayurveda Consultant, Family Physician, Nutritionist)
- Doctor* — dropdown (filters by selected speciality, shows only active doctors)
- Consultation Type* — dropdown (Video Consultation / Clinic Visit / Walk In)
- Date* — date picker
- Time* — time picker (shows doctor's available slots)

**Buttons**: Book Now (blue) | Reset (red outline)

On successful booking:
- Creates appointment record in DB
- Creates invoice record (with ₹0 default fee)
- Shows success toast notification

---

### 7. DOCTORS PAGE (`/admin/doctors`)

**Header**: "Doctors" | `+ Create New Doctor` button (blue, top-right)

**Filters**: "Doctor with Profile" dropdown | Search by Doctor Name | Refresh button

**Doctor Cards Grid** (3 columns):
Each card shows:
- Profile photo (circle, top-left) — default grey avatar if none
- Doctor Status toggle (ON/OFF switch, top-right)
- Reset Password link (with lock icon)
- Full Name + Qualifications (bold)
- Speciality
- Date of Birth | Experience (two-column)
- Mode of Consultation (label + edit pencil icon)
- Consultation type tags: `Video Consultation` (blue pill) | `Clinic Visit` (outlined) | `Walk In` (tan/beige pill)

Pagination: Items per page dropdown + "1–6 of 6" + navigation

---

### 8. CREATE NEW DOCTOR MODAL

**Fields**:
- First Name* | Last Name*
- Speciality* (dropdown) | Salutation* (dropdown: Dr. / Ms. / Mr. / Prof.)
- Mobile Number* | Consultation Type* (multi-select: Video Consultation, Clinic Visit, Walk In)
- Email ID* (pre-filled with clinic default email, editable)
- Password* (hidden, with eye toggle)

**Buttons**: Reset (red outline) | Register (blue)

After creating doctor:
- Creates record in `doctors` table
- Creates record in `users` table with role = 'doctor'
- Sends login credentials to doctor's email (use Supabase Edge Function + Resend.com free tier for email)

---

### 9. REPORTS PAGE (`/admin/reports`)

**Section: Appointment**
- By Patients (icon + label)
- By Doctors (icon + label)
- Follow Up (icon + label)
- By Speciality (icon + label)

**Section: Billing**
- Invoice (icon + label)
- Payment (icon + label)

**Section: Revenue**
- By Doctors (icon + label)
- By Speciality (icon + label)

**Section: Others**
- Doctors (icon + label)
- Patients (icon + label)

Each report link opens a full-page report view with:
- Date range filter
- Data table
- `Download as Excel` button (uses SheetJS to export)
- `Download as PDF` button (uses jsPDF)

---

## DOCTOR PORTAL (Screenshots 12–17)

### Layout
- **Left icon-only sidebar** (64px wide, dark/white background)
- **Top bar**: Clinic logo (center-top) + Language dropdown + Doctor name (top-right) + Power/logout icon
- **Sidebar icons** (vertical): Dashboard | Appointments | My Patients | Invoices | Manage Slot | Vitals Group | EMR | Reports | My Profile

---

### 10. DOCTOR DASHBOARD (`/doctor/dashboard`)

**4 stat cards** (horizontal row):
| Card | Icon |
|------|------|
| Today Appointments (count) | Calendar icon |
| Upcoming Appointments (count) | Forward arrow |
| Cancelled Appointments (count) | X calendar |
| My Patients (count) | People icon |

**Overview Section** (two panels):

**Left panel** — "Appointments" bar chart + filter (Last 12 Months dropdown)
- Monthly bar chart showing appointment count (Jan–Dec)
- Use Recharts BarChart

**Right panel** — "Today Appointments" list
- Shows each appointment as a card: patient avatar + name + patient ID + Time + "View" link

**Bottom row** (3 panels):
- **Patients by Age Group**: Donut chart with legend (0–20, 21–40, 41–60, 61–80, 80+)
- **Patients by Gender**: Horizontal progress bars (Male % / Female %)
- **New Patients**: List of recent new patients (Last 12 Months filter) — shows avatar + name + gender

---

### 11. DOCTOR APPOINTMENTS (`/doctor/appointments`)

**Tabs**: Today's | Upcoming | Past | Cancelled

**Today's tab**:
- Date range pre-set to today
- Search by Appointment ID / Name
- Payment Status filter
- Apply + Reset buttons

**Table columns**: Patient ID | Patient Name | Appointment ID | Date | Time | Location | Consultation Type | Payment Status | Action

**Action buttons** (icons):
- 👁 View patient details
- ✓ **Mark Complete** (check icon) — when clicked:
  1. Shows a "Mark as Complete" confirmation dialog
  2. On confirm: updates `appointment_status = 'Completed'`
  3. **Immediately opens Follow-Up dialog**

**Follow-Up Dialog** (appears after marking complete):
- Title: "Add Follow-Up Appointment"
- Select Follow-Up Date (date picker, shows doctor's available slots for that date)
- Select Time Slot (dropdown of available slots)
- Consultation Type (pre-filled from original appointment)
- Confirm button → Creates new appointment record with `is_follow_up = TRUE`, `parent_appointment_id = original appointment ID`
- **Automatically adds to Google Calendar** (see Google Calendar section)
- Skip button (close without adding follow-up)

**Upcoming tab**: Shows future appointments with same table

**Past tab**: Completed appointments

**Cancelled tab**: Cancelled appointments

---

### 12. MY PATIENTS (`/doctor/patients`)

**Header**: "My Patients" | Sort dropdown | Search | Apply + Reset buttons

**Patient Cards Grid** (4 columns):
Each card:
- Avatar (grey circle)
- Full Name (bold)
- Clinic Patient ID (blue, small)
- Gender
- Age | Blood Group | Mobile (3-column info row)

Clicking a patient card opens the **Patient Detail View** — same tabs as admin view:
- Appointment (patient's appointments with THIS doctor)
- Medical History (editable by doctor)
- General Info (read-only for doctor)

Pagination: "1 – 8 of 669" style

---

### 13. INVOICES (`/doctor/invoices`)

**Filters**: Search by Patient Name | Date range | Location dropdown | Apply + Reset

**Table columns**: Patient ID | Patient Name | Invoice No | Appointment ID | Date | Location | Consultation Type | Payment Status | Fees (₹) | Action

**Action**: 👁 View Invoice

**Invoice Auto-Generation**:
- Every time an appointment is booked for this doctor, an invoice is **automatically created** with:
  - Default fee = ₹0
  - Payment Status = Unpaid
- Doctor can click the 👁 icon to **view and edit the invoice**

**Invoice Edit Modal**:
- Shows all invoice fields
- Doctor can edit: Amount (₹), Discount, Tax%, and mark Payment Status as Paid/Unpaid
- Save updates the `invoices` table

**Invoice PDF Download**:
Match EXACTLY the format from the uploaded PDF:
```
[Clinic Logo - top left]                              Invoice [top right, blue]

AYUSHVAIDYA WELLNESS CENTER, E-05 Maniflo Vidyavahini Apartments, Paravai, Madurai - 625402, Tamilnadu, India.
Clinic Number: +91 7540051550

Invoice No: [number]        Invoice Date: [date]

Patient Name: [name]                    Patient Age: [age]
Patient Number: [mobile]                Doctor Name: Dr. [name]

| Name                | Batch | Quantity | Amount (Rs) | Discount (Rs) | Tax% | Total (Rs) |
|---------------------|-------|----------|-------------|---------------|------|------------|
| Video Consultation  |  -    |    1     |     [fee]   |     0.00      |   0  |   [total]  |

                                              Paid Amount: [amount]
```

Use `@react-pdf/renderer` to generate this as a downloadable PDF.

---

### 14. MY PROFILE (`/doctor/profile`)

**Left panel** (white card):
- Profile photo (circle, 120px) — with upload button
- Doctor full name (bold)
- Phone number (with phone icon)
- Email (with email icon)
- Profile Completion circle (percentage, blue ring)
- Info fields (label | value layout):
  - Gender
  - Date of Birth
  - Speciality
  - Education
  - Clinic Name
  - Experience
  - License Number
  - Doctor Signature (image of signature or upload)

**Right panel** — "About Me" text area (editable rich text):
- Shows the doctor's bio
- Edit button top-right

All fields are editable. Save button commits to `doctors` table.

---

### 15. MANAGE SLOT (`/doctor/manageslots`)

**Header**: "Slot Management" | "Unavailable Slots" button (blue, top-right)

**Left panel — Slots**:
- `Add Slots` button (blue) | `Delete Slots` button (red outline)
- Clinic Name* (dropdown, pre-filled)
- Location* (dropdown, pre-filled: Madurai)
- Select Date* (date range picker)
- `View` button (blue)
- Table: Date | Days | Clinic

**Right panel — Time Slots**:
- Filter: Both / Video Consultation / Clinic Visit / Walk In (dropdown)
- Table: Slot | Consultation Type | Status | Action

**Add Slots Modal** (appears when `Add Slots` clicked):
- Date range (start - end)
- Days of week checkboxes (Mon, Tue, Wed, Thu, Fri, Sat, Sun)
- Start Time (time picker)
- End Time (time picker)
- Duration per slot (dropdown: 15 min / **30 min** (default) / 45 min / 60 min)
- Consultation Type (multi-select)
- Auto-generates individual slot records for every selected day in the range at the chosen duration interval
- Example: Mon–Fri, 9:00 AM – 1:00 PM, 30 min → creates 8 slots per day

**Unavailable Slots Modal**:
- Select specific dates/slots to mark as unavailable (e.g., holidays)

When a patient appointment is booked, the corresponding slot is marked `is_booked = TRUE` and no longer shown as available.

---

## GOOGLE CALENDAR INTEGRATION

### Setup
- Use Google Calendar API v3 via the official JavaScript client (`gapi`)
- Each doctor connects their own Google account (OAuth2 flow)
- Store the OAuth2 tokens (access_token, refresh_token) in the `doctors` table
- Use scopes: `https://www.googleapis.com/auth/calendar.events`

### When to Create Calendar Events

Create a Google Calendar event when:
1. A **new appointment is booked** for a doctor
2. A **follow-up appointment is added** after marking complete

### Event Structure
```javascript
{
  summary: `Appointment: ${patientName} (${consultationType})`,
  description: `Patient ID: ${clinicPatientId}\nPatient Mobile: ${mobile}\nConsultation: ${consultationType}\nDoctor: ${doctorName}`,
  start: {
    dateTime: `${date}T${time}:00`,
    timeZone: 'Asia/Kolkata'
  },
  end: {
    dateTime: `${date}T${endTime}:00`, // start + slot duration
    timeZone: 'Asia/Kolkata'
  },
  reminders: {
    useDefault: false,
    overrides: [
      { method: 'email', minutes: 60 },
      { method: 'popup', minutes: 30 }
    ]
  }
}
```

- Store the returned `event.id` in the `appointments.google_calendar_event_id` column
- If appointment is cancelled, delete the calendar event using that stored ID

### Google OAuth Flow (Doctor Portal)
- "Connect Google Calendar" button on doctor profile page
- Opens OAuth popup → doctor logs in with their Google account
- On success, store tokens in Supabase `doctors` table
- Show "Connected: [google email]" status + "Disconnect" button

---

## FOLLOW-UP APPOINTMENT COMPLETE FLOW

1. Doctor clicks ✓ on an appointment in Today's list
2. Confirmation modal: "Mark this appointment as completed?"
3. On confirm:
   - `appointment_status = 'Completed'` in DB
   - Invoice `payment_status` can be updated here
4. **Follow-Up Modal** slides in:
   - "Would you like to schedule a follow-up?"
   - Date picker (calendar)
   - Time slot dropdown (fetches doctor's available slots for that date)
   - Consultation Type (pre-selected from original, editable)
   - Notes field (optional)
5. On "Confirm Follow-Up":
   - Creates new appointment row with `is_follow_up = TRUE`
   - Creates new invoice row
   - **Calls Google Calendar API** to add event to doctor's calendar with 30-min reminder popup and 1-hour email reminder
   - Shows success toast: "Follow-up scheduled for [date] at [time]. Added to Google Calendar."
6. "Skip" closes modal without creating follow-up

---

## DOWNLOAD FEATURES

### Download All Patients (Admin)
- Button: `Download All` on patients page
- Exports all patient records to Excel using SheetJS
- Columns: Clinic Patient ID, First Name, Last Name, Age, Gender, Mobile, Nationality, Blood Group, Email

### Download Doctors List (Admin)
- Add export button on doctors page
- Exports: Doctor Name, Speciality, Mobile, Email, Experience, Consultation Types, Status

### Download Reports (Reports page)
- Each report has Download as Excel + Download as PDF

---

## UI DESIGN SYSTEM

### Colors
```css
--primary: #1a56db;         /* Main blue */
--primary-light: #e8f0fe;   /* Light blue background */
--primary-dark: #1240a0;    /* Hover blue */
--success: #10b981;         /* Green (Paid status) */
--warning: #f59e0b;         /* Amber */
--danger: #ef4444;          /* Red (Cancel, Delete) */
--text-primary: #111827;    /* Near black */
--text-secondary: #6b7280;  /* Grey */
--border: #e5e7eb;          /* Light grey border */
--sidebar-bg: #ffffff;      /* White sidebar */
--page-bg: #f9fafb;         /* Off-white page background */
```

### Typography
- Font: `Inter` (import from Google Fonts)
- Headings: `font-weight: 600`, `font-size: 1.25rem`
- Body: `font-weight: 400`, `font-size: 0.875rem`
- Labels: `font-size: 0.75rem`, `color: var(--text-secondary)`

### Component Patterns
- **Cards**: white bg, `border-radius: 8px`, `box-shadow: 0 1px 3px rgba(0,0,0,0.1)`, `padding: 16px`
- **Buttons**: `border-radius: 6px`, `padding: 8px 16px`, `font-weight: 500`
- **Tables**: alternating row hover (`bg-gray-50`), header in light grey
- **Status Pills**: `border-radius: 9999px`, `padding: 2px 12px`, `font-size: 0.75rem`
  - Paid: `bg-green-100 text-green-700`
  - Unpaid: `bg-red-100 text-red-700`
  - Video Consultation: `bg-blue-100 text-blue-700`
  - Clinic Visit: `border border-gray-300 text-gray-600`
  - Walk In: `bg-amber-100 text-amber-700`
- **Active sidebar item**: `bg-blue-50 text-blue-700 border-l-2 border-blue-700`
- **Modals**: white, `border-radius: 12px`, backdrop `bg-black/50`, max-width 600px
- **Side Panel (Book Appointment)**: slides in from the right, `width: 400px`, white, full height, box shadow

---

## PROJECT FILE STRUCTURE

```
clinic-portal/
├── public/
│   └── logo.png
├── src/
│   ├── main.tsx
│   ├── App.tsx
│   ├── supabaseClient.ts          # Supabase client initialization
│   ├── store/
│   │   ├── authStore.ts           # Zustand auth store
│   │   └── appStore.ts            # General app state
│   ├── types/
│   │   └── index.ts               # TypeScript interfaces
│   ├── hooks/
│   │   ├── usePatients.ts
│   │   ├── useAppointments.ts
│   │   ├── useDoctors.ts
│   │   └── useGoogleCalendar.ts
│   ├── utils/
│   │   ├── patientIdGenerator.ts
│   │   ├── phoneToNationality.ts
│   │   ├── invoicePdf.tsx         # @react-pdf/renderer invoice template
│   │   └── excelExport.ts         # SheetJS export functions
│   ├── components/
│   │   ├── ui/                    # Reusable: Button, Modal, Badge, Table, Input, etc.
│   │   ├── layout/
│   │   │   ├── AdminLayout.tsx    # Left sidebar layout
│   │   │   └── DoctorLayout.tsx   # Icon sidebar layout
│   │   └── shared/
│   │       ├── PatientCard.tsx
│   │       ├── AppointmentTable.tsx
│   │       └── PhoneInput.tsx
│   ├── pages/
│   │   ├── Login.tsx
│   │   ├── admin/
│   │   │   ├── Dashboard.tsx
│   │   │   ├── Patients.tsx
│   │   │   ├── PatientView.tsx    # Tabs: Appointment, Medical History, General Info
│   │   │   ├── Appointments.tsx
│   │   │   ├── Doctors.tsx
│   │   │   └── Reports.tsx
│   │   └── doctor/
│   │       ├── Dashboard.tsx
│   │       ├── Appointments.tsx
│   │       ├── MyPatients.tsx
│   │       ├── Invoices.tsx
│   │       ├── ManageSlots.tsx
│   │       └── Profile.tsx
│   └── routes/
│       ├── ProtectedRoute.tsx
│       └── index.tsx
├── scripts/
│   └── import_patients.ts         # One-time patient data migration
├── .env.local
├── package.json
└── vite.config.ts
```

---

## ENVIRONMENT VARIABLES (`.env.local`)

```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
VITE_GOOGLE_CLIENT_ID=your-google-oauth-client-id
VITE_GOOGLE_API_KEY=your-google-api-key
```

---

## DEPLOYMENT ON CLOUDFLARE PAGES

1. Push code to GitHub
2. In Cloudflare Pages dashboard → Connect to GitHub → Select repo
3. Build settings:
   - Build command: `npm run build`
   - Build output directory: `dist`
4. Add environment variables (same as `.env.local` but without `VITE_` in some cases — Cloudflare Pages supports `VITE_` prefix env vars)
5. Deploy. Every push to `main` auto-deploys.

---

## SUMMARY OF KEY BUSINESS RULES

1. **Clinic Patient ID** is auto-generated as `TSL` + sequential number. Never editable after creation.
2. **Invoice** is auto-created for every appointment. Doctor can edit fee amount later.
3. **Slots** are 30 minutes by default. Doctor can change duration per session if needed (edit slot button).
4. **Nationality** is auto-detected from the phone dial code selected in the patient creation form.
5. **Follow-up** appointments are flagged in DB and automatically added to doctor's Google Calendar.
6. **Login** auto-routes: admin email → admin portal, doctor email → doctor portal.
7. **Invoice PDF** format must match the uploaded sample exactly (logo top-left, blue "Invoice" header top-right, clinic address, patient/doctor details, table with name/batch/quantity/amount/discount/tax/total, paid amount bottom-right).
8. **Google Calendar** uses the doctor's own connected Google account. Reminders: 30-min popup + 1-hour email.
9. **Reports** page shows appointment, billing, revenue, and others reports — all downloadable as Excel or PDF.
10. **Existing 695 patients** from the Excel file are imported once via migration script; clinic_patient_id counter starts from 800 after import.

---

## STEP-BY-STEP BUILD ORDER FOR THE AGENT

1. **Initialize project**: `npm create vite@latest clinic-portal -- --template react-ts`, install all dependencies
2. **Set up Supabase**: Create project, run the full SQL schema above, enable RLS, create policies
3. **Create all DB types** in `src/types/index.ts`
4. **Build auth** (Login page + ProtectedRoute + role-based redirect)
5. **Build Admin Layout + Sidebar**
6. **Build Admin Dashboard** (stat cards + charts)
7. **Build Patients page** (grid + search + pagination)
8. **Build Create Patient modal** (with phone input + nationality detection + auto patient ID)
9. **Build Patient View** (3 tabs: Appointment, Medical History, General Info)
10. **Build Appointments page** (tabs + table + Book Appointment side panel)
11. **Build Doctors page** (cards + Create Doctor modal)
12. **Build Reports page** (links + individual report views with export)
13. **Build Doctor Layout + Icon Sidebar**
14. **Build Doctor Dashboard**
15. **Build Doctor Appointments** (with Mark Complete + Follow-Up modal + Google Calendar)
16. **Build My Patients** (doctor's patient list + patient detail view)
17. **Build Invoices** (auto-generation + edit + PDF download using exact invoice format)
18. **Build My Profile** (editable fields + Google Calendar connect)
19. **Build Manage Slots** (add/delete slots + time slot grid)
20. **Build patient data migration script** and run it to import 695 existing patients
21. **Configure Cloudflare Pages deployment**
22. **Test all flows end-to-end**
