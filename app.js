// ============================================================
//  CSU QR Parking Management System — app.js
//  Back-End: json-server @ http://localhost:3000
// ============================================================

const API       = 'http://localhost:3000';
const AUDIT_API = 'http://localhost:4000';

// ─── State ────────────────────────────────────────────────
let currentPage = 'dashboard';
let scannedVehicle = null;

// ─── Init ─────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  initClock();
  checkServerStatus();
  initNav();
  loadDashboard();
  initModals();
  initExport();
  initXmlExport();
  initMaintenance();
  setInterval(checkServerStatus, 10000);
});

// ─── Clock ────────────────────────────────────────────────
function initClock() {
  const el = document.getElementById('liveClock');
  const tick = () => {
    const now = new Date();
    el.textContent = now.toLocaleString('en-PH', {
      weekday: 'short', month: 'short', day: 'numeric',
      hour: '2-digit', minute: '2-digit', second: '2-digit'
    });
  };
  tick();
  setInterval(tick, 1000);
}

// ─── Server Status ────────────────────────────────────────
async function checkServerStatus() {
  const dot = document.querySelector('.status-dot');
  const label = document.querySelector('#serverStatus span:last-child');
  try {
    await fetch(`${API}/vehicles?_limit=1`);
    dot.className = 'status-dot online';
    label.textContent = 'Server: Online';
  } catch {
    dot.className = 'status-dot offline';
    label.textContent = 'Server: Offline';
  }
}

// ─── Navigation ───────────────────────────────────────────
function initNav() {
  document.querySelectorAll('.nav-item').forEach(item => {
    item.addEventListener('click', e => {
      e.preventDefault();
      navigateTo(item.dataset.page);
      // close sidebar on mobile
      document.getElementById('sidebar').classList.remove('open');
    });
  });
  document.getElementById('menuToggle').addEventListener('click', () => {
    document.getElementById('sidebar').classList.toggle('open');
  });
}

function navigateTo(page) {
  currentPage = page;
  document.querySelectorAll('.nav-item').forEach(i => i.classList.toggle('active', i.dataset.page === page));
  document.querySelectorAll('.page').forEach(p => p.classList.toggle('active', p.id === `page-${page}`));
  document.getElementById('pageBreadcrumb').textContent = page.charAt(0).toUpperCase() + page.slice(1);
  const loaders = {
    dashboard: loadDashboard,
    vehicles: loadVehicles,
    slots: loadSlots,
    logs: loadLogs,
    scanner: loadScanner,
    audit: loadAudit
  };
  if (loaders[page]) loaders[page]();
}

// ─── DASHBOARD ────────────────────────────────────────────
async function loadDashboard() {
  try {
    const [slots, vehicles, logs] = await Promise.all([
      fetchJSON('/parkingSlots'),
      fetchJSON('/vehicles'),
      fetchJSON('/parkingLogs?_sort=timestamp&_order=desc&_limit=8&_end=8')
    ]);

    // Stats
    const available = slots.filter(s => s.status === 'Available').length;
    const occupied = slots.filter(s => s.status === 'Occupied').length;
    document.getElementById('stat-available').textContent = available;
    document.getElementById('stat-occupied').textContent = occupied;
    document.getElementById('stat-total').textContent = slots.length;
    document.getElementById('stat-vehicles').textContent = vehicles.length;

    // Alert if <20% available
    const alertBanner = document.getElementById('alertBanner');
    const pct = available / slots.length;
    if (pct <= 0.2) {
      alertBanner.style.display = 'block';
      alertBanner.textContent = `⚠️  ALERT: Only ${available} slot(s) remaining (${Math.round(pct*100)}% available). Parking is nearly full!`;
    } else {
      alertBanner.style.display = 'none';
    }

    // Zone overview
    const zones = [...new Set(slots.map(s => s.zone))];
    const zoneGrid = document.getElementById('zoneGrid');
    zoneGrid.innerHTML = zones.map(zone => {
      const zSlots = slots.filter(s => s.zone === zone);
      const avail = zSlots.filter(s => s.status === 'Available').length;
      const occ = zSlots.filter(s => s.status === 'Occupied').length;
      const pct = Math.round((occ / zSlots.length) * 100);
      const cls = pct >= 80 ? 'danger' : pct >= 50 ? 'warn' : '';
      return `<div class="zone-card">
        <h3>${zone}</h3>
        <div class="zone-bar-bg"><div class="zone-bar-fill ${cls}" style="width:${pct}%"></div></div>
        <div class="zone-stats">
          <span>🟢 ${avail} available</span><span>🔴 ${occ} occupied</span><span>${pct}% full</span>
        </div>
      </div>`;
    }).join('');

    // Recent logs
    const tbody = document.getElementById('recentLogsTbody');
    tbody.innerHTML = logs.length ? logs.map(log => `
      <tr>
        <td>${formatTime(log.timestamp)}</td>
        <td>${log.ownerName}</td>
        <td><span class="qr-code-badge">${log.plateNumber}</span></td>
        <td>${log.slotNumber}</td>
        <td>${log.zone}</td>
        <td><span class="badge ${log.action === 'Entry' ? 'badge-green' : 'badge-red'}">${log.action}</span></td>
      </tr>
    `).join('') : '<tr><td colspan="6" class="empty-state">No activity yet</td></tr>';

  } catch (err) {
    showToast('Failed to load dashboard. Is json-server running?', 'error');
  }
}

