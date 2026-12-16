// ===== Edge Function: send-push =====
// Cole este código no Dashboard → Edge Functions → função "send-push"
// Secrets necessários (Dashboard → Edge Functions → Secrets):
//   VAPID_PRIVATE_KEY = YOCgTf67GQ3gKRz9e4IFLzL_8ZZhSueGUBISXt-fRro
//   PUSH_SECRET       = 9a4cb1654601e2834e514d00234e395b09585f6cee68bdd9
//
// Envia por:
//   1) App (JWT do líder) — push manual
//   2) pg_cron (header x-push-secret) — push agendado

import { serve } from 'https://deno.land/std@0.224.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import webpush from 'npm:web-push@3.6.7'

const VAPID_PUBLIC = 'BJlKBNWrJk24zEHopHhd3fgL2LnOxLOq0V-CAmmDeC8GKQx-nMWHTsl-cp3lDPbcg8J9TD28PGduNPuGwBfRopM'
const VAPID_SUBJECT = 'mailto:fabiozeronunes@gmail.com'

webpush.setVapidDetails(
  VAPID_SUBJECT,
  VAPID_PUBLIC,
  Deno.env.get('VAPID_PRIVATE_KEY') ?? ''
)

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })

const LEADER_ROLES = ['admin', 'pastor', 'presbitero', 'diakono']

serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'method not allowed' }, 405)

  const url = Deno.env.get('SUPABASE_URL')!
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  const admin = createClient(url, serviceKey)

  // --- Quem chamou: pg_cron (segredo) ou usuário logado (JWT) ---
  const pushSecret = Deno.env.get('PUSH_SECRET') ?? ''
  const isCron =
    pushSecret.length > 0 && req.headers.get('x-push-secret') === pushSecret

  let senderEmail = 'cron'
  if (!isCron) {
    const authHeader = req.headers.get('Authorization') ?? ''
    const caller = createClient(url, anonKey, {
      global: { headers: { Authorization: authHeader } },
    })
    const { data: { user }, error: authError } = await caller.auth.getUser()
    if (authError || !user) return json({ error: 'unauthorized' }, 401)

    const role = user.user_metadata?.function_role || 'membro'
    if (!LEADER_ROLES.includes(role)) return json({ error: 'forbidden' }, 403)
    senderEmail = user.email ?? 'unknown'
  }

  // --- Payload ---
  const { title, body, audience, target, scheduled_id } = await req.json()
  if (!title) return json({ error: 'title required' }, 400)

  // --- Inscritos ---
  const { data: subs, error: subsError } = await admin
    .from('push_subscriptions')
    .select('*')
  if (subsError) return json({ error: subsError.message }, 500)

  // --- Público-alvo: 'all' | 'role' | 'members' ---
  let emails: string[] | null = null
  if (audience === 'role' && target) {
    const { data: mem } = await admin
      .from('members')
      .select('email')
      .eq('function_role', target)
    emails = (mem ?? []).map((m) => (m.email ?? '').toLowerCase())
  } else if (audience === 'members' && Array.isArray(target)) {
    emails = target.map((e) => String(e).toLowerCase())
  }

  const targets =
    emails === null
      ? subs
      : subs.filter((s) => emails.includes((s.user_email ?? '').toLowerCase()))

  // --- Envio ---
  const payload = JSON.stringify({
    title,
    body: body ?? '',
    url: '/announcements',
  })

  let sent = 0
  let failed = 0
  const stale: string[] = []

  for (const s of targets) {
    try {
      await webpush.sendNotification(
        { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
        payload
      )
      sent += 1
    } catch (err) {
      failed += 1
      if (err?.statusCode === 404 || err?.statusCode === 410) stale.push(s.id)
    }
  }

  // Remove inscrições expiradas (endpoint morto)
  if (stale.length) {
    await admin.from('push_subscriptions').delete().in('id', stale)
  }

  // --- Envio agendado: marca como enviado ---
  if (scheduled_id) {
    await admin
      .from('push_scheduled')
      .update({ status: 'sent', sent, failed })
      .eq('id', scheduled_id)
      .eq('status', 'pending')
  }

  // --- Log ---
  await admin.from('push_log').insert({
    title,
    body: body ?? '',
    audience: audience ?? 'all',
    target: target ?? null,
    sent,
    failed,
    created_by: senderEmail,
  })

  return json({ sent, failed, total: targets.length })
})
