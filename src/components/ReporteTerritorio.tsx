import { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'

interface SubtotalTerritorio {
  territorio: string
  cantidad: number
  hombres: number
  mujeres: number
  monto: number
  edad15a29: number
  edad30a44: number
  edad45a64: number
  edad65mas: number
}

interface RechazoDetalle {
  rfc_curp: string
  nombre: string
  cta_bancaria: string
  importe: number
  fecha_presenta: string
  territorio: string
  sexo: string
  edad: number
}

interface TotalesEdad {
  edad15a29: number
  edad30a44: number
  edad45a64: number
  edad65mas: number
}

const PAGE_SIZE = 1000

// Obtener sexo del RFC/CURP (posición 10, índice desde 0)
function getSexo(rfcCurp: string): 'H' | 'M' | 'X' {
  const char = rfcCurp?.charAt(10)?.toUpperCase()
  if (char === 'H') return 'H'
  if (char === 'M') return 'M'
  return 'X' // Desconocido
}

// Calcular edad desde RFC/CURP (posiciones 4-9 con formato AAMMDD, anteponiendo 19)
function getEdad(rfcCurp: string): number {
  if (!rfcCurp || rfcCurp.length < 10) return 0

  const fechaStr = rfcCurp.substring(4, 10) // AAMMDD
  const aa = parseInt(fechaStr.substring(0, 2), 10)
  const mm = parseInt(fechaStr.substring(2, 4), 10)
  const dd = parseInt(fechaStr.substring(4, 6), 10)

  if (isNaN(aa) || isNaN(mm) || isNaN(dd)) return 0

  const anioNacimiento = 1900 + aa
  const fechaNacimiento = new Date(anioNacimiento, mm - 1, dd)
  const hoy = new Date()

  let edad = hoy.getFullYear() - fechaNacimiento.getFullYear()
  const mesActual = hoy.getMonth()
  const diaActual = hoy.getDate()

  // Ajustar si aún no ha cumplido años este año
  if (mesActual < fechaNacimiento.getMonth() ||
      (mesActual === fechaNacimiento.getMonth() && diaActual < fechaNacimiento.getDate())) {
    edad--
  }

  return edad
}

// Obtener grupo de edad
function getGrupoEdad(edad: number): '15-29' | '30-44' | '45-64' | '65+' | 'otro' {
  if (edad >= 15 && edad <= 29) return '15-29'
  if (edad >= 30 && edad <= 44) return '30-44'
  if (edad >= 45 && edad <= 64) return '45-64'
  if (edad >= 65) return '65+'
  return 'otro'
}

export function ReporteTerritorio() {
  const [subtotales, setSubtotales] = useState<SubtotalTerritorio[]>([])
  const [rechazos, setRechazos] = useState<RechazoDetalle[]>([])
  const [totalPagados, setTotalPagados] = useState({ cantidad: 0, hombres: 0, mujeres: 0, monto: 0 })
  const [totalRechazados, setTotalRechazados] = useState({ cantidad: 0, hombres: 0, mujeres: 0, monto: 0 })
  const [totalesEdadPagados, setTotalesEdadPagados] = useState<TotalesEdad>({ edad15a29: 0, edad30a44: 0, edad45a64: 0, edad65mas: 0 })
  const [totalesEdadRechazados, setTotalesEdadRechazados] = useState<TotalesEdad>({ edad15a29: 0, edad30a44: 0, edad45a64: 0, edad65mas: 0 })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [progreso, setProgreso] = useState({ fase: '', cargados: 0 })

  async function fetchAllRecords<T>(
    table: string,
    columns: string,
    filter?: { column: string; value: string; operator?: 'eq' | 'neq' },
    onProgress?: (count: number) => void
  ): Promise<T[]> {
    const allRecords: T[] = []
    let offset = 0
    let hasMore = true

    while (hasMore) {
      let query = supabase.from(table).select(columns)

      if (filter) {
        if (filter.operator === 'neq') {
          query = query.neq(filter.column, filter.value)
        } else {
          query = query.eq(filter.column, filter.value)
        }
      }

      const { data, error } = await query.range(offset, offset + PAGE_SIZE - 1)

      if (error) throw error

      if (data && data.length > 0) {
        allRecords.push(...(data as T[]))
        offset += data.length
        onProgress?.(allRecords.length)
        hasMore = data.length === PAGE_SIZE
      } else {
        hasMore = false
      }
    }

    return allRecords
  }

  const cargarReporte = async () => {
    setLoading(true)
    setError(null)
    setSubtotales([])
    setRechazos([])

    try {
      // Cargar registros de CLC (pagados - no rechazados)
      setProgreso({ fase: 'Cargando pagos confirmados...', cargados: 0 })
      const pagados = await fetchAllRecords<{
        rfc_curp: string
        nombre: string
        cta_bancaria: string
        importe: number
        fecha_presenta: string
      }>(
        'clc_registros',
        'rfc_curp, nombre, cta_bancaria, importe, fecha_presenta',
        { column: 'desc_rechazo', value: 'RECHAZO', operator: 'neq' },
        (count) => setProgreso({ fase: 'Cargando pagos confirmados...', cargados: count })
      )

      // Cargar rechazados
      setProgreso({ fase: 'Cargando rechazos...', cargados: 0 })
      const rechazadosData = await fetchAllRecords<{
        rfc_curp: string
        nombre: string
        cta_bancaria: string
        importe: number
        fecha_presenta: string
      }>(
        'clc_registros',
        'rfc_curp, nombre, cta_bancaria, importe, fecha_presenta',
        { column: 'desc_rechazo', value: 'RECHAZO' },
        (count) => setProgreso({ fase: 'Cargando rechazos...', cargados: count })
      )

      // Cargar ejercicio_practico para obtener territorios
      setProgreso({ fase: 'Cargando territorios...', cargados: 0 })
      const ejercicio = await fetchAllRecords<{
        rfc_curp_receptor: string
        territorio: string
      }>(
        'ejercicio_practico',
        'rfc_curp_receptor, territorio',
        undefined,
        (count) => setProgreso({ fase: 'Cargando territorios...', cargados: count })
      )

      // Crear mapa de territorios por RFC
      setProgreso({ fase: 'Procesando datos...', cargados: 0 })
      const territorioMap = new Map<string, string>()
      ejercicio.forEach(e => {
        territorioMap.set(e.rfc_curp_receptor?.trim() || '', e.territorio || 'SIN TERRITORIO')
      })

      // Calcular subtotales por territorio (pagados)
      const subtotalesMap = new Map<string, {
        cantidad: number; hombres: number; mujeres: number; monto: number;
        edad15a29: number; edad30a44: number; edad45a64: number; edad65mas: number
      }>()

      const totEdadPag: TotalesEdad = { edad15a29: 0, edad30a44: 0, edad45a64: 0, edad65mas: 0 }

      pagados.forEach(p => {
        const rfc = p.rfc_curp?.trim() || ''
        const territorio = territorioMap.get(rfc) || 'SIN TERRITORIO'
        const sexo = getSexo(rfc)
        const edad = getEdad(rfc)
        const grupoEdad = getGrupoEdad(edad)

        const current = subtotalesMap.get(territorio) || {
          cantidad: 0, hombres: 0, mujeres: 0, monto: 0,
          edad15a29: 0, edad30a44: 0, edad45a64: 0, edad65mas: 0
        }
        current.cantidad++
        current.monto += p.importe || 0
        if (sexo === 'H') current.hombres++
        else if (sexo === 'M') current.mujeres++

        // Contar por grupo de edad
        if (grupoEdad === '15-29') { current.edad15a29++; totEdadPag.edad15a29++ }
        else if (grupoEdad === '30-44') { current.edad30a44++; totEdadPag.edad30a44++ }
        else if (grupoEdad === '45-64') { current.edad45a64++; totEdadPag.edad45a64++ }
        else if (grupoEdad === '65+') { current.edad65mas++; totEdadPag.edad65mas++ }

        subtotalesMap.set(territorio, current)
      })

      // Convertir a array y ordenar por territorio
      const subtotalesArray: SubtotalTerritorio[] = Array.from(subtotalesMap.entries())
        .map(([territorio, data]) => ({
          territorio,
          cantidad: data.cantidad,
          hombres: data.hombres,
          mujeres: data.mujeres,
          monto: data.monto,
          edad15a29: data.edad15a29,
          edad30a44: data.edad30a44,
          edad45a64: data.edad45a64,
          edad65mas: data.edad65mas
        }))
        .sort((a, b) => a.territorio.localeCompare(b.territorio))

      // Calcular totales de pagados
      const totalPag = subtotalesArray.reduce(
        (acc, s) => ({
          cantidad: acc.cantidad + s.cantidad,
          hombres: acc.hombres + s.hombres,
          mujeres: acc.mujeres + s.mujeres,
          monto: acc.monto + s.monto
        }),
        { cantidad: 0, hombres: 0, mujeres: 0, monto: 0 }
      )

      // Procesar rechazados con territorio y edad
      const totEdadRech: TotalesEdad = { edad15a29: 0, edad30a44: 0, edad45a64: 0, edad65mas: 0 }

      const rechazosConTerritorio: RechazoDetalle[] = rechazadosData.map(r => {
        const rfc = r.rfc_curp?.trim() || ''
        const edad = getEdad(rfc)
        const grupoEdad = getGrupoEdad(edad)

        if (grupoEdad === '15-29') totEdadRech.edad15a29++
        else if (grupoEdad === '30-44') totEdadRech.edad30a44++
        else if (grupoEdad === '45-64') totEdadRech.edad45a64++
        else if (grupoEdad === '65+') totEdadRech.edad65mas++

        return {
          rfc_curp: rfc,
          nombre: r.nombre?.trim() || '',
          cta_bancaria: r.cta_bancaria?.trim() || '',
          importe: r.importe || 0,
          fecha_presenta: r.fecha_presenta || '',
          territorio: territorioMap.get(rfc) || 'SIN TERRITORIO',
          sexo: getSexo(rfc),
          edad
        }
      })

      // Calcular totales de rechazados
      const totalRech = rechazosConTerritorio.reduce(
        (acc, r) => ({
          cantidad: acc.cantidad + 1,
          hombres: acc.hombres + (r.sexo === 'H' ? 1 : 0),
          mujeres: acc.mujeres + (r.sexo === 'M' ? 1 : 0),
          monto: acc.monto + r.importe
        }),
        { cantidad: 0, hombres: 0, mujeres: 0, monto: 0 }
      )

      setSubtotales(subtotalesArray)
      setRechazos(rechazosConTerritorio)
      setTotalPagados(totalPag)
      setTotalRechazados(totalRech)
      setTotalesEdadPagados(totEdadPag)
      setTotalesEdadRechazados(totEdadRech)

    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error desconocido')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    cargarReporte()
  }, [])

  const exportarCSV = () => {
    const lines: string[] = []
    lines.push('REPORTE POR TERRITORIO')
    lines.push('')
    lines.push('PAGOS CONFIRMADOS POR TERRITORIO')
    lines.push('Territorio,Cantidad,Hombres,Mujeres,15-29,30-44,45-64,65+,Monto')
    subtotales.forEach(s => {
      lines.push(`"${s.territorio}",${s.cantidad},${s.hombres},${s.mujeres},${s.edad15a29},${s.edad30a44},${s.edad45a64},${s.edad65mas},${s.monto}`)
    })
    lines.push(`TOTAL,${totalPagados.cantidad},${totalPagados.hombres},${totalPagados.mujeres},${totalesEdadPagados.edad15a29},${totalesEdadPagados.edad30a44},${totalesEdadPagados.edad45a64},${totalesEdadPagados.edad65mas},${totalPagados.monto}`)
    lines.push('')
    lines.push('DISTRIBUCION POR EDAD (PAGADOS)')
    lines.push(`15-29,${totalesEdadPagados.edad15a29}`)
    lines.push(`30-44,${totalesEdadPagados.edad30a44}`)
    lines.push(`45-64,${totalesEdadPagados.edad45a64}`)
    lines.push(`65+,${totalesEdadPagados.edad65mas}`)
    lines.push('')
    lines.push('RECHAZOS')
    lines.push('RFC/CURP,Nombre,Sexo,Edad,Cuenta,Importe,Fecha,Territorio')
    rechazos.forEach(r => {
      lines.push(`${r.rfc_curp},"${r.nombre}",${r.sexo},${r.edad},${r.cta_bancaria},${r.importe},${r.fecha_presenta},"${r.territorio}"`)
    })
    lines.push(`TOTAL RECHAZOS,${totalRechazados.cantidad},H:${totalRechazados.hombres} M:${totalRechazados.mujeres},15-29:${totalesEdadRechazados.edad15a29} 30-44:${totalesEdadRechazados.edad30a44} 45-64:${totalesEdadRechazados.edad45a64} 65+:${totalesEdadRechazados.edad65mas},,${totalRechazados.monto},,`)

    const csv = lines.join('\n')
    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `reporte_territorio_${new Date().toISOString().slice(0, 10)}.csv`
    link.click()
  }

  return (
    <>
      <h1>Reporte por Territorio</h1>

      {loading && (
        <div className="progress-section processing">
          <h2>{progreso.fase}</h2>
          <p className="progress-message">
            {progreso.cargados.toLocaleString()} registros cargados...
          </p>
        </div>
      )}

      {error && (
        <div className="progress-section error">
          <p className="progress-message">Error: {error}</p>
        </div>
      )}

      {!loading && subtotales.length > 0 && (
        <>
          {/* Totales generales */}
          <div className="estadisticas-grid">
            <div className="stat-card success">
              <span className="stat-number">{totalPagados.cantidad.toLocaleString()}</span>
              <span className="stat-label">Personas Pagadas</span>
            </div>
            <div className="stat-card" style={{ borderColor: '#4299e1', background: 'rgba(66, 153, 225, 0.1)' }}>
              <span className="stat-number" style={{ color: '#4299e1' }}>{totalPagados.hombres.toLocaleString()}</span>
              <span className="stat-label">Hombres</span>
            </div>
            <div className="stat-card" style={{ borderColor: '#ed64a6', background: 'rgba(237, 100, 166, 0.1)' }}>
              <span className="stat-number" style={{ color: '#ed64a6' }}>{totalPagados.mujeres.toLocaleString()}</span>
              <span className="stat-label">Mujeres</span>
            </div>
            <div className="stat-card success">
              <span className="stat-number">${totalPagados.monto.toLocaleString('es-MX', { minimumFractionDigits: 2 })}</span>
              <span className="stat-label">Monto Pagado</span>
            </div>
          </div>

          {/* Distribución por edad - Pagados */}
          <div className="filtros-section">
            <h2 style={{ margin: 0, color: '#a0aec0' }}>Distribucion por Edad (Pagados)</h2>
          </div>
          <div className="estadisticas-grid">
            <div className="stat-card" style={{ borderColor: '#9f7aea', background: 'rgba(159, 122, 234, 0.1)' }}>
              <span className="stat-number" style={{ color: '#9f7aea' }}>{totalesEdadPagados.edad15a29.toLocaleString()}</span>
              <span className="stat-label">15 - 29 años</span>
            </div>
            <div className="stat-card" style={{ borderColor: '#38b2ac', background: 'rgba(56, 178, 172, 0.1)' }}>
              <span className="stat-number" style={{ color: '#38b2ac' }}>{totalesEdadPagados.edad30a44.toLocaleString()}</span>
              <span className="stat-label">30 - 44 años</span>
            </div>
            <div className="stat-card" style={{ borderColor: '#ed8936', background: 'rgba(237, 137, 54, 0.1)' }}>
              <span className="stat-number" style={{ color: '#ed8936' }}>{totalesEdadPagados.edad45a64.toLocaleString()}</span>
              <span className="stat-label">45 - 64 años</span>
            </div>
            <div className="stat-card" style={{ borderColor: '#e53e3e', background: 'rgba(229, 62, 62, 0.1)' }}>
              <span className="stat-number" style={{ color: '#e53e3e' }}>{totalesEdadPagados.edad65mas.toLocaleString()}</span>
              <span className="stat-label">65+ años</span>
            </div>
          </div>

          {/* Rechazados resumen */}
          <div className="estadisticas-grid">
            <div className="stat-card warning">
              <span className="stat-number">{totalRechazados.cantidad.toLocaleString()}</span>
              <span className="stat-label">Rechazados</span>
            </div>
            <div className="stat-card warning">
              <span className="stat-number">{totalRechazados.hombres.toLocaleString()} H / {totalRechazados.mujeres.toLocaleString()} M</span>
              <span className="stat-label">Rechazados por Sexo</span>
            </div>
            <div className="stat-card warning">
              <span className="stat-number">${totalRechazados.monto.toLocaleString('es-MX', { minimumFractionDigits: 2 })}</span>
              <span className="stat-label">Monto Rechazado</span>
            </div>
          </div>

          <div className="filtros-section">
            <h2 style={{ margin: 0, color: '#a0aec0' }}>Subtotales por Territorio (Pagados)</h2>
            <button className="export-btn" onClick={exportarCSV}>
              Exportar CSV
            </button>
          </div>

          {/* Tabla de subtotales por territorio */}
          <div className="tabla-resultados" style={{ marginBottom: '32px', overflowX: 'auto' }}>
            <table>
              <thead>
                <tr>
                  <th>Territorio</th>
                  <th style={{ textAlign: 'right' }}>Cantidad</th>
                  <th style={{ textAlign: 'right' }}>Hombres</th>
                  <th style={{ textAlign: 'right' }}>Mujeres</th>
                  <th style={{ textAlign: 'right' }}>15-29</th>
                  <th style={{ textAlign: 'right' }}>30-44</th>
                  <th style={{ textAlign: 'right' }}>45-64</th>
                  <th style={{ textAlign: 'right' }}>65+</th>
                  <th style={{ textAlign: 'right' }}>Monto</th>
                </tr>
              </thead>
              <tbody>
                {subtotales.map((s, i) => (
                  <tr key={i} className="row-success">
                    <td>{s.territorio}</td>
                    <td style={{ textAlign: 'right' }}>{s.cantidad.toLocaleString()}</td>
                    <td style={{ textAlign: 'right' }}>{s.hombres.toLocaleString()}</td>
                    <td style={{ textAlign: 'right' }}>{s.mujeres.toLocaleString()}</td>
                    <td style={{ textAlign: 'right' }}>{s.edad15a29.toLocaleString()}</td>
                    <td style={{ textAlign: 'right' }}>{s.edad30a44.toLocaleString()}</td>
                    <td style={{ textAlign: 'right' }}>{s.edad45a64.toLocaleString()}</td>
                    <td style={{ textAlign: 'right' }}>{s.edad65mas.toLocaleString()}</td>
                    <td style={{ textAlign: 'right' }}>${s.monto.toLocaleString('es-MX', { minimumFractionDigits: 2 })}</td>
                  </tr>
                ))}
                <tr style={{ background: 'rgba(72, 187, 120, 0.2)', fontWeight: 'bold' }}>
                  <td>TOTAL</td>
                  <td style={{ textAlign: 'right' }}>{totalPagados.cantidad.toLocaleString()}</td>
                  <td style={{ textAlign: 'right' }}>{totalPagados.hombres.toLocaleString()}</td>
                  <td style={{ textAlign: 'right' }}>{totalPagados.mujeres.toLocaleString()}</td>
                  <td style={{ textAlign: 'right' }}>{totalesEdadPagados.edad15a29.toLocaleString()}</td>
                  <td style={{ textAlign: 'right' }}>{totalesEdadPagados.edad30a44.toLocaleString()}</td>
                  <td style={{ textAlign: 'right' }}>{totalesEdadPagados.edad45a64.toLocaleString()}</td>
                  <td style={{ textAlign: 'right' }}>{totalesEdadPagados.edad65mas.toLocaleString()}</td>
                  <td style={{ textAlign: 'right' }}>${totalPagados.monto.toLocaleString('es-MX', { minimumFractionDigits: 2 })}</td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Sección de rechazados */}
          <div className="filtros-section">
            <h2 style={{ margin: 0, color: '#ecc94b' }}>Registros Rechazados ({rechazos.length.toLocaleString()})</h2>
          </div>

          {/* Distribución por edad - Rechazados */}
          <div className="estadisticas-grid" style={{ marginBottom: '16px' }}>
            <div className="stat-card warning">
              <span className="stat-number">{totalesEdadRechazados.edad15a29.toLocaleString()}</span>
              <span className="stat-label">15-29 años</span>
            </div>
            <div className="stat-card warning">
              <span className="stat-number">{totalesEdadRechazados.edad30a44.toLocaleString()}</span>
              <span className="stat-label">30-44 años</span>
            </div>
            <div className="stat-card warning">
              <span className="stat-number">{totalesEdadRechazados.edad45a64.toLocaleString()}</span>
              <span className="stat-label">45-64 años</span>
            </div>
            <div className="stat-card warning">
              <span className="stat-number">{totalesEdadRechazados.edad65mas.toLocaleString()}</span>
              <span className="stat-label">65+ años</span>
            </div>
          </div>

          <div className="tabla-resultados">
            <table>
              <thead>
                <tr>
                  <th>RFC/CURP</th>
                  <th>Nombre</th>
                  <th>Sexo</th>
                  <th>Edad</th>
                  <th>Territorio</th>
                  <th style={{ textAlign: 'right' }}>Importe</th>
                  <th>Fecha</th>
                </tr>
              </thead>
              <tbody>
                {rechazos.slice(0, 100).map((r, i) => (
                  <tr key={i} className="row-warning">
                    <td>{r.rfc_curp}</td>
                    <td>{r.nombre}</td>
                    <td>{r.sexo === 'H' ? 'Hombre' : r.sexo === 'M' ? 'Mujer' : '-'}</td>
                    <td>{r.edad}</td>
                    <td>{r.territorio}</td>
                    <td style={{ textAlign: 'right' }}>${r.importe.toLocaleString('es-MX', { minimumFractionDigits: 2 })}</td>
                    <td>{r.fecha_presenta}</td>
                  </tr>
                ))}
                {rechazos.length > 0 && (
                  <tr style={{ background: 'rgba(236, 201, 75, 0.2)', fontWeight: 'bold' }}>
                    <td colSpan={5}>TOTAL RECHAZADOS</td>
                    <td style={{ textAlign: 'right' }}>${totalRechazados.monto.toLocaleString('es-MX', { minimumFractionDigits: 2 })}</td>
                    <td></td>
                  </tr>
                )}
              </tbody>
            </table>
            {rechazos.length > 100 && (
              <p className="tabla-nota">
                Mostrando 100 de {rechazos.length.toLocaleString()} rechazos.
                Usa "Exportar CSV" para ver todos.
              </p>
            )}
          </div>
        </>
      )}
    </>
  )
}
