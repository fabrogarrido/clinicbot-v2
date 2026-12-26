# Base de datos

PostgreSQL 15 o posterior. El esquema está en [`sql/01_esquema.sql`](../sql/01_esquema.sql) y los datos ficticios, en [`sql/02_datos_de_ejemplo.sql`](../sql/02_datos_de_ejemplo.sql).

| Tabla | Contenido |
| --- | --- |
| `profesionales` | Datos del consultorio, precios, coberturas, duración del turno y calendario |
| `turnos` | Turnos confirmados, cancelados y reprogramados |
| `propuestas_pendientes` | Estado de cada conversación, una fila por teléfono |

## Turnos sin superposición

```sql
CONSTRAINT turnos_sin_solape EXCLUDE USING gist (
    profesional_id WITH =,
    tstzrange(fecha_hora_inicio, fecha_hora_fin, '[)') WITH &&
) WHERE (estado = 'confirmado')
```

La base rechaza dos turnos confirmados del mismo profesional que se pisen, aunque lleguen a la vez. El rango excluye el final, así que un turno de 10:00 a 10:20 y otro de 10:20 a 10:40 son válidos.

## Historial

Reprogramar no modifica la fecha del turno: la fila original pasa a `reprogramado` y se crea otra, enlazada por `turno_relacionado_id`. Las dos comparten el mismo evento de Calendar.

## Estado de la conversación

`propuestas` guarda las opciones reales del último mensaje. En la mayoría de los pasos, el botón lleva una posición, como `hora_2`, y el horario exacto sale de esa lista.

`ultimo_mensaje_id` guarda el identificador de ese mensaje y permite rechazar los botones viejos.

## Datos personales

Se guardan nombre, teléfono, cobertura, motivo elegido de una lista y horario. El bot no guarda el texto de los mensajes ni los archivos en estas tablas. n8n puede conservar el contenido de cada mensaje en su historial de ejecuciones, por lo que hay que configurar su retención.
