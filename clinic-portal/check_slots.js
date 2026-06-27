const url = process.env.VITE_SUPABASE_URL;
const key = process.env.VITE_SUPABASE_ANON_KEY;

async function check() {
  const res = await fetch(`${url}/rest/v1/appointments?select=*`, {
    headers: {
      'apikey': key,
      'Authorization': `Bearer ${key}`
    }
  });
  const apps = await res.json();
  console.log('All Appointments:', apps.map(a => ({ id: a.id, status: a.appointment_status, date: a.date, time: a.time, doc: a.doctor_id })));

  const slotsRes = await fetch(`${url}/rest/v1/doctor_slots?date=eq.2026-06-27&select=*`, {
    headers: {
      'apikey': key,
      'Authorization': `Bearer ${key}`
    }
  });
  const slots = await slotsRes.json();
  console.log('All slots for 2026-06-27:', slots.map(s => ({ id: s.id, time: s.start_time, booked: s.is_booked })));
}

check();