// ─── VEHICLES ─────────────────────────────────────────────
async function loadVehicles() {
  const vehicles = await fetchJSON('/vehicles');
  renderVehicles(vehicles);

  document.getElementById('vehicleSearch').oninput = e => {
    const q = e.target.value.toLowerCase();
    renderVehicles(vehicles.filter(v =>
      v.ownerName.toLowerCase().includes(q) ||
      v.plateNumber.toLowerCase().includes(q) ||
      v.id.toLowerCase().includes(q)
    ));
  };

  document.getElementById('addVehicleBtn').onclick = () => openVehicleModal();
}

function renderVehicles(vehicles) {
  const tbody = document.getElementById('vehiclesTbody');
  tbody.innerHTML = vehicles.length ? vehicles.map(v => `
    <tr>
      <td><code style="color:var(--accent);font-size:11px">${v.id}</code></td>
      <td><strong>${v.plateNumber}</strong></td>
      <td>${v.ownerName}</td>
      <td><span class="badge ${v.ownerType==='Student'?'badge-blue':v.ownerType==='Faculty'?'badge-yellow':'badge-gray'}">${v.ownerType}</span></td>
      <td>${v.vehicleType}</td>
      <td>${v.contactNumber}</td>
      <td><span class="qr-code-badge">${v.qrCode}</span></td>
      <td><span class="badge ${v.status==='Active'?'badge-green':'badge-red'}">${v.status}</span></td>
      <td>
        <button class="btn btn-sm btn-outline" onclick="openVehicleModal('${v.id}')">Edit</button>
        <button class="btn btn-sm btn-danger" onclick="deleteVehicle('${v.id}')">Del</button>
      </td>
    </tr>
  `).join('') : `<tr><td colspan="9"><div class="empty-state"><div class="empty-icon">🚗</div>No vehicles registered</div></td></tr>`;
}

