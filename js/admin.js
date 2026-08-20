let allEmployees = [];
let deleteTargetId = null;

// ---- AUTH ----
auth.onAuthStateChanged(user => {
  if (user) {
    document.getElementById('loginScreen').classList.add('hidden');
    document.getElementById('dashboard').classList.remove('hidden');
    loadEmployees();
    loadTodayWidget();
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
  if (!email || !password) {
    errEl.textContent = "Enter email and password.";
    return;
  }
  auth.signInWithEmailAndPassword(email, password)
    .catch(err => { errEl.textContent = err.message; });
});

document.getElementById('signOutBtn').addEventListener('click', () => {
  auth.signOut();
});

// ---- EMPLOYEE LIST ----
function loadEmployees() {
  db.collection('employees').where('active', '==', true).orderBy('name').get().then(snap => {
    allEmployees = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    renderEmployees(allEmployees);
  });
}

function renderEmployees(list) {
  const container = document.getElementById('employeeList');
  container.innerHTML = "";
  if (!list.length) {
    container.innerHTML = "<p>No employees yet.</p>";
    return;
  }
  list.forEach(emp => {
    const card = document.createElement('div');
    card.className = 'emp-card';
    card.innerHTML = `
      <div class="emp-info">
        <b>${escapeHtml(emp.name)}</b>
        <span>${escapeHtml(emp.designation || '')} ${emp.hourlyRate ? '· €' + emp.hourlyRate + '/hr' : ''}</span>
      </div>
      <div class="emp-actions">
        <button data-edit="${emp.id}">Edit</button>
        <button data-del="${emp.id}">Delete</button>
      </div>
    `;
    container.appendChild(card);
  });
  container.querySelectorAll('[data-edit]').forEach(btn => {
    btn.addEventListener('click', () => openEditModal(btn.dataset.edit));
  });
  container.querySelectorAll('[data-del]').forEach(btn => {
    btn.addEventListener('click', () => openDeleteModal(btn.dataset.del));
  });
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str || "";
  return div.innerHTML;
}

document.getElementById('searchEmployee').addEventListener('input', (e) => {
  const q = e.target.value.toLowerCase();
  renderEmployees(allEmployees.filter(emp => emp.name.toLowerCase().includes(q)));
});

// ---- ADD / EDIT MODAL ----
const empModal = document.getElementById('empModal');

document.getElementById('addEmployeeBtn').addEventListener('click', () => {
  document.getElementById('empModalTitle').textContent = "Add Employee";
  clearEmpForm();
  empModal.classList.remove('hidden');
});

document.getElementById('cancelEmpBtn').addEventListener('click', () => {
  empModal.classList.add('hidden');
});

function clearEmpForm() {
  document.getElementById('empId').value = "";
  document.getElementById('empName').value = "";
  document.getElementById('empPin').value = "";
  document.getElementById('empMobile').value = "";
  document.getElementById('empAddress').value = "";
  document.getElementById('empDesignation').value = "";
  document.getElementById('empDutyHours').value = "";
  document.getElementById('empRate').value = "";
  document.getElementById('empOtRate').value = "";
  document.getElementById('empError').textContent = "";
}

function openEditModal(id) {
  const emp = allEmployees.find(e => e.id === id);
  if (!emp) return;
  document.getElementById('empModalTitle').textContent = "Edit Employee";
  document.getElementById('empId').value = emp.id;
  document.getElementById('empName').value = emp.name || "";
  document.getElementById('empPin').value = emp.pin || "";
  document.getElementById('empMobile').value = emp.mobile || "";
  document.getElementById('empAddress').value = emp.address || "";
  document.getElementById('empDesignation').value = emp.designation || "";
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

  if (!name) { errEl.textContent = "Name is required."; return; }
  if (!pinVal || pinVal.length < 4) { errEl.textContent = "PIN must be at least 4 digits."; return; }

  const data = {
    name: name,
    pin: pinVal,
    mobile: document.getElementById('empMobile').value.trim(),
    address: document.getElementById('empAddress').value.trim(),
    designation: document.getElementById('empDesignation').value.trim(),
    dutyHours: Number(document.getElementById('empDutyHours').value) || null,
    hourlyRate: Number(document.getElementById('empRate').value) || null,
    otRate: Number(document.getElementById('empOtRate').value) || null,
    active: true
  };

  // check PIN uniqueness among active employees
  db.collection('employees').where('pin', '==', pinVal).where('active', '==', true).get().then(snap => {
    const conflict = snap.docs.find(d => d.id !== id);
    if (conflict) {
      errEl.textContent = "This PIN is already used by another employee.";
      return;
    }
    const ref = id ? db.collection('employees').doc(id) : db.collection('employees').doc();
    ref.set(data, { merge: true }).then(() => {
      empModal.classList.add('hidden');
      loadEmployees();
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

document.getElementById('cancelDeleteBtn').addEventListener('click', () => {
  deleteModal.classList.add('hidden');
});

document.getElementById('confirmDeleteBtn').addEventListener('click', () => {
  const password = document.getElementById('deleteConfirmPassword').value;
  const errEl = document.getElementById('deleteError');
  const user = auth.currentUser;
  if (!password) { errEl.textContent = "Enter your password."; return; }

  const cred = firebase.auth.EmailAuthProvider.credential(user.email, password);
  user.reauthenticateWithCredential(cred).then(() => {
    return db.collection('employees').doc(deleteTargetId).set({ active: false }, { merge: true });
  }).then(() => {
    deleteModal.classList.add('hidden');
    loadEmployees();
  }).catch(err => {
    errEl.textContent = "Incorrect password.";
  });
});

// ---- TODAY WIDGET ----
function todayStr() {
  const d = new Date();
  return d.getFullYear() + "-" + String(d.getMonth()+1).padStart(2,'0') + "-" + String(d.getDate()).padStart(2,'0');
}

function loadTodayWidget() {
  const date = todayStr();
  db.collection('attendance').where('date', '==', date).get().then(snap => {
    let present = 0, absent = 0, late = 0;
    const seen = new Set();
    snap.forEach(doc => {
      const data = doc.data();
      seen.add(data.employeeId);
      if (data.leave) { absent++; return; }
      const entries = data.entries || [];
      if (entries.length) present++;
    });
    db.collection('employees').where('active', '==', true).get().then(empSnap => {
      const total = empSnap.size;
      const notSeen = total - seen.size;
      document.getElementById('presentCount').textContent = present;
      document.getElementById('lateCount').textContent = late;
      document.getElementById('absentCount').textContent = absent + notSeen;
    });
  });
}
