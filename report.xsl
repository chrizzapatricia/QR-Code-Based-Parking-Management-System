<?xml version="1.0" encoding="UTF-8"?>
<xsl:stylesheet version="1.0" xmlns:xsl="http://www.w3.org/1999/XSL/Transform">
<xsl:output method="html" encoding="UTF-8" indent="yes"/>

<xsl:template match="/">
<html lang="en">
<head>
  <meta charset="UTF-8"/>
  <title>CSU Parking — XML Report</title>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Syne:wght@700;800&amp;family=DM+Sans:wght@400;500&amp;display=swap');

    * { box-sizing: border-box; margin: 0; padding: 0; }

    body {
      font-family: 'DM Sans', sans-serif;
      background: #0b0f1a;
      color: #e8eaf0;
      padding: 32px;
    }

    .report-header {
      background: linear-gradient(135deg, #111827, #1a2236);
      border: 1px solid rgba(0,212,255,0.2);
      border-radius: 14px;
      padding: 28px 32px;
      margin-bottom: 32px;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }

    .report-title {
      font-family: 'Syne', sans-serif;
      font-size: 24px;
      font-weight: 800;
      color: #00d4ff;
      letter-spacing: 1px;
    }

    .report-subtitle { color: #6b7a99; font-size: 13px; margin-top: 4px; }

    .report-meta {
      text-align: right;
      font-size: 12px;
      color: #6b7a99;
    }

    .report-meta strong { color: #00d4ff; }

    .section {
      background: #111827;
      border: 1px solid rgba(255,255,255,0.07);
      border-radius: 14px;
      margin-bottom: 28px;
      overflow: hidden;
    }

    .section-header {
      background: rgba(0,212,255,0.07);
      border-bottom: 1px solid rgba(255,255,255,0.07);
      padding: 14px 24px;
      display: flex;
      align-items: center;
      gap: 10px;
    }

    .section-title {
      font-family: 'Syne', sans-serif;
      font-weight: 700;
      font-size: 13px;
      letter-spacing: 2px;
      text-transform: uppercase;
      color: #00d4ff;
    }

    .section-count {
      background: rgba(0,212,255,0.15);
      border: 1px solid rgba(0,212,255,0.3);
      color: #00d4ff;
      font-size: 11px;
      font-weight: 600;
      padding: 2px 10px;
      border-radius: 20px;
    }

    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 13px;
    }

    thead { background: rgba(255,255,255,0.03); }

    th {
      padding: 12px 18px;
      text-align: left;
      font-family: 'Syne', sans-serif;
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 1.5px;
      text-transform: uppercase;
      color: #6b7a99;
      border-bottom: 1px solid rgba(255,255,255,0.07);
    }

    td {
      padding: 11px 18px;
      border-bottom: 1px solid rgba(255,255,255,0.05);
      vertical-align: middle;
    }

    tr:last-child td { border-bottom: none; }
    tr:hover td { background: rgba(0,212,255,0.03); }

    .badge {
      display: inline-block;
      padding: 2px 10px;
      border-radius: 20px;
      font-size: 11px;
      font-weight: 600;
    }

    .badge-green  { background: rgba(0,230,118,0.12); color: #00e676; border: 1px solid #00e676; }
    .badge-red    { background: rgba(255,75,110,0.12); color: #ff4b6e; border: 1px solid #ff4b6e; }
    .badge-yellow { background: rgba(255,210,63,0.12); color: #ffd23f; border: 1px solid #ffd23f; }
    .badge-blue   { background: rgba(79,140,255,0.12); color: #4f8cff; border: 1px solid #4f8cff; }
    .badge-gray   { background: rgba(255,255,255,0.06); color: #6b7a99; border: 1px solid rgba(255,255,255,0.1); }

    .qr-badge {
      font-family: monospace;
      font-size: 11px;
      background: rgba(0,212,255,0.1);
      border: 1px solid rgba(0,212,255,0.3);
      color: #00d4ff;
      padding: 2px 8px;
      border-radius: 4px;
    }

    .mono { font-family: monospace; font-size: 11px; color: #6b7a99; }

    .footer {
      text-align: center;
      color: #3a4a6a;
      font-size: 12px;
      margin-top: 16px;
      padding: 16px;
    }
  </style>
</head>
<body>

  <div class="report-header">
    <div>
      <div class="report-title">🅿️ CSU PARKING — XML REPORT</div>
      <div class="report-subtitle">Caraga State University · QR Parking Management System</div>
    </div>
    <div class="report-meta">
      <div>Generated: <strong><xsl:value-of select="ParkingReport/@generated"/></strong></div>
      <div style="margin-top:4px">Format: XML + XSLT Transformation</div>
    </div>
  </div>

  <!-- ── VEHICLES ── -->
  <div class="section">
    <div class="section-header">
      <span class="section-title">🚗 Registered Vehicles</span>
      <span class="section-count"><xsl:value-of select="ParkingReport/Vehicles/@count"/> records</span>
    </div>
    <table>
      <thead>
        <tr>
          <th>ID</th>
          <th>Plate No.</th>
          <th>Owner Name</th>
          <th>Type</th>
          <th>Vehicle</th>
          <th>QR Code</th>
          <th>Status</th>
          <th>Registered</th>
        </tr>
      </thead>
      <tbody>
        <xsl:for-each select="ParkingReport/Vehicles/Vehicle">
          <tr>
            <td><span class="mono"><xsl:value-of select="Id"/></span></td>
            <td><strong><xsl:value-of select="PlateNumber"/></strong></td>
            <td><xsl:value-of select="OwnerName"/></td>
            <td>
              <xsl:choose>
                <xsl:when test="OwnerType='Student'"><span class="badge badge-blue"><xsl:value-of select="OwnerType"/></span></xsl:when>
                <xsl:when test="OwnerType='Faculty'"><span class="badge badge-yellow"><xsl:value-of select="OwnerType"/></span></xsl:when>
                <xsl:otherwise><span class="badge badge-gray"><xsl:value-of select="OwnerType"/></span></xsl:otherwise>
              </xsl:choose>
            </td>
            <td><xsl:value-of select="VehicleType"/></td>
            <td><span class="qr-badge"><xsl:value-of select="QrCode"/></span></td>
            <td>
              <xsl:choose>
                <xsl:when test="Status='Active'"><span class="badge badge-green"><xsl:value-of select="Status"/></span></xsl:when>
                <xsl:otherwise><span class="badge badge-red"><xsl:value-of select="Status"/></span></xsl:otherwise>
              </xsl:choose>
            </td>
            <td><span class="mono"><xsl:value-of select="substring(RegisteredAt,1,10)"/></span></td>
          </tr>
        </xsl:for-each>
      </tbody>
    </table>
  </div>

  <!-- ── PARKING SLOTS ── -->
  <div class="section">
    <div class="section-header">
      <span class="section-title">🅿️ Parking Slots</span>
      <span class="section-count"><xsl:value-of select="ParkingReport/ParkingSlots/@count"/> slots</span>
    </div>
    <table>
      <thead>
        <tr>
          <th>Slot ID</th>
          <th>Zone</th>
          <th>Slot No.</th>
          <th>Vehicle Type</th>
          <th>Status</th>
          <th>Occupied By</th>
        </tr>
      </thead>
      <tbody>
        <xsl:for-each select="ParkingReport/ParkingSlots/Slot">
          <tr>
            <td><span class="mono"><xsl:value-of select="Id"/></span></td>
            <td><xsl:value-of select="Zone"/></td>
            <td><strong><xsl:value-of select="SlotNumber"/></strong></td>
            <td><xsl:value-of select="VehicleType"/></td>
            <td>
              <xsl:choose>
                <xsl:when test="Status='Available'"><span class="badge badge-green"><xsl:value-of select="Status"/></span></xsl:when>
                <xsl:when test="Status='Occupied'"><span class="badge badge-red"><xsl:value-of select="Status"/></span></xsl:when>
                <xsl:when test="Status='Reserved'"><span class="badge badge-yellow"><xsl:value-of select="Status"/></span></xsl:when>
                <xsl:otherwise><span class="badge badge-gray"><xsl:value-of select="Status"/></span></xsl:otherwise>
              </xsl:choose>
            </td>
            <td><span class="mono"><xsl:value-of select="OccupiedBy"/></span></td>
          </tr>
        </xsl:for-each>
      </tbody>
    </table>
  </div>

  <!-- ── PARKING LOGS ── -->
  <div class="section">
    <div class="section-header">
      <span class="section-title">📋 Parking Logs</span>
      <span class="section-count"><xsl:value-of select="ParkingReport/ParkingLogs/@count"/> entries</span>
    </div>
    <table>
      <thead>
        <tr>
          <th>Log ID</th>
          <th>Owner</th>
          <th>Plate No.</th>
          <th>Slot</th>
          <th>Zone</th>
          <th>Action</th>
          <th>Timestamp</th>
          <th>Remarks</th>
        </tr>
      </thead>
      <tbody>
        <xsl:for-each select="ParkingReport/ParkingLogs/Log">
          <tr>
            <td><span class="mono"><xsl:value-of select="Id"/></span></td>
            <td><xsl:value-of select="OwnerName"/></td>
            <td><span class="qr-badge"><xsl:value-of select="PlateNumber"/></span></td>
            <td><strong><xsl:value-of select="SlotNumber"/></strong></td>
            <td><xsl:value-of select="Zone"/></td>
            <td>
              <xsl:choose>
                <xsl:when test="Action='Entry'"><span class="badge badge-green"><xsl:value-of select="Action"/></span></xsl:when>
                <xsl:otherwise><span class="badge badge-red"><xsl:value-of select="Action"/></span></xsl:otherwise>
              </xsl:choose>
            </td>
            <td><span class="mono"><xsl:value-of select="substring(Timestamp,1,16)"/></span></td>
            <td style="color:#6b7a99"><xsl:value-of select="Remarks"/></td>
          </tr>
        </xsl:for-each>
      </tbody>
    </table>
  </div>

  <div class="footer">
    CSU QR Parking Management System · XML Report generated via XSLT Transformation · Caraga State University
  </div>

</body>
</html>
</xsl:template>
</xsl:stylesheet>
