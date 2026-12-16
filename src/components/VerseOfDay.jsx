import { useState, useEffect } from 'react'
import { supabase } from '../supabaseClient'
import AppBar from './AppBar'

const generateVerse = async () => {
  setError('')
  setOk('')
  setGenerating(true)
  setGeneratingMsg('Gerando versículo por IA...')
  
  const { data, error } = await supabase.functions.invoke('generate-verse', {
    body: { theme: '' }
  })
  
  setGenerating(false)
  if (error) {
    setGeneratingMsg(error.message)
    return
  }
  
  if (data && data.verse_text && data.reference) {
    setDraft({
      verse_text: data.verse_text,
      reference: data.reference,
      verse_date: draft.verse_date
    })
    setGeneratingMsg('Versículo gerado com sucesso!')
  } else {
    setGeneratingMsg('IA não devolveu versículo completo.')
  }
}

const emptyVerse = { verse_text: '', reference: '', verse_date: '' }

const todayStr = () => {
  const d = new Date()
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/* Versículo do dia: admin publica, aparece na Home */
const VerseOfDay = () => {
  const [verses, setVerses] = useState([])
  const [loading, setLoading] = useState(true)
  const [draft, setDraft] = useState({ ...emptyVerse, verse_date: todayStr() })
  const [editId, setEditId] = useState(null)
  const [error, setError] = useState('')
  const [ok, setOk] = useState('')
  const [generating, setGenerating] = useState(false)
  const [generatingMsg, setGeneratingMsg] = useState('')

  useEffect(() => {
    fetchVerses()
  }, [])

  const fetchVerses = async () => {
    const { data, error } = await supabase
      .from('verse_of_day')
      .select('*')
      .order('verse_date', { ascending: false })
      .limit(60)

    setLoading(false)
    if (error) setError(error.message)
    else setVerses(data || [])
  }

  const saveVerse = async (e) => {
    e.preventDefault()
    setError('')
    setOk('')

    if (!draft.verse_text.trim() || !draft.reference.trim()) {
      setError('Preencha o texto e a referência do versículo.')
      return
    }

    if (editId) {
      const { error } = await supabase
        .from('verse_of_day')
        .update({
          verse_text: draft.verse_text,
          reference: draft.reference,
          verse_date: draft.verse_date,
        })
        .eq('id', editId)

      if (error) {
        setError(error.message)
      } else {
        setOk('Versículo atualizado.')
        cancelEdit()
        fetchVerses()
      }
      return
    }

    const { error } = await supabase
      .from('verse_of_day')
      .insert([{
        verse_text: draft.verse_text,
        reference: draft.reference,
        verse_date: draft.verse_date,
      }])

    if (error) {
      setError(error.message)
    } else {
      setDraft({ ...emptyVerse, verse_date: todayStr() })
      setOk('Versículo publicado na Home.')
      fetchVerses()
    }
  }

  const startEdit = (v) => {
    setError('')
    setOk('')
    setEditId(v.id)
    setDraft({
      verse_text: v.verse_text || '',
      reference: v.reference || '',
      verse_date: v.verse_date || todayStr(),
    })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const cancelEdit = () => {
    setEditId(null)
    setDraft({ ...emptyVerse, verse_date: todayStr() })
  }

  const removeVerse = async (v) => {
    setError('')
    setOk('')
    if (!window.confirm(`Excluir o versículo de ${v.reference}?`)) return

    const { error } = await supabase
      .from('verse_of_day')
      .delete()
      .eq('id', v.id)

    if (error) {
      setError(error.message)
    } else {
      setOk('Versículo excluído.')
      if (editId === v.id) cancelEdit()
      fetchVerses()
    }
  }

  return (
    <div className="app-shell">
      <AppBar title="Versículo do Dia" />

      <main className="page">
        <div className="page-head">
          <h2 className="page-title">Versículo do Dia</h2>
          <p className="page-sub">Publicado no topo da Home para todos verem</p>
        </div>

        {error && <div className="form-alert" role="alert">{error}</div>}
        {ok && <div className="form-ok" role="status">{ok}</div>}

        <form className="panel" onSubmit={saveVerse}>
          <div className="panel-title">{editId ? 'Editar versículo' : 'Novo versículo'}</div>

          <div className="field">
            <label htmlFor="vd-text">Texto do versículo</label>
            <textarea
              id="vd-text"
              placeholder='Ex.: "Porque Deus amou o mundo de tal maneira..."'
              value={draft.verse_text}
              onChange={(e) => setDraft({ ...draft, verse_text: e.target.value })}
              rows={3}
              required
            />
          </div>

          <div className="field">
            <label htmlFor="vd-ref">Referência</label>
            <input
              id="vd-ref"
              type="text"
              placeholder="Ex.: João 3:16"
              value={draft.reference}
              onChange={(e) => setDraft({ ...draft, reference: e.target.value })}
              required
            />
          </div>

          <div className="field">
            <label htmlFor="vd-date">Data de exibição</label>
            <input
              id="vd-date"
              type="date"
              value={draft.verse_date}
              onChange={(e) => setDraft({ ...draft, verse_date: e.target.value })}
              required
            />
            <small className="field-hint">
              A Home mostra o versículo da data de hoje (ou o mais próximo anterior).
            </small>
          </div>

          {generating ? (
            <small style={{ color: '#666', fontSize: '11px' }}>{generatingMsg}</small>
          ) : (
            <button
              type="button"
              className="btn btn-primary btn-small"
              onClick={generateVerse}
              style={{ marginBottom: 8 }}
            >
              Gerar versículo por IA
            </button>
          )}

          <div className="edit-actions">
            <button type="submit" className="btn">
              {editId ? 'Salvar Alterações' : 'Publicar'}
            </button>
            {editId && (
              <button type="button" className="btn btn-ghost" onClick={cancelEdit}>
                Cancelar
              </button>
            )}
          </div>
        </form>

        <div className="panel">
          <div className="panel-title">Versículos publicados ({verses.length})</div>

          {loading ? (
            <div className="empty"><h4>Carregando...</h4></div>
          ) : verses.length === 0 ? (
            <div className="empty">
              <h4>Nenhum versículo publicado</h4>
              <p>Use o formulário acima para publicar o primeiro.</p>
            </div>
          ) : (
            <div className="list">
              {verses.map((v) => (
                <article className="item" key={v.id}>
                  <div className="item-head">
                    <h4 className="item-title">{v.reference}</h4>
                    <span className="badge badge-blue">
                      {v.verse_date
                        ? new Date(v.verse_date + 'T12:00:00').toLocaleDateString('pt-BR')
                        : ''}
                    </span>
                  </div>
                  <p className="item-desc">{v.verse_text}</p>
                  <div className="item-actions">
                    <button
                      type="button"
                      className="btn btn-ghost btn-small"
                      onClick={() => startEdit(v)}
                    >
                      Editar
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger-ghost btn-small"
                      onClick={() => removeVerse(v)}
                    >
                      Excluir
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  )
}

export default VerseOfDay
