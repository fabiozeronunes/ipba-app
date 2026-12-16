// ===== Edge Function: generate-verse =====
// Cole este código no Dashboard → Edge Functions → função "generate-verse"
// Secret necessária (Dashboard → Edge Functions → Secrets):
//   GROQ_API_KEY = <chave criada em console.groq.com>
//
// Gera um versículo bíblico por IA (Groq) e devolve { verse_text, reference }

import { serve } from 'https://deno.land/std@0.224.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })

serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'method not allowed' }, 405)

  // --- Precisa estar logado ---
  const authHeader = req.headers.get('Authorization') ?? ''
  if (!authHeader.startsWith('Bearer ')) return json({ error: 'unauthorized' }, 401)

  const url = Deno.env.get('SUPABASE_URL')!
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!
  const caller = createClient(url, anonKey, {
    global: { headers: { Authorization: authHeader } },
  })
  const { data: { user }, error: authError } = await caller.auth.getUser()
  if (authError || !user) return json({ error: 'unauthorized' }, 401)

  const groqKey = Deno.env.get('GROQ_API_KEY')
  if (!groqKey) return json({ error: 'GROQ_API_KEY não configurada' }, 500)

  const { theme } = await req.json().catch(() => ({ theme: '' }))

  const prompt = theme
    ? `Escolha um versículo bíblico real sobre: ${theme}.`
    : 'Escolha um versículo bíblico real e marcante, no estilo de um versículo do dia.'

  try {
    const r = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${groqKey}`,
      },
      body: JSON.stringify({
        model: 'llama-3.3-70b-versatile',
        temperature: 0.9,
        response_format: { type: 'json_object' },
        messages: [
          {
            role: 'system',
            content:
              'Você é um assistente bíblico. Escolha UM versículo real da Bíblia ' +
              '(prefira a Almeida Revista e Corrigida). Responda SOMENTE com JSON: ' +
              '{"verse_text": "texto do versículo entre aspas", "reference": "Livro Capítulo:Versículo"}. ' +
              'Nada além do JSON. A referência precisa estar correta.',
          },
          { role: 'user', content: prompt },
        ],
      }),
    })

    if (!r.ok) {
      const errText = await r.text()
      console.error('Groq error:', r.status, errText)
      return json({ error: `Falha na IA (${r.status})` }, 502)
    }

    const data = await r.json()
    const content = data?.choices?.[0]?.message?.content ?? ''
    let parsed: { verse_text?: string; reference?: string }
    try {
      parsed = JSON.parse(content)
    } catch {
      return json({ error: 'Resposta da IA em formato inválido.' }, 502)
    }

    if (!parsed.verse_text || !parsed.reference) {
      return json({ error: 'IA não devolveu versículo completo. Tente de novo.' }, 502)
    }

    return json({
      verse_text: String(parsed.verse_text).trim(),
      reference: String(parsed.reference).trim(),
    })
  } catch (e) {
    console.error('Erro generate-verse:', e)
    return json({ error: 'Erro ao chamar a IA.' }, 500)
  }
})
