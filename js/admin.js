let allEmployees = [];
let deleteTargetId = null;

function todayStr() {
  const d = new Date();
  return d.getFullYear() + "-" + String(d.getMonth()+1).padStart(2,'0') + "-" + String(d.getDate()).padStart(2,'0');
}
function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str || "";
  return div.innerHTML;
}
function minutesFromHHMM(t) {
  if (!t) return null;
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
}
function hoursBetween(inT, outT) {
  const a = minutesFromHHMM(inT), b = minutesFromHHMM(outT);
  if (a === null || b === null) return 0;
  let diff = b - a;
  if (diff < 0) diff += 24 * 60; // overnight
  return diff / 60;
}

// ---- AUTH ----
auth.onAuthStateChanged(user => {
  if (user) {
    document.getElementById('loginScreen').classList.add('hidden');
    document.getElementById('dashboard').classList.remove('hidden');
    loadEmployees().then(() => {
      loadTodayWidget();
      if (window.initReportsTab) window.initReportsTab();
      if (window.initPayrollTab) window.initPayrollTab();
    });
  } else {
    document.getElementById('dashboard').classList.add('hidden');
    document.getElementById('loginScreen').classList.remove('hidden');
  }
});

document.getElementById('loginBtn').addEventListener('click', () => {
  const email = document.getElementById('loginEmail').value.trim();
  const password = document.getElementById('loginPassword').value;
  const errEl = document.getElementById('loginError');
  errEl.textContent = "";
  if (!email || !password) { errEl.textContent = "Enter email and password."; return; }
  auth.signInWithEmailAndPassword(email, password).catch(err => { errEl.textContent = err.message; });
});
document.getElementById('signOutBtn').addEventListener('click', () => auth.signOut());

// ---- TABS ----
document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    document.querySelectorAll('.tab-panel').forEach(p => p.classList.add('hidden'));
    document.getElementById('tab-' + btn.dataset.tab).classList.remove('hidden');
  });
});

// ---- EMPLOYEE LIST ----
function loadEmployees() {
  return db.collection('employees').where('active', '==', true).orderBy('name').get().then(snap => {
    allEmployees = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    renderEmployees(allEmployees);
    if (window.populateReportEmployeeSelect) window.populateReportEmployeeSelect(allEmployees);
    if (window.populatePayrollEmployeeSelect) window.populatePayrollEmployeeSelect(allEmployees);
  });
}

function renderEmployees(list) {
  const container = document.getElementById('employeeList');
  container.innerHTML = "";
  if (!list.length) { container.innerHTML = `<p>${t("no_employees_yet")}</p>`; return; }
  list.forEach(emp => {
    const card = document.createElement('div');
    card.className = 'emp-card';
    card.innerHTML = `
      <div class="emp-info">
        <b>${escapeHtml(emp.name)}</b>
        <span class="meta">${escapeHtml(emp.designation || '')} ${emp.hourlyRate ? '· €' + emp.hourlyRate + '/hr' : ''} ${emp.shiftStart ? '· shift ' + emp.shiftStart : ''}</span>
      </div>
      <div class="emp-actions">
        <button data-edit="${emp.id}">${t("edit")}</button>
        <button data-del="${emp.id}" class="danger-txt">${t("delete")}</button>
      </div>
    `;
    container.appendChild(card);
  });
  container.querySelectorAll('[data-edit]').forEach(btn => btn.addEventListener('click', () => openEditModal(btn.dataset.edit)));
  container.querySelectorAll('[data-del]').forEach(btn => btn.addEventListener('click', () => openDeleteModal(btn.dataset.del)));
}

document.getElementById('searchEmployee').addEventListener('input', (e) => {
  const q = e.target.value.toLowerCase();
  renderEmployees(allEmployees.filter(emp => emp.name.toLowerCase().includes(q)));
});

// ---- ADD / EDIT MODAL ----
const empModal = document.getElementById('empModal');

document.getElementById('addEmployeeBtn').addEventListener('click', () => {
  document.getElementById('empModalTitle').textContent = t("add_employee");
  clearEmpForm();
  empModal.classList.remove('hidden');
});
document.getElementById('cancelEmpBtn').addEventListener('click', () => empModal.classList.add('hidden'));

function clearEmpForm() {
  ['empId','empName','empPin','empMobile','empAddress','empDesignation','empShiftStart','empDutyHours','empRate','empOtRate'].forEach(id => document.getElementById(id).value = "");
  document.getElementById('empError').textContent = "";
}

