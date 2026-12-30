'use strict';

/**
 * PDF export for a saved scenario (bonus feature: "Export a scenario report as a PDF").
 * Built on the server with PDFKit so the shareable scenario URL and the PDF
 * always show the same numbers.
 */

const fs = require('node:fs');
const path = require('node:path');
const PDFDocument = require('pdfkit');

const FONTS_DIR = path.join(__dirname, '..', 'assets', 'fonts');
const REGULAR_PATH = path.join(FONTS_DIR, 'NotoSans-Regular.ttf');
const BOLD_PATH = path.join(FONTS_DIR, 'NotoSans-Bold.ttf');
const HAS_NOTO = fs.existsSync(REGULAR_PATH) && fs.existsSync(BOLD_PATH);

const COLORS = {
  ink: '#0F172A',
  body: '#334155',
  muted: '#64748B',
  line: '#E2E8F0',
  accent: '#1D4ED8',
  navy: '#0B1B36',
  highlight: '#EFF6FF',
  good: '#047857',
  bad: '#B91C1C',
};

const numberFmt = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2, minimumFractionDigits: 0 });
const dateFmt = new Intl.DateTimeFormat('en-IN', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'UTC',
});

function amount(value) {
  const currency = HAS_NOTO ? '\u20B9' : 'Rs ';
  return currency + numberFmt.format(Number(value) || 0);
}

function createDocument() {
  const doc = new PDFDocument({
    size: 'A4',
    margins: { top: 42, bottom: 46, left: 42, right: 42 },
    bufferPages: true,
    info: { Title: 'CloudWise Scenario Report', Author: 'CloudWise (Problem 2)' },
  });
  if (HAS_NOTO) {
    doc.registerFont('cwRegular', REGULAR_PATH);
    doc.registerFont('cwBold', BOLD_PATH);
  } else {
    doc.registerFont('cwRegular', 'Helvetica');
    doc.registerFont('cwBold', 'Helvetica-Bold');
  }
  return doc;
}

/**
 * Render the scenario PDF into a writable stream (for example the HTTP response).
 * Resolves when the document has been fully written.
 */
function streamScenarioPdf(scenario, stream) {
  return new Promise((resolve, reject) => {
    const doc = createDocument();
    doc.on('error', reject);
    stream.on('finish', resolve);
    stream.on('error', reject);
    doc.pipe(stream);

    try {
      renderReport(doc, scenario);
      renderFooters(doc);
      doc.end();
    } catch (error) {
      reject(error);
    }
  });
}

