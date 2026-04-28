const YEARS = Array.from({ length: 10 }, (_, i) => 2026 + i);
const PASS_THRESHOLD = 70;

const state = {
  currentUser: null,
  selectedYear: 2026,
  selectedDepartment: '全部',
  selectedFunction: '全部',
  selectedEmployeeId: null,
  db: null,
};

const el = {
  authCard: document.getElementById('authCard'),
  app: document.getElementById('app'),
  username: document.getElementById('username'),
  password: document.getElementById('password'),
  loginBtn: document.getElementById('loginBtn'),
  logoutBtn: document.getElementById('logoutBtn'),
  authHint: document.getElementById('authHint'),
  userTag: document.getElementById('userTag'),
  roleTag: document.getElementById('roleTag'),
  yearSelect: document.getElementById('yearSelect'),
  departmentSelect: document.getElementById('departmentSelect'),
  functionSelect: document.getElementById('functionSelect'),
  copyPrevYearBtn: document.getElementById('copyPrevYearBtn'),
  employeeTableBody: document.querySelector('#employeeTable tbody'),
  editorTitle: document.getElementById('editorTitle'),
  editorEmpty: document.getElementById('editorEmpty'),
  editor: document.getElementById('editor'),
  objectives: document.getElementById('objectives'),
  addObjectiveBtn: document.getElementById('addObjectiveBtn'),
  saveBtn: document.getElementById('saveBtn'),
  midStat: document.getElementById('midStat'),
  endStat: document.getElementById('endStat'),
};

function defaultDB() {
  return {
    users: [
      { id: 'u1', username: 'manager', password: '123456', role: 'manager', name: '总经理' },
      { id: 'u2', username: 'employee', password: '123456', role: 'employee', name: '业务经理-王小明', employeeId: 'e1' },
    ],
    employees: [
      { id: 'e1', name: '王小明', department: '销售部', jobFunction: '销售', title: '业务经理' },
      { id: 'e2', name: '陈佳怡', department: '生长部', jobFunction: '生产', title: '质检' },
      { id: 'e3', name: '李志强', department: '技术部', jobFunction: '技术', title: '研发工程师' },
      { id: 'e4', name: '刘美玲', department: '财务部', jobFunction: '财务', title: '会计' },
      { id: 'e5', name: '周佩雯', department: '行政部', jobFunction: '行政', title: '行政经理' },
    ],
    records: {},
  };
}

function loadDB() {
  const raw = localStorage.getItem('okr-db-v1');
  state.db = raw ? JSON.parse(raw) : defaultDB();
  persist();
}

function persist() {
  localStorage.setItem('okr-db-v1', JSON.stringify(state.db));
}

function getRecord(year, employeeId) {
  const key = `${year}:${employeeId}`;
  if (!state.db.records[key]) {
    state.db.records[key] = {
      year,
      employeeId,
      objectives: [],
      checkpoints: {
        mid: { selfScore: 0, managerComment: '' },
        end: { selfScore: 0, managerComment: '' },
      },
    };
  }
  return state.db.records[key];
}

function objectiveTemplate(index = 1) {
  return {
    number: index,
    name: `OKR${index}`,
    jobFunction: '',
    weight: 20,
    targetValue: '',
    targetUnit: '',
    progress: {
      mid: { completion: 0, selfScore: 0 },
      end: { completion: 0, selfScore: 0 },
    },
  };
}

function calculateAchievement(record, phase) {
  if (!record.objectives.length) return 0;
  const totalWeight = record.objectives.reduce((sum, o) => sum + Number(o.weight || 0), 0) || 1;
  const score = record.objectives.reduce((sum, o) => {
    const weight = Number(o.weight || 0);
    const completion = Number(o.progress?.[phase]?.completion || 0);
    return sum + (completion * weight) / totalWeight;
  }, 0);
  return Math.round(score * 10) / 10;
}

function calculatePassRate(employees, phase) {
  const list = employees
    .map((emp) => calculateAchievement(getRecord(state.selectedYear, emp.id), phase))
    .filter((n) => !Number.isNaN(n));
  if (!list.length) return 0;
  const passCount = list.filter((n) => n >= PASS_THRESHOLD).length;
  return Math.round((passCount / list.length) * 1000) / 10;
}

function login() {
  const user = state.db.users.find(
    (u) => u.username === el.username.value.trim() && u.password === el.password.value,
  );
  if (!user) {
    el.authHint.textContent = '账号或密码错误';
    return;
  }
  state.currentUser = user;
  el.authCard.classList.add('hidden');
  el.app.classList.remove('hidden');
  renderAll();
}

function logout() {
  state.currentUser = null;
  state.selectedEmployeeId = null;
  el.app.classList.add('hidden');
  el.authCard.classList.remove('hidden');
  el.authHint.textContent = '';
}

function getFilteredEmployees() {
  return state.db.employees.filter((e) => {
    if (state.currentUser.role === 'employee' && state.currentUser.employeeId !== e.id) return false;
    if (state.selectedDepartment !== '全部' && e.department !== state.selectedDepartment) return false;
    if (state.selectedFunction !== '全部' && e.jobFunction !== state.selectedFunction) return false;
    return true;
  });
}

