import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';


const supabaseUrl = 'https://gbuzzhugqyyqkbxoncff.supabase.co'; 
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImdidXp6aHVncXl5cWtieG9uY2ZmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY5OTIxOTMsImV4cCI6MjExMjU2ODE5M30.RiZbKzDZLe7xwRwOixNVsGdfLm8abMBh6D213Mj8XdU';

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: AsyncStorage, 
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});