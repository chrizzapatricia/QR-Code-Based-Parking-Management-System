// ============================================================
//  CSU Parking — Audit Service (Port 4000)
//  Handles: Async Messaging, Backup Trigger, XML Export
// ============================================================

const http = require('http');
const fs   = require('fs');
const path = require('path');
const { exec } = require('child_process');

const PORT = 4000;
const LOG_FILE = path.join(__dirname, 'audit.log');

// ─── CORS Helper ─────────────────────────────────────────
function setCORS(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
}

// ─── Logger ───────────────────────────────────────────────
function writeLog(entry) {
  const line = `[${new Date().toISOString()}] ${entry}\n`;
  fs.appendFileSync(LOG_FILE, line);
  process.stdout.write('\x1b[36m[AUDIT]\x1b[0m ' + line);
}

// ─── Read body ────────────────────────────────────────────
function readBody(req) {
  return new Promise((resolve) => {
    let body = '';
    req.on('data', chunk => body += chunk);
    req.on('end', () => {
      try { resolve(JSON.parse(body)); }
      catch { resolve({}); }
    });
  });
}

// ─── Server ───────────────────────────────────────────────
const server = http.createServer(async (req, res) => {
  setCORS(res);

  // Preflight
  if (req.method === 'OPTIONS') {
    res.writeHead(204); res.end(); return;
  }

  const url = req.url;

  // ── MODULE A: Receive audit log message ──────────────────
  // POST /audit  { action, resource, details }
  if (req.method === 'POST' && url === '/audit') {
    const body = await readBody(req);
    const msg = `ACTION=${body.action || '?'} | RESOURCE=${body.resource || '?'} | ${body.details || ''}`;
    writeLog(msg);
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ status: 'logged', message: msg }));
    return;
  }

  // ── MODULE C: Trigger backup script ──────────────────────
  // POST /backup
  if (req.method === 'POST' && url === '/backup') {
    writeLog('BACKUP TRIGGERED by user via UI button');
    exec('node backup.js', { cwd: __dirname }, (err, stdout, stderr) => {
      if (err) {
        writeLog(`BACKUP ERROR: ${stderr}`);
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ status: 'error', message: stderr }));
      } else {
        writeLog(`BACKUP SUCCESS: ${stdout.trim()}`);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ status: 'success', message: stdout.trim() }));
      }
    });
    return;
  }

  // ── MODULE B: Generate XML from db.json ──────────────────
  // GET /export-xml
  if (req.method === 'GET' && url === '/export-xml') {
    try {
      const db = JSON.parse(fs.readFileSync(path.join(__dirname, 'db.json'), 'utf8'));
      const xml = buildXML(db);
      writeLog('XML EXPORT generated and sent to client');
      res.writeHead(200, {
        'Content-Type': 'application/xml',
        'Content-Disposition': 'attachment; filename="csu_parking_report.xml"'
      });
      res.end(xml);
    } catch (e) {
      res.writeHead(500); res.end('Error reading db.json: ' + e.message);
    }
    return;
  }

  // ── GET /logs — view audit log in browser ─────────────────
  if (req.method === 'GET' && url === '/logs') {
    const logs = fs.existsSync(LOG_FILE) ? fs.readFileSync(LOG_FILE, 'utf8') : '(no logs yet)';
    res.writeHead(200, { 'Content-Type': 'text/plain' });
    res.end(logs);
    return;
  }

  res.writeHead(404); res.end('Not found');
});

// ─── XML Builder ──────────────────────────────────────────
function esc(val) {
  if (val === null || val === undefined) return '';
  return String(val)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildXML(db) {
  const now = new Date().toISOString();
  let xml = `<?xml version="1.0" encoding="UTF-8"?>\n`;
  xml += `<?xml-stylesheet type="text/xsl" href="report.xsl"?>\n`;
  xml += `<ParkingReport generated="${esc(now)}">\n\n`;

  // Vehicles
  xml += `  <Vehicles count="${db.vehicles.length}">\n`;
  for (const v of db.vehicles) {
    xml += `    <Vehicle>\n`;
    xml += `      <Id>${esc(v.id)}</Id>\n`;
    xml += `      <PlateNumber>${esc(v.plateNumber)}</PlateNumber>\n`;
    xml += `      <OwnerName>${esc(v.ownerName)}</OwnerName>\n`;
    xml += `      <OwnerType>${esc(v.ownerType)}</OwnerType>\n`;
    xml += `      <IdNumber>${esc(v.studentId)}</IdNumber>\n`;
    xml += `      <VehicleType>${esc(v.vehicleType)}</VehicleType>\n`;
    xml += `      <Contact>${esc(v.contactNumber)}</Contact>\n`;
    xml += `      <QrCode>${esc(v.qrCode)}</QrCode>\n`;
    xml += `      <Status>${esc(v.status)}</Status>\n`;
    xml += `      <RegisteredAt>${esc(v.registeredAt)}</RegisteredAt>\n`;
    xml += `    </Vehicle>\n`;
  }
  xml += `  </Vehicles>\n\n`;

  // Parking Slots
  xml += `  <ParkingSlots count="${db.parkingSlots.length}">\n`;
  for (const s of db.parkingSlots) {
    xml += `    <Slot>\n`;
    xml += `      <Id>${esc(s.id)}</Id>\n`;
    xml += `      <Zone>${esc(s.zone)}</Zone>\n`;
    xml += `      <SlotNumber>${esc(s.slotNumber)}</SlotNumber>\n`;
    xml += `      <VehicleType>${esc(s.vehicleType)}</VehicleType>\n`;
    xml += `      <Status>${esc(s.status)}</Status>\n`;
    xml += `      <OccupiedBy>${esc(s.occupiedBy)}</OccupiedBy>\n`;
    xml += `      <OccupiedAt>${esc(s.occupiedAt)}</OccupiedAt>\n`;
    xml += `    </Slot>\n`;
  }
  xml += `  </ParkingSlots>\n\n`;

  // Parking Logs
  xml += `  <ParkingLogs count="${db.parkingLogs.length}">\n`;
  for (const l of db.parkingLogs) {
    xml += `    <Log>\n`;
    xml += `      <Id>${esc(l.id)}</Id>\n`;
    xml += `      <VehicleId>${esc(l.vehicleId)}</VehicleId>\n`;
    xml += `      <PlateNumber>${esc(l.plateNumber)}</PlateNumber>\n`;
    xml += `      <OwnerName>${esc(l.ownerName)}</OwnerName>\n`;
    xml += `      <SlotNumber>${esc(l.slotNumber)}</SlotNumber>\n`;
    xml += `      <Zone>${esc(l.zone)}</Zone>\n`;
    xml += `      <Action>${esc(l.action)}</Action>\n`;
    xml += `      <Timestamp>${esc(l.timestamp)}</Timestamp>\n`;
    xml += `      <Remarks>${esc(l.remarks)}</Remarks>\n`;
    xml += `    </Log>\n`;
  }
  xml += `  </ParkingLogs>\n\n`;

  xml += `</ParkingReport>\n`;
  return xml;
}

server.listen(PORT, () => {
  console.log('\x1b[32m✔ CSU Audit Service running on http://localhost:' + PORT + '\x1b[0m');
  console.log('\x1b[33m  Endpoints:\x1b[0m');
  console.log('   POST /audit      — receive action logs from UI');
  console.log('   POST /backup     — trigger backup.js');
  console.log('   GET  /export-xml — generate XML report');
  console.log('   GET  /logs       — view audit trail\n');
  writeLog('Audit Service started');
});
