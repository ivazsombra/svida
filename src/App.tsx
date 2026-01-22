import { useState } from 'react'
import { FileUpload } from './components/FileUpload'
import { ComparacionCuentas } from './components/ComparacionCuentas'
import { Rechazos } from './components/Rechazos'
import { ReporteTerritorio } from './components/ReporteTerritorio'
import './App.css'

type Page = 'upload' | 'comparacion' | 'rechazos' | 'reporte'

function App() {
  const [currentPage, setCurrentPage] = useState<Page>('upload')

  return (
    <div className="app">
      <nav className="navbar">
        <div className="nav-brand">File Manager</div>
        <div className="nav-links">
          <button
            className={`nav-link ${currentPage === 'upload' ? 'active' : ''}`}
            onClick={() => setCurrentPage('upload')}
          >
            Carga de Archivos
          </button>
          <button
            className={`nav-link ${currentPage === 'comparacion' ? 'active' : ''}`}
            onClick={() => setCurrentPage('comparacion')}
          >
            Comparar Cuentas
          </button>
          <button
            className={`nav-link ${currentPage === 'rechazos' ? 'active' : ''}`}
            onClick={() => setCurrentPage('rechazos')}
          >
            Rechazos
          </button>
          <button
            className={`nav-link ${currentPage === 'reporte' ? 'active' : ''}`}
            onClick={() => setCurrentPage('reporte')}
          >
            Reporte Territorio
          </button>
        </div>
      </nav>

      <div className="container">
        {currentPage === 'upload' && <FileUpload />}
        {currentPage === 'comparacion' && <ComparacionCuentas />}
        {currentPage === 'rechazos' && <Rechazos />}
        {currentPage === 'reporte' && <ReporteTerritorio />}
      </div>
    </div>
  )
}

export default App