function renderReport(doc, scenario) {
  const FONT_REG = 'cwRegular';
  const FONT_BOLD = 'cwBold';
  const margin = doc.page.margins.left;
  const contentWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;
  const bottomLimit = () => doc.page.height - doc.page.margins.bottom - 16;

  const estimate = scenario.estimate || {};
  const workload = scenario.workload || {};
  const sim = scenario.simulation;
  const summary = estimate.summary || {};

  // ---------- helpers (closures on doc) --------------------------------
  function ensureSpace(height) {
    if (doc.y + height > bottomLimit()) doc.addPage();
  }

  function sectionTitle(text) {
    ensureSpace(40);
    doc.moveDown(0.7);
    doc.font(FONT_BOLD).fontSize(12).fillColor(COLORS.ink).text(text, margin, doc.y, { width: contentWidth });
    doc.moveDown(0.15);
    doc.moveTo(margin, doc.y).lineTo(margin + contentWidth, doc.y).lineWidth(0.8).strokeColor('#CBD5E1').stroke();
    doc.moveDown(0.45);
  }

  function paragraph(text, options = {}) {
    const size = options.size || 8.8;
    doc.font(options.bold ? FONT_BOLD : FONT_REG).fontSize(size);
    const width = options.width || contentWidth;
    const height = doc.heightOfString(String(text), { width, lineGap: 1.5 });
    if (!options.noWrap) ensureSpace(height + 4);
    doc.fillColor(options.color || COLORS.body).text(String(text), margin, doc.y, { width, lineGap: 1.5 });
    doc.moveDown(options.after === undefined ? 0.3 : options.after);
    doc.x = margin;
  }

  function drawStats(items, cols = 4) {
    const gap = 7;
    const boxW = (contentWidth - gap * (cols - 1)) / cols;
    const boxH = 38;
    for (let i = 0; i < items.length; i += cols) {
      const row = items.slice(i, i + cols);
      ensureSpace(boxH + gap);
      const y = doc.y;
      row.forEach((item, index) => {
        const x = margin + index * (boxW + gap);
        doc.roundedRect(x, y, boxW, boxH, 4).fillAndStroke('#F8FAFC', COLORS.line);
        doc.font(FONT_REG).fontSize(6.8).fillColor(COLORS.muted).text(item.label, x + 7, y + 6, {
          width: boxW - 14,
          lineBreak: false,
          ellipsis: true,
        });
        doc.font(FONT_BOLD).fontSize(9.6).fillColor(COLORS.ink).text(String(item.value), x + 7, y + 19, {
          width: boxW - 14,
          lineBreak: false,
          ellipsis: true,
        });
      });
      doc.x = margin;
      doc.y = y + boxH + gap;
    }
    doc.moveDown(0.3);
  }

  function drawTable(columns, rows, options = {}) {
    const padding = 4;
    const fontSize = options.fontSize || 7.8;
    const totalFlex = columns.reduce((acc, column) => acc + column.flex, 0);
    const widths = columns.map((column) => (column.flex / totalFlex) * contentWidth);
    const offsets = [];
    let running = margin;
    widths.forEach((width) => {
      offsets.push(running);
      running += width;
    });

    const measureRow = (cells, bold) => {
      doc.font(bold ? FONT_BOLD : FONT_REG).fontSize(fontSize);
      let height = 0;
      cells.forEach((cell, index) => {
        const textHeight = doc.heightOfString(String(cell === undefined || cell === null ? '' : cell), {
          width: widths[index] - padding * 2,
          lineGap: 1,
        });
        if (textHeight > height) height = textHeight;
      });
      return height + padding * 2;
    };

    const drawRow = (cells, y, height, style) => {
      if (style.background) {
        doc.rect(margin, y, contentWidth, height).fill(style.background);
      }
      cells.forEach((cell, index) => {
        doc
          .font(style.bold ? FONT_BOLD : FONT_REG)
          .fontSize(fontSize)
          .fillColor(style.color || COLORS.ink)
          .text(String(cell === undefined || cell === null ? '' : cell), offsets[index] + padding, y + padding, {
            width: widths[index] - padding * 2,
            align: columns[index].align || 'left',
            lineGap: 1,
          });
      });
      doc.moveTo(margin, y + height).lineTo(margin + contentWidth, y + height).lineWidth(0.5).strokeColor(COLORS.line).stroke();
      return y + height;
    };

    const headerCells = columns.map((column) => column.header);
    const headerHeight = measureRow(headerCells, true);
    if (doc.y + headerHeight + 26 > bottomLimit()) doc.addPage();
    let y = doc.y;
    y = drawRow(headerCells, y, headerHeight, { bold: true, color: '#FFFFFF', background: COLORS.navy });

    rows.forEach((row, rowIndex) => {
      const cells = columns.map((column) => (typeof column.value === 'function' ? column.value(row) : row[column.key]));
      const height = measureRow(cells, false);
      if (y + height > bottomLimit()) {
        doc.addPage();
        y = doc.y;
        y = drawRow(headerCells, y, headerHeight, { bold: true, color: '#FFFFFF', background: COLORS.navy });
      }
      let background;
      if (row.__highlight) background = COLORS.highlight;
      else if (rowIndex % 2 === 1) background = '#F8FAFC';
      y = drawRow(cells, y, height, { background });
    });

    doc.x = margin;
    doc.y = y + 5;
  }

  // ---------- header band ------------------------------------------------
  doc.rect(0, 0, doc.page.width, 84).fill(COLORS.navy);
  doc.font(FONT_BOLD).fontSize(8.2).fillColor('#93C5FD').text('CLOUDWISE  \u00B7  PROBLEM 2  \u00B7  SCENARIO REPORT', margin, 22, { width: contentWidth });
  doc.font(FONT_BOLD).fontSize(18).fillColor('#FFFFFF').text(String(scenario.name || 'Saved scenario'), margin, 38, {
    width: contentWidth - 110,
    height: 26,
    ellipsis: true,
  });
  doc.font(FONT_REG).fontSize(7.6).fillColor('#CBD5E1').text('ABES Cloud rate card\nAll costs simulated', margin + contentWidth - 130, 28, {
    width: 130,
    align: 'right',
    lineGap: 1,
  });
  doc.x = margin;
  doc.y = 100;

  const savedAt = scenario.createdAt ? dateFmt.format(new Date(scenario.createdAt)) + ' UTC' : 'n/a';
  paragraph(`Saved: ${savedAt}    Scenario ID: ${scenario.id}`, { size: 8.2, color: COLORS.muted });
  paragraph(`Share URL path: /scenario/${scenario.id}    ABES Cloud rate card ${estimate.rateCardVersion || ''}`, {
    size: 8.2,
    color: COLORS.muted,
  });
  if (scenario.notes) {
    paragraph(`Notes: ${scenario.notes}`, { size: 8.8 });
  }

  // ---------- 1. workload ------------------------------------------------
  sectionTitle('1. Workload');
  const traffic = Array.isArray(workload.traffic) ? workload.traffic : [];
  const peakRps = traffic.length > 0 ? Math.max(...traffic) : 0;
  const avgRps = traffic.length > 0 ? traffic.reduce((acc, value) => acc + value, 0) / traffic.length : 0;
  drawStats(
    [
      { label: 'Users', value: numberFmt.format(workload.users || 0) },
      { label: 'Traffic template', value: workload.template || 'custom' },
      { label: 'Peak traffic', value: `${numberFmt.format(peakRps)} req/s` },
      { label: 'Average traffic', value: `${numberFmt.format(Math.round(avgRps * 10) / 10)} req/s` },
      { label: 'Storage', value: `${numberFmt.format(workload.storageGB || 0)} GB` },
      { label: 'Data transfer out', value: `${numberFmt.format(workload.dataOutGB || 0)} GB` },
      { label: 'OS-level control needed', value: workload.needsOsControl ? 'Yes' : 'No' },
      { label: 'Data must stay on campus', value: workload.dataOnCampus ? 'Yes' : 'No' },
    ],
    4
  );
  if (traffic.length === 24) {
    const curveText = traffic.map((value, hour) => `${String(hour).padStart(2, '0')}:00=${numberFmt.format(value)}`).join('   ');
    paragraph(`Traffic curve (req/s, 00:00-23:00): ${curveText}`, { size: 7.4, color: COLORS.muted });
  }

  // ---------- 2. monthly cost comparison ---------------------------------
  sectionTitle('2. Monthly cost comparison (30-day month, 720 hours)');
  const optionRows = (estimate.options || []).map((option) => ({
    name: option.name,
    detail: option.detail,
    suitable: option.suitable ? 'Yes' : 'No',
    compute: amount(option.computeMonthly),
    storage: amount(option.storageMonthly),
    transfer: amount(option.transferMonthly),
    total: amount(option.totalMonthly),
    daily: amount(option.dailyCost),
    __highlight: summary.cheapestSuitable && option.id === summary.cheapestSuitable.id,
  }));
  drawTable(
    [
      { header: 'Option', flex: 2.35, value: (row) => `${row.name}\n${row.detail}` },
      { header: 'Suitable', flex: 0.65, key: 'suitable', align: 'center' },
      { header: 'Compute/month', flex: 0.98, key: 'compute', align: 'right' },
      { header: 'Storage/month', flex: 0.85, key: 'storage', align: 'right' },
      { header: 'Transfer/month', flex: 0.85, key: 'transfer', align: 'right' },
      { header: 'Total/month', flex: 0.98, key: 'total', align: 'right' },
      { header: 'Daily', flex: 0.82, key: 'daily', align: 'right' },
    ],
    optionRows
  );

  if (summary.cheapestSuitable) {
    paragraph(
      `Cheapest suitable option: ${summary.cheapestSuitable.name} - ${amount(summary.cheapestSuitable.totalMonthly)} per month (${amount(summary.cheapestSuitable.dailyCost)} per day).`,
      { bold: true, size: 9.2, color: COLORS.ink }
    );
  } else {
    paragraph('Cheapest suitable option: none of the listed options meets every requirement.', { bold: true, size: 9.2 });
  }
  if (summary.cheapestOverall) {
    const same = summary.cheapestSuitable && summary.cheapestOverall.id === summary.cheapestSuitable.id;
    paragraph(
      `Cheapest overall: ${summary.cheapestOverall.name} - ${amount(summary.cheapestOverall.totalMonthly)} per month.` +
        (same ? '' : ' It is not suitable because of the stated requirements.'),
      { size: 8.4 }
    );
  }
  if (estimate.requirements && estimate.requirements.applied && estimate.requirements.applied.length > 0) {
    paragraph(`Requirements applied: ${estimate.requirements.applied.join(' ')}`, { size: 8.1, color: COLORS.muted });
  }
  if (estimate.recommendation) {
    const rec = estimate.recommendation;
    paragraph(
      `Recommended models from workload: ${rec.serviceModel.recommendedName} (${rec.serviceModel.recommended}) and ${rec.deploymentModel.recommendedName}.`,
      { bold: true, size: 8.4, color: COLORS.ink }
    );
    const topReasons = [...(rec.serviceModel.reasons || []).slice(0, 1), ...(rec.deploymentModel.reasons || []).slice(0, 1)];
    if (topReasons.length > 0) {
      paragraph(`Recommendation rationale: ${topReasons.join(' ')}`, { size: 7.9, color: COLORS.muted });
    }
  }

  // ---------- 3. calculation basis ---------------------------------------
  sectionTitle('3. Calculation basis');
  const byId = {};
  (estimate.options || []).forEach((option) => {
    byId[option.id] = option;
  });
  const basisRows = [];
  if (byId['iaas-ondemand']) {
    const b = byId['iaas-ondemand'].breakdown;
    basisRows.push({
      option: 'On-demand IaaS',
      basis: `${b.vmSize}: peak ${b.peakInstances} instance(s), ${b.monthlyInstanceHours} instance-hours x ${amount(b.hourlyRate)} = ${amount(byId['iaas-ondemand'].computeMonthly)} compute.`,
    });
  }
  if (byId['iaas-reserved']) {
    const b = byId['iaas-reserved'].breakdown;
    basisRows.push({
      option: 'Reserved IaaS',
      basis: `${b.reservedInstances} x ${b.vmSize} reserved: ${b.reservedInstances} x 720 h x ${amount(b.effectiveHourlyRate)} (40% off) = ${amount(byId['iaas-reserved'].computeMonthly)} compute.`,
    });
  }
  if (byId.paas) {
    const b = byId.paas.breakdown;
    basisRows.push({
      option: 'PaaS',
      basis: `Peak ${b.peakInstances} instance(s), ${b.monthlyInstanceHours} instance-hours x ${amount(b.hourlyRate)} = ${amount(byId.paas.computeMonthly)} compute.`,
    });
  }
  if (byId.saas) {
    const b = byId.saas.breakdown;
    basisRows.push({
      option: 'SaaS',
      basis: `${numberFmt.format(b.users)} users x ${amount(b.perUserPerMonth)} = ${amount(byId.saas.computeMonthly)} per month (unlimited capacity).`,
    });
  }
  if (byId['on-premise']) {
    const b = byId['on-premise'].breakdown;
    basisRows.push({
      option: 'On-premise',
      basis: `${b.serversNeeded} server(s) for the peak: ${amount(b.totalOneTimeCost)} one-time over 36 months (${amount(b.amortisedHardwareMonthlyPerServer)}/month per server) + ${amount(b.upkeepMonthlyPerServer)}/month upkeep per server = ${amount(byId['on-premise'].totalMonthly)}. Storage and transfer stay local.`,
    });
  }
  if (basisRows.length > 0) {
    drawTable(
      [
        { header: 'Option', flex: 0.95, key: 'option' },
        { header: 'Basis', flex: 4.05, key: 'basis' },
      ],
      basisRows
    );
  }
  paragraph(
    'Storage: Rs 2 per GB-month. Data transfer out: Rs 5 per GB. Instances needed = ceiling(requests per second / (instance capacity x 0.70)), never below 1. Storage and transfer are charged on every ABES Cloud option and not on on-premise.',
    { size: 7.8, color: COLORS.muted }
  );

  // ---------- 4. bonus analysis ------------------------------------------
  if (estimate.bonus) {
    sectionTitle('4. Bonus analysis');
    const mixed = estimate.bonus.mixedPlan;
    if (mixed) {
      paragraph(
        `Mixed plan (reserved + on-demand): reserve ${mixed.reservedInstances} x ${mixed.vmSize} (${amount(mixed.reservedMonthly)}/month) and keep ${mixed.onDemandExtraAtPeak} instance(s) of the peak on-demand (${amount(mixed.onDemandMonthly)}/month). Total ${amount(mixed.totalMonthly)}/month (${amount(mixed.dailyCost)}/day), which saves ${amount(mixed.savingVsOnDemandMonthly)} (${numberFmt.format(mixed.savingVsOnDemandPct)}%) against pure on-demand IaaS.${mixed.suitable ? '' : ' Not suitable: it uses public cloud IaaS.'}`,
        { size: 8.5 }
      );
    }
    const be = estimate.bonus.breakEven;
    if (be) {
      paragraph(
        `On-premise break-even against ${be.cloudOptionName} (${amount(be.cloudMonthly)}/month): ${be.note} On-premise needs ${be.onPremiseServers} server(s): ${amount(be.onPremiseOneTimeTotal)} one-time and ${amount(be.onPremiseUpkeepMonthly)}/month upkeep.`,
        { size: 8.5 }
      );
    }
  }

  // ---------- 5. simulation ----------------------------------------------
  if (sim) {
    const s = sim.summary || {};
    sectionTitle('5. 24-hour auto-scaling simulation (simulated data)');
    drawStats(
      [
        { label: 'Instance type', value: sim.instanceType.shortLabel },
        { label: 'Initial / min / max', value: `${s.initialInstances} / ${s.minInstances} / ${s.maxInstances}` },
        { label: 'Fixed for peak (instances)', value: s.fixedProvisioningInstances },
        { label: 'SLA breach hours', value: s.slaBreachCount },
        { label: 'Total simulated cost (24 h)', value: amount(s.totalSimulatedCost) },
        { label: 'Fixed-plan cost (24 h)', value: amount(s.fixedCostDaily) },
        { label: 'Money saved by scaling', value: `${amount(s.moneySavedDaily)} (${numberFmt.format(s.moneySavedPct)}%)` },
        { label: 'Over-provisioning waste (fixed plan)', value: `${numberFmt.format(s.overProvisioningWastePct)}%` },
        { label: 'Scale-out events', value: s.scaleOutEventCount },
        { label: 'Scale-in events', value: s.scaleInEventCount },
        { label: 'Peak traffic', value: `${numberFmt.format(s.peakRps)} req/s at ${s.peakHourLabel}` },
        { label: 'Instance-hours (auto / fixed)', value: `${numberFmt.format(s.autoInstanceHours)} / ${s.fixedInstanceHours}` },
      ],
      4
    );
    paragraph(
      `Policy: target utilisation ${Math.round((s.targetUtilisation || 0.7) * 100)}% (official), scale-up delay ${s.scaleUpDelayHours} hour(s) (official), scale-out step ${sim.policy.effectiveScaleOutStepPerHour || 'unlimited'}, scale-in step ${sim.policy.effectiveScaleInStepPerHour || 'unlimited'}, cooldown ${sim.policy.cooldownHours} h.`,
      { size: 7.8, color: COLORS.muted }
    );

    const timelineRows = (sim.timeline || []).map((entry) => ({
      label: entry.label,
      rps: numberFmt.format(entry.requestsPerSecond),
      needed: entry.neededInstances,
      running: entry.runningInstances,
      fixed: entry.fixedInstances,
      cpu: `${numberFmt.format(entry.cpuUtilisationPct)}%`,
      cost: amount(entry.cost),
      sla: entry.slaBreach ? (entry.breachCause === 'max-instances-cap' ? 'Breach (max cap)' : 'Breach (delay)') : 'OK',
    }));
    drawTable(
      [
        { header: 'Hour', flex: 0.7, key: 'label' },
        { header: 'Req/s', flex: 0.75, key: 'rps', align: 'right' },
        { header: 'Needed', flex: 0.7, key: 'needed', align: 'right' },
        { header: 'Running', flex: 0.75, key: 'running', align: 'right' },
        { header: 'Fixed', flex: 0.65, key: 'fixed', align: 'right' },
        { header: 'CPU %', flex: 0.75, key: 'cpu', align: 'right' },
        { header: 'Cost', flex: 0.95, key: 'cost', align: 'right' },
        { header: 'SLA status', flex: 1.15, key: 'sla' },
      ],
      timelineRows,
      { fontSize: 7.4 }
    );

    if (Array.isArray(sim.events) && sim.events.length > 0) {
      ensureSpace(30);
      paragraph('Scaling event log', { bold: true, size: 9.2, color: COLORS.ink });
      drawTable(
        [
          { header: 'Hour', flex: 0.6, key: 'hourLabel' },
          { header: 'Event', flex: 0.9, key: 'type' },
          { header: 'Instances', flex: 0.95, value: (event) => `${event.fromInstances} -> ${event.toInstances}` },
          { header: 'Serves from', flex: 1.0, key: 'effectiveHourLabel' },
          { header: 'Reason', flex: 3.1, key: 'reason' },
        ],
        sim.events,
        { fontSize: 7.4 }
      );
    } else {
      paragraph('Scaling event log: no scale-out or scale-in events happened in this run.', { size: 8.2 });
    }

    if (Array.isArray(sim.slaBreachHours) && sim.slaBreachHours.length > 0) {
      paragraph('SLA breach hours', { bold: true, size: 9.2, color: COLORS.ink });
      sim.slaBreachHours.forEach((entry) => {
        paragraph(
          `${entry.hourLabel}: ${entry.requestsPerSecond} req/s, ${entry.neededInstances} needed vs ${entry.runningInstances} running (${numberFmt.format(entry.cpuUtilisationPct)}% CPU). ${entry.explanation}`,
          { size: 7.9, color: COLORS.bad }
        );
      });
    } else {
      paragraph('SLA breach hours: none. No hour served traffic above the 70% target utilisation.', { size: 8.2, color: COLORS.good });
    }
  }

  // ---------- notes -------------------------------------------------------
  sectionTitle(sim ? '6. Notes and assumptions' : '5. Notes and assumptions');
  (estimate.assumptions || []).forEach((line) => {
    paragraph(`\u2022  ${line.replace(/Rs /g, HAS_NOTO ? '\u20B9' : 'Rs ')}`, { size: 7.6, color: COLORS.muted });
  });
  if (sim && Array.isArray(sim.notes)) {
    sim.notes.forEach((line) => {
      paragraph(`\u2022  ${line.replace(/Rs /g, HAS_NOTO ? '\u20B9' : 'Rs ')}`, { size: 7.6, color: COLORS.muted });
    });
  }
}

function renderFooters(doc) {
  const FONT_REG = 'cwRegular';
  const range = doc.bufferedPageRange();
  const margin = doc.page.margins.left;
  const contentWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;
  for (let i = 0; i < range.count; i += 1) {
    doc.switchToPage(range.start + i);
    const footerY = doc.page.height - 34;
    doc.moveTo(margin, footerY - 6).lineTo(margin + contentWidth, footerY - 6).lineWidth(0.5).strokeColor('#CBD5E1').stroke();
    doc.font(FONT_REG).fontSize(7).fillColor(COLORS.muted).text(
      'CloudWise  \u00B7  ABES Cloud (fictional) rate card  \u00B7  All costs are simulated',
      margin,
      footerY,
      { width: contentWidth - 70, lineBreak: false }
    );
    doc.text(`Page ${i + 1} of ${range.count}`, margin + contentWidth - 70, footerY, { width: 70, align: 'right', lineBreak: false });
  }
}

module.exports = { streamScenarioPdf, HAS_NOTO };
