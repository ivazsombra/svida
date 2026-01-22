import { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'

interface Rechazo {
  id: number
  cve_rechazo: string
  clave_rastreo: string
  rfc_curp: string
  nombre: string
  cta_bancaria: string
  importe: number
  fecha_presenta: string
  fecha_pago: string
  territorio?: string
}

const PAGE_SIZE = 1000

export function Rechazos() {
  const [rechazos, setRechazos] = useState<Rechazo[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [progreso, setProgreso] = useState({ cargados: 0 })
  const [totalImporte, setTotalImporte] = useState(0)

  const cargarRechazos = async () => {
    setLoading(true)
    setError(null)
    setRechazos([])
    setProgreso({ cargados: 0 })

    try {
      const allRechazos: Rechazo[] = []
      let offset = 0
      let hasMore = true

      while (hasMore) {
        const { data, error } = await supabase
          .from('clc_registros')
          .select('id, cve_rechazo, clave_rastreo, rfc_curp, nombre, cta_bancaria, importe, fecha_presenta, fecha_pago')
          .eq('desc_rechazo', 'RECHAZO')
          .range(offset, offset + PAGE_SIZE - 1)

        if (error) throw error

        if (data && data.length > 0) {
          allRechazos.push(...data)
          offset += data.length
          setProgreso({ cargados: allRechazos.length })
          hasMore = data.length === PAGE_SIZE
        } else {
          hasMore = false
        }
      }

      // Calcular total de importe
      const total = allRechazos.reduce((sum, r) => sum + (r.importe || 0), 0)
      setTotalImporte(total)
      setRechazos(allRechazos)

    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error desconocido')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    cargarRechazos()
  }, [])

  const exportarCSV = () => {
    const headers = ['ID', 'CVE Rechazo', 'Clave Rastreo', 'RFC/CURP', 'Nombre', 'Cuenta Bancaria', 'Importe', 'Fecha Presenta', 'Fecha Pago']
    const rows = rechazos.map(r => [
      r.id,
      r.cve_rechazo,
      r.clave_rastreo,
      r.rfc_curp,
      `"${r.nombre?.replace(/"/g, '""') || ''}"`,
      r.cta_bancaria,
      r.importe,
      r.fecha_presenta,
      r.fecha_pago
    ])

    const csv = [headers.join(','), ...rows.map(row => row.join(','))].join('\n')
    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `rechazos_${new Date().toISOString().slice(0, 10)}.csv`
    link.click()
  }

  return (
    <>
      <h1>Registros Rechazados</h1>

      <div className="comparacion-info">
        <h2>Descripcion</h2>
        <p>
          Muestra todos los registros de <strong>clc_registros</strong> que tienen
          el valor <strong>"RECHAZO"</strong> en la columna <strong>desc_rechazo</strong>.
        </p>
      </div>

      {loading && (
        <div className="progress-section processing">
          <h2>Cargando rechazos...</h2>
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

      {!loading && rechazos.length > 0 && (
        <>
          <div className="estadisticas-grid">
            <div className="stat-card warning">
              <span className="stat-number">{rechazos.length.toLocaleString()}</span>
              <span className="stat-label">Total Rechazos</span>
            </div>
            <div className="stat-card info">
              <span className="stat-number">${totalImporte.toLocaleString('es-MX', { minimumFractionDigits: 2 })}</span>
              <span className="stat-label">Importe Total</span>
            </div>
          </div>

          <div className="filtros-section">
            <div className="filtro-buttons">
              <button className="filtro-btn active">
                Rechazos ({rechazos.length.toLocaleString()})
              </button>
            </div>
            <button className="export-btn" onClick={exportarCSV}>
              Exportar CSV
            </button>
          </div>

          <div className="tabla-resultados">
            <table>
              <thead>
                <tr>
                  <th>RFC/CURP</th>
                  <th>Nombre</th>
                  <th>Cuenta Bancaria</th>
                  <th>Importe</th>
                  <th>Fecha Presenta</th>
                  <th>Clave Rastreo</th>
                </tr>
              </thead>
              <tbody>
                {rechazos.slice(0, 100).map((r, i) => (
                  <tr key={i} className="row-warning">
                    <td>{r.rfc_curp}</td>
                    <td>{r.nombre}</td>
                    <td>{r.cta_bancaria}</td>
                    <td>${r.importe?.toLocaleString('es-MX', { minimumFractionDigits: 2 })}</td>
                    <td>{r.fecha_presenta}</td>
                    <td style={{ fontSize: '0.8rem' }}>{r.clave_rastreo}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {rechazos.length > 100 && (
              <p className="tabla-nota">
                Mostrando 100 de {rechazos.length.toLocaleString()} registros.
                Usa "Exportar CSV" para ver todos.
              </p>
            )}
          </div>
        </>
      )}

      {!loading && rechazos.length === 0 && !error && (
        <div className="comparacion-info">
          <p>No se encontraron registros con rechazo.</p>
        </div>
      )}
    </>
  )
}
