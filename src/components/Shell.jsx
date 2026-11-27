import { useEffect, useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { integracionApi } from '../api/client'
import Icon from './Icon'

/** Ítems del menú lateral. `perm` filtra según los permisos del rol activo. */
export const MENU = [
  { seccion: 'General' },
  { to: '/admin', label: 'Panel', icon: 'dashboard', soloAdmin: true, end: true },
  { to: '/caja', label: 'Mi caja', icon: 'wallet', perm: 'caja.operar' },
  { to: '/ventas/nueva', label: 'Nueva venta', icon: 'cart', perm: 'ventas.crear' },
  { to: '/cajas', label: 'Control de cajas', icon: 'scale', perm: 'caja.supervisar' },
  { to: '/ventas', label: 'Historial de ventas', icon: 'receipt', perm: 'ventas.ver', end: true },
  { to: '/reportes', label: 'Reportes', icon: 'chart', perm: 'reportes.ver' },
  { to: '/comprobantes', label: 'Comprobantes', icon: 'folder', perm: 'comprobantes.ver' },
  { seccion: 'Clientes' },
  { to: '/clientes', label: 'Maestro de clientes', icon: 'idcard', perm: 'clientes.gestionar' },
  { to: '/integraciones', label: 'Integraciones', icon: 'link', perm: 'integracion.gestionar', grupo: 'integraciones' },
  { seccion: 'Tienda online' },
  { to: '/pedidos-online', label: 'Pedidos online', icon: 'truck', perm: 'pedidos.gestionar' },
  { to: '/promociones', label: 'Promociones', icon: 'percent', perm: 'promociones.gestionar' },
  { seccion: 'Catálogo e inventario' },
  { to: '/productos', label: 'Productos', icon: 'box', perm: 'productos.ver' },
  { to: '/almacen', label: 'Almacén', icon: 'warehouse', perm: 'stock.actualizar' },
  { to: '/catalogo/sku', label: 'Familias y SKU', icon: 'tag', perm: 'productos.ver' },
  { seccion: 'Administración', soloAdmin: true },
  { to: '/admin/usuarios', label: 'Usuarios', icon: 'users', perm: 'usuarios.ver' },
]

export function itemsVisibles(rol) {
  const permisos = new Set(rol?.permisos || [])
  const esAdmin = !!rol?.es_admin
  const visibles = MENU.filter((it) => (!it.soloAdmin || esAdmin) && (!it.perm || permisos.has(it.perm)))
  // Quitar encabezados de sección sin ítems debajo
  return visibles.filter((it, i) => !it.seccion || (visibles[i + 1] && !visibles[i + 1].seccion))
}

/** "Integraciones": se despliega con las empresas con las que compartimos clientes. */
function GrupoIntegraciones({ item }) {
  const location = useLocation()
  const dentro = location.pathname.startsWith('/integraciones')
  const [abierto, setAbierto] = useState(dentro)
  const [datos, setDatos] = useState(null)
  const cargar = () => integracionApi.socios().then(setDatos).catch(() => setDatos({ socios: [] }))
  useEffect(() => { if (abierto && !datos) cargar() }, [abierto]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (dentro) setAbierto(true) }, [dentro])
  useEffect(() => {
    const recargar = () => cargar()
    window.addEventListener('coolbox:socios', recargar)
    return () => window.removeEventListener('coolbox:socios', recargar)
  }, [])

  return (
    <div className={`nav-grupo ${abierto ? 'abierto' : ''}`}>
      <button type="button" className={`nav-grupo-btn ${dentro ? 'dentro' : ''}`} aria-expanded={abierto} onClick={() => setAbierto((v) => !v)}>
        <Icon name={item.icon} size={18} />
        <span>{item.label}</span>
        <Icon name="chevron" size={15} className="nav-grupo-flecha" />
      </button>
      {abierto && (
        <div className="nav-sub">
          {!datos ? <span className="nav-sub-info">Cargando…</span> : (
            <>
              {datos.socios.length === 0 && <span className="nav-sub-info">Sin empresas registradas</span>}
              {datos.socios.map((s) => (
                <NavLink key={s.id} to={`/integraciones/${s.id}`} title={s.nombre}>
                  <span className={`nav-punto ${s.activo ? 'on' : ''}`} />
                  <span className="nav-sub-texto">{s.nombre}</span>
                </NavLink>
              ))}
              {datos.puede_administrar && (
                <NavLink to="/integraciones/nueva" className="nav-sub-agregar"><Icon name="plus" size={14} /> Agregar empresa</NavLink>
              )}
            </>
          )}
        </div>
      )}
    </div>
  )
}

function iniciales(usuario) {
  return `${usuario.nombres?.[0] || ''}${usuario.apellido_paterno?.[0] || ''}`.toUpperCase()
}

export default function Shell({ sesion, onLogout, onCambiarRol, children }) {
  const { usuario, rol_activo } = sesion
  const [abierto, setAbierto] = useState(false)
  const location = useLocation()
  useEffect(() => { setAbierto(false) }, [location.pathname])

  return (
    <div className={`layout ${abierto ? 'nav-open' : ''}`}>
      <aside className="sidebar">
        <div className="sidebar-brand">
          <span className="brand-mark"><span className="bm-cool">cool</span><span className="bm-box">box</span></span>
          <span className="brand-tag">{rol_activo?.es_admin ? 'Administración' : 'Gestión de tienda'}</span>
        </div>

        <nav className="sidebar-nav">
          {itemsVisibles(rol_activo).map((item) => item.seccion ? (
            <div key={item.seccion} className="nav-section">{item.seccion}</div>
          ) : item.grupo === 'integraciones' ? (
            <GrupoIntegraciones key={item.to} item={item} />
          ) : (
            <NavLink key={item.to} to={item.to} end={item.end}>
              <Icon name={item.icon} size={18} />
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          <NavLink to="/mi-cuenta" className="sidebar-user">
            <span className="avatar">{iniciales(usuario)}</span>
            <span className="sidebar-user-info">
              <span className="user-name">{usuario.nombres} {usuario.apellido_paterno}</span>
              <span className="user-role">{rol_activo?.nombre}</span>
            </span>
          </NavLink>
          <div className="sidebar-actions">
            {usuario.roles.length > 1 && (
              <button type="button" className="sidebar-btn" onClick={onCambiarRol} title="Cambiar de rol">
                <Icon name="swap" size={16} /> Cambiar rol
              </button>
            )}
            <button type="button" className="sidebar-btn" onClick={onLogout} title="Cerrar sesión">
              <Icon name="logout" size={16} /> Salir
            </button>
          </div>
        </div>
      </aside>

      <div className="sidebar-overlay" onClick={() => setAbierto(false)} />

      <div className="layout-main">
        <header className="mobile-bar">
          <button type="button" className="btn btn-ghost btn-icon" onClick={() => setAbierto(true)} aria-label="Abrir menú">
            <Icon name="menu" size={22} />
          </button>
          <span className="brand-mark"><span className="bm-cool">cool</span><span className="bm-box">box</span></span>
          <span className="mobile-role">{rol_activo?.nombre}</span>
        </header>
        <main className="main-content">{children}</main>
      </div>
    </div>
  )
}
