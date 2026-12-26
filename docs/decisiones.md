# Decisiones de diseño

## De un agente con IA a reglas fijas

La versión anterior usaba un agente con un modelo de lenguaje para conversar y decidir cuándo actuar. En las pruebas aparecieron errores difíciles de aceptar en un consultorio:

- Pidió horarios de un año pasado, porque el modelo no sabía la fecha.
- Explicó a un paciente reglas internas sobre los precios.
- Ante un síntoma, prometía que alguien se iba a comunicar, sin que nadie recibiera un aviso.

Además, cada mensaje pasaba por un proveedor externo de IA, y un paciente puede escribir datos de salud.

Se reemplazó por botones y reglas. El costo es una conversación menos natural. A cambio, el resultado es predecible, se puede probar y ningún mensaje llega a un proveedor de IA.

La IA puede volver más adelante para interpretar lo que el paciente escribe. Las fechas, los precios, las confirmaciones y las urgencias seguirían a cargo de reglas.

## La base decide quién se queda con el horario

Consultar Calendar antes de reservar no alcanza: dos pacientes pueden ver libre el mismo horario y confirmar a la vez. La restricción `turnos_sin_solape` resuelve ese caso.

La segunda consulta a Calendar cubre otro: un evento cargado a mano después de mostrar la lista. Hacen falta las dos. Queda un margen mínimo entre esa consulta y la creación del evento.

## Compensar cuando no hay una transacción común

Google Calendar y PostgreSQL no pueden confirmar juntos. El flujo escribe primero en Calendar y después en la base, y deshace el primer paso si falla el segundo. Si tampoco puede deshacerlo, avisa con el detalle.

## Elegir una franja antes del horario

Un día libre tiene 30 turnos y una lista de WhatsApp admite 10 filas. Al principio solo se veían los primeros nueve, así que nadie podía elegir la tarde. Ahora se elige primero una franja de tres horas. Con pocos horarios libres, ese paso se omite.

## La advertencia de emergencia aparece cuando corresponde

El menú ofrece el botón «Tengo urgencia», sin una advertencia en cada saludo. El texto con el 107 y el 911 aparece al tocarlo, al escribir un síntoma de alarma o al enviar un audio. El bot no puede ver fotos ni documentos: lo dice, y revisa el texto que los acompaña.

## Problemas de n8n que conviene conocer

- **Comas en los parámetros de Postgres.** Si `queryReplacement` es una lista separada por comas, n8n también parte los textos que contienen comas. Con un motivo como «Control, estudios» no se registraba el turno. La solución es pasar un arreglo: `={{ [a, b] }}`.
- **`alwaysOutputData` junto con la salida de error.** Ante un error, el nodo también puede emitir un elemento vacío por la salida normal y ejecutar los dos caminos. En SF3 se reemplazó por una consulta que siempre devuelve una fila.
- **Calendar sin eventos.** La consulta de horarios ocupados devuelve cero elementos y corta el flujo sin error. En ese nodo sí hace falta `alwaysOutputData`.
- **Números argentinos.** WhatsApp entrega el número con un 9 después del 54. En las pruebas, para enviar hubo que quitarlo.
