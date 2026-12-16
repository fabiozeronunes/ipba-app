import { useState, useEffect } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { supabase } from '../supabaseClient'
import AppBar from './AppBar'
import { Icon } from './Icon'

const emptyDraft = {
  name: '',
  leader_name: '',
  leader_id: '',
  leader_phone: '',
  meeting_day: '',
  meeting_time: '',
  cep: '',
  rua: '',
  numero: '',
  bairro: '',
  cidade: '',
  estado: 'RJ',
  status: 'ativo',
}

/* Máscara de CEP: 12345-678 */
const fmtCep = (v) => {
  const d = String(v).replace(/\D/g, '').slice(0, 8)
  return d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d
}

/* Monta endereço completo a partir dos campos */
const composeLocation = (d) => {
  const line1 = [d.rua, d.numero].filter(Boolean).join(', ')
  const cityUf = [d.cidade, d.estado].filter(Boolean).join(' - ')
  const line2 = [d.bairro, cityUf].filter(Boolean).join(', ')
  return [line1, line2].filter(Boolean).join(', ') || null
}

/* Remove valores vazios do patch do ViaCEP */
const cleanPatch = (p) => Object.fromEntries(Object.entries(p).filter(([, v]) => v))

const ESTADOS = ['RJ', 'SP', 'MG', 'RS', 'SC', 'PR', 'BA', 'PE', 'PA', 'CE', 'RN', 'MA', 'AL', 'AP', 'AM', 'TO', 'RR']

/* Link de rota do Google Maps para o endereço da célula */
const mapsRoute = (c) => {
  const dest = [c.rua, c.numero, c.bairro, c.cidade, c.estado, c.cep]
    .filter(Boolean)
    .join(', ')
  return dest
    ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(dest)}`
    : null
}

/* Link WhatsApp para o líder da célula */
const waLink = (c, membersList = []) => {
  const raw = c.leader_phone
    || membersList.find((m) => m.id === c.leader_id)?.cellphone
    || ''
  const digits = String(raw).replace(/\D/g, '')
  if (digits.length < 10) return null
  const full = digits.startsWith('55') ? digits : `55${digits}`
  return `https://wa.me/${full}?text=${encodeURIComponent(`Olá ${c.leader_name || ''}, tenho uma dúvida sobre a célula ${c.name}.`)}`
}

