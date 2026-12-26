# ClinicBot

[Español](README.md) | **English**

A WhatsApp assistant that manages appointments for a cardiology practice. Patients book, move and cancel appointments through buttons, and the schedule lives in Google Calendar.

It is built with self-hosted **n8n**, the **WhatsApp Cloud API**, **PostgreSQL** and **Google Calendar**. It does not use a language model.

**Status:** test version, with no real patients. All data in this repository is fictitious. The bot's messages, the code comments and the detailed documentation are in Spanish.

## What it does

- **Book an appointment:** name, health coverage, reason, day, time range and time. Everything uses buttons except the name.
- **Move or cancel:** patients with several appointments choose which one.
- **Emergencies:** if a patient taps "Tengo urgencia" (I have an emergency) or writes something like "me duele el pecho" (my chest hurts), the bot tells them to call 107 or 911, Argentina's emergency numbers, and alerts the practice.
- **Appointments within 24 hours:** if none are left, it explains why and shows the following days.
- **Common questions:** prices, coverage, address and phone number.

## How it works

```mermaid
flowchart LR
    P([Patient]) <--> W[WhatsApp Cloud API]
    W <--> F[Main workflow]
    F <--> E[(PostgreSQL)]
    F --> S1[SF1: check availability]
    F --> S2[SF2: create appointment]
    F --> S3[SF3: cancel or reschedule]
    S1 & S2 & S3 <--> C[Google Calendar]
    S1 & S2 & S3 <--> E
    F & S1 & S2 & S3 -. error .-> H[Error Handler]
    H --> A([WhatsApp and email alert])
```

Each message loads the conversation state from PostgreSQL. A single node decides the next step, and the rest of the workflow carries it out.

| Workflow | Nodes | Purpose |
| --- | --- | --- |
| [Main workflow](docs/flujo-principal.md) | 113 | Receives messages, runs the conversation and replies |
| [SF1](docs/subflujos.md#sf1-consultar-disponibilidad) | 6 | Works out the available days, time ranges and times |
| [SF2](docs/subflujos.md#sf2-crear-turno) | 16 | Creates the event and records the appointment |
| [SF3](docs/subflujos.md#sf3-cancelar-o-reprogramar) | 25 | Cancels or moves an appointment |
| [Error Handler](docs/subflujos.md#error-handler) | 4 | Reports failures without including personal data |

## Problems it solves

**Two patients confirm the same time at once.** A PostgreSQL constraint rejects overlapping appointments. The patient who loses the slot is told so and sees the times that are still available.

**An intermediate step fails.** Calendar and the database do not share a transaction. If the event is created but the appointment is not recorded, the workflow deletes the event. If a reschedule fails, it moves the event back to its original time.

**The patient taps an old button.** Buttons in earlier WhatsApp messages keep working forever. The bot recognizes them and repeats the pending step without losing the patient's choices.

**A double tap on "Confirm".** The state change is atomic, so only one appointment is created.

**An emergency in the middle of a booking.** The detector runs before any other rule. The reply to the patient does not depend on the alerts being sent.

[Design decisions](docs/decisiones.md) (in Spanish) covers these in detail, including why the project moved away from an AI agent.

## Tests

```bash
npm install
npm test
```

You do not need n8n, WhatsApp or a database installed.

- **45 simulated conversations:** a small interpreter follows the main workflow's real connections and runs the code in its nodes, along with SF1's availability calculation. It also checks WhatsApp's limits. Responses from external services, SF2 and SF3 are simulated.
- **7 database tests:** they run the schema and the SF2 and SF3 queries on an in-memory PostgreSQL.

The simulations do not cover 14 of the 113 nodes: those behind the `/reset` test command and two input checks.

The bot was also tested by hand on WhatsApp, and with five pairs of simultaneous bookings against a test database and calendar. Each pair produced a single appointment.

## Contents

```
n8n/       Exported workflows, without credentials or identifiers
sql/       Schema and sample data
pruebas/   Simulator, conversations and database tests
docs/      Documentation for each part
```

The documentation is in Spanish:

- [Main workflow](docs/flujo-principal.md)
- [Subworkflows](docs/subflujos.md)
- [Database](docs/base-de-datos.md)
- [Design decisions](docs/decisiones.md)
- [Installation](docs/instalacion.md)

## What is left

- Validate the messages and rules with the practice.
- Define the privacy notice and how long data is kept.
- Remove the `/reset` test command.
- Exclude public holidays, which currently have to be blocked in the calendar.
- Add appointment reminders.

## Author

[Fabricio Garrido](https://github.com/fabrogarrido), Ineo Digital Hub. Developed with Claude Code as a supporting tool.
