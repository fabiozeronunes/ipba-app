// Supabase Client
import { createClient } from '@supabase/supabase-js'

// URL e chave vêm das variáveis de ambiente do Vercel
const supabaseUrl = process.env.SUPABASE_URL || 'https://qwbeumgbwknmzeoxnrvz.supabase.co'
const supabaseAnonKey = process.env.SUPABASE_ANON_KEY || 'sb_publishable_lAylmI2BmXUYSkD1xK8hGA_3b7e33-5'

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshSession: true,
    storage: typeof window !== 'undefined' ? localStorage : undefined,
  }
})
