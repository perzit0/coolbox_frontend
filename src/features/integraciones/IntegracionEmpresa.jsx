import { useEffect, useRef, useState } from 'react'
import { Navigate, useParams } from 'react-router-dom'
import { avisarSocios, integracionApi } from '../../api/client'
import { useFeedback } from '../../components/Feedback'
import Icon from '../../components/Icon'
import Modal from '../../components/Modal'
import { fechaHora } from '../../utils/format'
import ClaveModal from './ClaveModal'
import EmpresaForm from './EmpresaForm'

const ESTADO_LOTE = {
  en_proceso: ['En proceso', 'badge-blue'], completado: ['Completado', 'badge-green'], error: ['Error', 'badge-red'],
}
const MODO = { consulta: 'Leímos su API', recepcion: 'Nos enviaron', archivo: 'Archivo JSON' }
const ESTADO_FILA = {
  pendiente: ['Pendiente', 'badge-gray'], insertado: ['Nuevo', 'badge-green'], actualizado: ['Completado', 'badge-blue'],
  sin_cambios: ['Ya existía', 'badge-gray'], duplicado: ['Repetido', 'badge-yellow'], rechazado: ['Rechazado', 'badge-red'],
}

function Contadores({ l }) {
  return (
    <span className="small">
      <b>{l.total}</b> recibidos · <span className="pos">{l.insertados} nuevos</span> · {l.actualizados} completados · {l.sin_cambios} ya existían
      {l.duplicados > 0 && ` · ${l.duplicados} repetidos`}{l.rechazados > 0 && <span className="neg"> · {l.rechazados} rechazados</span>}
    </span>
  )
}

/** Detalle de un lote: lo que llegó (tabla stage) y lo que se hizo con cada registro. */
function LoteModal({ loteId, onClose }) {
  const fb = useFeedback()
  const [estado, setEstado] = useState('')
  const [datos, setDatos] = useState(null)
  const [verPayload, setVerPayload] = useState(null)
  useEffect(() => { integracionApi.lote(loteId, estado || undefined).then(setDatos).catch((e) => fb.error(e.detail)) }, [loteId, estado]) // eslint-disable-line react-hooks/exhaustive-deps
  const l = datos?.lote
  return (
    <Modal size="lg" onClose={onClose} titulo={`Lote ${loteId}${l ? ` · ${l.origen}` : ''}`}
      subtitulo={l ? `${MODO[l.modo]} · ${fechaHora(l.fecha_inicio)}${l.intentos ? ` · ${l.intentos} intento(s)` : ''}` : ''}
      footer={<button type="button" className="btn btn-outline" onClick={onClose}>Cerrar</button>}>
      {l && <p><Contadores l={l} /></p>}
      {l?.mensaje && <p className="small muted">{l.mensaje}</p>}
      <div className="segmented filtro-estado" style={{ marginBottom: 12 }}>
        {[['', 'Todos'], ...Object.entries(ESTADO_FILA).filter(([k]) => k !== 'pendiente').map(([k, [t]]) => [k, t])].map(([k, t]) => (
          <button type="button" key={k} className={estado === k ? 'active' : ''} onClick={() => setEstado(k)}>{t}</button>
        ))}
      </div>
      <div className="table-wrapper">
        <table className="data-table compact">
          <thead><tr><th className="num">#</th><th>Documento</th><th>Nombre</th><th>Resultado</th><th /></tr></thead>
          <tbody>
            {!datos ? <tr><td colSpan="5" className="empty-cell">Cargando…</td></tr>
              : datos.registros.length === 0 ? <tr><td colSpan="5" className="empty-cell">Sin registros.</td></tr>
                : datos.registros.map((r) => (
                  <tr key={r.id}>
                    <td className="num">{r.fila}</td>
                    <td className="mono">{r.tipo_documento || '?'} {r.nro_documento || <span className="muted">sin número</span>}</td>
                    <td>{r.razon_social || [r.nombres, r.apellidos].filter(Boolean).join(' ') || <span className="muted">sin nombre</span>}</td>
                    <td><span className={`badge ${(ESTADO_FILA[r.estado] || [])[1]}`}>{(ESTADO_FILA[r.estado] || [r.estado])[0]}</span><div className="cell-sub">{r.mensaje}</div></td>
                    <td><button type="button" className="btn btn-ghost btn-sm" onClick={() => setVerPayload(r)}>Ver lo recibido</button></td>
                  </tr>
                ))}
          </tbody>
        </table>
      </div>
      {verPayload && (
        <Modal titulo={`Registro ${verPayload.fila} tal como llegó`} subtitulo="Contenido guardado en la tabla stage (cliente_stage.payload)" onClose={() => setVerPayload(null)}
          footer={<button type="button" className="btn btn-outline" onClick={() => setVerPayload(null)}>Cerrar</button>}>
          <pre className="json-box">{JSON.stringify(verPayload.payload, null, 2)}</pre>
        </Modal>
      )}
    </Modal>
  )
}

