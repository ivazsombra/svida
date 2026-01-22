import { useState } from 'react'
import { supabase } from '../lib/supabase'

interface ResultadoComparacion {
  rfc_curp: string
  nombre: string
  cta_bancaria_clc: string
  cta_bancaria_ejercicio: string
  coincide: boolean
  territorio: string
}

interface EstadisticasComparacion {
  total_comparados: number
  coincidencias: number
  discrepancias: number
  sin_match_rfc: number
}

const PAGE_SIZE = 1000 // Límite máximo de Supabase por consulta

export function ComparacionCuentas() {
  const [resultados, setResultados] = useState<ResultadoComparacion[]>([])
  const [estadisticas, setEstadisticas] = useState<EstadisticasComparacion | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [filtro, setFiltro] = useState<'todos' | 'coinciden' | 'discrepancias'>('todos')
  const [progreso, setProgreso] = useState({ fase: '', procesados: 0, total: 0 })

  // Función para obtener todos los registros con paginación
  async function fetchAllRecords<T>(
    table: string,
    columns: string,
    onProgress: (count: number) => void
  ): Promise<T[]> {
    const allRecords: T[] = []
    let offset = 0
    let hasMore = true

    while (hasMore) {
      const { data, error } = await supabase
        .from(table)
        .select(columns)
        .range(offset, offset + PAGE_SIZE - 1)

      if (error) throw error

      if (data && data.length > 0) {
        allRecords.push(...(data as T[]))
        offset += data.length
        onProgress(allRecords.length)
        hasMore = data.length === PAGE_SIZE
      } else {
        hasMore = false
      }
    }

    return allRecords
  }

  const ejecutarComparacion = async () => {
    setLoading(true)
    setError(null)
    setResultados([])
    setEstadisticas(null)

    try {
      // Fase 1: Obtener registros de clc_registros
      setProgreso({ fase: 'Cargando CLC...', procesados: 0, total: 0 })

      const clcData = await fetchAllRecords<{
        rfc_curp: string
        nombre: string
        cta_bancaria: string
      }>('clc_registros', 'rfc_curp, nombre, cta_bancaria', (count) => {
        setProgreso({ fase: 'Cargando CLC...', procesados: count, total: 0 })
      })

      // Fase 2: Obtener registros de ejercicio_practico
      setProgreso({ fase: 'Cargando Ejercicio Practico...', procesados: 0, total: 0 })

      const ejercicioData = await fetchAllRecords<{
        rfc_curp_receptor: string
        numero_cuenta_receptor: string
        territorio: string
      }>('ejercicio_practico', 'rfc_curp_receptor, numero_cuenta_receptor, territorio', (count) => {
        setProgreso({ fase: 'Cargando Ejercicio Practico...', procesados: count, total: 0 })
      })

      // Fase 3: Procesar comparación
      setProgreso({ fase: 'Comparando registros...', procesados: 0, total: clcData.length })

      // Crear mapa de ejercicio_practico
      const ejercicioMap = new Map<string, { cuenta: string; territorio: string }>()
      ejercicioData.forEach(row => {
        const cuentaNormalizada = row.numero_cuenta_receptor?.substring(2) || ''
        ejercicioMap.set(row.rfc_curp_receptor?.trim() || '', {
          cuenta: cuentaNormalizada,
          territorio: row.territorio || ''
        })
      })

      const comparaciones: ResultadoComparacion[] = []
      let coincidencias = 0
      let discrepancias = 0
      let sinMatchRfc = 0

      // Comparar cada registro de CLC
      for (let i = 0; i < clcData.length; i++) {
        const clc = clcData[i]
        const rfcNormalizado = clc.rfc_curp?.trim() || ''
        const ejercicioMatch = ejercicioMap.get(rfcNormalizado)

        if (ejercicioMatch) {
          const ctaClc = clc.cta_bancaria?.trim() || ''
          const ctaEjercicio = ejercicioMatch.cuenta
          const coincide = ctaClc === ctaEjercicio

          if (coincide) {
            coincidencias++
          } else {
            discrepancias++
          }

          comparaciones.push({
            rfc_curp: rfcNormalizado,
            nombre: clc.nombre?.trim() || '',
            cta_bancaria_clc: ctaClc,
            cta_bancaria_ejercicio: ctaEjercicio,
            coincide,
            territorio: ejercicioMatch.territorio
          })
        } else {
          sinMatchRfc++
        }

        if (i % 5000 === 0) {
          setProgreso({ fase: 'Comparando registros...', procesados: i, total: clcData.length })
          // Pequeña pausa para actualizar UI
          await new Promise(resolve => setTimeout(resolve, 0))
        }
      }

      setResultados(comparaciones)
      setEstadisticas({
        total_comparados: comparaciones.length,
        coincidencias,
        discrepancias,
        sin_match_rfc: sinMatchRfc
      })
      setProgreso({ fase: 'Completado', procesados: clcData.length, total: clcData.length })

    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error desconocido')
    } finally {
      setLoading(false)
    }
  }

  const resultadosFiltrados = resultados.filter(r => {
    if (filtro === 'coinciden') return r.coincide
    if (filtro === 'discrepancias') return !r.coincide
    return true
  })

  const exportarCSV = () => {
    const headers = ['RFC/CURP', 'Nombre', 'Cuenta CLC', 'Cuenta Ejercicio', 'Coincide', 'Territorio']
    const rows = resultadosFiltrados.map(r => [
      r.rfc_curp,
      `"${r.nombre.replace(/"/g, '""')}"`,
      r.cta_bancaria_clc,
      r.cta_bancaria_ejercicio,
      r.coincide ? 'SI' : 'NO',
      `"${r.territorio.replace(/"/g, '""')}"`
    ])

    const csv = [headers.join(','), ...rows.map(row => row.join(','))].join('\n')
    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `comparacion_cuentas_${filtro}_${new Date().toISOString().slice(0,10)}.csv`
    link.click()
  }

  return (
    <>
      <h1>Comparacion de Cuentas Bancarias</h1>

      <div className="comparacion-info">
        <h2>Descripcion</h2>
        <p>
          Esta herramienta compara los registros de <strong>clc_registros</strong> con{' '}
          <strong>ejercicio_practico</strong> usando el RFC/CURP como llave.
        </p>
        <p>
          Verifica si el numero de cuenta bancaria coincide:
        </p>
        <ul>
          <li><strong>CLC:</strong> columna cta_bancaria</li>
          <li><strong>Ejercicio Practico:</strong> columna numero_cuenta_receptor (desde el 3er caracter)</li>
        </ul>
      </div>

      <div className="comparacion-actions">
        <button
          className="upload-button"
          onClick={ejecutarComparacion}
          disabled={loading}
        >
          {loading ? 'Procesando...' : 'Ejecutar Comparacion'}
        </button>
      </div>

      {loading && (
        <div className="progress-section processing">
          <h2>Progreso</h2>
          <p className="progress-fase">{progreso.fase}</p>
          {progreso.total > 0 && (
            <>
              <div className="progress-bar-container">
                <div
                  className="progress-bar"
                  style={{ width: `${(progreso.procesados / progreso.total) * 100}%` }}
                />
              </div>
              <p className="progress-message">
                {progreso.procesados.toLocaleString()} / {progreso.total.toLocaleString()}
              </p>
            </>
          )}
          {progreso.total === 0 && progreso.procesados > 0 && (
            <p className="progress-message">
              {progreso.procesados.toLocaleString()} registros cargados...
            </p>
          )}
        </div>
      )}

      {error && (
        <div className="progress-section error">
          <p className="progress-message">Error: {error}</p>
        </div>
      )}

      {estadisticas && (
        <div className="estadisticas-grid">
          <div className="stat-card">
            <span className="stat-number">{estadisticas.total_comparados.toLocaleString()}</span>
            <span className="stat-label">Total Comparados</span>
          </div>
          <div className="stat-card success">
            <span className="stat-number">{estadisticas.coincidencias.toLocaleString()}</span>
            <span className="stat-label">Coincidencias</span>
          </div>
          <div className="stat-card warning">
            <span className="stat-number">{estadisticas.discrepancias.toLocaleString()}</span>
            <span className="stat-label">Discrepancias</span>
          </div>
          <div className="stat-card info">
            <span className="stat-number">{estadisticas.sin_match_rfc.toLocaleString()}</span>
            <span className="stat-label">Sin Match RFC</span>
          </div>
        </div>
      )}

      {resultados.length > 0 && (
        <>
          <div className="filtros-section">
            <div className="filtro-buttons">
              <button
                className={`filtro-btn ${filtro === 'todos' ? 'active' : ''}`}
                onClick={() => setFiltro('todos')}
              >
                Todos ({resultados.length.toLocaleString()})
              </button>
              <button
                className={`filtro-btn ${filtro === 'coinciden' ? 'active' : ''}`}
                onClick={() => setFiltro('coinciden')}
              >
                Coinciden ({estadisticas?.coincidencias.toLocaleString()})
              </button>
              <button
                className={`filtro-btn ${filtro === 'discrepancias' ? 'active' : ''}`}
                onClick={() => setFiltro('discrepancias')}
              >
                Discrepancias ({estadisticas?.discrepancias.toLocaleString()})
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
                  <th>Cuenta CLC</th>
                  <th>Cuenta Ejercicio</th>
                  <th>Estado</th>
                  <th>Territorio</th>
                </tr>
              </thead>
              <tbody>
                {resultadosFiltrados.slice(0, 100).map((r, i) => (
                  <tr key={i} className={r.coincide ? 'row-success' : 'row-warning'}>
                    <td>{r.rfc_curp}</td>
                    <td>{r.nombre}</td>
                    <td>{r.cta_bancaria_clc}</td>
                    <td>{r.cta_bancaria_ejercicio}</td>
                    <td>
                      <span className={`badge ${r.coincide ? 'badge-success' : 'badge-warning'}`}>
                        {r.coincide ? 'COINCIDE' : 'DIFERENTE'}
                      </span>
                    </td>
                    <td>{r.territorio}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {resultadosFiltrados.length > 100 && (
              <p className="tabla-nota">
                Mostrando 100 de {resultadosFiltrados.length.toLocaleString()} registros.
                Usa "Exportar CSV" para ver todos.
              </p>
            )}
          </div>
        </>
      )}
    </>
  )
}
