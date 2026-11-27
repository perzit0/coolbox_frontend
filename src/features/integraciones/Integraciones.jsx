import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { API_URL, avisarSocios, integracionApi } from '../../api/client'
import { useFeedback } from '../../components/Feedback'
import Icon from '../../components/Icon'
import { fechaHora } from '../../utils/format'
import ClaveModal from './ClaveModal'
import EmpresaForm from './EmpresaForm'

/** Empresas con las que compartimos clientes. /integraciones/nueva abre el alta. */
export default function Integraciones() {
  const fb = useFeedback()
  const navigate = useNavigate()
  const location = useLocation()
  const [datos, setDatos] = useState(null)
  const [clave, setClave] = useState(null)
  const nueva = location.pathname.endsWith('/nueva')
  const cargar = () => integracionApi.socios().then(setDatos).catch((e) => fb.error(e.detail))
  useEffect(() => { cargar() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const creada = (r) => {
    avisarSocios(); cargar()
    fb.ok(r.mensaje)
    setClave({ empresa: r.socio.nombre, clave: r.clave_entrante, id: r.socio.id })
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Integraciones</h1>
          <p className="page-subtitle">Empresas con las que compartimos clientes por API, de ida y vuelta. Para sumar una empresa basta con la URL de su API y su token.</p>
        </div>
        {datos?.puede_administrar && (
          <button type="button" className="btn btn-primary" onClick={() => navigate('/integraciones/nueva')}><Icon name="plus" /> Agregar empresa</button>
        )}
      </div>

      {datos && !datos.disponible && <div className="alert alert-info">La integración usa procedimientos almacenados: el backend debe estar conectado a PostgreSQL (Supabase).</div>}

      <div className="empresas-grid">
        {!datos ? <div className="card">Cargando…</div>
          : datos.socios.length === 0 ? <div className="card muted">Aún no hay empresas registradas.</div>
            : datos.socios.map((s) => (
              <Link key={s.id} to={`/integraciones/${s.id}`} className="card empresa-card">
                <div className="empresa-card-titulo">
                  <Icon name="building" /> {s.nombre}
                  <span className={`badge ${s.activo ? 'badge-green' : 'badge-gray'}`}>{s.activo ? 'Activa' : 'Desactivada'}</span>
                </div>
                <code className="small muted" style={{ wordBreak: 'break-all' }}>{s.url}</code>
                <span className="small"><b>{s.clientes}</b> clientes en nuestro maestro</span>
                <span className="small muted">
                  {s.ultimo_lote ? `Última carga: ${fechaHora(s.ultimo_lote.fecha_inicio)} · ${s.ultimo_lote.estado}` : 'Sin cargas todavía'}
                </span>
              </Link>
            ))}
      </div>

      {nueva && datos?.puede_administrar && (
        <EmpresaForm onClose={() => navigate('/integraciones')} onGuardado={creada} />
      )}
      {clave && (
        <ClaveModal empresa={clave.empresa} clave={clave.clave} url={`${API_URL}/integracion/clientes`}
          onClose={() => { const id = clave.id; setClave(null); navigate(`/integraciones/${id}`) }} />
      )}
    </>
  )
}