async function openVehicleModal(id = null) {
  const isEdit = !!id;
  let vehicle = {};
  if (isEdit) vehicle = await fetchJSON(`/vehicles/${id}`);

  openModal(isEdit ? 'Edit Vehicle' : 'Register New Vehicle', `
    <div class="form-group">
      <label>PLATE NUMBER</label>
      <input class="form-control" id="f-plate" value="${vehicle.plateNumber||''}" placeholder="e.g. ABC 1234">
    </div>
    <div class="form-row">
      <div class="form-group">
        <label>OWNER NAME</label>
        <input class="form-control" id="f-name" value="${vehicle.ownerName||''}" placeholder="Full Name">
      </div>
      <div class="form-group">
        <label>OWNER TYPE</label>
        <select class="form-control" id="f-type">
          ${['Student','Faculty','Staff'].map(t=>`<option ${vehicle.ownerType===t?'selected':''}>${t}</option>`).join('')}
        </select>
      </div>
    </div>
    <div class="form-row">
      <div class="form-group">
        <label>ID NUMBER</label>
        <input class="form-control" id="f-sid" value="${vehicle.studentId||''}" placeholder="Student/Employee ID">
      </div>
      <div class="form-group">
        <label>VEHICLE TYPE</label>
        <select class="form-control" id="f-vtype">
          ${['Motorcycle','Car','Tricycle','Van'].map(t=>`<option ${vehicle.vehicleType===t?'selected':''}>${t}</option>`).join('')}
        </select>
      </div>
    </div>
    <div class="form-group">
      <label>CONTACT NUMBER</label>
      <input class="form-control" id="f-contact" value="${vehicle.contactNumber||''}" placeholder="09XXXXXXXXX">
    </div>
    ${isEdit ? `<div class="form-group"><label>STATUS</label><select class="form-control" id="f-status"><option ${vehicle.status==='Active'?'selected':''}>Active</option><option ${vehicle.status==='Inactive'?'selected':''}>Inactive</option></select></div>` : ''}
    <div class="form-actions">
      <button class="btn btn-outline" onclick="closeModal()">Cancel</button>
      <button class="btn btn-primary" onclick="${isEdit?`saveVehicle('${id}')`:'createVehicle()'}">
        ${isEdit ? 'Save Changes' : 'Register Vehicle'}
      </button>
    </div>
  `);
}

async function createVehicle() {
  const plate = document.getElementById('f-plate').value.trim();
  const name = document.getElementById('f-name').value.trim();
  if (!plate || !name) return showToast('Please fill in required fields', 'error');

  // Auto-generate ID and QR code (Event-Driven Trigger)
  const allVehicles = await fetchJSON('/vehicles');
  const num = String(allVehicles.length + 1).padStart(3, '0');
  const year = new Date().getFullYear();
  const newId = `V-${year}-${num}`;
  const newQR = `QR-${newId}`;

  const vehicle = {
    id: newId,
    plateNumber: plate,
    ownerName: name,
    ownerType: document.getElementById('f-type').value,
    studentId: document.getElementById('f-sid').value,
    vehicleType: document.getElementById('f-vtype').value,
    contactNumber: document.getElementById('f-contact').value,
    qrCode: newQR,
    registeredAt: new Date().toISOString(),
    status: 'Active'
  };

  await postJSON('/vehicles', vehicle);
  auditLog('CREATE', 'Vehicle', `ID=${newId} | Plate=${vehicle.plateNumber} | Owner=${vehicle.ownerName}`);
  showToast(`✅ Vehicle registered! ID: ${newId} | QR: ${newQR}`, 'success');
  closeModal();
  loadVehicles();
}

async function saveVehicle(id) {
  const patch = {
    plateNumber: document.getElementById('f-plate').value.trim(),
    ownerName: document.getElementById('f-name').value.trim(),
    ownerType: document.getElementById('f-type').value,
    studentId: document.getElementById('f-sid').value,
    vehicleType: document.getElementById('f-vtype').value,
    contactNumber: document.getElementById('f-contact').value,
    status: document.getElementById('f-status').value,
  };
  await patchJSON(`/vehicles/${id}`, patch);
  auditLog('UPDATE', 'Vehicle', `ID=${id} | Changes=${JSON.stringify(patch)}`);
  showToast('Vehicle updated successfully', 'success');
  closeModal();
  loadVehicles();
}

async function deleteVehicle(id) {
  if (!confirm('Are you sure you want to delete this vehicle?')) return;
  await deleteResource(`/vehicles/${id}`);
  auditLog('DELETE', 'Vehicle', `ID=${id}`);
  showToast('Vehicle removed', 'info');
  loadVehicles();
}