/** Panel de una empresa: su API (vuelta), nuestra API para ella (ida), sus lotes y su traza. */
export default function IntegracionEmpresa() {
  const { id: idTexto } = useParams()
  const id = Number(idTexto)
  const fb = useFeedback()
  const [estado, setEstado] = useState(null)
  const [puedeAdministrar, setPuedeAdministrar] = useState(false)
  const [lotes, setLotes] = useState([])
  const [traza, setTraza] = useState([])
  const [direccion, setDireccion] = useState('')
  const [importando, setImportando] = useState(false)
  const [lote, setLote] = useState(null)
  const [prueba, setPrueba] = useState(null) // null | 'probando' | resultado
  const [editar, setEditar] = useState(false)
  const [clave, setClave] = useState(null)
  const [noExiste, setNoExiste] = useState(false)
  const archivo = useRef(null)

  const cargar = () => {
    integracionApi.estado(id).then(setEstado).catch((e) => { if (e.status === 404) setNoExiste(true); else fb.error(e.detail) })
    integracionApi.lotes(id).then((r) => setLotes(r.lotes)).catch(() => {})
    integracionApi.socios().then((r) => setPuedeAdministrar(r.puede_administrar)).catch(() => {})
  }
  const cargarTraza = () => integracionApi.traza(id, direccion || undefined).then((r) => setTraza(r.traza)).catch(() => {})
  useEffect(() => { setEstado(null); setPrueba(null); setNoExiste(false); cargar() }, [id]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { cargarTraza() }, [id, direccion]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!Number.isInteger(id) || noExiste) return <Navigate to="/integraciones" replace />

  const socio = estado?.socio
  const nombre = socio?.nombre || 'la empresa'
  const terminar = (l) => {
    if (l.estado === 'completado') fb.ok(`Lote ${l.id}: ${l.insertados} clientes nuevos, ${l.actualizados} completados, ${l.rechazados} rechazados.`)
    else fb.error(l.mensaje || 'No se pudo completar la carga.')
    cargar(); cargarTraza(); avisarSocios()
  }
  const importar = async () => {
    setImportando(true)
    try {
      terminar((await integracionApi.importar(id)).lote)
    } catch (e) {
      // 502: el lote quedó registrado con el error (sin respuesta, clave rechazada...)
      if (e.body?.lote) { cargar(); cargarTraza() }
      fb.error(e.body?.lote?.mensaje || e.detail || 'La API de la empresa no respondió.')
    } finally { setImportando(false) }
  }
  const probar = async () => {
    setPrueba('probando')
    try {
      const r = await integracionApi.probar(id)
      setPrueba(r)
      if (r.activa) fb.ok(`La API de ${nombre} está activa (${r.ms} ms, ${r.registros} clientes).`)
      else fb.error(r.mensaje)
    } catch (e) {
      setPrueba(null); fb.error(e.detail || 'No se pudo probar la conexión.')
    } finally { cargarTraza() }
  }
  const subirArchivo = async (ev) => {
    const file = ev.target.files?.[0]
    ev.target.value = ''
    if (!file) return
    try {
      const contenido = JSON.parse(await file.text())
      setImportando(true)
      terminar((await integracionApi.importarArchivo(id, { registros: contenido, archivo: file.name })).lote)
    } catch (e) {
      fb.error(e instanceof SyntaxError ? 'El archivo no es un JSON válido.' : (e.detail || 'No se pudo cargar el archivo.'))
    } finally { setImportando(false) }
  }
  const copiar = (texto) => navigator.clipboard?.writeText(texto).then(() => fb.ok('Copiado.')).catch(() => {})
  const regenerar = async () => {
    const ok = await fb.confirmar({
      titulo: 'Generar nueva clave',
      mensaje: `La clave actual de ${nombre} dejará de funcionar al instante. Tendrás que entregarle la nueva.`,
      textoConfirmar: 'Generar clave', peligro: true,
    })
    if (!ok) return
    try {
      const r = await integracionApi.nuevaClave(id)
      setClave(r.clave_entrante); cargar()
    } catch (e) { fb.error(e.detail) }
  }
  const cambiarEstado = async () => {
    const activar = !socio.activo
    const ok = await fb.confirmar({
      titulo: activar ? `Activar ${nombre}` : `Desactivar ${nombre}`,
      mensaje: activar ? 'Podrá volver a leer nuestra API y se podrán importar sus clientes.'
        : 'Su clave dejará de funcionar y no se podrán importar sus clientes. Lo ya importado se conserva en el maestro.',
      textoConfirmar: activar ? 'Activar' : 'Desactivar', peligro: !activar,
    })
    if (!ok) return
    try {
      await integracionApi.editarSocio(id, { activo: activar })
      fb.ok(activar ? `${nombre} está activa.` : `${nombre} quedó desactivada.`); cargar(); avisarSocios()
    } catch (e) { fb.error(e.detail) }
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">{socio ? socio.nombre : 'Integración'} {socio && !socio.activo && <span className="badge badge-gray">Desactivada</span>}</h1>
          <p className="page-subtitle">Intercambio de clientes por API, de ida y vuelta. Lo recibido entra primero a la tabla de desembarco (stage) y solo lo válido y no repetido pasa al maestro.</p>
        </div>
        <div className="actions-inline">
          {puedeAdministrar && socio && <>
            <button type="button" className="btn btn-outline" onClick={() => setEditar(true)}><Icon name="edit" /> Editar</button>
            <button type="button" className="btn btn-outline" onClick={cambiarEstado}><Icon name={socio.activo ? 'pause' : 'play'} /> {socio.activo ? 'Desactivar' : 'Activar'}</button>
          </>}
          <button type="button" className="btn btn-outline" onClick={() => { cargar(); cargarTraza() }}><Icon name="refresh" /> Actualizar</button>
        </div>
      </div>

      {estado && !estado.disponible && (
        <div className="alert alert-info">La integración usa procedimientos almacenados: el backend debe estar conectado a PostgreSQL (Supabase).</div>
      )}
      {socio?.clave_ilegible && (
        <div className="alert alert-error">El token guardado de {nombre} no se puede leer (cambió la llave de cifrado). Pulsa Editar y vuelve a ingresarlo.</div>
      )}

      <div className="integ-grid">
        <div className="card integ-card">
          <div className="integ-titulo"><Icon name="link" /> Ida: nuestra API</div>
          <p className="small muted">{nombre} lee nuestros clientes con su clave en la cabecera <code>X-API-Key</code>.</p>
          <div className="integ-url">
            <code>{estado?.nuestra_api?.url || '…'}</code>
            {estado && <button type="button" className="btn btn-ghost btn-icon" title="Copiar" onClick={() => copiar(estado.nuestra_api.url)}><Icon name="copy" size={15} /></button>}
          </div>
          <p className="small">
            Clave de {nombre}: {socio?.tiene_clave_entrada
              ? <code className="sufijo">••••{socio.entrada_sufijo}</code>
              : <span className="badge badge-gray">sin clave</span>}
            {puedeAdministrar && socio && (
              <button type="button" className="btn btn-ghost btn-sm" style={{ marginLeft: 8 }} onClick={regenerar}>
                <Icon name="key" size={14} /> {socio.tiene_clave_entrada ? 'Generar nueva' : 'Generar clave'}
              </button>
            )}
          </p>
        </div>

        <div className="card integ-card">
          <div className="integ-titulo"><Icon name="swap" /> Vuelta: API de {nombre}</div>
          <p className="small muted"><code>{socio?.url || '…'}</code></p>
          <p className="small">Su token: {socio?.tiene_clave ? <code className="sufijo">••••{socio.clave_sufijo}</code> : <span className="badge badge-gray">sin token</span>} · cabecera <code>{socio?.header}</code>{socio?.esquema ? ` (${socio.esquema})` : ''} · {estado?.reintentos || 3} reintentos si no responde</p>
          {prueba && prueba !== 'probando' && (
            <p className="small">
              Estado de su API: {prueba.activa
                ? <span className="badge badge-green">Activa</span>
                : <span className="badge badge-red">Sin servicio</span>}
              {' '}{prueba.http ? `HTTP ${prueba.http} · ` : ''}{prueba.ms} ms{prueba.registros != null ? ` · ${prueba.registros} clientes disponibles` : ''}
              {!prueba.activa && <span className="cell-sub">Nuestro maestro sigue funcionando con lo ya importado.</span>}
            </p>
          )}
          <div className="actions-inline">
            <button type="button" className="btn btn-primary" disabled={!socio?.activo || importando || !estado?.disponible} onClick={importar}>
              <Icon name="refresh" /> {importando ? 'Importando…' : `Importar clientes de ${nombre}`}
            </button>
            <button type="button" className="btn btn-outline" disabled={!socio || prueba === 'probando'} onClick={probar}>
              <Icon name="shield" /> {prueba === 'probando' ? 'Probando…' : 'Probar conexión'}
            </button>
            <button type="button" className="btn btn-outline" disabled={!socio?.activo || importando || !estado?.disponible} onClick={() => archivo.current?.click()}>
              <Icon name="file" /> Cargar JSON
            </button>
            <input ref={archivo} type="file" accept="application/json,.json" hidden onChange={subirArchivo} />
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-header"><h2 className="card-title">Cargas recibidas (lotes)</h2></div>
        <div className="table-wrapper flat">
          <table className="data-table">
            <thead><tr><th>Lote</th><th>Fecha</th><th>Origen</th><th>Resultado</th><th>Estado</th><th /></tr></thead>
            <tbody>
              {lotes.length === 0 ? <tr><td colSpan="6" className="empty-cell">Aún no se han recibido clientes.</td></tr>
                : lotes.map((l) => (
                  <tr key={l.id}>
                    <td className="mono"><b>{l.id}</b></td>
                    <td className="small">{fechaHora(l.fecha_inicio)}<div className="cell-sub">{l.usuario_nombre || ''}</div></td>
                    <td>{l.origen}<div className="cell-sub">{MODO[l.modo]}{l.modo === 'archivo' && l.url ? ` (${l.url.replace(/^archivo: /, '')})` : ''}{l.intentos ? ` · ${l.intentos} intento(s)` : ''}</div></td>
                    <td>{l.estado === 'error' ? <span className="small neg">{l.mensaje}</span> : <Contadores l={l} />}</td>
                    <td><span className={`badge ${(ESTADO_LOTE[l.estado] || [])[1]}`}>{(ESTADO_LOTE[l.estado] || [l.estado])[0]}</span></td>
                    <td>{l.total > 0 && <button type="button" className="btn btn-outline btn-sm" onClick={() => setLote(l.id)}>Ver stage</button>}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <h2 className="card-title">Traza del API</h2>
          <div className="segmented">
            {[['', 'Todas'], ['entrada', 'Entrantes'], ['salida', 'Salientes']].map(([k, t]) => (
              <button type="button" key={k} className={direccion === k ? 'active' : ''} onClick={() => setDireccion(k)}>{t}</button>
            ))}
          </div>
        </div>
        <div className="table-wrapper flat">
          <table className="data-table compact">
            <thead><tr><th>Fecha</th><th>Dirección</th><th>Sistema</th><th>Llamada</th><th className="num">HTTP</th><th className="num">Intento</th><th className="num">ms</th><th className="num">Registros</th><th>Detalle</th></tr></thead>
            <tbody>
              {traza.length === 0 ? <tr><td colSpan="9" className="empty-cell">Sin llamadas registradas.</td></tr>
                : traza.map((t) => (
                  <tr key={t.id}>
                    <td className="small nowrap">{fechaHora(t.fecha)}</td>
                    <td><span className={`badge ${t.direccion === 'entrada' ? 'badge-blue' : 'badge-black'}`}>{t.direccion === 'entrada' ? 'Entrante' : 'Saliente'}</span></td>
                    <td className="small">{t.sistema || <span className="muted">desconocido</span>}</td>
                    <td className="small mono">{t.metodo} {t.endpoint.replace(/^https?:\/\/[^/]+/, '')}</td>
                    <td className={`num ${t.exito ? 'pos' : 'neg'}`}>{t.estado_http ?? '—'}</td>
                    <td className="num">{t.intento}</td>
                    <td className="num">{t.duracion_ms ?? ''}</td>
                    <td className="num">{t.registros ?? ''}</td>
                    <td className="small traza-detalle">{t.mensaje}{t.ip ? <div className="cell-sub">IP {t.ip}</div> : null}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>

      {lote && <LoteModal loteId={lote} onClose={() => setLote(null)} />}
      {editar && socio && (
        <EmpresaForm empresa={socio} onClose={() => setEditar(false)}
          onGuardado={() => { setEditar(false); fb.ok('Cambios guardados.'); cargar(); avisarSocios() }} />
      )}
      {clave && <ClaveModal empresa={nombre} clave={clave} url={estado?.nuestra_api?.url} onClose={() => setClave(null)} />}
    </>
  )
}
