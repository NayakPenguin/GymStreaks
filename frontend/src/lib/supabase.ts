// Supabase client. Configured from frontend/.env.local (see .env.example).
// If the URL or publishable key is missing, `supabase` is null and the app runs in demo mode with sample data.
import 'react-native-url-polyfill/auto';
import { AppState, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, SupabaseClient } from '@supabase/supabase-js';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export const supabase: SupabaseClient | null =
  url && key
    ? createClient(url, key, {
        auth: {
          storage: AsyncStorage, // keeps you signed in between launches
          autoRefreshToken: true,
          persistSession: true,
          detectSessionInUrl: Platform.OS === 'web',
          flowType: 'pkce', // Google sign-in returns a one-time ?code= that is exchanged for a session
        },
      })
    : null;

export const backendEnabled = !!supabase;

// Public auth settings (e.g. whether Google sign-in is switched on). Null if they can't be read.
export async function fetchAuthSettings(): Promise<{ google: boolean } | null> {
  if (!url || !key) return null;
  try {
    const res = await fetch(`${url}/auth/v1/settings`, { headers: { apikey: key } });
    const data = (await res.json()) as { external?: Record<string, boolean> };
    return { google: !!data.external?.google };
  } catch {
    return null;
  }
}

// Refresh the session token only while the app is in the foreground (Supabase's recommendation for React Native).
if (supabase && Platform.OS !== 'web') {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}
