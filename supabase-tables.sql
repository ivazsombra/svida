-- Tabla para el archivo CLC 82 (TXT)
CREATE TABLE clc_registros (
  id BIGSERIAL PRIMARY KEY,
  cve_rechazo VARCHAR(10),
  clave_rastreo VARCHAR(50),
  ramo VARCHAR(10),
  unidad VARCHAR(10),
  folio_clc VARCHAR(10),
  fecha_presenta VARCHAR(20),
  fecha_pago VARCHAR(20),
  arch_entrada VARCHAR(100),
  rfc_curp VARCHAR(20),
  nombre VARCHAR(100),
  cta_bancaria VARCHAR(20),
  importe DECIMAL(12,2),
  numero_oprbanc VARCHAR(50),
  desc_rechazo VARCHAR(50),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indices para mejorar rendimiento de búsquedas
CREATE INDEX idx_clc_rfc_curp ON clc_registros(rfc_curp);
CREATE INDEX idx_clc_clave_rastreo ON clc_registros(clave_rastreo);
CREATE INDEX idx_clc_fecha_presenta ON clc_registros(fecha_presenta);

-- Tabla para el archivo Ejercicio Practico (Excel)
CREATE TABLE ejercicio_practico (
  id_registro BIGSERIAL PRIMARY KEY,
  numero_cuenta_receptor VARCHAR(20),
  rfc_curp_receptor VARCHAR(20),
  id INTEGER,
  territorio VARCHAR(100),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indices para mejorar rendimiento de búsquedas
CREATE INDEX idx_ejercicio_rfc ON ejercicio_practico(rfc_curp_receptor);
CREATE INDEX idx_ejercicio_territorio ON ejercicio_practico(territorio);
CREATE INDEX idx_ejercicio_id ON ejercicio_practico(id);

-- Habilitar RLS (Row Level Security) si es necesario
-- ALTER TABLE clc_registros ENABLE ROW LEVEL SECURITY;
-- ALTER TABLE ejercicio_practico ENABLE ROW LEVEL SECURITY;

-- Política para permitir inserts desde el cliente (anon)
-- CREATE POLICY "Enable insert for anon" ON clc_registros FOR INSERT TO anon WITH CHECK (true);
-- CREATE POLICY "Enable insert for anon" ON ejercicio_practico FOR INSERT TO anon WITH CHECK (true);
