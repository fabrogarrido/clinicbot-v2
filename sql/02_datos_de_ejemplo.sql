-- Datos ficticios. Reemplazar google_calendar_id por el id de un calendario de prueba:
-- con el valor PENDIENTE_GOOGLE_CALENDAR_ID los subflujos se detienen con un error claro.

INSERT INTO profesionales (nombre, especialidad, google_calendar_id, duracion_turno_min, obras_sociales,
                           valor_consulta, valor_consulta_urgencia, direccion, telefono_consultorio)
VALUES ('Dr. Ejemplo', 'Cardiología', 'PENDIENTE_GOOGLE_CALENDAR_ID', 20, ARRAY['Obra Social A', 'Obra Social B'],
        10000, 15000, 'Calle Falsa 123', '11 0000-0000');
