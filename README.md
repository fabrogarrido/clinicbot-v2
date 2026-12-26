# ClinicBot

Asistente de WhatsApp que gestiona los turnos de un consultorio de cardiología: los pacientes sacan, cambian y cancelan turnos con botones, y la agenda queda en Google Calendar.

Está hecho con **n8n** autoalojado, **WhatsApp Cloud API**, **PostgreSQL** y **Google Calendar**. No usa ningún modelo de lenguaje.

> *WhatsApp assistant for a cardiology practice. Patients book, move and cancel appointments through buttons, with no LLM involved. Built on self-hosted n8n, WhatsApp Cloud API, PostgreSQL and Google Calendar. Double bookings are prevented by a database constraint, and the workflows are covered by automated conversation tests.*

**Estado:** versión de prueba, sin pacientes reales. Los datos de este repositorio son ficticios.

## Qué hace

- **Sacar un turno:** nombre, cobertura, motivo, día, franja y horario. Todo con botones, salvo el nombre.
- **Cambiar o cancelar:** si el paciente tiene varios turnos, elige cuál.
- **Urgencias:** si toca «Tengo urgencia» o escribe algo como «me duele el pecho», le indica que llame al 107 o al 911 y avisa al consultorio.
- **Turnos en 24 horas:** si no queda lugar, explica por qué y muestra los días siguientes.
- **Consultas frecuentes:** precios, coberturas, dirección y teléfono.

## Cómo funciona

```mermaid
flowchart LR
    P([Paciente]) <--> W[WhatsApp Cloud API]
    W <--> F[Flujo principal]
    F <--> E[(PostgreSQL)]
    F --> S1[SF1: consultar disponibilidad]
    F --> S2[SF2: crear turno]
    F --> S3[SF3: cancelar o reprogramar]
    S1 & S2 & S3 <--> C[Google Calendar]
    S1 & S2 & S3 <--> E
    F & S1 & S2 & S3 -. error .-> H[Error Handler]
    H --> A([Aviso por WhatsApp y correo])
```

Cada mensaje carga el estado de la conversación desde PostgreSQL. Un único nodo decide el paso siguiente, y el resto del flujo lo ejecuta.

| Flujo | Nodos | Función |
| --- | --- | --- |
| [Flujo principal](docs/flujo-principal.md) | 113 | Recibe los mensajes, lleva la conversación y responde |
| [SF1](docs/subflujos.md#sf1-consultar-disponibilidad) | 6 | Calcula días, franjas y horarios libres |
| [SF2](docs/subflujos.md#sf2-crear-turno) | 16 | Crea el evento y registra el turno |
| [SF3](docs/subflujos.md#sf3-cancelar-o-reprogramar) | 25 | Cancela un turno o lo mueve |
| [Error Handler](docs/subflujos.md#error-handler) | 4 | Avisa las fallas sin incluir datos personales |

## Problemas que resuelve

**Dos pacientes confirman el mismo horario a la vez.** Una restricción de PostgreSQL rechaza los turnos superpuestos. El que pierde recibe un aviso y los horarios que siguen libres.

**Falla un paso intermedio.** Calendar y la base no comparten una transacción. Si se crea el evento pero no se registra el turno, el flujo borra el evento. Si falla un cambio, lo devuelve a su horario.

**El paciente toca un botón viejo.** WhatsApp permite usar para siempre los botones de mensajes anteriores. El bot los reconoce y repite el paso pendiente sin perder lo elegido.

**Doble toque en «Confirmar».** El cambio de estado es atómico, así que se crea un solo turno.

**Una urgencia en medio de una reserva.** El detector corre antes que cualquier otra regla. La respuesta al paciente no depende de que salgan los avisos.

El detalle está en [Decisiones de diseño](docs/decisiones.md), incluido por qué se dejó de usar un agente con IA.

## Pruebas

```bash
npm install
npm test
```

No hacen falta n8n, WhatsApp ni una base instalada.

- **45 conversaciones simuladas:** un pequeño intérprete recorre las conexiones reales del flujo principal y ejecuta el código de sus nodos y el cálculo de horarios de SF1. También valida los límites de WhatsApp. Las respuestas de los servicios externos, SF2 y SF3 se simulan.
- **7 pruebas de base de datos:** ejecutan el esquema y las consultas de SF2 y SF3 en un PostgreSQL en memoria.

Las simulaciones no recorren 14 de los 113 nodos: los del comando de prueba `/reset` y dos validaciones de entrada.

Además, se hicieron pruebas manuales por WhatsApp y cinco pares de altas simultáneas contra una base y un calendario de prueba. En los cinco quedó un solo turno.

## Contenido

```
n8n/       Flujos exportados, sin credenciales ni identificadores
sql/       Esquema y datos de ejemplo
pruebas/   Simulador, conversaciones y pruebas de base de datos
docs/      Documentación de cada parte
```

- [Flujo principal](docs/flujo-principal.md)
- [Subflujos](docs/subflujos.md)
- [Base de datos](docs/base-de-datos.md)
- [Decisiones de diseño](docs/decisiones.md)
- [Instalación](docs/instalacion.md)

## Qué falta

- Validar los textos y las reglas con el consultorio.
- Definir el aviso de privacidad y cuánto tiempo se guardan los datos.
- Quitar el comando de prueba `/reset`.
- Excluir los feriados: hoy hay que bloquearlos en el calendario.
- Agregar recordatorios de turnos.

## Autor

[Fabricio Garrido](https://github.com/fabrogarrido), Ineo Digital Hub. Desarrollado con Claude Code como herramienta de apoyo.
