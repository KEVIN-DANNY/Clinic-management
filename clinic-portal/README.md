# AyushVaidya Wellness Clinic Portal

A modern, comprehensive clinic management system designed for healthcare professionals and administrative staff. Built with React, TypeScript, Tailwind CSS, and Supabase.

## ✨ Features

### 👨‍⚕️ Doctor Portal
- **Dashboard Overview:** Quick glance at today's appointments, upcoming schedules, and recent patients.
- **Appointment Management:** View, filter, and manage appointments seamlessly. Smart highlighting for incoming bookings.
- **Dynamic Slot Generation:** Create consultation slots dynamically based on customizable time intervals and consultation types.
- **Digital Prescriptions:** Built-in prescription builder with PDF generation and printing support.
- **Patient Management:** Access complete medical histories, existing conditions, and past prescriptions.
- **Invoice Tracking:** View patient invoices and track payment statuses.
- **Profile Management:** Update specializations, experience, and consultation fees.

### 🏢 Admin Portal
- **Global Dashboard:** Track total patients, active doctors, revenue, and daily appointments with interactive charts.
- **Doctor Management:** Add, edit, or remove doctors. Manage system access securely.
- **Patient Records:** Comprehensive database for all clinic patients with advanced search and filtering.
- **Centralized Settings:** Configure clinic-wide pricing, consultation types, and specialized tags in real-time.
- **Advanced Reporting:** Export detailed financial and operational reports directly to Excel (XLSX).

## 🔒 Security & Architecture
- **Supabase Backend:** Utilizes Supabase PostgreSQL for secure, scalable database management.
- **Role-Based Access Control (RBAC):** Strict separation between `admin` and `doctor` roles.
- **Edge Functions:** Admin operations (user creation/deletion) are securely handled via server-side Supabase Edge Functions, preventing client-side vulnerability.
- **Data Protection:** Implemented Row Level Security (RLS) and strict input sanitization.
- **SPA Routing:** Configured for seamless deployment on Cloudflare Pages.

## 🚀 Tech Stack

- **Frontend Framework:** React 19 + TypeScript + Vite
- **Styling:** Tailwind CSS + Lucide React Icons
- **State Management:** Zustand
- **Database & Auth:** Supabase + Supabase Edge Functions
- **Forms & Validation:** React Hook Form + Zod
- **Utilities:** Date-fns, Recharts, SheetJS (XLSX)

## 🛠️ Local Development

1. **Clone the repository**
   ```bash
   git clone <your-repo-url>
   cd clinic-portal
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Set up Environment Variables**
   Create a `.env.local` file in the root directory:
   ```env
   VITE_SUPABASE_URL=your_supabase_project_url
   VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
   ```
   *(Note: The Service Role Key should never be placed in the client environment variables).*

4. **Run the development server**
   ```bash
   npm run dev
   ```

## ☁️ Deployment (Cloudflare Pages)

This project is optimized for deployment on Cloudflare Pages.

1. Connect your GitHub repository to Cloudflare Pages.
2. Set the build command to `npm run build`.
3. Set the output directory to `dist`.
4. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` to the Cloudflare environment variables settings.
5. Deploy! 

*(Routing and security headers are automatically handled by the included `public/_redirects` and `public/_headers` files).*
