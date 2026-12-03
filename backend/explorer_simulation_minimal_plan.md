# Explorer Digital Assistance --- Minimal Simulation Plan

## Goal

Build a simulated environment for the explorer assistance application.
No physical sensors, robots, or external device data are required for
the first version.

The first implementation covers the **normal expedition scenario at 1×
speed**.

## Architecture

Use a simple backend-based simulation:

``` text
Simulation Engine
      |
      v
Backend
(validation, processing, storage)
      |
      v
Frontend
(REST API + WebSocket)
```

-   **Python:** generates simulated device measurements.
-   **FastAPI:** exposes the simulation controls and data.
-   **WebSocket:** sends live updates to the frontend.
-   **PostgreSQL or MongoDB:** stores measurements and history.

MQTT is not needed for this first version. It can be added later if
independent device simulators or real IoT devices need to communicate
through a messaging broker.

## Normal Scenario

The normal scenario represents an explorer operating under stable
conditions. Measurements change gradually and no emergency events are
generated.

Simulate these device categories:

  Device            Example data
  ----------------- -------------------------------------------------
  Weather station   Temperature, humidity, wind speed
  Health monitor    Heart rate, SpO₂, activity
  GPS               Latitude, longitude, route
  Assistant robot   Position, battery, operational status
  Camp systems      Water level, energy production and consumption
  Equipment         Battery level, connectivity, operational status

Values should be plausible example data for a demonstration, not medical
or safety-grade measurements.

## Simulation Speed

-   **1× speed:** the simulation runs at its normal configured interval.
-   Start with a configurable update interval, for example, one update
    every 5 seconds.
-   Keep the interval configurable so it can be changed without
    modifying the device simulators.

## Suggested Backend Structure

``` text
backend/
└── app/
    ├── api/
    │   ├── dashboard.py
    │   └── simulation.py
    ├── simulation/
    │   ├── engine.py
    │   ├── scenarios/
    │   │   └── normal.py
    │   └── devices/
    │       ├── weather.py
    │       ├── health.py
    │       ├── gps.py
    │       ├── robot.py
    │       ├── camp.py
    │       └── equipment.py
    ├── services/
    └── main.py
```

## Basic Data Flow

1.  The simulation engine runs the selected scenario.
2.  Each device simulator generates its measurements.
3.  The backend validates and processes the measurements.
4.  The backend stores measurements when history is needed.
5.  The backend exposes current data through REST endpoints.
6.  The backend pushes live updates to the frontend through WebSocket.

## Design Principles

-   Keep each device simulator independent.
-   Use a consistent data structure for measurements, including device
    ID, measurement type, value, unit, and timestamp.
-   Keep simulation logic separate from application business logic.
-   Do not generate unrelated random values only; keep measurements
    stable and change them gradually in the normal scenario.
-   Make the data source replaceable so simulated devices can later be
    replaced by real devices or external integrations.

## Out of Scope for the First Version

-   MQTT and a message broker.
-   Physical sensor or robot integration.
-   Emergency scenarios such as heatstroke, storms, or equipment
    failure.
-   Advanced prediction or AI-based risk detection.

These can be considered after the normal simulation and data flow work
correctly.
