// ============================================================
//  CSU Parking — Backup Script (Module C)
//  Run manually: node backup.js
//  Or triggered by Audit Service via the UI button
// ============================================================

const fs   = require('fs');
const path = require('path');

const DB_FILE    = path.join(__dirname, 'db.json');
const BACKUP_DIR = path.join(__dirname, 'backups');

// Create /backups folder if it doesn't exist
if (!fs.existsSync(BACKUP_DIR)) {
  fs.mkdirSync(BACKUP_DIR, { recursive: true });
}

// Build timestamped filename: db_2025-05-10_14-30-00.json
const now = new Date();
const pad = n => String(n).padStart(2, '0');
const timestamp = `${now.getFullYear()}-${pad(now.getMonth()+1)}-${pad(now.getDate())}_${pad(now.getHours())}-${pad(now.getMinutes())}-${pad(now.getSeconds())}`;
const backupFile = path.join(BACKUP_DIR, `db_${timestamp}.json`);

// Read current db.json
if (!fs.existsSync(DB_FILE)) {
  console.error('ERROR: db.json not found at', DB_FILE);
  process.exit(1);
}

const data = fs.readFileSync(DB_FILE, 'utf8');

// Parse and add backup metadata
let parsed;
try {
  parsed = JSON.parse(data);
} catch (e) {
  console.error('ERROR: db.json is not valid JSON:', e.message);
  process.exit(1);
}

const backupPayload = {
  _backupMeta: {
    createdAt: now.toISOString(),
    sourceFile: DB_FILE,
    vehicleCount: parsed.vehicles ? parsed.vehicles.length : 0,
    slotCount: parsed.parkingSlots ? parsed.parkingSlots.length : 0,
    logCount: parsed.parkingLogs ? parsed.parkingLogs.length : 0,
  },
  ...parsed
};

// Write backup
fs.writeFileSync(backupFile, JSON.stringify(backupPayload, null, 2), 'utf8');

// Clean up — keep only the 10 most recent backups
const files = fs.readdirSync(BACKUP_DIR)
  .filter(f => f.startsWith('db_') && f.endsWith('.json'))
  .sort()
  .reverse();

if (files.length > 10) {
  const toDelete = files.slice(10);
  toDelete.forEach(f => {
    fs.unlinkSync(path.join(BACKUP_DIR, f));
  });
  console.log(`Cleaned up ${toDelete.length} old backup(s).`);
}

const summary = `Backup created: ${backupFile} | Vehicles: ${backupPayload._backupMeta.vehicleCount} | Slots: ${backupPayload._backupMeta.slotCount} | Logs: ${backupPayload._backupMeta.logCount}`;
console.log(summary);
