// ===== Edge Function: upload-image =====
// Função para upload de imagens com URL assinada
// Usage: POST with form-data 'file' (base64 or File object)
// Returns: { url: string, path: string }

import { serve } from 'https://deno.land/std@0.224.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })

serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'method not allowed' }, 405)

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!
  const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  const supabase = createClient(supabaseUrl, supabaseKey)

  try {
    // Parse form data
    const contentType = req.headers.get('content-type') ?? ''
    const formData = await req.formData()
    const file = formData.get('file') as File | null

    if (!file) return json({ error: 'No file provided' }, 400)

    // Converter File para Buffer
    const bytes = await file.arrayBuffer()
    const buffer = Buffer.from(bytes)

    // Gerar nome único para o arquivo
    const fileExt = file.name.split('.').pop() || 'png'
    const fileName = `${Date.now()}-${Math.random().toString(36).substring(2, 8)}.${fileExt}`
    const filePath = `event-banners/${fileName}`

    // Upload para o bucket 'imagens-evento'
    const { data, error } = await supabase.storage
      .from('imagens-evento')
      .upload(filePath, buffer, {
        cacheControl: 'public, max-age=31536000',
        contentType: file.type,
        upsert: false,
      })

    if (error) {
      console.error('Upload error:', error)
      return json({ error: error.message }, 500)
    }

    // Gerar URL assinada (funciona com bucket privado ou público)
    // Usa getSignedUrl para URLs seguras que expiram em 24h
    const { data: signedUrl } = supabase.storage
      .from('imagens-evento')
      .getSignedUrl(filePath, 86400) // 24 hours in seconds

    // A URL assinada já vem completa, mas getPublicUrl pode ser mais simples se bucket for público
    // Alternativa descomentada abaixo se bucket for público:
    // const { data: signedUrl } = supabase.storage
    //   .from('imagens-evento')
    //   .getPublicUrl(filePath)

    // Alternativa: URL assinada com expiry
    // const { data: signedUrl } = supabase.storage
    //   .from('event-banners')
    //   .getSignedUrl(filePath, 86400) // 24 hours

    return json({
      url: signedUrl.publicUrl,
      path: filePath,
      key: data?.key ?? filePath,
    })
  } catch (err) {
    console.error('Erro no upload:', err)
    return json({ error: 'Erro interno do servidor' }, 500)
  }
})