// ─── PARKING SLOTS ────────────────────────────────────────
async function loadSlots() {
  let slots = await fetchJSON('/parkingSlots');
  renderSlots(slots);

  const filterFn = async () => {
    const zone = document.getElementById('slotZoneFilter').value;
    const status = document.getElementById('slotStatusFilter').value;
    let filtered = slots;
    if (zone) filtered = filtered.filter(s => s.zone === zone);
    if (status) filtered = filtered.filter(s => s.status === status);
    renderSlots(filtered);
  };

  document.getElementById('slotZoneFilter').onchange = filterFn;
  document.getElementById('slotStatusFilter').onchange = filterFn;
  document.getElementById('addSlotBtn').onclick = () => openSlotModal();
}

function renderSlots(slots) {
  const container = document.getElementById('slotsVisual');
  if (!slots.length) {
    container.innerHTML = `<div class="empty-state"><div class="empty-icon">🅿️</div>No slots found</div>`;
    return;
  }
  container.innerHTML = slots.map(s => `
    <div class="slot-card ${s.status.toLowerCase()}" onclick="openSlotModal('${s.id}')">
      <div class="slot-number">${s.slotNumber}</div>
      <div class="slot-zone">${s.zone}</div>
      <div class="slot-type">${s.vehicleType === 'Car' ? '🚗' : '🏍️'} ${s.vehicleType}</div>
      <div class="slot-status-label">${s.status.toUpperCase()}</div>
      ${s.occupiedBy ? `<div style="font-size:10px;color:var(--text-muted);margin-top:4px">${s.occupiedBy}</div>` : ''}
    </div>
  `).join('');
}

async function openSlotModal(id = null) {
  const isEdit = !!id;
  let slot = {};
  if (isEdit) slot = await fetchJSON(`/parkingSlots/${id}`);

  openModal(isEdit ? `Edit Slot ${slot.slotNumber}` : 'Add Parking Slot', `
    <div class="form-row">
      <div class="form-group">
        <label>ZONE</label>
        <select class="form-control" id="fs-zone">
          ${['Zone A','Zone B','Zone C','Zone D'].map(z=>`<option ${slot.zone===z?'selected':''}>${z}</option>`).join('')}
        </select>
      </div>
      <div class="form-group">
        <label>SLOT NUMBER</label>
        <input class="form-control" id="fs-num" value="${slot.slotNumber||''}" placeholder="e.g. A05">
      </div>
    </div>
    <div class="form-group">
      <label>VEHICLE TYPE</label>
      <select class="form-control" id="fs-vtype">
        ${['Car','Motorcycle','Both'].map(t=>`<option ${slot.vehicleType===t?'selected':''}>${t}</option>`).join('')}
      </select>
    </div>
    <div class="form-group">
      <label>STATUS</label>
      <select class="form-control" id="fs-status">
        ${['Available','Occupied','Reserved','Maintenance'].map(s=>`<option ${slot.status===s?'selected':''}>${s}</option>`).join('')}
      </select>
    </div>
    <div class="form-actions">
      ${isEdit ? `<button class="btn btn-danger" onclick="deleteSlot('${id}')">Delete Slot</button>` : ''}
      <button class="btn btn-outline" onclick="closeModal()">Cancel</button>
      <button class="btn btn-primary" onclick="${isEdit?`saveSlot('${id}')`:'createSlot()'}">
        ${isEdit ? 'Save Changes' : 'Add Slot'}
      </button>
    </div>
  `);
}

async function createSlot() {
  const zone = document.getElementById('fs-zone').value;
  const num = document.getElementById('fs-num').value.trim();
  if (!num) return showToast('Slot number is required', 'error');

  const slot = {
    id: `PS-${num.toUpperCase()}`,
    zone,
    slotNumber: num.toUpperCase(),
    vehicleType: document.getElementById('fs-vtype').value,
    status: document.getElementById('fs-status').value,
    occupiedBy: null,
    occupiedAt: null
  };
  await postJSON('/parkingSlots', slot);
  auditLog('CREATE', 'ParkingSlot', `ID=${slot.id} | Zone=${zone} | Type=${slot.vehicleType}`);
  showToast(`Slot ${num} added`, 'success');
  closeModal();
  loadSlots();
}

