import * as XLSX from 'xlsx'
import type { ClcRecord, EjercicioPracticoRecord } from '../types'

// Parser para archivo TXT delimitado por pipes
export function parseClcTxt(content: string): ClcRecord[] {
  const lines = content.split('\n').filter(line => line.trim())

  // Saltar la línea de encabezado
  const dataLines = lines.slice(1)

  return dataLines.map(line => {
    const fields = line.split('|')
    return {
      cve_rechazo: fields[0]?.trim() || '',
      clave_rastreo: fields[1]?.trim() || '',
      ramo: fields[2]?.trim() || '',
      unidad: fields[3]?.trim() || '',
      folio_clc: fields[4]?.trim() || '',
      fecha_presenta: fields[5]?.trim() || '',
      fecha_pago: fields[6]?.trim() || '',
      arch_entrada: fields[7]?.trim() || '',
      rfc_curp: fields[8]?.trim() || '',
      nombre: fields[9]?.trim() || '',
      cta_bancaria: fields[10]?.trim() || '',
      importe: parseFloat(fields[11]?.trim() || '0') || 0,
      numero_oprbanc: fields[12]?.trim() || '',
      desc_rechazo: fields[13]?.trim() || ''
    }
  })
}

// Parser para archivo Excel
export function parseExcel(buffer: ArrayBuffer): EjercicioPracticoRecord[] {
  const workbook = XLSX.read(buffer, { type: 'array' })
  const sheetName = workbook.SheetNames[0]
  const worksheet = workbook.Sheets[sheetName]

  const jsonData = XLSX.utils.sheet_to_json<Record<string, unknown>>(worksheet)

  return jsonData.map(row => ({
    numero_cuenta_receptor: String(row['NUMERO DE CUENTA DEL RECEPTOR'] || ''),
    rfc_curp_receptor: String(row['RFC O CURP DEL RECEPTOR'] || ''),
    id: Number(row['ID']) || 0,
    territorio: String(row['TERRITORIO'] || '')
  }))
}

// Leer archivo como texto
export function readFileAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = (e) => resolve(e.target?.result as string)
    reader.onerror = reject
    reader.readAsText(file)
  })
}

// Leer archivo como ArrayBuffer
export function readFileAsArrayBuffer(file: File): Promise<ArrayBuffer> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = (e) => resolve(e.target?.result as ArrayBuffer)
    reader.onerror = reject
    reader.readAsArrayBuffer(file)
  })
}