function renderFilters() {
  el.yearSelect.innerHTML = YEARS.map((y) => `<option value="${y}">${y}</option>`).join('');
  el.yearSelect.value = String(state.selectedYear);

  const departments = ['全部', ...new Set(state.db.employees.map((e) => e.department))];
  const functions = ['全部', ...new Set(state.db.employees.map((e) => e.jobFunction))];
  el.departmentSelect.innerHTML = departments.map((d) => `<option>${d}</option>`).join('');
  el.functionSelect.innerHTML = functions.map((f) => `<option>${f}</option>`).join('');
  el.departmentSelect.value = state.selectedDepartment;
  el.functionSelect.value = state.selectedFunction;

  if (state.currentUser.role !== 'manager') {
    el.copyPrevYearBtn.classList.add('hidden');
  } else {
    el.copyPrevYearBtn.classList.remove('hidden');
  }
}

function renderTable() {
  const employees = getFilteredEmployees();
  el.employeeTableBody.innerHTML = employees
    .map((emp) => {
      const rec = getRecord(state.selectedYear, emp.id);
      const mid = calculateAchievement(rec, 'mid');
      const end = calculateAchievement(rec, 'end');
      const canEdit = state.currentUser.role === 'manager' || state.currentUser.employeeId === emp.id;
      return `
      <tr>
        <td>${emp.name}</td>
        <td>${emp.department}</td>
        <td>${emp.jobFunction}</td>
        <td>${emp.title}</td>
        <td>${rec.objectives.length}</td>
        <td>${mid}% ${mid >= PASS_THRESHOLD ? '✅' : '⚠️'}</td>
        <td>${end}% ${end >= PASS_THRESHOLD ? '✅' : '⚠️'}</td>
        <td>${canEdit ? `<button data-emp-id="${emp.id}">编辑</button>` : '-'}</td>
      </tr>`;
    })
    .join('');

  el.employeeTableBody.querySelectorAll('button[data-emp-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.selectedEmployeeId = btn.dataset.empId;
      renderEditor();
    });
  });
}

function renderEditor() {
  const empId = state.selectedEmployeeId;
  if (!empId) {
    el.editorEmpty.classList.remove('hidden');
    el.editor.classList.add('hidden');
    return;
  }

  const emp = state.db.employees.find((e) => e.id === empId);
  const rec = getRecord(state.selectedYear, empId);
  const isManager = state.currentUser.role === 'manager';
  const isSelf = state.currentUser.employeeId === empId;
  const canWriteAll = isManager;
  const canWriteSelfProgress = isSelf;

  el.editorEmpty.classList.add('hidden');
  el.editor.classList.remove('hidden');
  el.editorTitle.textContent = `OKR 编辑：${emp.name}（${state.selectedYear}）`;

  el.objectives.innerHTML = rec.objectives
    .map((o, idx) => {
      return `
      <article class="objective" data-index="${idx}">
        <h4>${o.name}</h4>
        <div class="three-col">
          <label>Objective 名称 <input data-field="name" value="${o.name}" ${canWriteAll ? '' : 'disabled'} /></label>
          <label>职能 <input data-field="jobFunction" value="${o.jobFunction || ''}" ${canWriteAll ? '' : 'disabled'} /></label>
          <label>权重(%) <input type="number" data-field="weight" value="${o.weight}" min="0" max="100" ${canWriteAll ? '' : 'disabled'} /></label>
        </div>
        <div class="two-col">
          <label>目标值 <input data-field="targetValue" value="${o.targetValue || ''}" ${canWriteAll ? '' : 'disabled'} /></label>
          <label>单位 <input data-field="targetUnit" value="${o.targetUnit || ''}" ${canWriteAll ? '' : 'disabled'} /></label>
        </div>

        <h5>年中检核</h5>
        <div class="three-col">
          <label>完成比例(%) <input type="number" data-field="midCompletion" value="${o.progress.mid.completion}" min="0" max="100" ${canWriteAll || canWriteSelfProgress ? '' : 'disabled'} /></label>
          <label>自评分数(0~100) <input type="number" data-field="midSelfScore" value="${o.progress.mid.selfScore}" min="0" max="100" ${canWriteAll || canWriteSelfProgress ? '' : 'disabled'} /></label>
          <label>主管评语 <input data-field="midManagerComment" value="${rec.checkpoints.mid.managerComment || ''}" ${canWriteAll ? '' : 'disabled'} /></label>
        </div>

        <h5>年底检核</h5>
        <div class="three-col">
          <label>完成比例(%) <input type="number" data-field="endCompletion" value="${o.progress.end.completion}" min="0" max="100" ${canWriteAll || canWriteSelfProgress ? '' : 'disabled'} /></label>
          <label>自评分数(0~100) <input type="number" data-field="endSelfScore" value="${o.progress.end.selfScore}" min="0" max="100" ${canWriteAll || canWriteSelfProgress ? '' : 'disabled'} /></label>
          <label>主管评语 <input data-field="endManagerComment" value="${rec.checkpoints.end.managerComment || ''}" ${canWriteAll ? '' : 'disabled'} /></label>
        </div>

        ${canWriteAll ? '<button class="danger" data-remove="1">删除此 Objective</button>' : ''}
      </article>`;
    })
    .join('');

  el.objectives.querySelectorAll('.objective').forEach((node) => {
    const i = Number(node.dataset.index);
    if (canWriteAll) {
      const delBtn = node.querySelector('button[data-remove="1"]');
      if (delBtn) {
        delBtn.addEventListener('click', () => {
          rec.objectives.splice(i, 1);
          rec.objectives.forEach((x, idx) => {
            x.number = idx + 1;
            x.name = `OKR${idx + 1}`;
          });
          persist();
          renderAll();
        });
      }
    }
  });

  el.addObjectiveBtn.disabled = !canWriteAll;
  el.saveBtn.disabled = !(canWriteAll || canWriteSelfProgress);
}

