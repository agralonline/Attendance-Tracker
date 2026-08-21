function initPayrollTab() {
  const now = new Date();
  document.getElementById('payMonth').value = now.getFullYear() + "-" + String(now.getMonth()+1).padStart(2,'0');
  document.getElementById('calcPayBtn').addEventListener('click', calculatePayroll);
  loadPayHistory();
}
window.initPayrollTab = initPayrollTab;

function populatePayrollEmployeeSelect(employees) {
  const sel = document.getElementById('payEmployee');
  sel.innerHTML = employees.map(e => `<option value="${e.id}">${escapeHtml(e.name)}</option>`).join('');
}
window.populatePayrollEmployeeSelect = populatePayrollEmployeeSelect;

function calculatePayroll() {
  const empId = document.getElementById('payEmployee').value;
  const month = document.getElementById('payMonth').value; // YYYY-MM
  if (!empId || !month) return;
  const emp = allEmployees.find(e => e.id === empId);
  if (!emp) return;

  const from = month + "-01";
  const [y, m] = month.split('-').map(Number);
  const lastDay = new Date(y, m, 0).getDate();
  const to = month + "-" + String(lastDay).padStart(2, '0');

  db.collection('attendance').where('employeeId', '==', empId).where('date', '>=', from).where('date', '<=', to).get().then(snap => {
    let totalHours = 0, leaveDays = 0, workDays = 0;
    const dutyHours = emp.dutyHours || 8;
    snap.forEach(doc => {
      const data = doc.data();
      if (data.leave) { leaveDays++; return; }
      (data.entries || []).forEach(e => {
        if (e.in && e.out) totalHours += hoursBetween(e.in, e.out);
      });
      if ((data.entries || []).length) workDays++;
    });

    const regularCap = workDays * dutyHours;
    const regularHours = Math.min(totalHours, regularCap);
    const otHours = Math.max(0, totalHours - regularCap);
    const rate = emp.hourlyRate || 0;
    const otRate = emp.otRate || rate * 1.5;

    const baseAmount = regularHours * rate;
    const otAmount = otHours * otRate;
    const totalAmount = baseAmount + otAmount;

    renderPayslip({
      empId, empName: emp.name, month, workDays, leaveDays,
      totalHours, regularHours, otHours, rate, otRate, baseAmount, otAmount, totalAmount
    });
  });
}

function renderPayslip(p) {
  const area = document.getElementById('payslipArea');
  area.innerHTML = `
    <div class="payslip-preview" id="payslipBox">
      <h3>${escapeHtml(p.empName)} — ${p.month}</h3>
      <div class="pr"><span>${t('work_days')}</span><span>${p.workDays}</span></div>
      <div class="pr"><span>${t('leave_days_label')}</span><span>${p.leaveDays}</span></div>
      <div class="pr"><span>${t('total_hours_label')}</span><span>${p.totalHours.toFixed(2)}</span></div>
      <div class="pr"><span>${t('regular_hours_label')} (€${p.rate}/hr)</span><span>${p.regularHours.toFixed(2)} = €${p.baseAmount.toFixed(2)}</span></div>
      <div class="pr"><span>${t('overtime_hours_label')} (€${p.otRate}/hr)</span><span>${p.otHours.toFixed(2)} = €${p.otAmount.toFixed(2)}</span></div>
      <div class="pr total"><span>${t('total_salary')}</span><span>€${p.totalAmount.toFixed(2)}</span></div>
    </div>
    <div style="display:flex;gap:10px;margin-top:14px;">
      <button id="savePayslipBtn" class="big-btn accent" style="width:auto;">${t('save_payslip')}</button>
      <button id="printPayslipBtn" class="big-btn outline" style="width:auto;">${t('print_pdf')}</button>
    </div>
    <p id="payslipMsg" class="msg"></p>
  `;
  document.getElementById('savePayslipBtn').addEventListener('click', () => savePayslip(p));
  document.getElementById('printPayslipBtn').addEventListener('click', () => printPayslip(p));
}

function savePayslip(p) {
  const id = p.empId + "_" + p.month;
  db.collection('payroll').doc(id).set({
    employeeId: p.empId,
    employeeName: p.empName,
    month: p.month,
    workDays: p.workDays,
    leaveDays: p.leaveDays,
    totalHours: p.totalHours,
    regularHours: p.regularHours,
    otHours: p.otHours,
    rate: p.rate,
    otRate: p.otRate,
    baseAmount: p.baseAmount,
    otAmount: p.otAmount,
    totalAmount: p.totalAmount,
    generatedBy: auth.currentUser.email,
    generatedAt: new Date().toLocaleString()
  }, { merge: true }).then(() => {
    document.getElementById('payslipMsg').textContent = t('saved_permanently');
    loadPayHistory();
  });
}

function printPayslip(p) {
  const printArea = document.getElementById('printArea');
  printArea.innerHTML = document.getElementById('payslipBox').outerHTML;
  printArea.style.display = 'block';
  window.print();
  setTimeout(() => { printArea.style.display = 'none'; }, 500);
}

function loadPayHistory() {
  db.collection('payroll').orderBy('month', 'desc').limit(50).get().then(snap => {
    const tbody = document.querySelector('#payHistoryTable tbody');
    tbody.innerHTML = snap.docs.map(doc => {
      const d = doc.data();
      return `<tr>
        <td>${escapeHtml(d.employeeName)}</td><td>${d.month}</td>
        <td>${d.totalHours.toFixed(1)}</td><td>${d.otHours.toFixed(1)}</td>
        <td>€${d.totalAmount.toFixed(2)}</td>
        <td><button class="link-btn" data-reprint="${doc.id}">${t('view')}</button></td>
      </tr>`;
    }).join('') || `<tr><td colspan="6">${t('no_payslips_saved')}</td></tr>`;

    tbody.querySelectorAll('[data-reprint]').forEach(btn => {
      btn.addEventListener('click', () => {
        db.collection('payroll').doc(btn.dataset.reprint).get().then(doc => {
          const d = doc.data();
          renderPayslip({
            empId: d.employeeId, empName: d.employeeName, month: d.month,
            workDays: d.workDays, leaveDays: d.leaveDays, totalHours: d.totalHours,
            regularHours: d.regularHours, otHours: d.otHours, rate: d.rate, otRate: d.otRate,
            baseAmount: d.baseAmount, otAmount: d.otAmount, totalAmount: d.totalAmount
          });
        });
      });
    });
  });
}
