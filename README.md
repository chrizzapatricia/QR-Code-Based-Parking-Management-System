# 🅿️ CSU QR Code-Based Parking Management System

A distributed web application that replaces manual parking monitoring at **Caraga State University**. Vehicles are registered with auto-generated IDs and QR codes, and scanning a code logs entry or exit and updates parking slot status automatically.

> **IT 106 – Integrative Programming** Final Project
> Caraga State University | Instructor: Nerison S. Pitogo

## Features

- **Vehicle management (CRUD):** register, edit and delete vehicles, with an automatic Vehicle ID (e.g. `V-2026-005`) and QR code (e.g. `QR-V-2026-005`)
- **QR scanner:** finds the matching vehicle, logs Entry or Exit, updates slot status, and sends an audit message
- **Dashboard:** real-time stats, plus a red alert banner when 20% or fewer slots are available
- **Parking slots:** visual, color-coded grid of all slots
- **Parking logs:** full history of entries and exits
- **CSV export** of system data

### Integration modules

| Module | Feature | How it works |
| --- | --- | --- |
| **A** | Asynchronous messaging | Every Create, Update or Delete in the browser sends a `POST` to `http://localhost:4000/audit`. The Audit Service writes it to `audit.log`, and the Audit Log page shows entries color-coded. |
| **B** | Data transformation | **Export XML** calls `GET /export-xml`. The server converts `db.json` into structured XML linked to `report.xsl`, which renders it as an HTML table in the browser. |
| **C** | Automation and scripting | **Maintenance** calls `POST /backup`. The server runs `backup.js` using Node's `child_process.exec()`, creating a timestamped copy in `/backups` and keeping the 10 most recent. |

## Architecture

```
Browser (index.html + app.js)
   ├── Port 3000 → json-server (db.json)   core data API
   └── Port 4000 → audit-server.js         audit log, XML export, backup trigger
                        └── backup.js      OS-level automation
```

## Tech stack

HTML, CSS and vanilla JavaScript on the front-end. Node.js, [json-server](https://github.com/typicode/json-server) and a custom Node `http` server on the back-end. XML and XSLT for transformation.

## Getting started

### Requirements
- [Node.js](https://nodejs.org/) (v16 or newer)

### Install and run

```bash
# 1. Install dependencies
npm install

# 2. Start both servers (API on 3000, Audit Service on 4000)
npm start
```

Or start them separately in two terminals:

```bash
# Terminal 1
npm run api        # json-server --watch db.json --port 3000

# Terminal 2
npm run audit      # node audit-server.js
```

Then open **`index.html`** in your browser.

### Other commands

```bash
npm run backup     # create a backup manually
```

## Project structure

```
├── index.html         # UI layout
├── style.css          # styling
├── app.js             # front-end logic (CRUD, QR scanner, audit calls)
├── audit-server.js    # Audit Service (Port 4000)
├── backup.js          # backup script (Module C)
├── report.xsl         # XSLT stylesheet for XML export
├── db.json            # database used by json-server
└── CSU-CAMPUS.png     # campus image
```

## Notes

- **Viewing the XML report:** the exported XML links to `report.xsl` by relative path. Keep `report.xsl` in the same folder as the downloaded `.xml` file, and open it in **Firefox or Edge**. Chrome restricts local XSLT rendering.
- `audit.log` and the `backups/` folder are created automatically when the app runs, and are excluded from Git.

## Developers

- Mandap, Chrizza Patricia E.

## License

MIT
