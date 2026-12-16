import { useState, useEffect } from 'react'
import { supabase } from '../supabaseClient'
import AppBar from './AppBar'
import { Icon } from './Icon'

/* YouTube: extrai ID e thumbnail (igual Home) */
const ytId = (url) => {
  const m = String(url || '').match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{11})/
  )
  return m ? m[1] : null
}

const ytThumb = (url) => `https://img.youtube.com/vi/${ytId(url)}/hqdefault.jpg`

const emptyStudy = {
  title: '',
  author: '',
  category: 'Culto',
  date: '',
  video_url: '',
  description: '',
}

const CATEGORIES = ['Culto', 'EBD', 'Conferência', 'Seminário', 'Louvor', 'Diversos']

const Studies = ({ adminView = false }) => {
  const [studies, setStudies] = useState([])
  const [loading, setLoading] = useState(true)
  const [role, setRole] = useState('membro')
  const [newStudy, setNewStudy] = useState({ ...emptyStudy })
  const [error, setError] = useState('')
  const [ok, setOk] = useState('')
  const [playing, setPlaying] = useState(null) /* vídeo aberto no modal */
  const [editId, setEditId] = useState(null) /* estudo em edição */
  const [search, setSearch] = useState('') /* busca por nome */
  const [filterDate, setFilterDate] = useState('') /* busca por data (yyyy-mm-dd) */
  const [filterAuthor, setFilterAuthor] = useState('') /* busca por autor */

  /* Cadastro de estudos: somente admin na área admin */
  const canManage = adminView && role === 'admin'

  useEffect(() => {
    fetchStudies()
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

  const fetchStudies = async () => {
    const { data, error } = await supabase
      .from('studies')
      .select('*')
      .order('date', { ascending: false })

    setLoading(false)
    if (error) setError(error.message)
    else setStudies(data || [])
  }

  const saveStudy = async (e) => {
    e.preventDefault()
    setError('')
    setOk('')

    if (editId) {
      const { error } = await supabase
        .from('studies')
        .update({ ...newStudy })
        .eq('id', editId)

      if (error) {
        setError(error.message)
      } else {
        setOk('Estudo atualizado.')
        cancelEdit()
        fetchStudies()
      }
      return
    }

    const { error } = await supabase
      .from('studies')
      .insert([{ ...newStudy }])

    if (error) {
      setError(error.message)
    } else {
      setNewStudy({ ...emptyStudy })
      setOk('Estudo publicado com sucesso.')
      fetchStudies()
    }
  }

  /* --- Editar / Excluir --- */
  const startEdit = (st) => {
    setError('')
    setOk('')
    setEditId(st.id)
    setNewStudy({
      title: st.title || '',
      author: st.author || '',
      category: st.category || 'Culto',
      date: st.date || '',
      video_url: st.video_url || '',
      description: st.description || '',
    })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const cancelEdit = () => {
    setEditId(null)
    setNewStudy({ ...emptyStudy })
  }

  const removeStudy = async (st) => {
    setError('')
    setOk('')
    if (!window.confirm(`Excluir o estudo "${st.title}"?`)) return

    const { error } = await supabase
      .from('studies')
      .delete()
      .eq('id', st.id)

    if (error) {
      setError(error.message)
    } else {
      setOk('Estudo excluído.')
      if (editId === st.id) cancelEdit()
      fetchStudies()
    }
  }

  /* --- Filtros: nome + data + autor --- */
  const q = search.trim().toLowerCase()
  const authorOptions = [
    ...new Set(studies.map((st) => st.author).filter(Boolean)),
  ].sort((a, b) => a.localeCompare(b, 'pt-BR'))

  const visibleStudies = studies.filter((st) => {
    if (q) {
      const hit = [st.title, st.author, st.description]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q))
      if (!hit) return false
    }
    if (filterDate && st.date !== filterDate) return false
    if (filterAuthor && st.author !== filterAuthor) return false
    return true
  })

  const hasFilter = q || filterDate || filterAuthor
  const clearFilters = () => {
    setSearch('')
    setFilterDate('')
    setFilterAuthor('')
  }

  return (
    <div className="app-shell">
      <AppBar title="Estudos" />

      <main className="page">
        <div className="page-head">
          <h2 className="page-title">Estudos Bíblicos</h2>
          <p className="page-sub">Mensagens e estudos para aprofundar na palavra</p>
        </div>

        {error && <div className="form-alert" role="alert">{error}</div>}
        {ok && <div className="form-ok" role="status">{ok}</div>}

        {canManage && (
        <form className="panel" onSubmit={saveStudy}>
          <div className="panel-title">{editId ? 'Editar estudo' : 'Novo estudo'}</div>

          <div className="field">
            <label htmlFor="st-title">Título</label>
            <input
              id="st-title"
              type="text"
              placeholder="Ex.: Estudo do Livro de Romanos"
              value={newStudy.title}
              onChange={(e) => setNewStudy({ ...newStudy, title: e.target.value })}
              required
            />
          </div>

          <div className="field">
            <label htmlFor="st-author">Autor do estudo</label>
            <input
              id="st-author"
              type="text"
              placeholder="Ex.: Pr. João Silva"
              value={newStudy.author}
              onChange={(e) => setNewStudy({ ...newStudy, author: e.target.value })}
            />
          </div>

          <div className="field">
            <label htmlFor="st-category">Categoria</label>
            <select
              id="st-category"
              value={newStudy.category}
              onChange={(e) => setNewStudy({ ...newStudy, category: e.target.value })}
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="st-date">Data</label>
            <input
              id="st-date"
              type="date"
              value={newStudy.date}
              onChange={(e) => setNewStudy({ ...newStudy, date: e.target.value })}
            />
          </div>

          <div className="field">
            <label htmlFor="st-url">URL do Vídeo</label>
            <input
              id="st-url"
              type="url"
              placeholder="https://youtube.com/..."
              value={newStudy.video_url}
              onChange={(e) => setNewStudy({ ...newStudy, video_url: e.target.value })}
            />
            <small className="field-hint">Link do YouTube vira thumbnail com player, igual Home.</small>
          </div>

          <div className="field">
            <label htmlFor="st-desc">Descrição</label>
            <textarea
              id="st-desc"
              placeholder="Tema, versículo, observações"
              value={newStudy.description}
              onChange={(e) => setNewStudy({ ...newStudy, description: e.target.value })}
              rows={3}
            />
          </div>

          <div className="edit-actions">
            <button type="submit" className="btn">
              {editId ? 'Salvar Alterações' : 'Publicar Estudo'}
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
          <div className="panel-title">Estudos ({visibleStudies.length})</div>

          {/* ===== BUSCA: nome + data + autor ===== */}
          <div className="field-row" style={{ marginBottom: 14 }}>
            <div className="field">
              <label htmlFor="st-search">Buscar por nome</label>
              <input
                id="st-search"
                type="text"
                placeholder="Título ou descrição"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="st-filter-date">Data</label>
              <input
                id="st-filter-date"
                type="date"
                value={filterDate}
                onChange={(e) => setFilterDate(e.target.value)}
              />
            </div>
          </div>

          <div className="field" style={{ marginBottom: 14 }}>
            <label htmlFor="st-filter-author">Autor</label>
            <select
              id="st-filter-author"
              value={filterAuthor}
              onChange={(e) => setFilterAuthor(e.target.value)}
            >
              <option value="">Todos os autores</option>
              {authorOptions.map((a) => (
                <option key={a} value={a}>{a}</option>
              ))}
            </select>
          </div>

          {hasFilter && (
            <div style={{ marginBottom: 14 }}>
              <button
                type="button"
                className="btn btn-ghost btn-small"
                onClick={clearFilters}
              >
                Limpar filtros
              </button>
            </div>
          )}

          {loading ? (
            <div className="empty"><h4>Carregando...</h4></div>
          ) : visibleStudies.length === 0 ? (
            <div className="empty">
              <h4>{hasFilter ? 'Nenhum estudo encontrado' : 'Nenhum estudo publicado'}</h4>
              <p>
                {hasFilter
                  ? 'Troque ou limpe os filtros acima.'
                  : canManage
                    ? 'Use o formulário acima para publicar o primeiro.'
                    : 'Volte em breve.'}
              </p>
            </div>
          ) : (
            <div className="list">
              {visibleStudies.map((st) => (
                <article className="item" key={st.id}>
                  <div className="item-head">
                    <h4 className="item-title">{st.title}</h4>
                    <span className="badge badge-blue">{st.category || 'Estudo'}</span>
                  </div>
                  {st.author && (
                    <p className="item-author">Autor: {st.author}</p>
                  )}
                  {st.description && <p className="item-desc">{st.description}</p>}

                  {/* ===== VÍDEO (igual Home) ===== */}
                  {ytId(st.video_url) && (
                    <button
                      type="button"
                      className="video-card"
                      onClick={() => setPlaying(st)}
                      aria-label={`Assistir: ${st.title}`}
                      style={{ marginTop: 8, marginBottom: 8 }}
                    >
                      <span className="video-thumb">
                        <img src={ytThumb(st.video_url)} alt="" loading="lazy" />
                        <span className="video-play" aria-hidden="true">
                          <Icon name="play" />
                        </span>
                      </span>
                      <span className="video-info">
                        <span className="video-meta">
                          {st.date ? new Date(st.date).toLocaleDateString('pt-BR') : ''}
                        </span>
                      </span>
                    </button>
                  )}

                  <div className="item-meta">
                    <span>
                      {st.date ? new Date(st.date).toLocaleDateString('pt-BR') : 'Sem data'}
                    </span>
                    {st.video_url && !ytId(st.video_url) && (
                      <span>
                        <a
                          className="btn-link"
                          href={st.video_url}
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
                        onClick={() => startEdit(st)}
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger-ghost btn-small"
                        onClick={() => removeStudy(st)}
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

export default Studies
