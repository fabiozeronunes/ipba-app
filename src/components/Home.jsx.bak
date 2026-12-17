import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../supabaseClient'
import { Icon } from './Icon'

/* YouTube: extrai ID e thumbnail */
const ytId = (url) => {
  const m = String(url || '').match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{11})/
  )
  return m ? m[1] : null
}

const ytThumb = (url) => `https://img.youtube.com/vi/${ytId(url)}/hqdefault.jpg`

const Home = () => {
  const navigate = useNavigate()
  const [user, setUser] = useState(null)
  const [role, setRole] = useState('membro')
  const [loading, setLoading] = useState(true)

  /* Feed da home */
  const [videos, setVideos] = useState([])
  const [anns, setAnns] = useState([])
  const [events, setEvents] = useState([])
  const [annDraft, setAnnDraft] = useState({ title: '', body: '' })
  const [showAnnForm, setShowAnnForm] = useState(false)
  const [playing, setPlaying] = useState(null)
  const [feedError, setFeedError] = useState('')
  const [shareCopy, setShareCopy] = useState('')
  const [testMsg, setTestMsg] = useState('')
  const [verse, setVerse] = useState(null) /* versículo do dia */

  /* Teste de push local: mostra notificação igual o push real */
  const testPush = async () => {
    setTestMsg('')
    try {
      if (!('Notification' in window)) {
        setTestMsg('Navegador não suporta notificações.')
        return
      }

      let perm = Notification.permission
      if (perm === 'default') perm = await Notification.requestPermission()
      if (perm !== 'granted') {
        setTestMsg('Permissão negada. Ative notificações nas configurações do navegador.')
        return
      }

      const title = 'IPBA - Teste de push'
      const body = 'Assim aparece a notificação push da igreja. Toque para abrir o app.'

      if ('serviceWorker' in navigator) {
        try {
          const reg =
            (await navigator.serviceWorker.getRegistration()) ||
            (await navigator.serviceWorker.register('/sw.js'))
          await reg.showNotification(title, {
            body,
            icon: '/icon-192.png',
            badge: '/icon-192.png',
            data: { url: '/home' },
          })
          setTestMsg('Notificação de teste enviada.')
          return
        } catch (e) {
          console.warn('Service worker falhou, usando Notification direto:', e)
        }
      }

      new Notification(title, { body, icon: '/icon-192.png' })
      setTestMsg('Notificação de teste enviada.')
    } catch (e) {
      setTestMsg(`Erro ao testar: ${e.message}`)
    }
  }

  const isLeader = ['admin', 'pastor', 'presbitero', 'diakono'].includes(role)

  useEffect(() => {
    const checkAuth = async () => {
      const { data: { user: currentUser } } = await supabase.auth.getUser()
      if (!currentUser) {
        navigate('/')
        return
      }
      setUser(currentUser)
      setRole(currentUser.user_metadata?.function_role || 'membro')
      setLoading(false)
      fetchFeed()
    }
    checkAuth()
  }, [navigate])

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') setPlaying(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  /* Vídeos de culto + informativos + eventos + versículo */
  const fetchFeed = async () => {
    try {
      const today = new Date().toISOString().slice(0, 10)
      const [vid, an, ev, vs] = await Promise.all([
        supabase.from('worship_services')
          .select('*')
          .not('video_url', 'is', null)
          .order('date', { ascending: false })
          .limit(10),
        supabase.from('announcements')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(10),
        supabase.from('events')
          .select('*')
          .gte('event_date', new Date().toISOString())
          .order('event_date', { ascending: true })
          .limit(4),
        supabase.from('verse_of_day')
          .select('*')
          .lte('verse_date', today)
          .order('verse_date', { ascending: false })
          .limit(1)
          .maybeSingle(),
      ])
      if (!vid.error) setVideos(vid.data || [])
      if (!an.error) setAnns(an.data || [])
      if (!ev.error) setEvents(ev.data || [])
      if (!vs.error) setVerse(vs.data || null)
      if (vid.error || an.error || ev.error) {
        setFeedError('Informativos/Eventos ainda não criados no banco: rode o arquivo RODAR_NO_SUPABASE.sql no SQL Editor do Supabase.')
      }
    } catch (e) {
      console.error('Error fetching feed:', e)
    }
  }

  const addAnn = async (e) => {
    e.preventDefault()
    setFeedError('')
    const { error } = await supabase.from('announcements').insert([annDraft])
    if (error) setFeedError(error.message)
    else {
      setAnnDraft({ title: '', body: '' })
      setShowAnnForm(false)
      fetchFeed()
    }
  }

  const removeAnn = async (ann) => {
    if (!window.confirm(`Excluir o informativo "${ann.title}"?`)) return
    const { error } = await supabase.from('announcements').delete().eq('id', ann.id)
    if (error) setFeedError(error.message)
    else fetchFeed()
  }

  const openVideo = (v) => {
    if (ytId(v.video_url)) setPlaying(v)
    else window.open(v.video_url, '_blank', 'noopener')
  }

  /* Vídeo de exemplo: aparece só enquanto a Home não tem vídeo real */
  const demoVideo = {
    id: 'demo-example',
    title: 'Louvor: Uma Hora de Louvores (vídeo de exemplo)',
    date: new Date().toISOString(),
    type: 'gravado',
    video_url: 'https://www.youtube.com/watch?v=FH-ImSBEcK8',
  }
  const feedVideos = videos.length > 0 ? videos : [demoVideo]

  if (loading) {
    return (
      <div className="app-shell">
        <main className="page">
          <div className="empty">
            <h4>Carregando...</h4>
          </div>
        </main>
      </div>
    )
  }

  return (
    <div className="app-shell">
      {/* ===== HEADER ===== */}
      <header className="appbar">
        <div className="appbar-inner">
          <div className="brand">
            <img
              src="/logo.png"
              alt="Igreja Presbiteriana de Aquárius"
              className="brand-logo"
            />
          </div>

          <div className="appbar-user">
            <div className="appbar-avatar">
              <Icon name="user" />
            </div>
            <span className="role-badge" style={{ background: getRoleColor(role) }}>
              {getRoleLabel(role)}
            </span>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => navigate('/profile')}
            >
              Perfil
            </button>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={async () => {
                await supabase.auth.signOut()
                navigate('/')
              }}
              aria-label="Sair do app"
            >
              Sair
            </button>
          </div>
        </div>
      </header>

      {/* ===== CONTEÚDO ===== */}
      <main className="page page--home">
        {feedError && isLeader && (
          <div className="form-alert" role="alert">
            {feedError}
          </div>
        )}

        {/* ===== TESTE DE PUSH (somente admin) ===== */}
        {role === 'admin' && (
        <div
          style={{
            display: 'flex',
            gap: 10,
            alignItems: 'center',
            flexWrap: 'wrap',
            marginBottom: 12,
          }}
        >
          <button type="button" className="btn btn-ghost btn-small" onClick={testPush}>
            Testar push
          </button>
          {testMsg && (
            <small style={{ fontSize: '11px', color: '#666' }}>{testMsg}</small>
          )}
        </div>
        )}

        {/* ===== VÍDEOS DE CULTO (estilo YouTube) ===== */}
        <section className="feed-section" aria-label="Vídeos de culto">
          <div className="feed-head">
            <h3 className="feed-title">Vídeos de Culto</h3>
            <button type="button" className="btn-link" onClick={() => navigate('/cults')}>
              Ver todos
            </button>
          </div>

          {feedVideos.length === 0 ? (
            <div className="empty">
              <h4>Nenhum vídeo publicado</h4>
              <p>Registre um culto com URL de vídeo em Cultos.</p>
            </div>
          ) : (
            <div className="list">
              {feedVideos.map((v) => {
                const id = ytId(v.video_url)
                return (
                  <button
                    type="button"
                    className="video-card"
                    key={v.id}
                    onClick={() => openVideo(v)}
                    aria-label={`Assistir: ${v.title}`}
                  >
                    <span className="video-thumb">
                      {id ? (
                        <img src={ytThumb(v.video_url)} alt="" loading="lazy" />
                      ) : (
                        <span className="video-thumb-fallback">
                          <Icon name="play" />
                        </span>
                      )}
                      <span className="video-play" aria-hidden="true">
                        <Icon name="play" />
                      </span>
                    </span>
                    <span className="video-info">
                      <span className="video-title">{v.title}</span>
                      <span className="video-meta">
                        {v.date ? new Date(v.date).toLocaleDateString('pt-BR') : ''}
                        {v.type ? ` · ${v.type}` : ''}
                      </span>
                    </span>
                  </button>
                )
              })}
            </div>
          )}
        </section>

      {/* ===== VERSÍCULO DO DIA (embaixo dos vídeos) ===== */}
      {verse && (
        <div
          style={{
            background: '#173541',
            color: '#ffffff',
            borderRadius: 12,
            padding: '16px 18px',
            marginBottom: 16,
            marginTop: 12,
          }}
        >
          <div
            style={{
              fontSize: 11,
              textTransform: 'uppercase',
              letterSpacing: '0.06em',
              opacity: 0.75,
              marginBottom: 8,
            }}
          >
            Versículo do dia
          </div>
          <p style={{ margin: 0, fontSize: 15, lineHeight: 1.55 }}>
            “{verse.verse_text}”
          </p>
          <div style={{ marginTop: 10, fontSize: 13, fontWeight: 700 }}>
            — {verse.reference}
          </div>
          {shareCopy ? (
            <small style={{ color: '#666', fontSize: '11px' }}>
              Copiado! {shareCopy}
            </small>
          ) : (
            <button
              type="button"
              className="btn btn-ghost btn-small"
              onClick={() => {
                if (navigator.share) {
                  navigator
                    .share({
                      title: 'Versículo do Dia IPBA',
                      text: `"${verse.verse_text}" — ${verse.reference}`,
                      url: window.location.href,
                    })
                    .then(() => setShareCopy('� link enviado'))
                    .catch((e) => {
                      console.warn('Share failed', e)
                      fallbackCopy()
                    })
                } else {
                  fallbackCopy()
                }
              }}
            >
              Compartilhar
            </button>
          )}
        </div>
      )}

      {/* ===== EVENTOS ===== */}
        <section className="feed-section" aria-label="Eventos">
          <div className="feed-head">
            <h3 className="feed-title">Eventos</h3>
            <button type="button" className="btn-link" onClick={() => navigate('/events')}>
              Ver todos
            </button>
          </div>

          {events.length === 0 ? (
            <div className="empty">
              <h4>Nenhum evento marcado</h4>
              <p>Volte em breve — em breve teremos novidades.</p>
            </div>
          ) : (
            <div className="list">
              {events.map((ev) => {
                // Extrai ID do YouTube se houver vídeo
                const ytId = (url) => {
                  const m = String(url).match(
                    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{11})/
                  )
                  return m ? m[1] : null
                }
                const hasVideo = ytId(ev.video_url)
                // Usa banner_url se disponível, senão YouTube, senão ícone padrão
                const hasBanner = ev.banner_url && ev.banner_url.trim().length > 0

                return (
                  <article className="item" key={ev.id}>
                    <div className="item-head" style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '8px 0', borderBottom: '1px solid #ececec' }}>
                      <div style={{ width: 32, height: 32, borderRadius: 6, background: '#0e2f57', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontSize: 12 }}>
                        {hasBanner ? (
                          <img
                            src={ev.banner_url}
                            alt={ev.title}
                            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                          />
                        ) : hasVideo ? (
                          <img
                            src={`https://img.youtube.com/vi/${ytId(ev.video_url)}/hqdefault.jpg`}
                            alt={ev.title}
                            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                          />
                        ) : (
                          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                            <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                            <path d="M1 1l22 22" />
                            <path d="M9.9 9.9a3 3 0 1 0 4.2 4.2" />
                          </svg>
                        )}
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <h4 className="item-title" style={{ margin: 0, fontSize: 13, color: '#173541' }}>
                          {ev.title}
                        </h4>
                        <div style={{ fontSize: 10, color: '#555' }}>
                          {ev.date && (
                            <span>
                              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round">
                                <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                                <line x1="16" y1="2" x2="16" y2="10" />
                                <line x1="16" y1="14" x2="16" y2="22" />
                              </svg>
                              {new Date(ev.event_date).toLocaleDateString('pt-BR', {
                                day: '2-digit',
                                month: '2-digit',
                                year: 'numeric',
                              })}
                            </span>
                          )}
                          {ev.location && <span style={{ marginLeft: 6 }}>• {ev.location}</span>}
                        </div>
                      </div>
                      <span className="badge badge-green">Próximo</span>
                    </div>
                    <div className="item-meta">
                      <span>
                        {new Date(ev.event_date).toLocaleString('pt-BR', {
                          day: '2-digit',
                          month: '2-digit',
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                      {ev.location && <span>Local: {ev.location}</span>}
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </section>

        {/* ===== INFORMATIVOS ===== */}
        <section className="feed-section" aria-label="Informativos">
          <div className="feed-head">
            <h3 className="feed-title">Informativos</h3>
          </div>

          {isLeader && showAnnForm && (
            <form className="panel panel-nested" onSubmit={addAnn}>
              <div className="field">
                <label htmlFor="an-title">Título</label>
                <input
                  id="an-title"
                  type="text"
                  placeholder="Ex.: Culto de domingo às 18h"
                  value={annDraft.title}
                  onChange={(e) => setAnnDraft({ ...annDraft, title: e.target.value })}
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="an-body">Mensagem</label>
                <textarea
                  id="an-body"
                  placeholder="Texto do informativo"
                  value={annDraft.body}
                  onChange={(e) => setAnnDraft({ ...annDraft, body: e.target.value })}
                  rows={3}
                  required
                />
              </div>
              <button type="submit" className="btn btn-block">Publicar</button>
            </form>
          )}

          {anns.length === 0 ? (
            <div className="empty">
              <h4>Nenhum informativo</h4>
              <p>{isLeader ? 'Publique o primeiro com "+ Novo".' : 'Volte em breve.'}</p>
            </div>
          ) : (
            <div className="list">
              {anns.map((ann) => (
                <article className="item" key={ann.id}>
                  <div className="item-head">
                    <h4 className="item-title">{ann.title}</h4>
                    <span className="badge badge-blue">Informativo</span>
                  </div>
                  {ann.body && <p className="item-desc">{ann.body}</p>}
                  <div className="item-meta">
                    <span>
                      {ann.created_at
                        ? new Date(ann.created_at).toLocaleDateString('pt-BR')
                        : ''}
                    </span>
                  </div>
                  {isLeader && (
                    <div className="item-actions">
                      <button
                        type="button"
                        className="btn btn-danger-ghost btn-small"
                        onClick={() => removeAnn(ann)}
                      >
                        Excluir
                      </button>
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
      </main>

      {/* ===== MODAL DE VÍDEO ===== */}
      {playing && (
        <div
          className="modal-overlay"
          onClick={() => setPlaying(null)}
          role="dialog"
          aria-modal="true"
          aria-label={playing.title}
        >
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="modal-bar">
              <span className="modal-title">{playing.title}</span>
              <button
                type="button"
                className="modal-close"
                onClick={() => setPlaying(null)}
                aria-label="Fechar vídeo"
              >
                Fechar
              </button>
            </div>
            <div className="modal-frame">
              <iframe
                src={`https://www.youtube.com/embed/${ytId(playing.video_url)}?autoplay=1`}
                title={playing.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
          </div>
        </div>
      )}

      {/* ===== MENU INFERIOR: renderizado por BottomNav em App.jsx ===== */}
    </div>
  )
}

/* Labels e cores de role */
const getRoleLabel = (role) => {
  const roles = {
    admin: 'Administrador',
    pastor: 'Pastor',
    membro: 'Membro',
    lider_celula: 'Líder de Célula',
    presbitero: 'Presbítero',
    diakono: 'Diácono',
    visitante: 'Visitante',
  }
  return roles[role] || role
}

const fallbackCopy = () => {
  const text = `"${verse.verse_text}" — ${verse.reference}`
  if (!navigator.clipboard) {
    setShareCopy('API não suportada')
    return
  }
  navigator.clipboard.writeText(text).then(() => {
    setShareCopy('📋 copiado')
  }).catch(() => {
    setShareCopy('Erro ao copiar')
  })
}

const getRoleColor = (role) => {
  const colors = {
    admin: '#e53935',
    pastor: '#b26a00',
    membro: '#3182ce',
    lider_celula: '#38a169',
    presbitero: '#6a3ab2',
    diakono: '#6a3ab2',
    visitante: '#5f5f5f',
  }
  return colors[role] || '#5f5f5f'
}

export default Home