function openEditModal(id) {
  const emp = allEmployees.find(e => e.id === id);
  if (!emp) return;
  document.getElementById('empModalTitle').textContent = t("edit") + " " + t("employee");
  document.getElementById('empId').value = emp.id;
  document.getElementById('empName').value = emp.name || "";
  document.getElementById('empPin').value = emp.pin || "";
  document.getElementById('empMobile').value = emp.mobile || "";
  document.getElementById('empAddress').value = emp.address || "";
  document.getElementById('empDesignation').value = emp.designation || "";
  document.getElementById('empShiftStart').value = emp.shiftStart || "";
  document.getElementById('empDutyHours').value = emp.dutyHours || "";
  document.getElementById('empRate').value = emp.hourlyRate || "";
  document.getElementById('empOtRate').value = emp.otRate || "";
  document.getElementById('empError').textContent = "";
  empModal.classList.remove('hidden');
}

document.getElementById('saveEmpBtn').addEventListener('click', () => {
  const id = document.getElementById('empId').value;
  const name = document.getElementById('empName').value.trim();
  const pinVal = document.getElementById('empPin').value.trim();
  const errEl = document.getElementById('empError');
  if (!name) { errEl.textContent = t("name_required"); return; }
  if (!pinVal || pinVal.length < 4) { errEl.textContent = t("pin_min_length"); return; }

  const data = {
    name: name,
    pin: pinVal,
    mobile: document.getElementById('empMobile').value.trim(),
    address: document.getElementById('empAddress').value.trim(),
    designation: document.getElementById('empDesignation').value.trim(),
    shiftStart: document.getElementById('empShiftStart').value || null,
    dutyHours: Number(document.getElementById('empDutyHours').value) || null,
    hourlyRate: Number(document.getElementById('empRate').value) || null,
    otRate: Number(document.getElementById('empOtRate').value) || null,
    active: true
  };
  if (!id) data.joinDate = todayStr();

  db.collection('employees').where('pin', '==', pinVal).where('active', '==', true).get().then(snap => {
    const conflict = snap.docs.find(d => d.id !== id);
    if (conflict) { errEl.textContent = t("pin_conflict"); return; }
    const ref = id ? db.collection('employees').doc(id) : db.collection('employees').doc();
    ref.set(data, { merge: true }).then(() => {
      empModal.classList.add('hidden');
      loadEmployees().then(loadTodayWidget);
    });
  });
});

// ---- DELETE (soft delete) ----
const deleteModal = document.getElementById('deleteModal');
function openDeleteModal(id) {
  deleteTargetId = id;
  const emp = allEmployees.find(e => e.id === id);
  document.getElementById('deleteEmpName').textContent = emp ? emp.name : "";
  document.getElementById('deleteConfirmPassword').value = "";
  document.getElementById('deleteError').textContent = "";
  deleteModal.classList.remove('hidden');
}
document.getElementById('cancelDeleteBtn').addEventListener('click', () => deleteModal.classList.add('hidden'));
document.getElementById('confirmDeleteBtn').addEventListener('click', () => {
  const password = document.getElementById('deleteConfirmPassword').value;
  const errEl = document.getElementById('deleteError');
  const user = auth.currentUser;
  if (!password) { errEl.textContent = t("enter_password"); return; }
  const cred = firebase.auth.EmailAuthProvider.credential(user.email, password);
  user.reauthenticateWithCredential(cred).then(() => {
    return db.collection('employees').doc(deleteTargetId).set({ active: false, leftDate: todayStr() }, { merge: true });
  }).then(() => {
    deleteModal.classList.add('hidden');
    loadEmployees().then(loadTodayWidget);
  }).catch(() => { errEl.textContent = t("incorrect_password"); });
});

// ---- TODAY WIDGET + LOG ----
function loadTodayWidget() {
  const date = todayStr();
  db.collection('attendance').where('date', '==', date).get().then(snap => {
    let present = 0, absent = 0, late = 0;
    const seen = new Set();
    const rows = [];
    snap.forEach(doc => {
      const data = doc.data();
      const emp = allEmployees.find(e => e.id === data.employeeId);
      const name = emp ? emp.name : t('former_employee');
      seen.add(data.employeeId);
      if (data.leave) {
        absent++;
        rows.push({ name, inT: '-', outT: '-', status: t('leave_prefix') + data.leave.type, badge: 'muted' });
        return;
      }
      const entries = data.entries || [];
      if (entries.length) {
        present++;
        const first = entries[0];
        const last = entries[entries.length - 1];
        let status = t('status_present'), badge = 'ok';
        if (emp && emp.shiftStart && first.in && minutesFromHHMM(first.in) > minutesFromHHMM(emp.shiftStart)) {
          status = t('status_late'); badge = 'warn'; late++;
        }
        if (!last.out) { status += t('status_still_in'); }
        rows.push({ name, empId: data.employeeId, inT: first.in || '-', outT: last.out || '-', status, badge });
      }
    });
    allEmployees.forEach(emp => {
      if (!seen.has(emp.id)) {
        rows.push({ name: emp.name, empId: emp.id, inT: '-', outT: '-', status: t('status_absent'), badge: 'danger' });
      }
    });
    const notSeen = allEmployees.length - seen.size;
    document.getElementById('presentCount').textContent = present;
    document.getElementById('lateCount').textContent = late;
    document.getElementById('absentCount').textContent = absent + Math.max(notSeen, 0);

    const tbody = document.querySelector('#todayLogTable tbody');
    tbody.innerHTML = rows.map(r => `
      <tr style="cursor:pointer" data-edit-att="${r.empId}"><td>${escapeHtml(r.name)}</td><td>${r.inT}</td><td>${r.outT}</td>
      <td><span class="badge ${r.badge}">${escapeHtml(r.status)}</span></td></tr>
    `).join('') || `<tr><td colspan="4">${t('no_activity_today')}</td></tr>`;
    tbody.querySelectorAll('[data-edit-att]').forEach(tr => {
      tr.addEventListener('click', () => openAttendanceEditor(tr.dataset.editAtt, todayStr()));
    });
  });
}

