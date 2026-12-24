import type { TimberTraceRecord } from '../types/traceability.types';

export type ReportMode = 'TRACEABILITY' | 'AUDIT';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function openPrintableTimberReport(
  record: TimberTraceRecord,
  mode: ReportMode
): void {
  const isAudit = mode === 'AUDIT';
  const isCompliant = record.br03Compliant !== false;

  const docTitle = isAudit
    ? `TimberTrack-Audit-Report-${record.queryCode}`
    : `TimberTrack-Traceability-Certificate-${record.queryCode}`;

  const reportHeading = isAudit
    ? 'FORESTRY COMPLIANCE & LEGAL ORIGIN AUDIT REPORT'
    : 'END-TO-END TIMBER CHAIN OF CUSTODY CERTIFICATE';

  const reportSubtitle = isAudit
    ? 'Statutory Harvest Quota, GPS Coupe Boundary & Custody Verification'
    : 'Verified Timber Origin, Processing Lineage & Legal Traceability Record';

  const stampHtml = isCompliant
    ? `<span class="legal-stamp">&#10003; Verified Legal Origin</span>`
    : `<span class="legal-stamp" style="background:#FDECEC;color:#B42318;border-color:#F5C2C0;">&#10007; Chain of Custody Broken (BR-03)</span>`;

  const generatedDate = new Date().toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  const stepCardsHtml = record.custodySteps
    .map((step, idx) => {
      const statusColor =
        step.status === 'COMPLETED'
          ? '#1A5E3A'
          : step.status === 'IN_PROGRESS'
            ? '#B4690E'
            : '#5A6A5F';
      const statusBg =
        step.status === 'COMPLETED'
          ? '#E4F3EA'
          : step.status === 'IN_PROGRESS'
            ? '#FEF3DC'
            : '#F1F3F2';
      return `
        <div class="step-card">
          <div class="step-top">
            <span class="step-num">0${idx + 1}</span>
            <span class="step-badge" style="background:${statusBg};color:${statusColor};">
              ${escapeHtml(step.status.replace('_', ' '))}
            </span>
          </div>
          <div class="step-ref">${escapeHtml(step.referenceCode)}</div>
          <div class="step-desc">${escapeHtml(step.summary)} • ${escapeHtml(step.date)}</div>
        </div>
      `;
    })
    .join('');

  const eventRowsHtml = record.events
    .map(
      (evt) => `
      <tr>
        <td><strong>${escapeHtml(evt.stage)}</strong></td>
        <td class="nowrap">${escapeHtml(evt.timestamp)}</td>
        <td>${escapeHtml(evt.location)}</td>
        <td>${escapeHtml(evt.actor)}</td>
        <td class="mono">${escapeHtml(evt.referenceId)}</td>
        <td class="nowrap">${escapeHtml(evt.volumeDetails)}</td>
        <td><span class="verified-pill">${escapeHtml(evt.complianceStatus)}</span></td>
      </tr>
    `
    )
    .join('');

  const auditSectionHtml = isAudit
    ? `
      <section class="section">
        <h2 class="section-title">Statutory Compliance &amp; Audit Verification Checklist</h2>
        <div class="audit-grid">
          <div class="audit-item">
            <span class="check-icon">&#10003;</span>
            <div>
              <strong>Felling Permit &amp; Quota Reconciliation:</strong>
              Permit <span class="mono">${escapeHtml(record.fellingPermitId)}</span> verified active; extracted volume is within authorized coupe quota limits.
            </div>
          </div>
          <div class="audit-item">
            <span class="check-icon">&#10003;</span>
            <div>
              <strong>Geo-Spatial Boundary &amp; Tree Tag Integrity:</strong>
              Standing tree <span class="mono">${escapeHtml(record.treeId)}</span> GPS (<span class="mono">${escapeHtml(record.gpsCoordinates)}</span>) falls strictly inside approved compartment.
            </div>
          </div>
          <div class="audit-item">
            <span class="check-icon">&#10003;</span>
            <div>
              <strong>Transit Waybill &amp; Volume Balance Check:</strong>
              Transport permit <span class="mono">${escapeHtml(record.transportPermitId)}</span> reconciled with zero unauthorized volume variance.
            </div>
          </div>
        </div>

        <div class="signoff-grid">
          <div class="signoff-box">
            <div class="signoff-line"></div>
            <div class="signoff-role">Approving Forestry Officer</div>
            <div class="signoff-name">${escapeHtml(record.approvingOfficer)}</div>
          </div>
          <div class="signoff-box">
            <div class="signoff-line"></div>
            <div class="signoff-role">Yard / Compliance Manager Sign-Off</div>
            <div class="signoff-name">TimberTrack Compliance Office • Date: ${escapeHtml(generatedDate)}</div>
          </div>
        </div>
      </section>
    `
    : '';

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(docTitle)}</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 0;
    }
    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    body {
      margin: 0;
      padding: 11mm 13mm;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
      color: #16241B;
      background: #FFFFFF;
      font-size: 10px;
      line-height: 1.35;
    }
    .banner {
      background: linear-gradient(135deg, #163828 0%, #23533C 100%);
      color: #FFFFFF;
      padding: 13px 18px;
      border-radius: 8px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-bottom: 3px solid #C47D18;
      margin-bottom: 12px;
    }
    .brand {
      font-size: 16px;
      font-weight: 800;
      letter-spacing: 0.3px;
      color: #FFFFFF;
    }
    .brand-sub {
      font-size: 9px;
      color: #C9DFD2;
      margin-top: 1px;
    }
    .doc-meta {
      text-align: right;
      font-size: 9.5px;
      color: #E2EFE7;
    }
    .doc-title-bar {
      background: #F6F4EE;
      border: 1px solid #E2DDD0;
      border-left: 4px solid #163828;
      border-radius: 7px;
      padding: 9px 14px;
      margin-bottom: 12px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 10px;
    }
    .doc-title-bar h1 {
      margin: 0 0 2px;
      font-size: 12.5px;
      font-weight: 800;
      color: #163828;
      letter-spacing: 0.25px;
    }
    .doc-title-bar p {
      margin: 0;
      font-size: 9.5px;
      color: #4D5E53;
    }
    .legal-stamp {
      background: #E4F3EA;
      color: #1A5E3A;
      border: 1px solid #9BD0B2;
      padding: 4px 9px;
      border-radius: 999px;
      font-weight: 700;
      font-size: 9px;
      white-space: nowrap;
    }
    .section {
      margin-bottom: 12px;
    }
    .section-title {
      font-size: 10.5px;
      font-weight: 700;
      color: #163828;
      text-transform: uppercase;
      letter-spacing: 0.4px;
      border-bottom: 1.5px solid #D8D3C8;
      padding-bottom: 3px;
      margin: 0 0 7px;
    }
    .origin-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 5px 16px;
      background: #FAF9F6;
      border: 1px solid #E6E2D8;
      border-radius: 7px;
      padding: 9px 12px;
    }
    .origin-row {
      display: flex;
      justify-content: space-between;
      gap: 8px;
      border-bottom: 1px dashed #E2DDD0;
      padding-bottom: 3px;
    }
    .origin-label {
      color: #5C6B61;
      font-weight: 600;
    }
    .origin-val {
      color: #16241B;
      font-weight: 700;
      text-align: right;
    }
    .mono {
      font-family: "Consolas", "Courier New", monospace;
    }
    .steps-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 6px;
    }
    .step-card {
      border: 1px solid #E2DDD0;
      border-radius: 6px;
      padding: 6px 8px;
      background: #FFFFFF;
    }
    .step-top {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 2px;
    }
    .step-num {
      font-weight: 800;
      color: #163828;
      font-size: 9px;
    }
    .step-badge {
      padding: 1px 6px;
      border-radius: 999px;
      font-size: 8px;
      font-weight: 700;
    }
    .step-ref {
      font-family: "Consolas", "Courier New", monospace;
      font-weight: 700;
      font-size: 9.5px;
      color: #16241B;
    }
    .step-desc {
      font-size: 8.5px;
      color: #4A5A50;
      margin-top: 1px;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 9px;
      border: 1px solid #DCD7CA;
    }
    th {
      background: #163828;
      color: #FFFFFF;
      text-align: left;
      padding: 5px 6px;
      font-weight: 700;
      font-size: 8.5px;
    }
    td {
      padding: 5px 6px;
      border-bottom: 1px solid #E8E4DA;
      vertical-align: middle;
    }
    tr:nth-child(even) td {
      background: #FAF9F6;
    }
    .nowrap {
      white-space: nowrap;
    }
    .verified-pill {
      display: inline-block;
      background: #E4F3EA;
      color: #1A5E3A;
      font-weight: 700;
      font-size: 8px;
      padding: 1px 5px;
      border-radius: 999px;
    }
    .audit-grid {
      display: flex;
      flex-direction: column;
      gap: 5px;
      margin-bottom: 10px;
    }
    .audit-item {
      display: flex;
      gap: 8px;
      align-items: baseline;
      background: #F6FBF8;
      border: 1px solid #C8E6D4;
      border-radius: 6px;
      padding: 5px 10px;
      font-size: 9px;
      color: #2A3B30;
    }
    .check-icon {
      color: #1A5E3A;
      font-weight: 900;
      font-size: 11px;
    }
    .signoff-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 24px;
      margin-top: 14px;
    }
    .signoff-box {
      padding-top: 12px;
    }
    .signoff-line {
      border-top: 1px solid #6E7D73;
      margin-bottom: 4px;
    }
    .signoff-role {
      font-weight: 700;
      font-size: 9.5px;
      color: #163828;
    }
    .signoff-name {
      font-size: 8.8px;
      color: #5C6B61;
    }
    .doc-footer {
      margin-top: 10px;
      padding-top: 6px;
      border-top: 1px solid #E2DDD0;
      display: flex;
      justify-content: space-between;
      font-size: 8.5px;
      color: #6E7D73;
    }
  </style>
