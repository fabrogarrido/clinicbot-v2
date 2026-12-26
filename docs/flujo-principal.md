# Flujo principal

Archivo: [`n8n/flujo_principal.json`](../n8n/flujo_principal.json). Recibe cada mensaje de WhatsApp, decide el paso siguiente y responde.

El número al comienzo de cada nodo es su identificador en esta documentación y en el código. No indica el orden de ejecución.

## Recorrido de un mensaje

```mermaid
flowchart TD
    A[01 · Llega el mensaje] --> B[02 y 01c · ¿Es válido y para este número?]
    B --> C[04 · Extrae teléfono, texto y botón]
    C --> D[07 · Carga los datos del profesional]
    D --> E[50 · Carga el estado de la conversación]
    E --> F{51 · Decide la ruta}
    F -->|Menú, datos o información| G[53 · Arma el mensaje]
    F -->|Urgencia| U[53, 84 y 85 · Responde y avisa]
    F -->|Elegir día| H[55a · Llama a SF1]
    F -->|Elegir franja u horario| I[57a · Llama a SF1]
    F -->|Horario elegido| J[58a · Pide confirmación]
    F -->|Cambiar o cancelar| K[08 · Busca los turnos del paciente]
    F -->|Confirmar| L[59a · Bloquea la sesión]
    L --> M[26 · SF2: alta]
    L --> N[38 · SF3: cambio]
    L --> O[32 · SF3: cancelación]
```

## El nodo que decide: 51

`51 · Decidir Ruta (sin IA)` es el único punto de decisión. Recibe el estado guardado y el mensaje, y devuelve una ruta que reparte el Switch 52. El orden de las reglas importa:

1. **Urgencia escrita.** Se revisa primero, en cualquier etapa.
2. **Botones del menú.** Funcionan siempre, aunque el mensaje sea viejo.
3. **Mensajes sin botón.** Archivos, audios, el nombre del paciente, la palabra «menú» y el texto libre.
4. **Botones de un paso.** Solo valen si corresponden al último mensaje enviado. La excepción es un día de una lista anterior, porque el botón lleva la fecha y los horarios se consultan de nuevo.

Si algo no corresponde, el bot repite el paso pendiente. Pasadas dos horas, muestra el menú.

### Detección de urgencias

El texto se compara en minúsculas, sin tildes ni signos. Hay expresiones para dolor de pecho, falta de aire, desmayo, infarto y signos de ACV, con algunos errores de escritura frecuentes («pehco»).

Una negación inmediata anula la coincidencia: «no me duele el pecho» no activa la alerta, y «no tengo fiebre pero me duele el pecho» sí. Es un detector de palabras, sin validación clínica. Por eso los audios también reciben la indicación del 107.

## Etapas

La etapa se guarda en `propuestas_pendientes.etapa`.

| Etapa | Qué espera |
| --- | --- |
| `esperando_nombre` | Confirmar el nombre del perfil o escribir otro |
| `esperando_cobertura` | Elegir la cobertura |
| `esperando_motivo` | Elegir el motivo |
| `esperando_tipo` | En 24 horas o más adelante |
| `esperando_dia` | Elegir un día o ver más fechas |
| `esperando_franja` | Elegir una franja, si el día tiene más de nueve horarios libres |
| `esperando_horario` | Elegir el horario |
| `esperando_turno` | Elegir qué turno cambiar o cancelar |
| `esperando_confirmacion` | Confirmar o volver atrás |
| `procesando` | Nada: hay una operación en curso |

## Grupos de nodos

| Nodos | Función |
| --- | --- |
| 01 a 04a3 | Entrada, validación del número y extracción de datos |
| 04b a 04s | Comando de prueba `/reset`, solo desde un número autorizado |
| 07, 50 a 53, 80 a 85 | Estado, decisión, mensajes fijos y alertas de urgencia |
| 54a a 55g | Lista de días |
| 56a a 57h | Franjas y horarios, incluido «ese horario se acaba de ocupar» |
| 58a a 58g | Botones de confirmación |
| 59a a 59g | Protección contra el doble toque y elección de la acción |
| 26 a 30c | Alta con SF2 |
| 32 a 36f | Cancelación con SF3 |
| 38 a 43 | Cambio con SF3 |
| 08, 63 a 78 | Búsqueda y elección de un turno existente |

## Si algo falla

El paciente recibe un mensaje claro, sale un aviso al equipo y la sesión se libera cuando estaba bloqueada. Los errores sin manejar llegan al [Error Handler](subflujos.md#error-handler).
