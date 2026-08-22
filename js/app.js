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
        pinError.textContent = t('pin_not_recognized');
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
  document.getElementById('welcomeName').textContent = t('hi_name', { name: currentEmployee.name });
  const initials = currentEmployee.name.trim().split(/\s+/).map(w => w[0]).slice(0,2).join('').toUpperCase();
  document.getElementById('empAvatar').textContent = initials;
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
      statusLine.textContent = t('marked_leave', { type: data.leave.type });
      checkInBtn.classList.remove('hidden');
      checkInBtn.querySelector('span').textContent = t('actually_check_in');
      checkOutBtn.classList.add('hidden');
    } else if (last && !last.out) {
      statusLine.textContent = t('checked_in_at', { time: last.in });
      checkInBtn.classList.add('hidden');
      checkOutBtn.classList.remove('hidden');
    } else {
      statusLine.textContent = entries.length ? t('last_session_ended', { time: last.out }) : t('not_checked_in');
      checkInBtn.classList.remove('hidden');
      checkInBtn.querySelector('span').textContent = t('check_in');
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
  // round current time down to nearest 5 minutes for clean intervals
  const roundedMinutes = Math.round(now.getMinutes() / 5) * 5;
  const base = new Date(now);
  base.setMinutes(roundedMinutes, 0, 0);

  const options = [];
  options.push({ label: "Now (" + nowHHMM() + ")", value: nowHHMM() });
  [-10, -5, 5, 10, 15, 20].forEach(offset => {
    const d = new Date(base.getTime() + offset * 60000);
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
  document.getElementById('manualTimeInput').value = "";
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
    ref.set({
      employeeId: currentEmployee.id,
      date: date,
      entries: entries,
      leave: firebase.firestore.FieldValue.delete()
    }, { merge: true }).then(() => {
      document.getElementById('timePicker').classList.add('hidden');
      document.getElementById('mainActions').classList.remove('hidden');
      document.getElementById('actionMsg').textContent = t('saved');
      setTimeout(() => document.getElementById('actionMsg').textContent = "", 2000);
      refreshStatus();
    });
  });
}

document.getElementById('manualTimeSubmit').addEventListener('click', () => {
  const val = document.getElementById('manualTimeInput').value;
  if (!val) return;
  submitTime(val);
});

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
    document.getElementById('actionMsg').textContent = t('leave_marked');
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

// ---- MY MONTH (employee self read-only view) ----
function hoursBetweenTimes(inT, outT) {
  if (!inT || !outT) return 0;
  const [ih, im] = inT.split(':').map(Number);
  const [oh, om] = outT.split(':').map(Number);
  let diff = (oh * 60 + om) - (ih * 60 + im);
  if (diff < 0) diff += 24 * 60;
  return diff / 60;
}

document.getElementById('myMonthBtn').addEventListener('click', () => {
  document.getElementById('mainActions').classList.add('hidden');
  document.getElementById('myMonthPanel').classList.remove('hidden');
  loadMyMonth();
});
document.getElementById('closeMyMonth').addEventListener('click', () => {
  document.getElementById('myMonthPanel').classList.add('hidden');
  document.getElementById('mainActions').classList.remove('hidden');
});

function loadMyMonth() {
  const now = new Date();
  const y = now.getFullYear(), m = now.getMonth();
  const from = y + "-" + String(m+1).padStart(2,'0') + "-01";
  const lastDay = new Date(y, m+1, 0).getDate();
  const to = y + "-" + String(m+1).padStart(2,'0') + "-" + String(lastDay).padStart(2,'0');
  document.getElementById('myMonthLabel').textContent = now.toLocaleString(currentLang === 'it' ? 'it-IT' : 'en-US', { month: 'long', year: 'numeric' });

  db.collection('attendance')
    .where('employeeId', '==', currentEmployee.id)
    .where('date', '>=', from).where('date', '<=', to)
    .get().then(snap => {
      let rows = [];
      let totalHours = 0, leaveDays = 0, presentDays = 0;
      snap.forEach(doc => {
        const data = doc.data();
        if (data.leave) {
          leaveDays++;
          rows.push({ date: data.date, in: '-', out: '-', hours: 0, note: t('marked_leave', { type: data.leave.type }) });
          return;
        }
        (data.entries || []).forEach(e => {
          const h = hoursBetweenTimes(e.in, e.out);
          totalHours += h;
          rows.push({ date: data.date, in: e.in || '-', out: e.out || (e.in ? t('not_out_yet') : '-'), hours: h });
        });
        if ((data.entries || []).length) presentDays++;
      });
      rows.sort((a,b) => a.date.localeCompare(b.date));
      document.getElementById('myMonthSummary').innerHTML =
        `<span><b>${totalHours.toFixed(1)}h</b> ${t('total_hours')}</span><span><b>${presentDays}</b> ${t('days_present')}</span><span><b>${leaveDays}</b> ${t('leave_days')}</span>`;
      const tbody = document.querySelector('#myMonthTable tbody');
      tbody.innerHTML = rows.map(r => `<tr><td>${r.date}</td><td>${r.in}</td><td>${r.out}</td><td>${r.hours ? r.hours.toFixed(2) : (r.note || '-')}</td></tr>`).join('')
        || `<tr><td colspan="4">${t('no_records_month')}</td></tr>`;
    });
}

window.onLangChange = function() {
  if (currentEmployee) refreshStatus();
};
