import { useState, useRef } from 'react'
import type { UploadProgress, FileType } from '../types'
import { parseClcTxt, parseExcel, readFileAsText, readFileAsArrayBuffer } from '../utils/parsers'
import { uploadClcRecords, uploadEjercicioPracticoRecords } from '../utils/uploader'

export function FileUpload() {
  const [selectedFileType, setSelectedFileType] = useState<FileType | null>(null)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [progress, setProgress] = useState<UploadProgress>({
    total: 0,
    processed: 0,
    percentage: 0,
    status: 'idle',
    message: ''
  })
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleFileTypeSelect = (type: FileType) => {
    setSelectedFileType(type)
    setSelectedFile(null)
    setProgress({
      total: 0,
      processed: 0,
      percentage: 0,
      status: 'idle',
      message: ''
    })
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (file) {
      setSelectedFile(file)
      setProgress({
        total: 0,
        processed: 0,
        percentage: 0,
        status: 'idle',
        message: `Archivo seleccionado: ${file.name}`
      })
    }
  }

  const handleUpload = async () => {
    if (!selectedFile || !selectedFileType) return

    try {
      if (selectedFileType === 'clc') {
        const content = await readFileAsText(selectedFile)
        const records = parseClcTxt(content)

        setProgress(prev => ({
          ...prev,
          total: records.length,
          message: `Parseados ${records.length.toLocaleString()} registros. Iniciando carga...`
        }))

        await uploadClcRecords(records, setProgress)
      } else {
        const buffer = await readFileAsArrayBuffer(selectedFile)
        const records = parseExcel(buffer)

        setProgress(prev => ({
          ...prev,
          total: records.length,
          message: `Parseados ${records.length.toLocaleString()} registros. Iniciando carga...`
        }))

        await uploadEjercicioPracticoRecords(records, setProgress)
      }
    } catch (error) {
      console.error('Error durante la carga:', error)
      setProgress(prev => ({
        ...prev,
        status: 'error',
        message: `Error: ${error instanceof Error ? error.message : 'Error desconocido'}`
      }))
    }
  }

  const getAcceptedFileTypes = () => {
    if (selectedFileType === 'clc') return '.txt'
    if (selectedFileType === 'ejercicio_practico') return '.xlsx,.xls'
    return ''
  }

  return (
    <>
      <h1>Carga de Archivos a Supabase</h1>

      <div className="file-type-selection">
        <h2>1. Selecciona el tipo de archivo</h2>
        <div className="button-group">
          <button
            className={`type-button ${selectedFileType === 'clc' ? 'active' : ''}`}
            onClick={() => handleFileTypeSelect('clc')}
          >
            <span className="icon">📄</span>
            <span className="label">CLC 82 (TXT)</span>
            <span className="description">Archivo de texto delimitado por pipes</span>
          </button>
          <button
            className={`type-button ${selectedFileType === 'ejercicio_practico' ? 'active' : ''}`}
            onClick={() => handleFileTypeSelect('ejercicio_practico')}
          >
            <span className="icon">📊</span>
            <span className="label">Ejercicio Practico (Excel)</span>
            <span className="description">Archivo Excel con datos de territorio</span>
          </button>
        </div>
      </div>

      {selectedFileType && (
        <div className="file-selection">
          <h2>2. Selecciona el archivo</h2>
          <input
            ref={fileInputRef}
            type="file"
            accept={getAcceptedFileTypes()}
            onChange={handleFileSelect}
            className="file-input"
          />
        </div>
      )}

      {selectedFile && (
        <div className="upload-section">
          <h2>3. Cargar a Supabase</h2>
          <div className="file-info">
            <p><strong>Archivo:</strong> {selectedFile.name}</p>
            <p><strong>Tamaño:</strong> {(selectedFile.size / 1024 / 1024).toFixed(2)} MB</p>
            <p><strong>Tabla destino:</strong> {selectedFileType === 'clc' ? 'clc_registros' : 'ejercicio_practico'}</p>
          </div>
          <button
            className="upload-button"
            onClick={handleUpload}
            disabled={progress.status === 'processing'}
          >
            {progress.status === 'processing' ? 'Cargando...' : 'Iniciar Carga'}
          </button>
        </div>
      )}

      {progress.status !== 'idle' && (
        <div className={`progress-section ${progress.status}`}>
          <h2>Progreso</h2>
          <div className="progress-bar-container">
            <div
              className="progress-bar"
              style={{ width: `${progress.percentage}%` }}
            />
          </div>
          <div className="progress-info">
            <span>{progress.percentage}%</span>
            <span>{progress.processed.toLocaleString()} / {progress.total.toLocaleString()}</span>
          </div>
          <p className="progress-message">{progress.message}</p>
        </div>
      )}
    </>
  )
}