async function saveSlot(id) {
  const patch = {
    zone: document.getElementById('fs-zone').value,
    slotNumber: document.getElementById('fs-num').value.trim().toUpperCase(),
    vehicleType: document.getElementById('fs-vtype').value,
    status: document.getElementById('fs-status').value,
  };
  await patchJSON(`/parkingSlots/${id}`, patch);
  auditLog('UPDATE', 'ParkingSlot', `ID=${id} | Status=${patch.status}`);
  showToast('Slot updated', 'success');
  closeModal();
  loadSlots();
}

async function deleteSlot(id) {
  if (!confirm('Delete this parking slot?')) return;
  await deleteResource(`/parkingSlots/${id}`);
  auditLog('DELETE', 'ParkingSlot', `ID=${id}`);
  showToast('Slot deleted', 'info');
  closeModal();
  loadSlots();
}

// ─── LOGS ─────────────────────────────────────────────────
async function loadLogs() {
  const logs = await fetchJSON('/parkingLogs?_sort=timestamp&_order=desc');
  renderLogs(logs);

  document.getElementById('logsSearch').oninput = e => {
    const q = e.target.value.toLowerCase();
    renderLogs(logs.filter(l =>
      l.ownerName.toLowerCase().includes(q) ||
      l.plateNumber.toLowerCase().includes(q) ||
      l.zone.toLowerCase().includes(q) ||
      l.action.toLowerCase().includes(q)
    ));
  };

  document.getElementById('exportLogsBtn').onclick = () => exportToCSV(logs, 'parking_logs');
}

function renderLogs(logs) {
  const tbody = document.getElementById('logsTbody');
  tbody.innerHTML = logs.length ? logs.map(l => `
    <tr>
      <td><code style="font-size:11px;color:var(--text-muted)">${l.id}</code></td>
      <td>${formatTime(l.timestamp)}</td>
      <td>${l.ownerName}</td>
      <td><span class="qr-code-badge">${l.plateNumber}</span></td>
      <td>${l.slotNumber}</td>
      <td>${l.zone}</td>
      <td><span class="badge ${l.action==='Entry'?'badge-green':'badge-red'}">${l.action}</span></td>
      <td style="color:var(--text-muted)">${l.remarks}</td>
    </tr>
  `).join('') : `<tr><td colspan="8"><div class="empty-state"><div class="empty-icon">📋</div>No logs found</div></td></tr>`;
}

// ─── QR SCANNER ───────────────────────────────────────────
async function loadScanner() {
  scannedVehicle = null;
  document.getElementById('scannerResult').style.display = 'none';
  document.getElementById('entryBtn').disabled = true;
  document.getElementById('exitBtn').disabled = true;

  // Load available slots
  const slots = await fetchJSON('/parkingSlots');
  const select = document.getElementById('scanSlotSelect');
  select.innerHTML = '<option value="">— Choose a slot —</option>' +
    slots.filter(s => s.status === 'Available').map(s =>
      `<option value="${s.id}">${s.slotNumber} (${s.zone}) — ${s.vehicleType}</option>`
    ).join('');

  // QR Reference list
  const vehicles = await fetchJSON('/vehicles?status=Active');
  document.getElementById('qrReferenceList').innerHTML = vehicles.map(v => `
    <div class="qr-ref-item">
      <span class="qr-ref-name">${v.ownerName}</span>
      <span class="qr-ref-code" onclick="pasteQR('${v.qrCode}')">${v.qrCode}</span>
    </div>
  `).join('');

  document.getElementById('scanBtn').onclick = scanQR;
  document.getElementById('qrInput').onkeydown = e => { if (e.key === 'Enter') scanQR(); };
  document.getElementById('entryBtn').onclick = logEntry;
  document.getElementById('exitBtn').onclick = logExit;
}

function pasteQR(code) {
  document.getElementById('qrInput').value = code;
  scanQR();
}

