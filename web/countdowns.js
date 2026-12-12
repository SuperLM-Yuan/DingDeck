// The two original dates are editable starting values, independent of SRS.
const defaultExams = [
  { name: '六级', date: '2026-12-12' },
  { name: '考研', date: '2026-12-19' },
];

function readExamCountdowns(value) {
  if (!Array.isArray(value?.items) || !Number.isSafeInteger(value.updatedAt)) return null;
  const valid = value.items.every(item => typeof item?.name === 'string' && item.name.trim() &&
    typeof item.date === 'string' && /^[1-9]\d{3}-\d{2}-\d{2}$/.test(item.date) && addDaysYmd(item.date, 0) === item.date);
  return valid ? value : null;
}

function examList() {
  return state.examCountdowns?.items ?? defaultExams;
}

function examTimeLeft(date, today) {
  if (date === today) return '今天';
  if (date < today) return '已过';
  return diffCalendarDays(today, date) + '天';
}

function examButtons() {
  const today = getTodayDateStr();
  return examList().map(({name, date}, i) => {
    const left = examTimeLeft(date, today);
    const shortDate = (date.slice(0,4) === today.slice(0,4) ? date.slice(5) : date).replace(/-/g, '/');
    const title = esc(name + ' · ' + date + ' · ' + left);
    const wide = name.length > 3 || shortDate.length > 5 || left.length > 3;
    return `<button type="button" class="cd-pill${wide ? ' cd-wide' : ''}" title="${title}" aria-label="编辑 ${title}" onclick="openExamEditor(${i})">
      <span class="cd-caption">${esc(name)}</span><time datetime="${date}">${shortDate}</time><b>${left}</b>
    </button>`;
  }).join('');
}

function updateExamSummary() {
  const today = getTodayDateStr();
  document.getElementById('examSummary').textContent = examList()
    .map(item => item.name + ' ' + examTimeLeft(item.date, today)).join(' · ') || '尚未添加考试';
}

function addExamRow(item = {name:'', date:''}) {
  const row = document.createElement('div');
  row.className = 'exam-row';
  row.innerHTML = `<input type="text" list="examNames" aria-label="考试科目" placeholder="输入或选择科目" required maxlength="32" pattern=".*\\S.*">
    <input type="date" aria-label="考试日期" min="1000-01-01" max="9999-12-31" required>
    <button type="button" class="set-close-x" aria-label="移除这项考试" title="移除">−</button>`;
  const [name, date] = row.querySelectorAll('input');
  name.value = item.name;
  date.value = item.date;
  row.querySelector('button').onclick = () => row.remove();
  document.getElementById('examRows').append(row);
  if (!item.name) name.focus();
}

function openExamEditor(index) {
  const editor = document.getElementById('examModal');
  const rows = document.getElementById('examRows');
  rows.replaceChildren();
  document.getElementById('examNames').innerHTML = getAllSubjects().map(s =>
    `<option value="${esc(s.label)}"></option>`).join('');
  examList().forEach(addExamRow);
  editor.classList.add('open');
  editor.querySelector('.set-sheet-body').scrollTop = 0;
  const field = rows.children[index]?.querySelector('input');
  if (field) {
    field.focus();
    field.select();
  } else editor.querySelector('.set-close-x').focus();
}

function closeExamEditor() {
  document.getElementById('examModal').classList.remove('open');
}

function saveExamCountdowns(event) {
  event.preventDefault();
  const items = Array.from(document.querySelectorAll('#examRows .exam-row'), row => {
    const [name, date] = row.querySelectorAll('input');
    return {name: name.value.trim(), date: date.value};
  });
  state.examCountdowns = { items, updatedAt: Math.max(Date.now(), (state.examCountdowns?.updatedAt || 0) + 1) };
  saveState();
  closeExamEditor();
  updateExamSummary();
  const buttons = document.querySelector('#deskStatsCard .countdown-row');
  if (buttons) buttons.innerHTML = examButtons();
}

