import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string;

if (!supabaseUrl || !supabaseAnonKey) {
  // Fails loudly in dev rather than silently making requests that 401.
  console.error(
    'Missing VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY. Copy .env.example to .env.local and fill them in.'
  );
}

// Logins saved by earlier versions live in localStorage and survive closing
// the app. Delete them so nobody stays signed in from before this change.
Object.keys(localStorage)
  .filter((key) => key.startsWith('sb-') && key.includes('-auth-token'))
  .forEach((key) => localStorage.removeItem(key));

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    // sessionStorage survives a refresh but is cleared when the tab or
    // installed app is closed, so reopening asks for email and password.
    persistSession: true,
    storage: window.sessionStorage,
  },
});