async function scanQR() {
  const code = document.getElementById('qrInput').value.trim();
  const resultEl = document.getElementById('scannerResult');
  if (!code) return showToast('Please enter a QR code', 'error');

  const vehicles = await fetchJSON(`/vehicles?qrCode=${code}`);
  if (!vehicles.length) {
    resultEl.style.display = 'block';
    resultEl.className = 'scanner-result not-found';
    resultEl.innerHTML = `❌ No vehicle found for QR: <strong>${code}</strong>`;
    scannedVehicle = null;
    document.getElementById('entryBtn').disabled = true;
    document.getElementById('exitBtn').disabled = true;
    return;
  }

  scannedVehicle = vehicles[0];
  resultEl.style.display = 'block';
  resultEl.className = 'scanner-result found';
  resultEl.innerHTML = `
    ✅ <strong>Vehicle Found</strong><br>
    <strong>Owner:</strong> ${scannedVehicle.ownerName} (${scannedVehicle.ownerType})<br>
    <strong>Plate No.:</strong> ${scannedVehicle.plateNumber}<br>
    <strong>Vehicle:</strong> ${scannedVehicle.vehicleType}<br>
    <strong>ID No.:</strong> ${scannedVehicle.studentId}<br>
    <strong>Status:</strong> ${scannedVehicle.status}
  `;
  document.getElementById('entryBtn').disabled = false;
  document.getElementById('exitBtn').disabled = false;
  showToast(`QR matched: ${scannedVehicle.ownerName}`, 'success');
}

async function logEntry() {
  if (!scannedVehicle) return;
  const slotId = document.getElementById('scanSlotSelect').value;
  if (!slotId) return showToast('Please select a parking slot', 'error');

  const slot = await fetchJSON(`/parkingSlots/${slotId}`);
  if (slot.status !== 'Available') return showToast('Selected slot is not available', 'error');

  // Update slot
  await patchJSON(`/parkingSlots/${slotId}`, {
    status: 'Occupied',
    occupiedBy: scannedVehicle.id,
    occupiedAt: new Date().toISOString()
  });

  // Create log (auto-generate log ID)
  const logs = await fetchJSON('/parkingLogs');
  const logId = `LOG-${String(logs.length + 1).padStart(3, '0')}`;
  await postJSON('/parkingLogs', {
    id: logId,
    vehicleId: scannedVehicle.id,
    plateNumber: scannedVehicle.plateNumber,
    ownerName: scannedVehicle.ownerName,
    slotId,
    slotNumber: slot.slotNumber,
    zone: slot.zone,
    action: 'Entry',
    timestamp: new Date().toISOString(),
    remarks: 'QR Scanned'
  });

  auditLog('ENTRY', 'ParkingLog', `Vehicle=${scannedVehicle.id} | Slot=${slot.slotNumber} | Owner=${scannedVehicle.ownerName}`);
  showToast(`✅ Entry logged for ${scannedVehicle.ownerName} at ${slot.slotNumber}`, 'success');
  await loadScanner();
  // Auto-trigger dashboard refresh alert check
  checkParkingAlert();
}

async function logExit() {
  if (!scannedVehicle) return;

  // Find occupied slot by this vehicle
  const slots = await fetchJSON(`/parkingSlots?occupiedBy=${scannedVehicle.id}`);
  if (!slots.length) return showToast('No active parking record for this vehicle', 'error');

  const slot = slots[0];
  await patchJSON(`/parkingSlots/${slot.id}`, {
    status: 'Available',
    occupiedBy: null,
    occupiedAt: null
  });

  const logs = await fetchJSON('/parkingLogs');
  const logId = `LOG-${String(logs.length + 1).padStart(3, '0')}`;
  await postJSON('/parkingLogs', {
    id: logId,
    vehicleId: scannedVehicle.id,
    plateNumber: scannedVehicle.plateNumber,
    ownerName: scannedVehicle.ownerName,
    slotId: slot.id,
    slotNumber: slot.slotNumber,
    zone: slot.zone,
    action: 'Exit',
    timestamp: new Date().toISOString(),
    remarks: 'QR Scanned — Exit'
  });

  auditLog('EXIT', 'ParkingLog', `Vehicle=${scannedVehicle.id} | Slot=${slot.slotNumber} | Owner=${scannedVehicle.ownerName}`);
  showToast(`✅ Exit logged for ${scannedVehicle.ownerName} from ${slot.slotNumber}`, 'success');
  await loadScanner();
}

