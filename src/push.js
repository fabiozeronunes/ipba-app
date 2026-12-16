import { supabase } from './supabaseClient'

/* Chave pública VAPID (par gerado — privada fica no Edge Function) */
const VAPID_PUBLIC_KEY = 'BJlKBNWrJk24zEHopHhd3fgL2LnOxLOq0V-CAmmDeC8GKQx-nMWHTsl-cp3lDPbcg8J9TD28PGduNPuGwBfRopM'

const urlBase64ToUint8Array = (base64String) => {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
  const rawData = atob(base64)
  const outputArray = new Uint8Array(rawData.length)
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i)
  }
  return outputArray
}

export const pushSupported = () =>
  'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

/* Registra service worker, pede permissão e salva a inscrição no banco */
export const initPush = async () => {
  try {
    if (!pushSupported()) return false

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return false

    const permission = await Notification.requestPermission()
    if (permission !== 'granted') return false

    const reg = await navigator.serviceWorker.register('/sw.js')

    const sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
    })

    const json = sub.toJSON()
    const { error } = await supabase.from('push_subscriptions').upsert(
      {
        user_email: user.email,
        endpoint: json.endpoint,
        p256dh: json.keys.p256dh,
        auth: json.keys.auth,
      },
      { onConflict: 'endpoint' }
    )

    if (error) {
      console.error('Erro ao salvar inscrição push:', error)
      return false
    }
    return true
  } catch (e) {
    console.error('Erro no push:', e)
    return false
  }
}
