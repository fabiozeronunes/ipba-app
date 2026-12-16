// Supabase Client
import { createClient } from '@supabase/supabase-js'

// TODO: Add your Supabase project URL and anon key
// These should be environment variables in production
const supabaseUrl = 'https://qwbeumgbwknmzeoxnrvz.supabase.co'
const supabaseAnonKey = 'sb_publishable_lAylmI2BmXUYSkD1xK8hGA_3b7e33-5'

export const supabase = createClient(supabaseUrl, supabaseAnonKey)