const Cells = ({ adminView = false }) => {
  const navigate = useNavigate()
  const location = useLocation()
  const [cells, setCells] = useState([])
  const [loading, setLoading] = useState(true)
  const [me, setMe] = useState(null)
  const [search, setSearch] = useState('')
  const [filterDay, setFilterDay] = useState('')
  const [filterBairro, setFilterBairro] = useState('')
  const [filterCidade, setFilterCidade] = useState('')
  const [newCell, setNewCell] = useState({ ...emptyDraft })
  const [error, setError] = useState('')
  const [ok, setOk] = useState('')
  const [cepStatus, setCepStatus] = useState('') /* '', loading, ok, notfound, error */
  const [members, setMembers] = useState([])
  const [memberLoading, setMemberLoading] = useState(true)

  /* Edição de célula */
  const [editId, setEditId] = useState(null)
  const [draft, setDraft] = useState(null)
  const [cepEditStatus, setCepEditStatus] = useState('')

  /* --- Buscar células --- */
  useEffect(() => {
    fetchCells()
    fetchMembersInit()
    const loadMe = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser()
        setMe(user)
      } catch (err) {
        console.error('Erro ao carregar usuário:', err)
      }
    }
    loadMe()
  }, [])

  const myRole = me?.user_metadata?.function_role || 'membro'
  const isLeader = ['admin', 'pastor', 'presbitero', 'diakono', 'lider_celula'].includes(myRole)

  /* Opções dos filtros: valores únicos das células carregadas */
  const unique = (key) =>
    [...new Set(cells.map((c) => c[key]).filter(Boolean))].sort((a, b) =>
      String(a).localeCompare(String(b), 'pt-BR')
    )

  const dayOptions = unique('meeting_day')
  const bairroOptions = unique('bairro')
  const cidadeOptions = unique('cidade')

  const q = search.trim().toLowerCase()
  const visibleCells = cells.filter((c) => {
    if (q) {
      const hit = [c.name, c.leader_name, c.bairro, c.cidade, c.meeting_day]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q))
      if (!hit) return false
    }
    if (filterDay && c.meeting_day !== filterDay) return false
    if (filterBairro && c.bairro !== filterBairro) return false
    if (filterCidade && c.cidade !== filterCidade) return false
    return true
  })

  const hasFilter = q || filterDay || filterBairro || filterCidade

  const clearFilters = () => {
    setSearch('')
    setFilterDay('')
    setFilterBairro('')
    setFilterCidade('')
  }

  const fetchCells = async () => {
    const { data, error } = await supabase
      .from('cells')
      .select('*')

    setLoading(false)
    if (error) setError(error.message)
    else setCells(data || [])
  }

  const fetchMembersInit = async () => {
    setMemberLoading(true)
    const { data, error } = await supabase
      .from('members')
      .select('*, function_role')
      .order('name', { ascending: true })

    setMemberLoading(false)
    if (error) setError(error.message)
    else setMembers(data || [])
  }

  /* --- CEP --- */

  const fetchCep = async (rawCep) => {
    const digits = String(rawCep).replace(/\D/g, '')
    if (digits.length !== 8) return { status: 'error' }
    try {
      const res = await fetch(`https://viacep.com.br/ws/${digits}/json/`)
      const data = await res.json()
      if (data.erro) return { status: 'notfound' }
      return {
        status: 'ok',
        patch: {
          rua: data.logradouro,
          bairro: data.bairro,
          cidade: data.localidade,
          estado: data.uf,
          cep: data.cep || digits,
        },
      }
    } catch (e) {
      console.error('Error fetching CEP:', e)
      return { status: 'error' }
    }
  }

  const lookupCep = async (rawCep = newCell.cep) => {
    setCepStatus('loading')
    const r = await fetchCep(rawCep)
    setCepStatus(r.status)
    if (r.patch) setNewCell((c) => ({ ...c, ...cleanPatch(r.patch) }))
  }

  const onCepChange = (value) => {
    const formatted = fmtCep(value)
    setNewCell((c) => ({ ...c, cep: formatted }))
    setCepStatus('')
    if (formatted.replace(/\D/g, '').length === 8) lookupCep(formatted)
  }

  const onDraftCep = (value) => {
    const formatted = fmtCep(value)
    setDraft((d) => ({ ...d, cep: formatted }))
    setCepEditStatus('')
    if (formatted.replace(/\D/g, '').length === 8) {
      setCepEditStatus('loading')
      fetchCep(formatted).then((r) => {
        setCepEditStatus(r.status)
        if (r.patch) setDraft((d) => ({ ...d, ...cleanPatch(r.patch) }))
      })
    }
  }

  /* --- Adicionar célula --- */
  const addCell = async (e) => {
    e.preventDefault()
    setError('')
    setOk('')

    if (!newCell.leader_id) {
      setError('Selecione um líder para a célula.')
      return
    }

    const { error } = await supabase
      .from('cells')
      .insert([{ ...newCell, leader_id: newCell.leader_id }])

    if (error) {
      setError(error.message)
    } else {
      setOk('Célula registrada com sucesso.')
      fetchCells()
      setNewCell({ ...emptyDraft })
      setCepStatus('')
    }
  }

  /* --- Editar célula --- */
  const startEdit = (c) => {
    setError('')
    setOk('')
    setEditId(c.id)
    setCepEditStatus('')
    setDraft({
      name: c.name || '',
      leader_id: c.leader_id || '',
      leader_name: c.leader_name || '',
      leader_phone: c.leader_phone || '',
      meeting_day: c.meeting_day || '',
      meeting_time: c.meeting_time || '',
      cep: c.cep || '',
      rua: c.rua || '',
      numero: c.numero || '',
      bairro: c.bairro || '',
      cidade: c.cidade || '',
      estado: c.estado || 'RJ',
      status: c.status || 'ativo',
    })
  }

  const cancelEdit = () => {
    setEditId(null)
    setDraft(null)
    setCepEditStatus('')
  }

  const saveEdit = async (e) => {
    e.preventDefault()
    setError('')
    setOk('')

    const { error } = await supabase
      .from('cells')
      .update({ ...draft })
      .eq('id', editId)

    if (error) {
      setError(error.message)
    } else {
      setOk('Célula atualizada com sucesso.')
      cancelEdit()
      fetchCells()
    }
  }

  /* --- Excluir célula --- */
  const removeCell = async (c) => {
    setError('')
    setOk('')

    const confirmed = window.confirm(
      `Excluir a célula "${c.name}"?\n\nEssa ação não pode ser desfeita.`
    )
    if (!confirmed) return

    const { error } = await supabase.from('cells').delete().eq('id', c.id)

    if (error) {
      setError(error.message)
    } else {
      setOk('Célula excluída.')
      if (editId === c.id) cancelEdit()
      fetchCells()
    }
  }

  return (
    <div className="app-shell">
      <AppBar title="Células" />

      <main className="page">
        <div className="page-head">
          <h2 className="page-title">Células IPBA</h2>
          <p className="page-sub">Grupos de comunhão e discipulado</p>
        </div>

        {error && <div className="form-alert" role="alert">{error}</div>}
        {ok && <div className="form-ok" role="status">{ok}</div>}

        {/* Formulário só no painel admin */}
        {adminView && isLeader && (
        <form className="panel" onSubmit={addCell}>
          <div className="panel-title">Nova célula</div>

          <div className="field">
            <label htmlFor="c-name">Nome da Célula</label>
            <input
              id="c-name"
              type="text"
              placeholder="Ex.: Célula Vida Nova"
              value={newCell.name}
              onChange={(e) => setNewCell({ ...newCell, name: e.target.value })}
              required
            />
          </div>

          {/* --- Seletor de Líder --- */}
          <div className="field">
            <label htmlFor="c-leader">Líder da Célula</label>

            {/* Dropdown de membros cadastrados */}
            <select
              id="c-leader"
              value={newCell.leader_id || ''}
              onChange={(e) => {
                const selected = members.find((m) => m.id === e.target.value)
                if (selected) {
                  setNewCell((c) => ({
                    ...c,
                    leader_id: selected.id,
                    leader_name: selected.name || selected.email || 'Líder',
                    leader_phone: selected.cellphone || '',
                  }))
                } else {
                  setNewCell((c) => ({
                    ...c,
                    leader_id: '',
                    leader_name: e.target.value || '',
                    leader_phone: '',
                  }))
                }
              }}
              style={{ width: '100%', padding: '8px', fontSize: '14px' }}
            >
              <option value="">-- Selecione um líder --</option>
              {memberLoading ? (
                <option>Carregando membros...</option>
              ) : members.length === 0 ? (
                <option>Nen membro cadastrado</option>
              ) : (
                members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {`${m.name} (${m.function_role})`}
                  </option>
                ))
              )}
            </select>

            {memberLoading && (
              <small style={{ fontSize: '11px', color: '#666' }}>Carregando lista de membros...</small>
            )}
          </div>

          <div className="field-row">
            <div className="field">
              <label htmlFor="c-day">Dia da Reunião</label>
              <input
                id="c-day"
                type="text"
                placeholder="Ex.: Quartas"
                value={newCell.meeting_day}
                onChange={(e) => setNewCell({ ...newCell, meeting_day: e.target.value })}
              />
            </div>

            <div className="field">
              <label htmlFor="c-time">Horário</label>
              <input
                id="c-time"
                type="time"
                value={newCell.meeting_time}
                onChange={(e) => setNewCell({ ...newCell, meeting_time: e.target.value })}
              />
            </div>
          </div>

          {/* ===== ENDEREÇO COM CEP ===== */}
          <div className="field">
            <label htmlFor="c-cep">CEP</label>
            <div style={{ position: 'relative' }}>
              <input
                id="c-cep"
                type="text"
                inputMode="numeric"
                placeholder="00000-000"
                maxLength={9}
                value={fmtCep(newCell.cep)}
                onChange={(e) => onCepChange(e.target.value)}
                style={{ width: '100%', paddingRight: '60px' }}
              />
              {cepStatus === 'loading' && (
                <span style={{ position: 'absolute', right: 10 }}>Carregando...</span>
              )}
              {cepStatus === 'notfound' && (
                <span style={{ position: 'absolute', right: 10, color: 'red' }}>CEP não encontrado.</span>
              )}
              {cepStatus === 'error' && (
                <span style={{ position: 'absolute', right: 10, color: 'red' }}>Erro ao buscar CEP.</span>
              )}
            </div>
            <small style={{ fontSize: '11px', color: '#666' }}>
              Digite o CEP para preencher rua, bairro, cidade, estado automaticamente
            </small>
          </div>

          <div className="field-row">
            <div className="field">
              <label htmlFor="c-rua">Rua</label>
              <input
                id="c-rua"
                type="text"
                placeholder="Ex.: Rua 13 de Maio"
                value={newCell.rua}
                onChange={(e) => setNewCell({ ...newCell, rua: e.target.value })}
              />
            </div>

            <div className="field">
              <label htmlFor="c-number">Número</label>
              <input
                id="c-number"
                type="number"
                placeholder="Ex.: 123"
                value={newCell.numero}
                onChange={(e) => setNewCell({ ...newCell, numero: e.target.value })}
              />
            </div>
          </div>

          <div className="field-row">
            <div className="field">
              <label htmlFor="c-bairro">Bairro</label>
              <input
                id="c-bairro"
                type="text"
                placeholder="Ex.: Centro"
                value={newCell.bairro}
                onChange={(e) => setNewCell({ ...newCell, bairro: e.target.value })}
              />
            </div>

            <div className="field">
              <label htmlFor="c-cidade">Cidade</label>
              <input
                id="c-cidade"
                type="text"
                placeholder="Ex.: Cabo Frio"
                value={newCell.cidade}
                onChange={(e) => setNewCell({ ...newCell, cidade: e.target.value })}
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="c-estado">Estado</label>
            <select
              id="c-estado"
              value={newCell.estado}
              onChange={(e) => setNewCell({ ...newCell, estado: e.target.value })}
            >
              <option value="RJ">RJ</option>
              <option value="SP">SP</option>
              <option value="MG">MG</option>
              <option value="RS">RS</option>
              <option value="SC">SC</option>
              <option value="PR">PR</option>
              <option value="BA">BA</option>
              <option value="PE">PE</option>
              <option value="PA">PA</option>
              <option value="CE">CE</option>
              <option value="RN">RN</option>
              <option value="MA">MA</option>
              <option value="AL">AL</option>
              <option value="AP">AP</option>
              <option value="AM">AM</option>
              <option value="TO">TO</option>
              <option value="RR">RR</option>
            </select>
          </div>

          <div className="field">
            <label htmlFor="c-status">Status da Célula</label>
            <select
              id="c-status"
              value={newCell.status}
              onChange={(e) => setNewCell({ ...newCell, status: e.target.value })}
            >
              <option value="ativo">Ativa</option>
              <option value="inativo">Inativa</option>
            </select>
          </div>

          <button type="submit" className="btn btn-block">Registrar Célula</button>
        </form>
        )}

        {/* ===== BUSCA + LISTA DE CÉLULAS ===== */}
        <div className="panel">
          <div className="panel-title">Células cadastradas ({visibleCells.length})</div>

          <div className="field">
            <label htmlFor="c-search">Buscar célula</label>
            <input
              id="c-search"
              type="search"
              placeholder="Nome da célula ou líder"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="field">
            <label htmlFor="f-day">Dia da reunião</label>
            <select
              id="f-day"
              value={filterDay}
              onChange={(e) => setFilterDay(e.target.value)}
            >
              <option value="">Todos os dias</option>
              {dayOptions.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="f-bairro">Bairro</label>
            <select
              id="f-bairro"
              value={filterBairro}
              onChange={(e) => setFilterBairro(e.target.value)}
            >
              <option value="">Todos os bairros</option>
              {bairroOptions.map((b) => (
                <option key={b} value={b}>{b}</option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="f-cidade">Cidade</label>
            <select
              id="f-cidade"
              value={filterCidade}
              onChange={(e) => setFilterCidade(e.target.value)}
            >
              <option value="">Todas as cidades</option>
              {cidadeOptions.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>

          {hasFilter && (
            <button type="button" className="btn btn-ghost btn-small" onClick={clearFilters}>
              Limpar filtros
            </button>
          )}

          {loading ? (
            <div className="empty"><h4>Carregando...</h4></div>
          ) : cells.length === 0 ? (
            <div className="empty">
              <h4>Nenhuma célula cadastrada</h4>
              {adminView && isLeader && <p>Use o formulário acima para registrar a primeira.</p>}
            </div>
          ) : visibleCells.length === 0 ? (
            <div className="empty">
              <h4>Nenhuma célula encontrada</h4>
              <p>Tente outro termo de busca.</p>
            </div>
          ) : (
            <div className="list">
              {visibleCells.map((cell) => (
                <article key={cell.id} className="item">
                  <div className="item-head">
                    <h4 className="item-title">{cell.name}</h4>
                    <span className={`badge ${cell.status === 'inativo' ? 'badge-gray' : 'badge-green'}`}>
                      <Icon name={cell.status === 'inativo' ? 'x' : 'check'} />
                      {cell.status === 'inativo' ? 'Inativa' : 'Ativa'}
                    </span>
                  </div>

                  <div className="item-meta">
                    <span>
                      <Icon name="user" /> {cell.leader_name || 'Não definido'}
                    </span>
                    {waLink(cell, members) && (
                      <a
                        className="wa-link"
                        href={waLink(cell, members)}
                        target="_blank"
                        rel="noreferrer"
                        title="Falar com o líder no WhatsApp"
                      >
                        <Icon name="whatsapp" /> WhatsApp do líder
                      </a>
                    )}
                    {cell.meeting_day && (
                      <span>
                        <Icon name="calendar" /> {cell.meeting_day}
                        {cell.meeting_time ? ` às ${cell.meeting_time}` : ''}
                      </span>
                    )}
                  </div>

                  <div className="item-meta">
                    {mapsRoute(cell) ? (
                      <a
                        className="map-link"
                        href={mapsRoute(cell)}
                        target="_blank"
                        rel="noreferrer"
                        title="Abrir rota no Google Maps"
                      >
                        <Icon name="mapPin" />
                        {[cell.rua, cell.numero].filter(Boolean).join(', ')}
                        {cell.bairro ? ` - ${cell.bairro}` : ''}
                        {cell.cidade ? `, ${cell.cidade}` : ''}
                        {cell.estado ? ` - ${cell.estado}` : ''}
                        {cell.cep ? ` (${cell.cep})` : ''}
                      </a>
                    ) : (
                      <span>Sem endereço cadastrado</span>
                    )}
                  </div>

                  {/* Ações só no painel admin */}
                  {adminView && isLeader && editId !== cell.id && (
                    <div className="item-actions">
                      <button
                        type="button"
                        className="btn btn-ghost btn-small"
                        onClick={() => startEdit(cell)}
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger-ghost btn-small"
                        onClick={() => removeCell(cell)}
                      >
                        Excluir
                      </button>
                    </div>
                  )}

                  {/* Formulário de edição inline */}
                  {editId === cell.id && draft && (
                    <form className="edit-form" onSubmit={saveEdit}>
                      <div className="field">
                        <label htmlFor={`ec-name-${cell.id}`}>Nome da Célula</label>
                        <input
                          id={`ec-name-${cell.id}`}
                          type="text"
                          value={draft.name}
                          onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                          required
                        />
                      </div>

                      <div className="field">
                        <label htmlFor={`ec-leader-${cell.id}`}>Líder da Célula</label>
                        <select
                          id={`ec-leader-${cell.id}`}
                          value={draft.leader_id || ''}
                          onChange={(e) => {
                            const selected = members.find((m) => m.id === e.target.value)
                            if (selected) {
                              setDraft((d) => ({
                                ...d,
                                leader_id: selected.id,
                                leader_name: selected.name || selected.email || 'Líder',
                                leader_phone: selected.cellphone || '',
                              }))
                            } else {
                              setDraft((d) => ({
                                ...d,
                                leader_id: '',
                                leader_name: e.target.value || '',
                                leader_phone: '',
                              }))
                            }
                          }}
                        >
                          <option value="">-- Selecione um líder --</option>
                          {members.map((m) => (
                            <option key={m.id} value={m.id}>
                              {`${m.name} (${m.function_role})`}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="field-row">
                        <div className="field">
                          <label htmlFor={`ec-day-${cell.id}`}>Dia da Reunião</label>
                          <input
                            id={`ec-day-${cell.id}`}
                            type="text"
                            placeholder="Ex.: Quartas"
                            value={draft.meeting_day}
                            onChange={(e) => setDraft({ ...draft, meeting_day: e.target.value })}
                          />
                        </div>
                        <div className="field">
                          <label htmlFor={`ec-time-${cell.id}`}>Horário</label>
                          <input
                            id={`ec-time-${cell.id}`}
                            type="time"
                            value={draft.meeting_time}
                            onChange={(e) => setDraft({ ...draft, meeting_time: e.target.value })}
                          />
                        </div>
                      </div>

                      <div className="field">
                        <label htmlFor={`ec-cep-${cell.id}`}>CEP</label>
                        <div style={{ position: 'relative' }}>
                          <input
                            id={`ec-cep-${cell.id}`}
                            type="text"
                            inputMode="numeric"
                            placeholder="00000-000"
                            maxLength={9}
                            value={fmtCep(draft.cep)}
                            onChange={(e) => onDraftCep(e.target.value)}
                            style={{ width: '100%', paddingRight: '60px' }}
                          />
                          {cepEditStatus === 'loading' && (
                            <span style={{ position: 'absolute', right: 10 }}>Carregando...</span>
                          )}
                          {cepEditStatus === 'notfound' && (
                            <span style={{ position: 'absolute', right: 10, color: 'red' }}>CEP não encontrado.</span>
                          )}
                          {cepEditStatus === 'error' && (
                            <span style={{ position: 'absolute', right: 10, color: 'red' }}>Erro ao buscar CEP.</span>
                          )}
                        </div>
                      </div>

                      <div className="field-row">
                        <div className="field">
                          <label htmlFor={`ec-rua-${cell.id}`}>Rua</label>
                          <input
                            id={`ec-rua-${cell.id}`}
                            type="text"
                            value={draft.rua}
                            onChange={(e) => setDraft({ ...draft, rua: e.target.value })}
                          />
                        </div>
                        <div className="field">
                          <label htmlFor={`ec-num-${cell.id}`}>Número</label>
                          <input
                            id={`ec-num-${cell.id}`}
                            type="number"
                            value={draft.numero}
                            onChange={(e) => setDraft({ ...draft, numero: e.target.value })}
                          />
                        </div>
                      </div>

                      <div className="field-row">
                        <div className="field">
                          <label htmlFor={`ec-bairro-${cell.id}`}>Bairro</label>
                          <input
                            id={`ec-bairro-${cell.id}`}
                            type="text"
                            value={draft.bairro}
                            onChange={(e) => setDraft({ ...draft, bairro: e.target.value })}
                          />
                        </div>
                        <div className="field">
                          <label htmlFor={`ec-cidade-${cell.id}`}>Cidade</label>
                          <input
                            id={`ec-cidade-${cell.id}`}
                            type="text"
                            value={draft.cidade}
                            onChange={(e) => setDraft({ ...draft, cidade: e.target.value })}
                          />
                        </div>
                      </div>

                      <div className="field">
                        <label htmlFor={`ec-estado-${cell.id}`}>Estado</label>
                        <select
                          id={`ec-estado-${cell.id}`}
                          value={draft.estado}
                          onChange={(e) => setDraft({ ...draft, estado: e.target.value })}
                        >
                          {ESTADOS.map((uf) => (
                            <option key={uf} value={uf}>{uf}</option>
                          ))}
                        </select>
                      </div>

                      <div className="field">
                        <label htmlFor={`ec-status-${cell.id}`}>Status da Célula</label>
                        <select
                          id={`ec-status-${cell.id}`}
                          value={draft.status}
                          onChange={(e) => setDraft({ ...draft, status: e.target.value })}
                        >
                          <option value="ativo">Ativa</option>
                          <option value="inativo">Inativa</option>
                        </select>
                      </div>

                      <div className="edit-actions">
                        <button type="submit" className="btn btn-small">Salvar</button>
                        <button type="button" className="btn btn-ghost btn-small" onClick={cancelEdit}>
                          Cancelar
                        </button>
                      </div>
                    </form>
                  )}
                </article>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  )
}

export default Cells

function formatLeader(leader) {
  if (!leader) return 'Não definido'
  return leader.name || leader.email || 'Líder'
}