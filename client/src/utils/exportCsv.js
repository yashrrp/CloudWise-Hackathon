function csvCell(value) {
  if (value === null || value === undefined) return '';
  const text = String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function downloadTextFile(filename, text, mime = 'text/csv;charset=utf-8') {
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** CSV of an unsaved estimate (saved scenarios use the backend export endpoint). */
export function estimateToCsv(estimate) {
  const rows = [];
  const workload = estimate.workload;
  rows.push(['CloudWise estimate - ABES Cloud (fictional) rate card - all costs simulated']);
  rows.push([
    'Workload',
    `Users: ${workload.users}`,
    `Template: ${workload.template}`,
    `Peak req/s: ${Math.max(...workload.traffic)}`,
    `Storage GB: ${workload.storageGB}`,
    `Data out GB: ${workload.dataOutGB}`,
    `OS-level control: ${workload.needsOsControl ? 'Yes' : 'No'}`,
    `Data on campus: ${workload.dataOnCampus ? 'Yes' : 'No'}`,
  ]);
  rows.push([]);
  rows.push(['Option', 'Suitable', 'Compute/month (INR)', 'Storage/month (INR)', 'Transfer/month (INR)', 'Total/month (INR)', 'Daily cost (INR)']);
  estimate.options.forEach((option) => {
    rows.push([
      option.name,
      option.suitable ? 'Yes' : 'No',
      option.computeMonthly,
      option.storageMonthly,
      option.transferMonthly,
      option.totalMonthly,
      option.dailyCost,
    ]);
  });
  rows.push([]);
  rows.push(['Cheapest suitable option', estimate.summary.cheapestSuitable ? estimate.summary.cheapestSuitable.name : 'None', estimate.summary.cheapestSuitable ? estimate.summary.cheapestSuitable.totalMonthly : '']);
  rows.push(['Cheapest overall option', estimate.summary.cheapestOverall.name, estimate.summary.cheapestOverall.totalMonthly]);
  rows.push([]);
  rows.push(['Bonus: mixed plan (reserved + on-demand)', estimate.bonus.mixedPlan.totalMonthly, 'Saving vs pure on-demand', estimate.bonus.mixedPlan.savingVsOnDemandMonthly]);
  rows.push(['Bonus: on-premise break-even month', estimate.bonus.breakEven.breakEvenMonth === null ? 'Never' : estimate.bonus.breakEven.breakEvenMonth, estimate.bonus.breakEven.note]);
  rows.push([]);
  rows.push(['Assumptions']);
  estimate.assumptions.forEach((line) => rows.push([line]));
  return '\uFEFF' + rows.map((row) => row.map(csvCell).join(',')).join('\r\n') + '\r\n';
}