// Automated alert check after entry
async function checkParkingAlert() {
  const slots = await fetchJSON('/parkingSlots');
  const available = slots.filter(s => s.status === 'Available').length;
  const pct = available / slots.length;
  if (pct <= 0.2) {
    showToast(`⚠️ WARNING: Only ${available} slot(s) left! Parking is nearly full.`, 'error');
  }
}

// ─── EXPORT (Data Transformation: JSON → CSV) ────────────
function initExport() {
  document.getElementById('exportBtn').onclick = async () => {
    const page = currentPage;
    if (page === 'vehicles') {
      const data = await fetchJSON('/vehicles');
      exportToCSV(data, 'csu_vehicles');
    } else if (page === 'slots') {
      const data = await fetchJSON('/parkingSlots');
      exportToCSV(data, 'csu_parking_slots');
    } else if (page === 'logs') {
      const data = await fetchJSON('/parkingLogs');
      exportToCSV(data, 'csu_parking_logs');
    } else {
      const data = await fetchJSON('/parkingLogs');
      exportToCSV(data, 'csu_parking_logs');
    }
  };
}

function exportToCSV(jsonData, filename = 'export') {
  if (!jsonData.length) return showToast('No data to export', 'error');
  // DATA TRANSFORMATION: JSON → CSV
  const headers = Object.keys(jsonData[0]);
  const rows = jsonData.map(row =>
    headers.map(h => {
      const val = row[h] === null || row[h] === undefined ? '' : String(row[h]);
      return `"${val.replace(/"/g, '""')}"`;
    }).join(',')
  );
  const csv = [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csv], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${filename}_${new Date().toISOString().slice(0,10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
  showToast(`✅ Exported ${jsonData.length} records to CSV`, 'success');
}

// ─── MODAL ────────────────────────────────────────────────
function initModals() {
  document.getElementById('modalClose').onclick = closeModal;
  document.getElementById('modalOverlay').onclick = e => {
    if (e.target === document.getElementById('modalOverlay')) closeModal();
  };
}

function openModal(title, bodyHTML) {
  document.getElementById('modalTitle').textContent = title;
  document.getElementById('modalBody').innerHTML = bodyHTML;
  document.getElementById('modalOverlay').style.display = 'flex';
}

function closeModal() {
  document.getElementById('modalOverlay').style.display = 'none';
}

// ─── TOAST ────────────────────────────────────────────────
function showToast(msg, type = 'info') {
  const c = document.getElementById('toastContainer');
  const t = document.createElement('div');
  t.className = `toast ${type}`;
  const icons = { success: '✅', error: '❌', info: 'ℹ️' };
  t.innerHTML = `<span>${icons[type]||'•'}</span><span>${msg}</span>`;
  c.appendChild(t);
  setTimeout(() => {
    t.style.animation = 'toastOut 0.3s ease forwards';
    setTimeout(() => t.remove(), 300);
  }, 3500);
}

// ─── HELPERS ──────────────────────────────────────────────
async function fetchJSON(path) {
  try {
    const res = await fetch(`${API}${path}`);
    if (!res.ok) throw new Error(res.statusText);
    return res.json();
  } catch (e) {
    showToast(`API Error: ${e.message}. Make sure json-server is running on port 3000.`, 'error');
    return [];
  }
}

async function postJSON(path, data) {
  return fetch(`${API}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  });
}

async function patchJSON(path, data) {
  return fetch(`${API}${path}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  });
}

async function deleteResource(path) {
  return fetch(`${API}${path}`, { method: 'DELETE' });
}

function formatTime(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('en-PH', {
    month: 'short', day: 'numeric',
    hour: '2-digit', minute: '2-digit'
  });
}

// ============================================================
//  MODULE A: ASYNC MESSAGING — Audit Logger
// ============================================================

async function auditLog(action, resource, details = '') {
  try {
    await fetch(`${AUDIT_API}/audit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, resource, details })
    });
  } catch {
    // Audit service offline — silent fail, don't interrupt UX
  }
}

// ============================================================
//  MODULE B: XML EXPORT (JSON → XML via Audit Service)
// ============================================================

function initXmlExport() {
  document.getElementById('exportXmlBtn').onclick = async () => {
    showToast('Generating XML report...', 'info');
    try {
      const res = await fetch(`${AUDIT_API}/export-xml`);
      if (!res.ok) throw new Error('Audit service unreachable');
      const xml = await res.text();
      const blob = new Blob([xml], { type: 'application/xml' });
      const url  = URL.createObjectURL(blob);
      const a    = document.createElement('a');
      a.href     = url;
      a.download = `csu_parking_report_${new Date().toISOString().slice(0,10)}.xml`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('✅ XML report exported! Open it in Firefox/Edge to see the formatted table.', 'success');
      auditLog('EXPORT', 'XML Report', 'Full parking report exported as XML+XSLT');
    } catch (e) {
      showToast('❌ XML Export failed. Is the Audit Service (port 4000) running?', 'error');
    }
  };
}

// ============================================================
//  MODULE C: SYSTEM MAINTENANCE — Trigger Backup Script
// ============================================================

function initMaintenance() {
  document.getElementById('maintenanceBtn').onclick = async () => {
    if (!confirm('Run System Maintenance?\n\nThis will create a timestamped backup of db.json in the /backups folder.')) return;
    const btn = document.getElementById('maintenanceBtn');
    btn.textContent = '⏳ Running...';
    btn.disabled = true;
    try {
      const res  = await fetch(`${AUDIT_API}/backup`, { method: 'POST' });
      const data = await res.json();
      if (data.status === 'success') {
        showToast(`✅ Backup complete! ${data.message}`, 'success');
        auditLog('BACKUP', 'System Maintenance', data.message);
      } else {
        showToast(`❌ Backup failed: ${data.message}`, 'error');
      }
    } catch {
      showToast('❌ Maintenance failed. Is the Audit Service (port 4000) running?', 'error');
    } finally {
      btn.textContent = '⚙ Maintenance';
      btn.disabled = false;
    }
  };
}

// ============================================================
//  AUDIT LOG PAGE
// ============================================================

async function loadAudit() {
  const statusEl = document.getElementById('auditServiceStatus');
  const streamEl = document.getElementById('auditStream');
  streamEl.innerHTML = '<div class="audit-loading">Loading audit trail...</div>';

  try {
    const res = await fetch(`${AUDIT_API}/logs`);
    if (!res.ok) throw new Error();
    const text = await res.text();
    statusEl.innerHTML = '<span class="badge badge-green">● Audit Service Online</span>';

    const q = (document.getElementById('auditSearch')?.value || '').toLowerCase();
    const lines = text.trim().split('\n').reverse().filter(l => l.trim());
    const filtered = q ? lines.filter(l => l.toLowerCase().includes(q)) : lines;

    if (!filtered.length) {
      streamEl.innerHTML = '<div class="empty-state"><div class="empty-icon">📋</div>No audit entries yet</div>';
      return;
    }

    streamEl.innerHTML = filtered.map(line => {
      const isError   = line.includes('ERROR') || line.includes('FAIL');
      const isBackup  = line.includes('BACKUP');
      const isExport  = line.includes('EXPORT') || line.includes('XML');
      const isEntry   = line.includes('ACTION=CREATE') || line.includes('ACTION=REGISTER');
      const isDelete  = line.includes('ACTION=DELETE');
      const cls = isError ? 'audit-error' : isBackup ? 'audit-backup' : isExport ? 'audit-export' : isDelete ? 'audit-delete' : isEntry ? 'audit-create' : 'audit-info';
      return `<div class="audit-entry ${cls}">${escHtml(line)}</div>`;
    }).join('');
  } catch {
    statusEl.innerHTML = '<span class="badge badge-red">● Audit Service Offline</span>';
    streamEl.innerHTML = '<div class="empty-state"><div class="empty-icon">⚠️</div>Cannot reach Audit Service on port 4000.<br>Run: <code>node audit-server.js</code></div>';
  }

  document.getElementById('refreshAuditBtn').onclick = loadAudit;
  document.getElementById('auditSearch').oninput = loadAudit;
}

function escHtml(str) {
  return str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}

