let pin = "";
let currentEmployee = null;
let pendingAction = null; // 'in' or 'out'

const pinDots = document.getElementById('pinDots');
const pinError = document.getElementById('pinError');

function renderDots() {
  pinDots.innerHTML = "";
  for (let i = 0; i < 6; i++) {
    const s = document.createElement('span');
    if (i < pin.length) s.classList.add('filled');
    pinDots.appendChild(s);
  }
}
renderDots();

document.querySelectorAll('.key[data-k]').forEach(btn => {
  btn.addEventListener('click', () => {
    if (pin.length >= 6) return;
    pin += btn.dataset.k;
    renderDots();
    if (pin.length >= 4) tryLogin();
  });
});
document.getElementById('backKey').addEventListener('click', () => {
  pin = pin.slice(0, -1);
  renderDots();
});
document.getElementById('clearKey').addEventListener('click', () => {
  pin = "";
  renderDots();
  pinError.textContent = "";
});

function tryLogin() {
  pinError.textContent = "";
  db.collection('employees').where('pin', '==', pin).where('active', '==', true).limit(1).get()
    .then(snap => {
      if (snap.empty) {
        pinError.textContent = "PIN not recognized.";
        pin = "";
        renderDots();
        return;
      }
      const doc = snap.docs[0];
      currentEmployee = { id: doc.id, ...doc.data() };
      showActionScreen();
    })
    .catch(err => {
      pinError.textContent = "Error: " + err.message;
    });
}

function todayStr() {
  const d = new Date();
  return d.getFullYear() + "-" + String(d.getMonth()+1).padStart(2,'0') + "-" + String(d.getDate()).padStart(2,'0');
}

function showActionScreen() {
  document.getElementById('pinScreen').classList.add('hidden');
  document.getElementById('actionScreen').classList.remove('hidden');
  document.getElementById('welcomeName').textContent = "Hi, " + currentEmployee.name;
  refreshStatus();
}

function refreshStatus() {
  const date = todayStr();
  db.collection('attendance').doc(currentEmployee.id + "_" + date).get().then(doc => {
    const data = doc.exists ? doc.data() : { entries: [] };
    const entries = data.entries || [];
    const last = entries[entries.length - 1];
    const statusLine = document.getElementById('statusLine');
    const checkInBtn = document.getElementById('checkInBtn');
    const checkOutBtn = document.getElementById('checkOutBtn');

    if (data.leave) {
      statusLine.textContent = "Marked as leave today: " + data.leave.type;
      checkInBtn.classList.add('hidden');
      checkOutBtn.classList.add('hidden');
    } else if (last && !last.out) {
      statusLine.textContent = "Checked in at " + last.in + ". Not checked out yet.";
      checkInBtn.classList.add('hidden');
      checkOutBtn.classList.remove('hidden');
    } else {
      statusLine.textContent = entries.length ? "Last session ended at " + last.out + "." : "Not checked in yet today.";
      checkInBtn.classList.remove('hidden');
      checkOutBtn.classList.add('hidden');
    }
  });
}

function nowHHMM() {
  const d = new Date();
  return String(d.getHours()).padStart(2,'0') + ":" + String(d.getMinutes()).padStart(2,'0');
}

function buildTimeOptions() {
  const grid = document.getElementById('timeOptions');
  grid.innerHTML = "";
  const now = new Date();
  const options = [];
  options.push({ label: "Now (" + nowHHMM() + ")", value: nowHHMM() });
  if (pendingAction === 'out' && currentEmployee.dutyHours) {
    // suggest scheduled end based on duty hours if available (rough)
  }
  // quick offsets
  [-15, -10, -5, 5, 10, 15].forEach(offset => {
    const d = new Date(now.getTime() + offset * 60000);
    const label = String(d.getHours()).padStart(2,'0') + ":" + String(d.getMinutes()).padStart(2,'0');
    options.push({ label, value: label });
  });
  options.forEach(opt => {
    const b = document.createElement('button');
    b.textContent = opt.label;
    b.addEventListener('click', () => {
      grid.querySelectorAll('button').forEach(x => x.classList.remove('selected'));
      b.classList.add('selected');
      submitTime(opt.value);
    });
    grid.appendChild(b);
  });
}

document.getElementById('checkInBtn').addEventListener('click', () => {
  pendingAction = 'in';
  document.getElementById('mainActions').classList.add('hidden');
  document.getElementById('timePicker').classList.remove('hidden');
  buildTimeOptions();
});
document.getElementById('checkOutBtn').addEventListener('click', () => {
  pendingAction = 'out';
  document.getElementById('mainActions').classList.add('hidden');
  document.getElementById('timePicker').classList.remove('hidden');
  buildTimeOptions();
});
document.getElementById('cancelTime').addEventListener('click', () => {
  document.getElementById('timePicker').classList.add('hidden');
  document.getElementById('mainActions').classList.remove('hidden');
});

function submitTime(time) {
  const date = todayStr();
  const ref = db.collection('attendance').doc(currentEmployee.id + "_" + date);
  ref.get().then(doc => {
    const data = doc.exists ? doc.data() : { employeeId: currentEmployee.id, date: date, entries: [] };
    const entries = data.entries || [];
    if (pendingAction === 'in') {
      entries.push({ in: time, out: null });
    } else {
      if (entries.length && !entries[entries.length-1].out) {
        entries[entries.length-1].out = time;
      }
    }
    data.entries = entries;
    ref.set(data, { merge: true }).then(() => {
      document.getElementById('timePicker').classList.add('hidden');
      document.getElementById('mainActions').classList.remove('hidden');
      document.getElementById('actionMsg').textContent = "Saved!";
      setTimeout(() => document.getElementById('actionMsg').textContent = "", 2000);
      refreshStatus();
    });
  });
}

document.getElementById('leaveBtn').addEventListener('click', () => {
  document.getElementById('mainActions').classList.add('hidden');
  document.getElementById('leavePanel').classList.remove('hidden');
});
document.getElementById('cancelLeave').addEventListener('click', () => {
  document.getElementById('leavePanel').classList.add('hidden');
  document.getElementById('mainActions').classList.remove('hidden');
});
document.getElementById('submitLeave').addEventListener('click', () => {
  const type = document.getElementById('leaveType').value;
  const note = document.getElementById('leaveNote').value;
  const date = todayStr();
  const ref = db.collection('attendance').doc(currentEmployee.id + "_" + date);
  ref.set({
    employeeId: currentEmployee.id,
    date: date,
    leave: { type: type, note: note }
  }, { merge: true }).then(() => {
    document.getElementById('leavePanel').classList.add('hidden');
    document.getElementById('mainActions').classList.remove('hidden');
    document.getElementById('actionMsg').textContent = "Leave marked!";
    setTimeout(() => document.getElementById('actionMsg').textContent = "", 2000);
    refreshStatus();
  });
});

document.getElementById('logoutBtn').addEventListener('click', () => {
  pin = "";
  currentEmployee = null;
  renderDots();
  document.getElementById('actionScreen').classList.add('hidden');
  document.getElementById('pinScreen').classList.remove('hidden');
});