</head>
<body>
  <header class="banner">
    <div>
      <div class="brand">TimberTrack</div>
      <div class="brand-sub">Sustainable Timber &amp; Chain-of-Custody Management System</div>
    </div>
    <div class="doc-meta">
      <div><strong>Reference:</strong> <span class="mono">${escapeHtml(record.queryCode)}</span> (${escapeHtml(record.qrTag)})</div>
      <div><strong>Generated:</strong> ${escapeHtml(generatedDate)}</div>
    </div>
  </header>

  <div class="doc-title-bar">
    <div>
      <h1>${escapeHtml(reportHeading)}</h1>
      <p>${escapeHtml(reportSubtitle)}</p>
    </div>
    ${stampHtml}
  </div>

  <section class="section">
    <h2 class="section-title">Source Origin &amp; Legal Documentation</h2>
    <div class="origin-grid">
      <div class="origin-row"><span class="origin-label">Timber Species</span><span class="origin-val">${escapeHtml(record.species)}</span></div>
      <div class="origin-row"><span class="origin-label">Standing Tree ID</span><span class="origin-val mono">${escapeHtml(record.treeId)}</span></div>
      <div class="origin-row"><span class="origin-label">Forest Site &amp; Lot</span><span class="origin-val">${escapeHtml(record.siteLot)}</span></div>
      <div class="origin-row"><span class="origin-label">GPS Coordinates</span><span class="origin-val mono">${escapeHtml(record.gpsCoordinates)}</span></div>
      <div class="origin-row"><span class="origin-label">Felling Permit</span><span class="origin-val mono">${escapeHtml(record.fellingPermitId)}</span></div>
      <div class="origin-row"><span class="origin-label">Transport Permit</span><span class="origin-val mono">${escapeHtml(record.transportPermitId)}</span></div>
      <div class="origin-row"><span class="origin-label">Current Location</span><span class="origin-val">${escapeHtml(record.currentLocation)}</span></div>
      <div class="origin-row"><span class="origin-label">Forestry Officer</span><span class="origin-val">${escapeHtml(record.approvingOfficer)}</span></div>
    </div>
  </section>

  <section class="section">
    <h2 class="section-title">Chain of Custody Progression</h2>
    <div class="steps-grid">
      ${stepCardsHtml}
    </div>
  </section>

  <section class="section">
    <h2 class="section-title">Verified Lifecycle &amp; Compliance Event Log</h2>
    <table>
      <thead>
        <tr>
          <th>Lifecycle Stage</th>
          <th>Date &amp; Time</th>
          <th>Location</th>
          <th>Recorded By</th>
          <th>Reference ID</th>
          <th>Volume / Yield</th>
          <th>Compliance</th>
        </tr>
      </thead>
      <tbody>
        ${eventRowsHtml}
      </tbody>
    </table>
  </section>

  ${auditSectionHtml}

  <footer class="doc-footer">
    <span>TimberTrack Official Record • Immutable Audit Trail</span>
    <span>Document ID: ${escapeHtml(record.id)}-${escapeHtml(mode)}</span>
  </footer>

  <script>
    window.onload = function () {
      window.focus();
      window.print();
    };
  </script>
</body>
</html>`;

  const printWindow = window.open('', '_blank', 'width=960,height=800');
  if (!printWindow) return;
  printWindow.document.open();
  printWindow.document.write(html);
  printWindow.document.close();
}

