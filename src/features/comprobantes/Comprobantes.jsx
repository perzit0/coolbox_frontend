import { useEffect, useMemo, useState } from 'react'
import { abrirArchivo, comprobantesApi, descargarArchivo } from '../../api/client'
import { useFeedback } from '../../components/Feedback'
import Icon from '../../components/Icon'
import Modal from '../../components/Modal'
import { fecha } from '../../utils/format'

const TIPO = {
  boleta: ['Boleta', 'boletas', 'badge-black'],
  factura: ['Factura', 'facturas', 'badge-blue'],
  nota_credito: ['Nota de crédito', 'notas_credito', 'badge-orange'],
}
const ORIGEN = { venta: 'Venta en caja', devolucion: 'Devolución en caja', pedido: 'Pedido online', pedido_devolucion: 'Devolución online' }
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'setiembre', 'octubre', 'noviembre', 'diciembre']
const dos = (n) => String(n).padStart(2, '0')

function tamano(bytes) {
  if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`
  return `${Math.max(1, Math.round(bytes / 1024))} KB`
}

/** tipo > año > mes > día, como las carpetas del servidor. */
function armarArbol(filas) {
  const arbol = {}
  for (const f of filas) {
    const t = (arbol[f.tipo] ??= { comprobantes: 0, anios: {} })
    const a = (t.anios[f.anio] ??= { comprobantes: 0, meses: {} })
    const m = (a.meses[f.mes] ??= { comprobantes: 0, dias: {} })
    m.dias[f.dia] = f
    t.comprobantes += f.comprobantes; a.comprobantes += f.comprobantes; m.comprobantes += f.comprobantes
  }
  return arbol
}

function rango(anio, mes, dia) {
  if (dia) { const d = `${anio}-${dos(mes)}-${dos(dia)}`; return [d, d] }
  if (mes) return [`${anio}-${dos(mes)}-01`, `${anio}-${dos(mes)}-${dos(new Date(anio, mes, 0).getDate())}`]
  return [`${anio}-01-01`, `${anio}-12-31`]
}

function Nodo({ etiqueta, cantidad, activo, abierto, nivel, onClick, onToggle, hoja }) {
  return (
    <div className={`arbol-nodo${activo ? ' activo' : ''}`} style={{ paddingLeft: 8 + nivel * 16 }}>
      {hoja ? <span className="arbol-flecha" /> : (
        <button type="button" className="arbol-flecha" onClick={onToggle} aria-label={abierto ? 'Contraer' : 'Expandir'}>{abierto ? '▾' : '▸'}</button>
      )}
      <button type="button" className="arbol-etiqueta" onClick={onClick}>
        <Icon name="folder" size={15} /> <span>{etiqueta}</span>
      </button>
      <span className="arbol-cantidad">{cantidad}</span>
    </div>
  )
}

function VerificarModal({ archivo, onClose }) {
  const fb = useFeedback()
  const [r, setR] = useState(null)
  useEffect(() => { comprobantesApi.verificar(archivo.id).then(setR).catch((e) => { fb.error(e.detail); onClose() }) }, [archivo.id]) // eslint-disable-line react-hooks/exhaustive-deps
  const ESTADO = {
    integro: ['Íntegro', 'badge-green'], alterado: ['Alterado', 'badge-red'], sin_copia: ['Sin copia', 'badge-gray'],
    no_configurada: ['No configurada', 'badge-gray'],
  }
  const badge = (k) => <span className={`badge ${(ESTADO[k] || [])[1] || 'badge-gray'}`}>{(ESTADO[k] || [k])[0]}</span>
  return (
    <Modal onClose={onClose} titulo={`Verificar ${archivo.nombre}`}
      subtitulo="Se recalcula la huella SHA-256 del archivo y se compara con la registrada al recibirlo de la SUNAT."
      footer={<button type="button" className="btn btn-outline" onClick={onClose}>Cerrar</button>}>
      {!r ? <p className="muted">Calculando…</p> : (
        <>
          <p className="small muted">Huella registrada</p>
          <p className="mono hash">{r.sha256}</p>
          <div className="verif-fila"><Icon name="folder" /> Carpeta del sistema {badge(r.local)}</div>
          <div className="verif-fila"><Icon name="cloud" /> Copia en la nube {badge(r.nube)}</div>
          {(r.local === 'alterado' || r.nube === 'alterado') && (
            <div className="alert alert-error">El contenido no coincide con lo que entregó la SUNAT. Use Sincronizar para restaurarlo.</div>
          )}
        </>
      )}
    </Modal>
  )
}

/** Gestor documental: los PDF, XML y CDR de la SUNAT guardados por tipo, año, mes y día. */
/** Copia local en la PC (agente de respaldo): cuándo se sincronizó y cuántos archivos tiene. */
function RespaldoLocal({ datos, total }) {
  const equipo = datos?.equipos?.[0]
  const minutos = equipo ? Math.round((Date.now() - new Date(equipo.ultimo_contacto).getTime()) / 60000) : null
  const hace = minutos == null ? '' : minutos < 1 ? 'hace instantes' : minutos < 60 ? `hace ${minutos} min` : minutos < 1440 ? `hace ${Math.round(minutos / 60)} h` : `hace ${Math.round(minutos / 1440)} días`
  const alDia = equipo && minutos <= 15 && equipo.archivos >= (total || 0)
  return (
    <div className="stat-card">
      <p className="stat-label">Copia local en la PC</p>
      <p className="stat-value">{equipo ? `${equipo.archivos}/${total ?? equipo.total_indice}` : '—'}</p>
      <p className="stat-hint">
        {!datos ? '' : !datos.habilitado ? <span className="neg">No habilitada (falta RESPALDO_API_KEY)</span>
          : !equipo ? <span className="neg">Ninguna PC conectada: ejecuta instalar_respaldo.bat</span>
            : <span className={alDia ? 'pos' : 'neg'} title={equipo.carpeta}>{equipo.equipo} · {hace}{equipo.pendientes ? ` · ${equipo.pendientes} pendientes` : ''}</span>}
      </p>
    </div>
  )
}

export default function Comprobantes({ puedeSincronizar = false }) {
  const fb = useFeedback()
  const [resumen, setResumen] = useState(null)
  const [sel, setSel] = useState({ tipo: '', anio: null, mes: null, dia: null })
  const [abiertos, setAbiertos] = useState({})
  const [q, setQ] = useState('')
  const [lista, setLista] = useState(null)
  const [sincronizando, setSincronizando] = useState(false)
  const [verificar, setVerificar] = useState(null)

  const cargarResumen = () => comprobantesApi.resumen().then((r) => {
    setResumen(r)
    // abre la rama del último día con comprobantes
    const f = r.arbol[0]
    if (f) setAbiertos((a) => ({ ...a, [f.tipo]: true, [`${f.tipo}/${f.anio}`]: true, [`${f.tipo}/${f.anio}/${f.mes}`]: true }))
  }).catch((e) => fb.error(e.detail))
  useEffect(() => { cargarResumen() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const [desde, hasta] = sel.anio ? rango(sel.anio, sel.mes, sel.dia) : [undefined, undefined]
    const t = setTimeout(() => {
      comprobantesApi.listar({ tipo: sel.tipo || undefined, desde, hasta, q: q.trim() || undefined })
        .then((r) => setLista(r.comprobantes)).catch((e) => fb.error(e.detail))
    }, 200)
    return () => clearTimeout(t)
  }, [sel, q]) // eslint-disable-line react-hooks/exhaustive-deps

  const arbol = useMemo(() => armarArbol(resumen?.arbol || []), [resumen])
  const toggle = (k) => setAbiertos((a) => ({ ...a, [k]: !a[k] }))
  const esSel = (tipo, anio = null, mes = null, dia = null) => sel.tipo === tipo && sel.anio === anio && sel.mes === mes && sel.dia === dia

  const ruta = [resumen?.carpeta || 'comprobantes', sel.tipo && TIPO[sel.tipo][1], sel.anio, sel.mes && dos(sel.mes), sel.dia && dos(sel.dia)].filter(Boolean).join(' / ')

  const abrir = async (a) => {
    try {
      if (a.formato === 'cdr') await descargarArchivo(`/comprobantes/archivos/${a.id}`, a.nombre)
      else await abrirArchivo(`/comprobantes/archivos/${a.id}`)
    } catch (e) { fb.error(e.detail) }
  }
  const sincronizar = async () => {
    setSincronizando(true)
    try {
      const r = await comprobantesApi.sincronizar()
      const partes = [
        r.reorganizados && `${r.reorganizados} archivos ordenados en carpetas`,
        r.desde_nube && `${r.desde_nube} restaurados desde la nube`,
        r.recuperados && `${r.recuperados} comprobantes recuperados de la API`,
        r.subidos && `${r.subidos} copiados a la nube`,
        r.corregidos && `${r.corregidos} con archivos de otro comprobante retirados`,
        r.huerfanos && `${r.huerfanos} archivos sueltos quitados del índice`,
      ].filter(Boolean)
      fb.ok(partes.length ? `Sincronizado: ${partes.join(', ')}.` : `Todo en orden: ${r.revisados} comprobantes revisados.`)
      if (r.sin_archivos?.length) {
        fb.error(`Sin archivos disponibles: ${r.sin_archivos.join(', ')}. Se emitieron con la API de facturación local y no están en la nube.`)
      }
      cargarResumen(); setSel({ ...sel })
    } catch (e) { fb.error(e.detail || 'No se pudo sincronizar.') } finally { setSincronizando(false) }
  }

  const tot = resumen?.totales
  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Comprobantes electrónicos</h1>
          <p className="page-subtitle">Cada PDF, XML firmado y CDR que entrega la SUNAT se descarga una sola vez y queda ordenado por tipo, año, mes y día en la carpeta del sistema, en la nube y en la copia local de la PC. Al abrirlos no se consulta la API.</p>
        </div>
        {puedeSincronizar && (
          <button type="button" className="btn btn-outline" disabled={sincronizando} onClick={sincronizar}>
            <Icon name="refresh" /> {sincronizando ? 'Sincronizando…' : 'Sincronizar'}
          </button>
        )}
      </div>

      <div className="stats-grid">
        <div className="stat-card stat-black">
          <p className="stat-label">Comprobantes guardados</p>
          <p className="stat-value">{tot ? tot.comprobantes : '—'}</p>
          <p className="stat-hint">Boletas, facturas y notas de crédito</p>
        </div>
        <div className="stat-card">
          <p className="stat-label">Archivos</p>
          <p className="stat-value">{tot ? tot.archivos : '—'}</p>
          <p className="stat-hint">{tot ? `${tamano(tot.bytes)} · PDF, XML y CDR` : ''}</p>
        </div>
        <div className="stat-card">
          <p className="stat-label">Copia en la nube</p>
          <p className="stat-value">{tot ? `${tot.en_nube}/${tot.archivos}` : '—'}</p>
          <p className="stat-hint">
            {resumen && (resumen.nube.activa
              ? <span className="pos">{resumen.nube.servicio} · bucket {resumen.nube.bucket}</span>
              : <span className="neg">No configurada (solo carpeta local)</span>)}
          </p>
        </div>
        <RespaldoLocal datos={resumen?.respaldo_local} total={tot?.archivos} />
      </div>

      <div className="gestor-layout">
        <div className="card arbol-card">
          <div className="card-header"><h2 className="card-title">Carpetas</h2></div>
          <div className={`arbol-nodo raiz${!sel.tipo ? ' activo' : ''}`}>
            <button type="button" className="arbol-etiqueta" onClick={() => setSel({ tipo: '', anio: null, mes: null, dia: null })}>
              <Icon name="folder" size={15} /> <span>{resumen?.carpeta || 'comprobantes'}/</span>
            </button>
            <span className="arbol-cantidad">{tot?.comprobantes ?? ''}</span>
          </div>
          {resumen && Object.keys(arbol).length === 0 && <p className="small muted arbol-vacio">Aún no hay comprobantes aceptados.</p>}
          {Object.entries(TIPO).filter(([t]) => arbol[t]).map(([t, [, carpeta]]) => (
            <div key={t}>
              <Nodo nivel={1} etiqueta={carpeta} cantidad={arbol[t].comprobantes} abierto={abiertos[t]} activo={esSel(t)}
                onToggle={() => toggle(t)} onClick={() => { setSel({ tipo: t, anio: null, mes: null, dia: null }); setAbiertos((a) => ({ ...a, [t]: true })) }} />
              {abiertos[t] && Object.entries(arbol[t].anios).sort((a, b) => b[0] - a[0]).map(([anio, A]) => {
                const ka = `${t}/${anio}`
                return (
                  <div key={ka}>
                    <Nodo nivel={2} etiqueta={anio} cantidad={A.comprobantes} abierto={abiertos[ka]} activo={esSel(t, +anio)}
                      onToggle={() => toggle(ka)} onClick={() => { setSel({ tipo: t, anio: +anio, mes: null, dia: null }); setAbiertos((a) => ({ ...a, [ka]: true })) }} />
                    {abiertos[ka] && Object.entries(A.meses).sort((a, b) => b[0] - a[0]).map(([mes, M]) => {
                      const km = `${ka}/${mes}`
                      return (
                        <div key={km}>
                          <Nodo nivel={3} etiqueta={`${dos(mes)} · ${MESES[mes - 1]}`} cantidad={M.comprobantes} abierto={abiertos[km]} activo={esSel(t, +anio, +mes)}
                            onToggle={() => toggle(km)} onClick={() => { setSel({ tipo: t, anio: +anio, mes: +mes, dia: null }); setAbiertos((a) => ({ ...a, [km]: true })) }} />
                          {abiertos[km] && Object.entries(M.dias).sort((a, b) => b[0] - a[0]).map(([dia, D]) => (
                            <Nodo key={dia} hoja nivel={4} etiqueta={dos(dia)} cantidad={D.comprobantes} activo={esSel(t, +anio, +mes, +dia)}
                              onClick={() => setSel({ tipo: t, anio: +anio, mes: +mes, dia: +dia })} />
                          ))}
                        </div>
                      )
                    })}
                  </div>
                )
              })}
            </div>
          ))}
        </div>

        <div className="card">
          <div className="card-header gestor-header">
            <div className="gestor-ruta mono"><Icon name="folder" size={16} /> {ruta}</div>
            <input className="form-control gestor-buscar" placeholder="Buscar por cliente, documento, número o venta" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <div className="table-wrapper flat">
            <table className="data-table">
              <thead><tr><th>Comprobante</th><th>Emisión</th><th>Cliente</th><th>Origen</th><th>Archivos</th></tr></thead>
              <tbody>
                {!lista ? <tr><td colSpan="5" className="empty-cell">Cargando…</td></tr>
                  : lista.length === 0 ? <tr><td colSpan="5" className="empty-cell">No hay comprobantes en esta carpeta.</td></tr>
                    : lista.map((c) => (
                      <tr key={`${c.tipo}-${c.comprobante}`}>
                        <td>
                          <span className={`badge ${TIPO[c.tipo][2]}`}>{TIPO[c.tipo][0]}</span>{' '}
                          <b className="mono" style={{ whiteSpace: 'nowrap' }}>{c.comprobante}</b>
                          <div className="cell-sub mono">{c.carpeta}/</div>
                        </td>
                        <td className="small">{fecha(`${c.fecha_emision}T12:00:00`)}</td>
                        <td>{c.cliente_nombre}<div className="cell-sub mono">{c.cliente_documento}</div></td>
                        <td className="small">{ORIGEN[c.origen] || c.origen}<div className="cell-sub mono">{c.origen_codigo}</div></td>
                        <td>
                          <div className="archivos-lista">
                            {c.archivos.map((a) => (
                              <div key={a.id} className="archivo-chip">
                                <button type="button" className="btn btn-ghost btn-sm" title={`${a.nombre} · ${tamano(a.bytes)}`} onClick={() => abrir(a)}>
                                  <Icon name={a.formato === 'cdr' ? 'download' : 'file'} size={14} /> {a.formato.toUpperCase()}
                                </button>
                                <span className={`estado-copia${a.en_carpeta ? ' si' : ''}`} title={a.en_carpeta ? 'En la carpeta del sistema' : 'No está en la carpeta (se baja de la nube al abrir)'}><Icon name="folder" size={13} /></span>
                                <span className={`estado-copia${a.en_nube ? ' si' : ''}`} title={a.en_nube ? 'Copia en la nube' : 'Sin copia en la nube'}><Icon name="cloud" size={13} /></span>
                                <button type="button" className="btn btn-ghost btn-icon btn-xs" title="Verificar integridad (SHA-256)" onClick={() => setVerificar(a)}><Icon name="shield" size={14} /></button>
                              </div>
                            ))}
                          </div>
                        </td>
                      </tr>
                    ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
      {verificar && <VerificarModal archivo={verificar} onClose={() => setVerificar(null)} />}
    </>
  )
}
