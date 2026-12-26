# Subflujos

El flujo principal los llama con «Execute Workflow». Ninguno envía mensajes al paciente.

## SF1: consultar disponibilidad

Archivo: [`n8n/sf1_consultar_disponibilidad.json`](../n8n/sf1_consultar_disponibilidad.json).

**Entrada:** `profesional_id`, `fecha_desde`, `fecha_hasta`, `es_urgencia`, `modo` y, en el modo `horas`, `con_franjas` o `franja`.

Consulta los horarios ocupados en Google Calendar y calcula los libres, de lunes a viernes de 9 a 19 h, según la duración del turno.

| Modo | Devuelve |
| --- | --- |
| `dias` | Hasta nueve días con lugar y el primer horario de cada uno |
| `horas` con `con_franjas` | Franjas de nueve turnos si el día tiene más de nueve horarios libres. Si no, los horarios |
| `horas` con `franja` | Los horarios de esa franja |

El límite es nueve porque una lista de WhatsApp admite diez filas y una se reserva para navegar.

**Urgente y programado:** los urgentes son dentro de las 24 horas y los programados, a partir de ahí. Si un pedido urgente no tiene lugar, SF1 devuelve los días siguientes como programados y el motivo en `sin_24h`: `cerrado` o `completo`.

## SF2: crear turno

Archivo: [`n8n/sf2_crear_evento_turno.json`](../n8n/sf2_crear_evento_turno.json).

```mermaid
flowchart TD
    A[Vuelve a consultar el horario en Calendar] --> B{¿Libre?}
    B -->|No| Z[Devuelve horario_ocupado]
    B -->|Sí| C[Crea el evento]
    C --> D{¿La base acepta el turno?}
    D -->|Sí| E[Devuelve ok]
    D -->|No| F[Borra el evento]
    F --> G{¿Fue un choque de horario?}
    G -->|Sí| Z
    G -->|No| H[Error]
```

Un horario ocupado es un resultado esperable, no un error: el flujo principal vuelve a ofrecer opciones. Si tampoco se puede borrar el evento, el error lo indica para corregirlo a mano.

## SF3: cancelar o reprogramar

Archivo: [`n8n/sf3_cancelar_reprogramar_turno.json`](../n8n/sf3_cancelar_reprogramar_turno.json).

**Cancelar:** borra el evento y marca el turno como cancelado. Si el borrado falla, comprueba si el evento ya no existía. Solo cancela en la base cuando está seguro de que no queda un evento activo.

**Reprogramar:**

1. Lista los eventos del nuevo horario y descarta el del propio turno. Así se puede mover un turno a un horario que se pisa con el actual.
2. Mueve el evento, sin borrarlo ni volver a crearlo.
3. En una sola instrucción de base, marca el turno original como `reprogramado` y crea el nuevo.
4. Si la base lo rechaza, devuelve el evento a su horario original.

## Error Handler

Archivo: [`n8n/error_handler.json`](../n8n/error_handler.json).

Recibe los errores no controlados y avisa por WhatsApp y correo con el flujo, el nodo, el mensaje y la ejecución. Antes quita del mensaje los correos, los números largos y los identificadores de usuario.

El aviso por correo existe porque WhatsApp solo entrega mensajes libres dentro de las 24 horas posteriores al último mensaje del destinatario.