// ---- EDIT ATTENDANCE (admin manual correction, with history) ----
const attModal = document.getElementById('attModal');

function openAttendanceEditor(employeeId, dateStr) {
  document.getElementById('attEmpId').value = employeeId;
  document.getElementById('attDateInput').value = dateStr || todayStr();
  document.getElementById('attEditReason').value = "";
  document.getElementById('attError').textContent = "";
  loadAttendanceIntoEditor(employeeId, dateStr || todayStr());
  attModal.classList.remove('hidden');
}
window.openAttendanceEditor = openAttendanceEditor;

function loadAttendanceIntoEditor(employeeId, dateStr) {
  document.getElementById('attDate').value = dateStr;
  db.collection('attendance').doc(employeeId + "_" + dateStr).get().then(doc => {
    const data = doc.exists ? doc.data() : { entries: [] };
    renderEntryRows(data.entries || []);
    const log = (data.editHistory || []).map(h => `${h.at} — ${escapeHtml(h.by)}: ${escapeHtml(h.reason)}`).join('<br>');
    document.getElementById('attEditLog').innerHTML = log ? '<b>' + t('edit_history_label') + '</b><br>' + log : '';
  });
}

function renderEntryRows(entries) {
  const wrap = document.getElementById('attEntries');
  wrap.innerHTML = "";
  if (!entries.length) entries = [{ in: '', out: '' }];
  entries.forEach((e, i) => addEntryRow(e.in, e.out, i));
}

function addEntryRow(inVal, outVal, i) {
  const wrap = document.getElementById('attEntries');
  const row = document.createElement('div');
  row.style.display = 'flex';
  row.style.gap = '8px';
  row.className = 'att-entry-row';
  row.innerHTML = `
    <input type="time" class="att-in" value="${inVal || ''}" placeholder="In">
    <input type="time" class="att-out" value="${outVal || ''}" placeholder="Out">
    <button class="link-btn remove-row" type="button">✕</button>
  `;
  row.querySelector('.remove-row').addEventListener('click', () => row.remove());
  wrap.appendChild(row);
}

document.getElementById('addEntryRowBtn').addEventListener('click', () => addEntryRow('', ''));
document.getElementById('attDateInput').addEventListener('change', (e) => {
  loadAttendanceIntoEditor(document.getElementById('attEmpId').value, e.target.value);
});
document.getElementById('cancelAttBtn').addEventListener('click', () => attModal.classList.add('hidden'));

document.getElementById('saveAttBtn').addEventListener('click', () => {
  const employeeId = document.getElementById('attEmpId').value;
  const dateStr = document.getElementById('attDateInput').value;
  const reason = document.getElementById('attEditReason').value.trim();
  const errEl = document.getElementById('attError');
  if (!reason) { errEl.textContent = t("reason_required"); return; }

  const rows = document.querySelectorAll('.att-entry-row');
  const entries = [];
  rows.forEach(r => {
    const inV = r.querySelector('.att-in').value;
    const outV = r.querySelector('.att-out').value;
    if (inV || outV) entries.push({ in: inV || null, out: outV || null });
  });

  const ref = db.collection('attendance').doc(employeeId + "_" + dateStr);
  ref.get().then(doc => {
    const existing = doc.exists ? doc.data() : {};
    const history = existing.editHistory || [];
    history.push({
      at: new Date().toLocaleString(),
      by: auth.currentUser.email,
      reason: reason
    });
    ref.set({
      employeeId: employeeId,
      date: dateStr,
      entries: entries,
      editHistory: history,
      leave: firebase.firestore.FieldValue.delete()
    }, { merge: true }).then(() => {
      attModal.classList.add('hidden');
      loadTodayWidget();
      if (window.refreshReportIfVisible) window.refreshReportIfVisible();
    });
  });
});
