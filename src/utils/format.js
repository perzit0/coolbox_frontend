const soles = new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN', minimumFractionDigits: 2 })

/** S/ 1,234.50 */
/** Zona horaria del negocio (VITE_ZONA_HORARIA; Perú por defecto). */
export const ZONA_HORARIA = import.meta.env.VITE_ZONA_HORARIA || 'America/Lima'

/** Fotos del CDN de VTEX (coolbox.pe): se pide la copia del tamaño mostrado ("/ids/<id>-<ancho>-<alto>/"). */
const VTEX = /(\/arquivos\/ids\/\d+)(-\d+-\d+)?\//
export function imagenAncho(url, ancho) {
  if (!url || !ancho || !VTEX.test(url)) return url
  return url.replace(VTEX, `$1-${ancho}-${ancho}/`)
}

export const money = (n) => soles.format(Number(n || 0)).replace('PEN', 'S/').replace(/ /g, ' ')

export const fecha = (iso) =>
  iso ? new Date(iso).toLocaleDateString('es-PE', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: ZONA_HORARIA }) : '—'

export const fechaHora = (iso) =>
  iso
    ? new Date(iso).toLocaleString('es-PE', {
        day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: ZONA_HORARIA,
      })
    : '—'

/** Fecha de hoy en Lima como AAAA-MM-DD (para inputs type=date). */
export function hoyLima(offsetDias = 0) {
  const d = new Date(Date.now() + offsetDias * 86400000)
  return d.toLocaleDateString('en-CA', { timeZone: ZONA_HORARIA })
}

/** Medios de pago de una caja real en Lima. "mixto" = venta pagada con varios medios. */
export const METODOS_PAGO = {
  efectivo: 'Efectivo',
  tarjeta: 'Tarjeta (POS)',
  qr: 'QR (POS)',
  yape: 'Yape',
  plin: 'Plin',
}
export const METODO_LABEL = { ...METODOS_PAGO, mixto: 'Pago mixto' }
/** Medios con los que se cobra en caja (QR quedó solo para ventas antiguas). */
export const METODOS_COBRO = ['efectivo', 'tarjeta', 'yape', 'plin']
/** Marcas de tarjeta que acepta Coolbox. */
export const metodoLabel = (m) => METODO_LABEL[m] || m

/** Ayuda corta que ve el cajero al elegir el medio de pago. */
export const AYUDA_METODO = {
  efectivo: 'Cuenta el dinero frente al cliente y entrega el vuelto.',
  tarjeta: 'Al cobrar, el POS pedirá insertar, deslizar o acercar la tarjeta.',
  qr: 'Genera el QR en el POS (Yape, Plin u otra billetera) y copia el N° de operación del voucher.',
  yape: 'Al cobrar, se mostrará el QR de Yape de la tienda para que el cliente lo escanee.',
  plin: 'Al cobrar, se mostrará el QR de Plin de la tienda para que el cliente lo escanee.',
}


export const ACCIONES_AUTORIZACION = {
  ANULAR_ITEM: 'Retirar producto del carrito',
  VACIAR_CARRITO: 'Cancelar venta en curso',
  DESCUENTO: 'Descuento mayor al permitido',
  ANULAR_VENTA: 'Anular venta cobrada',
  RETIRO_EFECTIVO: 'Retiro parcial de efectivo',
  CIERRE_DIFERENCIA: 'Cierre de caja con diferencia',
  REIMPRESION: 'Reimpresión de comprobante',
  DEVOLUCION: 'Devolución con nota de crédito',
}

export const TIPOS_MOVIMIENTO = {
  inicial: { label: 'Stock inicial', clase: 'badge-gray' },
  entrada: { label: 'Entrada', clase: 'badge-green' },
  salida: { label: 'Salida', clase: 'badge-red' },
  ajuste: { label: 'Ajuste', clase: 'badge-yellow' },
  venta: { label: 'Venta', clase: 'badge-black' },
  anulacion: { label: 'Anulación', clase: 'badge-blue' },
  devolucion: { label: 'Devolución', clase: 'badge-orange' },
}

/** Estado del comprobante electrónico ante la SUNAT. */
export const ESTADO_SUNAT = {
  aceptado: { label: 'Aceptado SUNAT', clase: 'badge-green' },
  pendiente: { label: 'Pendiente SUNAT', clase: 'badge-yellow' },
  error: { label: 'Error SUNAT', clase: 'badge-red' },
  anulado: { label: 'No emitido (anulado)', clase: 'badge-gray' },
  no_aplica: { label: 'Solo comprobante interno', clase: 'badge-gray' },
}

export const ESTADO_STOCK = {
  normal: { label: 'Disponible', clase: 'badge-green' },
  bajo: { label: 'Stock bajo', clase: 'badge-yellow' },
  agotado: { label: 'Agotado', clase: 'badge-red' },
}

/** plural(1, 'venta') -> "1 venta"; plural(3, 'unidad', 'unidades') -> "3 unidades" */
export const plural = (n, singular, pluralTxt) => `${n} ${n === 1 ? singular : (pluralTxt || `${singular}s`)}`
