let selectedEmployeeIds = [];
let currentRange = 'today';
let lastReportRows = [];

function pad(n) { return String(n).padStart(2, '0'); }
function fmtDate(d) { return d.getFullYear() + "-" + pad(d.getMonth()+1) + "-" + pad(d.getDate()); }

function computeRange(key) {
  const now = new Date();
  let from, to;
  if (key === 'today') {
    from = to = fmtDate(now);
  } else if (key === 'week') {
    const day = now.getDay() === 0 ? 7 : now.getDay();
    const monday = new Date(now); monday.setDate(now.getDate() - day + 1);
    from = fmtDate(monday); to = fmtDate(now);
  } else if (key === 'month') {
    from = fmtDate(new Date(now.getFullYear(), now.getMonth(), 1));
    to = fmtDate(now);
  } else if (key === 'year') {
    from = fmtDate(new Date(now.getFullYear(), 0, 1));
    to = fmtDate(now);
  }
  return { from, to };
}

function initReportsTab() {
  document.querySelectorAll('.chip').forEach(chip => {
    chip.addEventListener('click', () => {
      document.querySelectorAll('.chip').forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      currentRange = chip.dataset.range;
      const fields = document.getElementById('customRangeFields');
      if (currentRange === 'custom') {
        fields.style.display = 'flex';
      } else {
        const r = computeRange(currentRange);
        document.getElementById('repFrom').value = r.from;
        document.getElementById('repTo').value = r.to;
        runReport();
      }
    });
  });
  document.getElementById('runReportBtn').addEventListener('click', runReport);
  document.getElementById('exportCsvBtn').addEventListener('click', exportCsv);

  // default: today
  const r = computeRange('today');
  document.getElementById('repFrom').value = r.from;
  document.getElementById('repTo').value = r.to;
  document.querySelector('.chip[data-range="today"]').classList.add('active');
  runReport();
}
window.initReportsTab = initReportsTab;

function populateReportEmployeeSelect(employees) {
  const wrap = document.getElementById('empSelectList');
  wrap.innerHTML = "";
  employees.forEach(emp => {
    const label = document.createElement('label');
    label.innerHTML = `<input type="checkbox" value="${emp.id}"> ${escapeHtml(emp.name)}`;
    label.querySelector('input').addEventListener('change', () => {
      selectedEmployeeIds = Array.from(document.querySelectorAll('#empSelectList input:checked')).map(i => i.value);
    });
    wrap.appendChild(label);
  });
}
window.populateReportEmployeeSelect = populateReportEmployeeSelect;

function runReport() {
  const from = document.getElementById('repFrom').value;
  const to = document.getElementById('repTo').value;
  if (!from || !to) return;

  db.collection('attendance').where('date', '>=', from).where('date', '<=', to).get().then(snap => {
    let rows = [];
    snap.forEach(doc => {
      const data = doc.data();
      if (selectedEmployeeIds.length && !selectedEmployeeIds.includes(data.employeeId)) return;
      const emp = allEmployees.find(e => e.id === data.employeeId);
      const name = emp ? emp.name : t('former_employee');
      if (data.leave) {
        rows.push({ employeeId: data.employeeId, name, date: data.date, inT: '-', outT: '-', hours: 0, status: t('leave_prefix') + data.leave.type });
        return;
      }
      (data.entries || []).forEach(e => {
        const h = e.in && e.out ? hoursBetween(e.in, e.out) : 0;
        let status = t('status_present');
        if (emp && emp.shiftStart && e.in && minutesFromHHMM(e.in) > minutesFromHHMM(emp.shiftStart)) status = t('status_late');
        if (!e.out) status = t('status_no_checkout');
        rows.push({ employeeId: data.employeeId, name, date: data.date, inT: e.in || '-', outT: e.out || '-', hours: h, status });
      });
    });
    rows.sort((a,b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name));
    lastReportRows = rows;
    renderReportTable(rows);
    renderReportSummary(rows);
  });
}
window.refreshReportIfVisible = () => {
  if (!document.getElementById('tab-reports').classList.contains('hidden')) runReport();
};

function renderReportTable(rows) {
  const tbody = document.querySelector('#reportTable tbody');
  tbody.innerHTML = rows.map(r => {
    let badge = 'ok';
    if (r.status === t('status_late')) badge = 'warn';
    else if (r.status.startsWith(t('leave_prefix'))) badge = 'muted';
    else if (r.status === t('status_no_checkout')) badge = 'danger';
    return `<tr style="cursor:pointer" data-edit-att="${r.employeeId}" data-edit-date="${r.date}">
      <td>${escapeHtml(r.name)}</td><td>${r.date}</td><td>${r.inT}</td><td>${r.outT}</td>
      <td>${r.hours ? r.hours.toFixed(2) : '-'}</td>
      <td><span class="badge ${badge}">${escapeHtml(r.status)}</span></td>
    </tr>`;
  }).join('') || `<tr><td colspan="6">${t('no_records_range')}</td></tr>`;
  tbody.querySelectorAll('[data-edit-att]').forEach(tr => {
    tr.addEventListener('click', () => openAttendanceEditor(tr.dataset.editAtt, tr.dataset.editDate));
  });
}

function renderReportSummary(rows) {
  const byEmp = {};
  rows.forEach(r => {
    if (!byEmp[r.name]) byEmp[r.name] = { hours: 0, late: 0, days: new Set() };
    byEmp[r.name].hours += r.hours;
    if (r.status === t('status_late')) byEmp[r.name].late++;
    if (r.hours > 0) byEmp[r.name].days.add(r.date);
  });
  const wrap = document.getElementById('reportSummary');
  wrap.innerHTML = Object.keys(byEmp).map(name => `
    <div class="stat-card">
      <b>${byEmp[name].hours.toFixed(1)}h</b>
      <span>${escapeHtml(name)} · ${byEmp[name].days.size} days · ${byEmp[name].late} late</span>
    </div>
  `).join('');
}

function exportCsv() {
  if (!lastReportRows.length) return;
  let csv = "Employee,Date,In,Out,Hours,Status\n";
  lastReportRows.forEach(r => {
    csv += `"${r.name}",${r.date},${r.inT},${r.outT},${r.hours.toFixed(2)},${r.status}\n`;
  });
  const blob = new Blob([csv], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `attendance_${document.getElementById('repFrom').value}_to_${document.getElementById('repTo').value}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
