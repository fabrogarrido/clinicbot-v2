# Instalación

Los flujos se probaron en n8n 2.50 con PostgreSQL 15. Esta copia tiene los identificadores reemplazados y no se importó en una instancia nueva: conviene revisar cada credencial después de importar.

## Requisitos

- n8n accesible por HTTPS.
- PostgreSQL 15 o posterior, con permiso para instalar `btree_gist`.
- Una app de Meta con WhatsApp Cloud API y un número de prueba.
- Un calendario de Google dedicado a pruebas.

## Pasos

1. Ejecute `sql/01_esquema.sql` y `sql/02_datos_de_ejemplo.sql` en una base vacía.
2. Cargue el id del calendario de prueba en `profesionales.google_calendar_id`.
3. Importe los cinco archivos de `n8n/`.
4. Asigne las credenciales de WhatsApp, WhatsApp Trigger, Postgres, Google Calendar y Gmail.
5. Reemplace los valores de la tabla siguiente.
6. Elija «ClinicBot - Error Handler» como flujo de error en la configuración de los otros cuatro.
7. Publique primero el Error Handler y los subflujos, y después el flujo principal.

| Valor | Dónde | Qué poner |
| --- | --- | --- |
| `REEMPLAZAR_ID_SF1` | Nodos 55a y 57a | Id de SF1 |
| `REEMPLAZAR_ID_SF2` | Nodo 26 | Id de SF2 |
| `REEMPLAZAR_ID_SF3` | Nodos 32 y 38 | Id de SF3 |
| `000000000000000` | Nodo 01b y Error Handler | Id del número de WhatsApp |
| `+54 11 0000 0000` | Nodos de alerta | Teléfono que recibe los avisos |
| `alertas@example.com` | Nodos de alerta por correo | Correo que recibe los avisos |
| `5491100000000` | Nodo 04b | Número autorizado para `/reset` |
| `11 0000-0000` | Nodo 59e | Teléfono del consultorio |

Una app de Meta admite un solo disparador de WhatsApp activo en n8n.

## Antes de usarlo con pacientes

- Elimine los nodos 04b a 04s: `/reset` borra turnos.
- Revise los textos, los motivos y el saludo en el nodo 53, y el horario de atención en SF1.
- Bloquee los feriados en el calendario.
- Configure cuánto tiempo guarda n8n las ejecuciones, porque contienen datos de los pacientes.
- Defina el aviso de privacidad con asesoramiento legal.