function saveEditor() {
  const empId = state.selectedEmployeeId;
  if (!empId) return;
  const rec = getRecord(state.selectedYear, empId);
  const isManager = state.currentUser.role === 'manager';
  const isSelf = state.currentUser.employeeId === empId;

  const cards = Array.from(el.objectives.querySelectorAll('.objective'));
  cards.forEach((card, idx) => {
    const o = rec.objectives[idx];
    const getVal = (field) => card.querySelector(`[data-field="${field}"]`)?.value ?? '';
    if (isManager) {
      o.name = getVal('name').trim() || `OKR${idx + 1}`;
      o.jobFunction = getVal('jobFunction').trim();
      o.weight = Number(getVal('weight')) || 0;
      o.targetValue = getVal('targetValue').trim();
      o.targetUnit = getVal('targetUnit').trim();
      rec.checkpoints.mid.managerComment = getVal('midManagerComment').trim();
      rec.checkpoints.end.managerComment = getVal('endManagerComment').trim();
    }
    if (isManager || isSelf) {
      o.progress.mid.completion = Number(getVal('midCompletion')) || 0;
      o.progress.mid.selfScore = Number(getVal('midSelfScore')) || 0;
      o.progress.end.completion = Number(getVal('endCompletion')) || 0;
      o.progress.end.selfScore = Number(getVal('endSelfScore')) || 0;
    }
  });

  persist();
  renderAll();
}

function addObjective() {
  if (!state.selectedEmployeeId) return;
  const rec = getRecord(state.selectedYear, state.selectedEmployeeId);
  if (rec.objectives.length >= 5) {
    alert('每位同仁每年度最多 5 个 OKR。');
    return;
  }
  rec.objectives.push(objectiveTemplate(rec.objectives.length + 1));
  persist();
  renderEditor();
  renderTable();
  renderStats();
}

function copyPrevYear() {
  if (state.currentUser.role !== 'manager') return;
  const y = state.selectedYear;
  const prev = y - 1;
  if (prev < 2026) {
    alert('2026 年没有上一年度可复制。');
    return;
  }

  state.db.employees.forEach((emp) => {
    const prevRecord = state.db.records[`${prev}:${emp.id}`];
    if (!prevRecord) return;
    const current = getRecord(y, emp.id);
    if (current.objectives.length > 0) return;

    current.objectives = JSON.parse(JSON.stringify(prevRecord.objectives));
    current.checkpoints.mid.managerComment = '';
    current.checkpoints.end.managerComment = '';
    current.objectives.forEach((o) => {
      o.progress.mid.completion = 0;
      o.progress.mid.selfScore = 0;
      o.progress.end.completion = 0;
      o.progress.end.selfScore = 0;
    });
  });

  persist();
  renderAll();
  alert(`已尝试将 ${prev} 年资料带入 ${y} 年（仅带入尚未建立资料者）。`);
}

function renderStats() {
  const emps = getFilteredEmployees();
  el.midStat.textContent = `${calculatePassRate(emps, 'mid')}%`;
  el.endStat.textContent = `${calculatePassRate(emps, 'end')}%`;
}

function renderAll() {
  el.userTag.textContent = `${state.currentUser.name}`;
  el.roleTag.textContent = state.currentUser.role === 'manager' ? '主管' : '同仁';
  renderFilters();
  renderTable();
  renderEditor();
  renderStats();
}

function bindEvents() {
  el.loginBtn.addEventListener('click', login);
  el.logoutBtn.addEventListener('click', logout);

  el.yearSelect.addEventListener('change', (e) => {
    state.selectedYear = Number(e.target.value);
    renderAll();
  });
  el.departmentSelect.addEventListener('change', (e) => {
    state.selectedDepartment = e.target.value;
    renderAll();
  });
  el.functionSelect.addEventListener('change', (e) => {
    state.selectedFunction = e.target.value;
    renderAll();
  });

  el.addObjectiveBtn.addEventListener('click', addObjective);
  el.saveBtn.addEventListener('click', saveEditor);
  el.copyPrevYearBtn.addEventListener('click', copyPrevYear);
}

loadDB();
bindEvents();
