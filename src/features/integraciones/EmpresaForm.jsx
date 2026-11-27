import { useState } from 'react'
import { integracionApi } from '../../api/client'
import Modal from '../../components/Modal'

const CABECERAS = ['X-API-Key', 'Authorization']

/** Alta o edición de una empresa: nombre, URL de su API y su token. Sin tocar código. */
export default function EmpresaForm({ empresa, onClose, onGuardado }) {
  const editar = !!empresa
  const cabeceraPropia = editar && !CABECERAS.includes(empresa.header)
  const [f, setF] = useState({
    nombre: empresa?.nombre || '',
    url: empresa?.url || '',
    header: cabeceraPropia ? 'otra' : (empresa?.header || 'X-API-Key'),
    header_otra: cabeceraPropia ? empresa.header : '',
    esquema: empresa?.esquema || '',
    clave: '',
    mapeo: empresa?.mapeo ? JSON.stringify(empresa.mapeo, null, 2) : '',
  })
  const [avanzado, setAvanzado] = useState(!!empresa?.mapeo || cabeceraPropia)
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }))

  async function guardar(e) {
    e.preventDefault()
    setError('')
    let mapeo = null
    if (f.mapeo.trim()) {
      try { mapeo = JSON.parse(f.mapeo) } catch { setError('El mapeo de campos no es un JSON válido.'); return }
    }
    const payload = {
      url: f.url.trim(),
      header: f.header === 'otra' ? f.header_otra.trim() : f.header,
      esquema: f.esquema.trim() || null,
      mapeo,
    }
    if (!editar) payload.nombre = f.nombre.trim()
    if (f.clave.trim()) payload.clave = f.clave.trim()
    setEnviando(true)
    try {
      const r = editar ? await integracionApi.editarSocio(empresa.id, payload) : await integracionApi.crearSocio(payload)
      onGuardado(r)
    } catch (err) {
      setError(err.detail || 'No se pudo guardar la empresa.')
    } finally { setEnviando(false) }
  }

  return (
    <Modal titulo={editar ? `Editar ${empresa.nombre}` : 'Agregar empresa'} onClose={onClose}
      subtitulo={editar ? 'Deja el token vacío para mantener el actual.' : 'Con la URL de su API y su token queda lista para compartir clientes en ambos sentidos.'}
      footer={<>
        <button type="button" className="btn btn-outline" onClick={onClose}>Cancelar</button>
        <button type="submit" form="form-empresa" className="btn btn-primary" disabled={enviando}>{enviando ? 'Guardando…' : editar ? 'Guardar cambios' : 'Agregar empresa'}</button>
      </>}>
      <form id="form-empresa" onSubmit={guardar}>
        {!editar && (
          <div className="form-group">
            <label>Nombre de la empresa</label>
            <input className="form-control" value={f.nombre} onChange={set('nombre')} placeholder="p. ej. J2F Monitoreo" maxLength={80} required autoFocus />
            <span className="form-help">Así aparecerá en el menú, los lotes, la traza y el maestro de clientes. No se puede cambiar después.</span>
          </div>
        )}
        <div className="form-group">
          <label>URL de su API de clientes</label>
          <input className="form-control" type="url" value={f.url} onChange={set('url')} placeholder="https://su-backend.onrender.com/api/clients/" maxLength={300} required />
        </div>
        <div className="form-group">
          <label>Token de su API {editar && empresa.tiene_clave && <span className="muted">(actual ••••{empresa.clave_sufijo})</span>}</label>
          <input className="form-control" type="password" autoComplete="new-password" value={f.clave} onChange={set('clave')}
            placeholder={editar ? 'Dejar vacío para mantener el actual' : 'La clave que nos entregó la empresa'} maxLength={500} />
          <span className="form-help">Se guarda cifrado; en pantalla solo se verán sus últimos 4 caracteres.</span>
        </div>
        <button type="button" className="btn btn-ghost btn-sm" style={{ justifySelf: 'start' }} onClick={() => setAvanzado((v) => !v)}>
          {avanzado ? 'Ocultar opciones avanzadas' : 'Opciones avanzadas (cabecera, esquema, mapeo de campos)'}
        </button>
        {avanzado && (
          <>
            <div className="form-row">
              <div className="form-group">
                <label>Cabecera del token</label>
                <select className="form-control" value={f.header} onChange={set('header')}>
                  <option value="X-API-Key">X-API-Key</option>
                  <option value="Authorization">Authorization</option>
                  <option value="otra">Otra…</option>
                </select>
              </div>
              {f.header === 'otra' && (
                <div className="form-group">
                  <label>Nombre de la cabecera</label>
                  <input className="form-control" value={f.header_otra} onChange={set('header_otra')} placeholder="X-Token" maxLength={60} required />
                </div>
              )}
              <div className="form-group">
                <label>Esquema</label>
                <input className="form-control" value={f.esquema} onChange={set('esquema')} placeholder={f.header === 'Authorization' ? 'Bearer' : '(ninguno)'} maxLength={20} />
              </div>
            </div>
            <div className="form-group">
              <label>Mapeo de campos (opcional)</label>
              <textarea className="form-control mono" rows={4} value={f.mapeo} onChange={set('mapeo')}
                placeholder={'{ "nro_documento": "document_number", "razon_social": "business_name" }'} />
              <span className="form-help">Solo si sus campos tienen nombres poco comunes; los habituales se reconocen solos.</span>
            </div>
          </>
        )}
        {error && <div className="alert alert-error">{error}</div>}
      </form>
    </Modal>
  )
}
