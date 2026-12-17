import { useState, useEffect } from 'react'
import { supabase } from '../supabaseClient'
import AppBar from './AppBar'
import { Icon } from './Icon'

const emptyDraft = {
  title: '', event_date: '',
  cep: '', rua: '', numero: '', bairro: '', cidade: '', estado: '',
  description: '', banner_url: '',
}

/* Erros do PostgREST em português amigável */
const friendly = (err) => {
  if (err.code === 'PGRST204') {
    return 'Coluna nova (banner/endereço) não existe no banco. Rode o RODAR_NO_SUPABASE.sql atualizado no SQL Editor do Supabase.'
  }
  if (err.code === 'PGRST205') {
    return 'Tabela de eventos ainda não existe no banco. Rode o arquivo RODAR_NO_SUPABASE.sql no SQL Editor do Supabase.'
  }
  return err.message
}

/* ISO -> valor de input datetime-local (hora local) */
const toLocalInput = (iso) => {
  const d = new Date(iso)
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/* Máscara de CEP: 12345-678 */
const fmtCep = (v) => {
  const d = String(v).replace(/\D/g, '').slice(0, 8)
  return d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d
}

/* Monta o endereço completo gravado em location (usado no card e na rota) */
const composeLocation = (d) => {
  const line1 = [d.rua, d.numero].filter(Boolean).join(', ')
  const cityUf = [d.cidade, d.estado].filter(Boolean).join(' - ')
  const line2 = [d.bairro, cityUf].filter(Boolean).join(', ')
  return [line1, line2].filter(Boolean).join(', ') || null
}

const Events = ({ adminView = false }) => {
  const [events, setEvents] = useState([])
  const [loading, setLoading] = useState(true)
  const [role, setRole] = useState('membro')
  const [error, setError] = useState('')
  const [ok, setOk] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [editId, setEditId] = useState(null)
  const [draft, setDraft] = useState(emptyDraft)
  const [cepStatus, setCepStatus] = useState('') /* '', loading, ok, notfound, error */
  const [brokenBanners, setBrokenBanners] = useState({}) /* id -> true quando URL falha */
  const [uploadInProgress, setUploadInProgress] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)

  /* Gestão de eventos: somente admin na área admin */
  const canManage = adminView && role === 'admin'

  useEffect(() => {
    fetchEvents()
    const loadMe = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      setRole(user?.user_metadata?.function_role || 'membro')
    }
    loadMe()
  }, [])

  const fetchEvents = async () => {
    const { data, error } = await supabase
      .from('events')
      .select('*')
      .order('event_date', { ascending: false })

    setLoading(false)
    if (error) setError(friendly(error))
    else setEvents(data || [])
  }

  const resetForm = () => {
    setDraft(emptyDraft)
    setEditId(null)
    setShowForm(false)
    setCepStatus('')
  }

  /* ===== Busca endereço pelo CEP (ViaCEP) ===== */
  const lookupCep = async (rawCep = draft.cep) => {
    const digits = String(rawCep).replace(/\D/g, '')
    if (digits.length !== 8) {
      setCepStatus('error')
      return
    }
    setCepStatus('loading')
    try {
      const res = await fetch(`https://viacep.com.br/ws/${digits}/json/`)
      const data = await res.json()
      if (data.erro) {
        setCepStatus('notfound')
        return
      }
      setDraft((d) => ({
        ...d,
        rua: data.logradouro || d.rua,
        bairro: data.bairro || d.bairro,
        cidade: data.localidade || d.cidade,
        estado: data.uf || d.estado,
      }))
      setCepStatus('ok')
    } catch (e) {
      console.error('Error fetching CEP:', e)
      setCepStatus('error')
    }
  }

  const onCepChange = (value) => {
    const formatted = fmtCep(value)
    setDraft((d) => ({ ...d, cep: formatted }))
    setCepStatus('')
    if (formatted.replace(/\D/g, '').length === 8) lookupCep(formatted)
  }

  const saveEvent = async (e) => {
    e.preventDefault()
    setError('')
    setOk('')

    const payload = {
      title: draft.title,
      event_date: new Date(draft.event_date).toISOString(),
      location: composeLocation(draft),
      cep: draft.cep || null,
      rua: draft.rua || null,
      numero: draft.numero || null,
      bairro: draft.bairro || null,
      cidade: draft.cidade || null,
      estado: draft.estado || null,
      description: draft.description || null,
      banner_url: draft.banner_url || null,
    }

    const { error } = editId
      ? await supabase.from('events').update(payload).eq('id', editId)
      : await supabase.from('events').insert([payload])

    if (error) {
      setError(friendly(error))
    } else {
      setOk(editId ? 'Evento atualizado.' : 'Evento criado.')
      resetForm()
      fetchEvents()
    }
  }

  const startEdit = (ev) => {
    setError('')
    setOk('')
    setCepStatus('')
    setEditId(ev.id)
    setShowForm(true)
    setDraft({
      title: ev.title || '',
      event_date: toLocalInput(ev.event_date),
      cep: ev.cep || '',
      rua: ev.rua || '',
      numero: ev.numero || '',
      bairro: ev.bairro || '',
      cidade: ev.cidade || '',
      estado: ev.estado || '',
      /* evento antigo só tem o endereço montado: reaproveita como rua */
      description: ev.description || '',
      banner_url: ev.banner_url || '',
      ...(ev.rua || ev.bairro || ev.cidade
        ? {}
        : { rua: ev.location || '' }),
    })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const removeEvent = async (ev) => {
    setError('')
    if (!window.confirm(`Excluir o evento "${ev.title}"?`)) return

    const { error } = await supabase.from('events').delete().eq('id', ev.id)
    if (error) setError(friendly(error))
    else {
      setOk('Evento excluído.')
      if (editId === ev.id) resetForm()
      fetchEvents()
    }
  }

  /* Upload de banner para o Supabase Storage via Edge Function */
  const uploadBanner = async () => {
    setUploadInProgress(true)

    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return setUploadInProgress(false)

      // Abrir seletor de arquivo
      const fileInput = document.createElement('input')
      fileInput.type = 'file'
      fileInput.accept = 'image/*'
      fileInput.click()

      fileInput.onchange = async (e) => {
        const file = e.target.files?.[0]
        if (!file) return setUploadInProgress(false)

        setUploadProgress(0)
        const formData = new FormData()
        formData.append('file', file)

        // Edge Function URL
        const fnUrl = `${supabaseUrl}/functions/v1/upload-image`

        // Fetch direto para a Edge Function
        const res = await fetch(fnUrl, {
          method: 'POST',
          body: formData,
          headers: {
            'apikey': supabaseAnonKey,
            'Authorization': `Bearer ${supabaseAnonKey}`
          }
        })

        const result = await res.json()

        if (res.ok && result?.url) {
          setDraft((d) => ({
            ...d,
            banner_url: result.url,
          }))
          setUploadProgress(100)
          setTimeout(() => setUploadInProgress(false), 500)
        } else {
          console.error('Upload error:', result)
          setError('Erro no upload da imagem. Verifique os logs.')
          setUploadInProgress(false)
        }
      }
    } catch (err) {
      console.error('Erro no upload de banner:', err)
      setError('Erro ao fazer upload da imagem.')
      setUploadInProgress(false)
    }
  }

  const now = new Date()
  const upcoming = events.filter((ev) => new Date(ev.event_date) >= now)
  const past = events.filter((ev) => new Date(ev.event_date) < now)

  const renderEvent = (ev) => {
    const isUpcoming = new Date(ev.event_date) >= now
    return (
      <article className="item" key={ev.id}>
        {ev.banner_url && !brokenBanners[ev.id] ? (
          <img
            className="event-banner"
            src={ev.banner_url}
            alt={`Banner: ${ev.title}`}
            loading="lazy"
            onError={() => setBrokenBanners((b) => ({ ...b, [ev.id]: true }))}
          />
        ) : (
          /* Banner padrão quando não tem URL ou a imagem falhou */
          <div className="event-banner event-banner--default" role="img" aria-label="Evento IPBA">
            <span className="event-banner-text">Evento IPBA</span>
          </div>
        )}

        <div className="item-head">
          <h4 className="item-title">{ev.title}</h4>
          <span className={`badge ${isUpcoming ? 'badge-green' : 'badge-gray'}`}>
            {isUpcoming ? 'Próximo' : 'Realizado'}
          </span>
        </div>
        {ev.description && <p className="item-desc">{ev.description}</p>}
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
          {ev.cep && <span>CEP: {ev.cep}</span>}
        </div>

        {(ev.location || canManage) && (
          <div className="item-actions">
            {ev.location && (
              <a
                className="btn btn-ghost btn-small btn-map"
                href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(ev.location)}`}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Abrir rota até ${ev.location} no Google Maps`}
              >
                <Icon name="mapPin" />
                Rota no Maps
              </a>
            )}

            {canManage && (
              <>
                <button
                  type="button"
                  className="btn btn-ghost btn-small"
                  onClick={() => startEdit(ev)}
                >
                  Editar
                </button>
                <button
                  type="button"
                  className="btn btn-danger-ghost btn-small"
                  onClick={() => removeEvent(ev)}
                >
                  Excluir
                </button>
              </>
            )}
          </div>
        )}
      </article>
    )
  }

  const cepMsg = {
    loading: <span className="hint hint-loading">Buscando endereço...</span>,
    ok: <span className="hint hint-ok">Endereço preenchido pelo CEP.</span>,
    notfound: <span className="hint hint-err">CEP não encontrado. Preencha na mão.</span>,
    error: <span className="hint hint-err">Não foi possível buscar o CEP. Preencha na mão.</span>,
  }[cepStatus]

  return (
    <div className="app-shell">
      <AppBar title="Eventos" />

      <main className="page">
        <div className="page-head">
          <h2 className="page-title">Eventos da Igreja</h2>
          <p className="page-sub">Encontros, retiros, conferências e celebrações</p>
        </div>

        {error && <div className="form-alert" role="alert">{error}</div>}
        {ok && <div className="form-ok" role="status">{ok}</div>}

        {canManage && !showForm && (
          <button
            type="button"
            className="btn btn-block"
            onClick={() => { setEditId(null); setDraft(emptyDraft); setCepStatus(''); setShowForm(true) }}
            style={{ marginBottom: 16 }}
          >
            Novo Evento
          </button>
        )}

        {canManage && showForm && (
          <form className="panel" onSubmit={saveEvent}>
            <div className="panel-title">{editId ? 'Editar evento' : 'Novo evento'}</div>

            <div className="field">
              <label htmlFor="ev-title">Título</label>
              <input
                id="ev-title"
                type="text"
                placeholder="Ex.: Retiro de Jovens"
                value={draft.title}
                onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                required
              />
            </div>

            <div className="field">
              <label htmlFor="ev-date">Data e hora</label>
              <input
                id="ev-date"
                type="datetime-local"
                value={draft.event_date}
                onChange={(e) => setDraft({ ...draft, event_date: e.target.value })}
                required
              />
            </div>

            {/* ===== ENDEREÇO (CEP preenche automático) ===== */}
            <div className="field">
              <label htmlFor="ev-cep">CEP</label>
              <div className="field-row field-row--cep">
                <input
                  id="ev-cep"
                  type="text"
                  inputMode="numeric"
                  placeholder="00000-000"
                  maxLength={9}
                  value={draft.cep}
                  onChange={(e) => onCepChange(e.target.value)}
                />
                <button
                  type="button"
                  className="btn btn-ghost btn-small"
                  onClick={() => lookupCep()}
                  disabled={cepStatus === 'loading'}
                >
                  {cepStatus === 'loading' ? 'Buscando...' : 'Buscar'}
                </button>
              </div>
              {cepMsg}
            </div>

            <div className="field-row field-row--rua">
              <div className="field">
                <label htmlFor="ev-rua">Rua</label>
                <input
                  id="ev-rua"
                  type="text"
                  placeholder="Av. Brasil"
                  value={draft.rua}
                  onChange={(e) => setDraft({ ...draft, rua: e.target.value })}
                />
              </div>
              <div className="field">
                <label htmlFor="ev-numero">Número</label>
                <input
                  id="ev-numero"
                  type="text"
                  placeholder="123"
                  value={draft.numero}
                  onChange={(e) => setDraft({ ...draft, numero: e.target.value })}
                />
              </div>
            </div>

            <div className="field-row field-row--addr">
              <div className="field">
                <label htmlFor="ev-bairro">Bairro</label>
                <input
                  id="ev-bairro"
                  type="text"
                  placeholder="Centro"
                  value={draft.bairro}
                  onChange={(e) => setDraft({ ...draft, bairro: e.target.value })}
                />
              </div>
              <div className="field">
                <label htmlFor="ev-cidade">Cidade</label>
                <input
                  id="ev-cidade"
                  type="text"
                  placeholder="São Paulo"
                  value={draft.cidade}
                  onChange={(e) => setDraft({ ...draft, cidade: e.target.value })}
                />
              </div>
              <div className="field">
                <label htmlFor="ev-estado">Estado</label>
                <input
                  id="ev-estado"
                  type="text"
                  placeholder="SP"
                  maxLength={2}
                  value={draft.estado}
                  onChange={(e) => setDraft({ ...draft, estado: e.target.value.toUpperCase() })}
                />
              </div>
            </div>

            <div className="field">
              <label htmlFor="ev-desc">Descrição</label>
              <textarea
                id="ev-desc"
                placeholder="Detalhes do evento"
                value={draft.description}
                onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                rows={3}
              />
            </div>

            <div className="field">
              <label htmlFor="ev-banner">Banner (URL da imagem)</label>
              <input
                id="ev-banner"
                type="url"
                placeholder="https://exemplo.com/banner.jpg"
                value={draft.banner_url}
                onChange={(e) => setDraft({ ...draft, banner_url: e.target.value })}
              />
              <small className="field-hint">Imagem 16:9 aparece no topo do card, igual vídeo da Home.</small>
              <button
                type="button"
                id="upload-banner-btn"
                className="btn btn-ghost btn-small"
                style={{ marginLeft: 8, padding: '6px 12px' }}
                onClick={uploadBanner}
              >
                Upload
              </button>
            </div>

            {draft.banner_url && (
              <img
                className="event-banner event-banner--preview"
                src={draft.banner_url}
                alt="Prévia do banner"
                onError={(e) => { e.currentTarget.style.display = 'none' }}
              />
            )}

            <div className="item-actions">
              <button type="submit" className="btn">{editId ? 'Salvar' : 'Criar Evento'}</button>
              <button type="button" className="btn btn-ghost" onClick={resetForm}>
                Cancelar
              </button>
            </div>
          </form>
        )}

        <div className="panel">
          <div className="panel-title">Próximos Eventos ({upcoming.length})</div>
          {loading ? (
            <div className="empty"><h4>Carregando...</h4></div>
          ) : upcoming.length === 0 ? (
            <div className="empty">
              <h4>Nenhum evento marcado</h4>
              <p>{canManage ? 'Crie o primeiro com o botão acima.' : 'Volte em breve.'}</p>
            </div>
          ) : (
            <div className="list">{upcoming.map(renderEvent)}</div>
          )}
        </div>

        {past.length > 0 && (
          <div className="panel">
            <div className="panel-title">Eventos Realizados ({past.length})</div>
            <div className="list">{past.map(renderEvent)}</div>
          </div>
        )}
      </main>
    </div>
  )
}

export default Events
