import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase.js'
import { useCatalogo } from '../lib/useCatalogo.js'
import { useSesion } from '../lib/sesion.jsx'
import { fechaCorta, hoy, inicioDeMes, pesos, sumarMeses } from '../lib/formato.js'
import SelectorMes from '../componentes/SelectorMes.jsx'

const ORIGEN = { planilla: 'desde la planilla', migracion: 'del historial' }
const CLAVE_FILTRO = 'movimientos.cargadoPor'

/** El filtro "Cargado por" se recuerda en este navegador (si el navegador lo permite). */
function filtroGuardado() {
  try { return localStorage.getItem(CLAVE_FILTRO) ?? '' } catch { return '' }
}

export default function Movimientos() {
  const { grupos } = useCatalogo()
  const { sesion } = useSesion()
  const [mes, setMes] = useState(inicioDeMes(hoy()))
  const [grupoId, setGrupoId] = useState('')
  const [cargadoPor, setCargadoPor] = useState(filtroGuardado)
  const [miembros, setMiembros] = useState([])
  const [movimientos, setMovimientos] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    supabase.from('miembros').select('user_id, nombre').then(({ data }) => setMiembros(data ?? []))
  }, [])

  function cambiarCargadoPor(valor) {
    setCargadoPor(valor)
    try { localStorage.setItem(CLAVE_FILTRO, valor) } catch { /* sin almacenamiento: no se recuerda */ }
  }

  const nombreDe = Object.fromEntries(miembros.map((m) => [m.user_id, m.nombre]))

  useEffect(() => {
    setMovimientos(null)
    let consulta = supabase
      .from('movimientos')
      .select('id, fecha, concepto, monto, cuotas, quien, origen, creado_por, subgrupos!inner(nombre, grupo_id, grupos(nombre, tipo)), medios_pago(nombre)')
      .gte('fecha', mes)
      .lt('fecha', sumarMeses(mes, 1))
      .order('fecha', { ascending: false })
      .order('id', { ascending: false })
    if (grupoId) consulta = consulta.eq('subgrupos.grupo_id', grupoId)
    if (cargadoPor) consulta = consulta.eq('creado_por', cargadoPor)

    consulta.then(({ data, error }) => {
      if (error) setError(error.message)
      setMovimientos(data ?? [])
    })
  }, [mes, grupoId, cargadoPor])

  return (
    <section>
      <div className="encabezado">
        <h2>Movimientos</h2>
        <div className="encabezado-acciones">
          <Link className="boton secundario" to="/plazos-fijos">Plazos fijos</Link>
          <Link className="boton" to="/movimientos/nuevo">+ Nuevo</Link>
        </div>
      </div>

      <div className="filtros">
        <SelectorMes mes={mes} onChange={setMes} />
        <select value={grupoId} onChange={(e) => setGrupoId(e.target.value)} aria-label="Grupo">
          <option value="">Todos los grupos</option>
          {grupos.map((g) => <option key={g.id} value={g.id}>{g.nombre}</option>)}
        </select>
        <select value={cargadoPor} onChange={(e) => cambiarCargadoPor(e.target.value)} aria-label="Cargado por">
          <option value="">Cargado por todos</option>
          {miembros.map((m) => (
            <option key={m.user_id} value={m.user_id}>
              Cargado por {m.nombre}{m.user_id === sesion?.user.id ? ' (yo)' : ''}
            </option>
          ))}
        </select>
      </div>

      {movimientos?.length > 0 && (
        <p className="vacio conteo">
          {movimientos.length} {movimientos.length === 1 ? 'movimiento' : 'movimientos'}
          {cargadoPor && ` cargados por ${nombreDe[cargadoPor] ?? '—'}`}
        </p>
      )}

      {error && <p className="error">{error}</p>}
      {movimientos === null && <p>Cargando…</p>}
      {movimientos?.length === 0 && (
        <p className="vacio">
          No hay movimientos{cargadoPor ? ` cargados por ${nombreDe[cargadoPor] ?? '—'}` : ''} con fecha en este mes.
        </p>
      )}

      <ul className="lista-movimientos">
        {movimientos?.map((m) => {
          const tipo = m.subgrupos.grupos.tipo
          return (
            <li key={m.id}>
              <Link to={`/movimientos/${m.id}`}>
                <div>
                  <strong>{m.concepto}</strong>
                  <small>
                    {fechaCorta(m.fecha)} · {m.subgrupos.grupos.nombre} / {m.subgrupos.nombre}
                    {m.medios_pago && ` · ${m.medios_pago.nombre}`}
                    {m.cuotas > 1 && ` · ${m.cuotas} cuotas`}
                  </small>
                  <small className="cargado">
                    Cargó {nombreDe[m.creado_por] ?? '—'}{ORIGEN[m.origen] ? ` · ${ORIGEN[m.origen]}` : ''}
                  </small>
                </div>
                <span className={`monto ${tipo}`}>{pesos(tipo === 'gasto' ? -m.monto : m.monto)}</span>
              </Link>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
