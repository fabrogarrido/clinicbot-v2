-- ClinicBot — esquema completo (PostgreSQL 15 o posterior).
-- Se ejecuta una sola vez, sobre una base vacía.

BEGIN;

-- Permite combinar "=" y "&&" en la restricción turnos_sin_solape.
CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE TABLE profesionales (
    id                       SERIAL PRIMARY KEY,
    nombre                   TEXT NOT NULL,
    especialidad             TEXT NOT NULL,
    google_calendar_id       TEXT NOT NULL,
    duracion_turno_min       INT NOT NULL DEFAULT 20,
    obras_sociales           TEXT[] NOT NULL DEFAULT '{}',
    -- Dos precios finales e independientes: el de urgencia no se suma al otro.
    valor_consulta           NUMERIC(10,2) NOT NULL,
    valor_consulta_urgencia  NUMERIC(10,2) NOT NULL,
    direccion                TEXT,
    telefono_consultorio     TEXT,
    activo                   BOOLEAN NOT NULL DEFAULT true,
    creado_en                TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_profesionales_activo ON profesionales (activo);

-- Al reprogramar, la fila original pasa a 'reprogramado' y se crea una nueva
-- 'confirmado', enlazada por turno_relacionado_id. Así se conserva el historial.
CREATE TABLE turnos (
    id                    SERIAL PRIMARY KEY,
    profesional_id        INT NOT NULL REFERENCES profesionales(id),
    paciente_nombre       TEXT NOT NULL,
    paciente_whatsapp     TEXT NOT NULL,
    motivo                TEXT,
    obra_social           TEXT,
    es_urgencia           BOOLEAN NOT NULL DEFAULT false,
    fecha_hora_inicio     TIMESTAMPTZ NOT NULL,
    fecha_hora_fin        TIMESTAMPTZ NOT NULL,
    estado                TEXT NOT NULL CHECK (estado IN ('confirmado', 'cancelado', 'reprogramado')),
    google_event_id       TEXT,
    turno_relacionado_id  INT REFERENCES turnos(id),
    creado_en             TIMESTAMPTZ NOT NULL DEFAULT now(),
    actualizado_en        TIMESTAMPTZ NOT NULL DEFAULT now(),

    -- Impide dos turnos confirmados que se pisen, también ante dos confirmaciones
    -- simultáneas. El rango '[)' excluye el final: los turnos consecutivos no chocan.
    CONSTRAINT turnos_sin_solape EXCLUDE USING gist (
        profesional_id WITH =,
        tstzrange(fecha_hora_inicio, fecha_hora_fin, '[)') WITH &&
    ) WHERE (estado = 'confirmado')
);

CREATE INDEX idx_turnos_paciente_whatsapp ON turnos (paciente_whatsapp);
CREATE INDEX idx_turnos_profesional_fecha ON turnos (profesional_id, fecha_hora_inicio);
CREATE INDEX idx_turnos_estado ON turnos (estado);

CREATE FUNCTION set_actualizado_en() RETURNS TRIGGER AS $$
BEGIN
    NEW.actualizado_en = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_turnos_actualizado_en
    BEFORE UPDATE ON turnos
    FOR EACH ROW
    EXECUTE FUNCTION set_actualizado_en();

-- Estado de cada conversación: una fila por teléfono.
CREATE TABLE propuestas_pendientes (
    session_id                 TEXT PRIMARY KEY,
    profesional_id             INT,
    -- Opciones reales del último mensaje. El botón que toca el paciente se resuelve contra esta lista.
    propuestas                 JSONB NOT NULL,
    -- esperando_nombre | esperando_cobertura | esperando_motivo | esperando_tipo | esperando_dia |
    -- esperando_franja | esperando_horario | esperando_confirmacion | esperando_turno | procesando | NULL
    etapa                      TEXT,
    datos_paciente             JSONB,
    -- Id del último mensaje enviado: sirve para rechazar botones de mensajes viejos.
    ultimo_mensaje_id          TEXT,
    turno_id_objetivo          INT REFERENCES turnos(id),
    accion_pendiente           TEXT,
    turno_objetivo_fecha_hora  TIMESTAMPTZ,
    creado_en                  TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMIT;
