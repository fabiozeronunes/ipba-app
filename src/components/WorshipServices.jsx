import { useState, useEffect } from 'react'
import { supabase } from '../supabaseClient'
import AppBar from './AppBar'
import { Icon } from './Icon'

const typeBadge = {
  online: 'badge-blue',
  presencial: 'badge-green',
  gravado: 'badge-amber',
}

/* YouTube: extrai ID e thumbnail (igual Home) */
const ytId = (url) => {
  const m = String(url || '').match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{11})/
  )
  return m ? m[1] : null
}

const ytThumb = (url) => `https://img.youtube.com/vi/${ytId(url)}/hqdefault.jpg`

const WorshipServices = ({ adminView = false }) => {
  const [services, setServices] = useState([])
  const [loading, setLoading] = useState(true)
  const [role, setRole] = useState('membro')
  const [newService, setNewService] = useState({
    title: '',
    date: '',
    type: 'presencial',
    video_url: '',
    description: '',
  })
  const [error, setError] = useState('')
  const [ok, setOk] = useState('')
  const [playing, setPlaying] = useState(null) /* vídeo aberto no modal */
  const [period, setPeriod] = useState('all') /* all | day | week | month */
  const [editId, setEditId] = useState(null) /* culto em edição */

  /* Cadastro de cultos: somente admin na área admin */
  const canManage = adminView && role === 'admin'

  /* Filtro por período (data do culto) */
  const inPeriod = (d) => {
    if (period === 'all') return true
    if (!d) return false
    const date = new Date(d)
    const now = new Date()
    if (period === 'day') {
      return date.toDateString() === now.toDateString()
    }
    if (period === 'week') {
      const start = new Date(now)
      start.setDate(now.getDate() - now.getDay())
      start.setHours(0, 0, 0, 0)
      const end = new Date(start)
      end.setDate(start.getDate() + 7)
      return date >= start && date < end
    }
    if (period === 'month') {
      return (
        date.getMonth() === now.getMonth() &&
        date.getFullYear() === now.getFullYear()
      )
    }
    return true
  }

  const visibleServices = services.filter((s) => inPeriod(s.date))

  useEffect(() => {
    fetchServices()
    const loadMe = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser()
        setRole(user?.user_metadata?.function_role || 'membro')
      } catch (err) {
        console.error('Erro ao carregar usuário:', err)
      }
    }
    loadMe()
  }, [])

  const fetchServices = async () => {
    const { data, error } = await supabase
      .from('worship_services')
      .select('*')
      .order('date', { ascending: false })

    setLoading(false)
    if (error) setError(error.message)
    else setServices(data || [])
  }

  const addService = async (e) => {
    e.preventDefault()
    setError('')
    setOk('')

    if (editId) {
      /* Editar culto existente */
      const { error } = await supabase
        .from('worship_services')
        .update({ ...newService })
        .eq('id', editId)

      if (error) {
        setError(error.message)
      } else {
        setOk('Culto atualizado.')
        cancelEdit()
        fetchServices()
      }
      return
    }

    const { error } = await supabase
      .from('worship_services')
      .insert([{ ...newService }])

    if (error) {
      setError(error.message)
    } else {
      setNewService({ title: '', date: '', type: 'presencial', video_url: '', description: '' })
      setOk('Culto registrado com sucesso.')
      fetchServices()
    }
  }

  /* --- Editar / Excluir --- */
  const startEdit = (svc) => {
    setError('')
    setOk('')
    setEditId(svc.id)
    setNewService({
      title: svc.title || '',
      date: svc.date || '',
      type: svc.type || 'presencial',
      video_url: svc.video_url || '',
      description: svc.description || '',
    })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const cancelEdit = () => {
    setEditId(null)
    setNewService({ title: '', date: '', type: 'presencial', video_url: '', description: '' })
  }

  const removeService = async (svc) => {
    setError('')
    setOk('')
    if (!window.confirm(`Excluir o culto "${svc.title}"?`)) return

    const { error } = await supabase
      .from('worship_services')
      .delete()
      .eq('id', svc.id)

    if (error) {
      setError(error.message)
    } else {
      setOk('Culto excluído.')
      if (editId === svc.id) cancelEdit()
      fetchServices()
    }
  }

  return (
    <div className="app-shell">
      <AppBar title="Cultos" />

      <main className="page">
        <div className="page-head">
          <h2 className="page-title">Cultos</h2>
          <p className="page-sub">Cultos presenciais, online e gravados</p>
        </div>

        {error && <div className="form-alert" role="alert">{error}</div>}
        {ok && <div className="form-ok" role="status">{ok}</div>}

        {canManage && (
        <form className="panel" onSubmit={addService}>
          <div className="panel-title">{editId ? 'Editar culto' : 'Registrar culto'}</div>

          <div className="field">
            <label htmlFor="sv-title">Título</label>
            <input
              id="sv-title"
              type="text"
              placeholder="Ex.: Culto da Manhã"
              value={newService.title}
              onChange={(e) => setNewService({ ...newService, title: e.target.value })}
              required
            />
          </div>

          <div className="field-row">
            <div className="field">
              <label htmlFor="sv-date">Data</label>
              <input
                id="sv-date"
                type="date"
                value={newService.date}
                onChange={(e) => setNewService({ ...newService, date: e.target.value })}
                required
              />
            </div>

            <div className="field">
              <label htmlFor="sv-type">Tipo</label>
              <select
                id="sv-type"
                value={newService.type}
                onChange={(e) => setNewService({ ...newService, type: e.target.value })}
              >
                <option value="presencial">Presencial</option>
                <option value="online">Online</option>
                <option value="gravado">Gravado</option>
              </select>
            </div>
          </div>

          <div className="field">
            <label htmlFor="sv-url">URL do Vídeo (opcional)</label>
            <input
              id="sv-url"
              type="url"
              placeholder="https://..."
              value={newService.video_url}
              onChange={(e) => setNewService({ ...newService, video_url: e.target.value })}
            />
          </div>

          <div className="field">
            <label htmlFor="sv-desc">Descrição</label>
            <textarea
              id="sv-desc"
              placeholder="Tema, preleitor, observações"
              value={newService.description}
              onChange={(e) => setNewService({ ...newService, description: e.target.value })}
              rows={3}
            />
          </div>

          <div className="edit-actions">
            <button type="submit" className="btn">
              {editId ? 'Salvar Alterações' : 'Registrar Culto'}
            </button>
            {editId && (
              <button type="button" className="btn btn-ghost" onClick={cancelEdit}>
                Cancelar
              </button>
            )}
          </div>
        </form>
        )}

        <div className="panel">
          <div className="panel-title">Histórico de Cultos ({visibleServices.length})</div>

          {/* ===== FILTRO: dia / semana / mês ===== */}
          <div className="field" style={{ marginBottom: 14 }}>
            <label htmlFor="sv-period">Período</label>
            <select
              id="sv-period"
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
            >
              <option value="all">Todos os cultos</option>
              <option value="day">Hoje</option>
              <option value="week">Esta semana</option>
              <option value="month">Este mês</option>
            </select>
          </div>

          {loading ? (
            <div className="empty"><h4>Carregando...</h4></div>
          ) : visibleServices.length === 0 ? (
            <div className="empty">
              <h4>Nenhum culto registrado</h4>
              <p>
                {period !== 'all'
                  ? 'Nenhum culto neste período. Troque o filtro acima.'
                  : canManage
                    ? 'Use o formulário acima para registrar o próximo culto.'
                    : 'Volte em breve.'}
              </p>
            </div>
          ) : (
            <div className="list">
              {visibleServices.map((svc) => (
                <article className="item" key={svc.id}>
                  <div className="item-head">
                    <h4 className="item-title">{svc.title}</h4>
                    <span className={`badge ${typeBadge[svc.type] || 'badge-gray'}`}>
                      {svc.type}
                    </span>
                  </div>
                  {svc.description && <p className="item-desc">{svc.description}</p>}

                  {/* ===== VÍDEO (igual Home) ===== */}
                  {ytId(svc.video_url) && (
                    <button
                      type="button"
                      className="video-card"
                      onClick={() => setPlaying(svc)}
                      aria-label={`Assistir: ${svc.title}`}
                      style={{ marginTop: 8, marginBottom: 8 }}
                    >
                      <span className="video-thumb">
                        <img src={ytThumb(svc.video_url)} alt="" loading="lazy" />
                        <span className="video-play" aria-hidden="true">
                          <Icon name="play" />
                        </span>
                      </span>
                      <span className="video-info">
                        <span className="video-meta">
                          {svc.date ? new Date(svc.date).toLocaleDateString('pt-BR') : ''}
                          {svc.type ? ` · ${svc.type}` : ''}
                        </span>
                      </span>
                    </button>
                  )}

                  <div className="item-meta">
                    <span>
                      {svc.date ? new Date(svc.date).toLocaleDateString('pt-BR') : 'Sem data'}
                    </span>
                    {svc.video_url && !ytId(svc.video_url) && (
                      <span>
                        <a
                          className="btn-link"
                          href={svc.video_url}
                          target="_blank"
                          rel="noreferrer"
                        >
                          Assistir vídeo
                        </a>
                      </span>
                    )}
                  </div>

                  {/* ===== EDITAR / EXCLUIR (somente admin) ===== */}
                  {canManage && (
                    <div className="item-actions">
                      <button
                        type="button"
                        className="btn btn-ghost btn-small"
                        onClick={() => startEdit(svc)}
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger-ghost btn-small"
                        onClick={() => removeService(svc)}
                      >
                        Excluir
                      </button>
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </div>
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
    </div>
  )
}

export default WorshipServices
