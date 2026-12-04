/* Luneta portal frontend. API routes are relative to the PHP application. */
(() => {
  'use strict';
  // This project is served by XAMPP from C:\\xampp2\\htdocs\\OnlineEnrollment.
  // Keep the subfolder in the API base so fetch reaches this project's PHP API.
  const API = '/OnlineEnrollment/api';

  // ---------------------------------------------------------------------------
  // Application state and shared helpers
  // ---------------------------------------------------------------------------
  const state = {
    page: 'dashboard',
    profile: null,
    programs: [],
    subjects: [],
    selected: new Set(),
    step: 1,
    studentData: {},
    academicData: {},
    search: '',
    filter: 'all',
    sort: 'name',
    direction: 1,
    pageNumber: 1,
    pageSize: 8,
    records: [],
    recordsLoaded: false,
    recordsPage: null,
    requestType: 'students',
    loading: false,
    admin: false,
    subjectSearch: '',
    pendingConfirm: null,
  };
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const escapeHtml = (value = '') => String(value).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  const initials = name => String(name || 'Student').trim().split(/\s+/).slice(0, 2).map(x => x[0] || '').join('').toUpperCase();
  const displayName = () => state.profile?.name || 'Student';
  const currentTerm = () => state.profile?.term || 'Current term';
  const isAdmin = () => state.admin || ['admin', 'administrator', 'registrar'].includes(String(state.profile?.role || '').toLowerCase());

  // ---------------------------------------------------------------------------
  // Notifications and API access
  // ---------------------------------------------------------------------------
  const toast = (title, message, kind = 'success') => {
    const el = document.createElement('div'); el.className = `toast ${kind === 'error' ? 'error' : ''}`;
    el.innerHTML = `<span class="toast-mark">${kind === 'error' ? '!' : '✓'}</span><div><b>${escapeHtml(title)}</b><p>${escapeHtml(message)}</p></div>`;
    $('#toastRegion').append(el); setTimeout(() => el.remove(), 4200);
  };
  async function api(path, options = {}) {
    const config = { method: 'GET', credentials: 'same-origin', headers: { Accept: 'application/json', ...(options.body ? { 'Content-Type': 'application/json' } : {}) }, ...options };
    if (config.body && typeof config.body !== 'string') config.body = JSON.stringify(config.body);
    let response;
    try { response = await fetch(`${API}${path}`, config); } catch (_) { throw new Error('Could not reach the server. Check your connection and try again.'); }
    const type = response.headers.get('content-type') || '';
    let body = null;
    if (type.includes('application/json')) body = await response.json().catch(() => null);
    else if (response.status !== 204) { const raw = await response.text().catch(() => ''); if (raw) { try { body = JSON.parse(raw); } catch (_) { body = null; } } }
    if (!response.ok) {
      if (response.status === 401) window.location.replace(`${API.replace(/\/api$/, '')}/login.php`);
      throw new Error(body?.message || `Request failed (${response.status}). Please try again.`);
    }
    return body;
  }
  function heading(title, subtitle, action = '') { return `<div class="page-heading"><div><p class="eyebrow">LUNETA UNIVERSITY</p><h1>${title}</h1><p>${subtitle}</p></div>${action}</div>`; }
  function empty(label, description, icon = '⌕') { return `<div class="empty-state"><span>${icon}</span><b>${escapeHtml(label)}</b><p>${escapeHtml(description)}</p></div>`; }
  function loading(label = 'Loading your information…') { return `<div class="loading-state"><div class="spinner"></div>${escapeHtml(label)}</div>`; }
  const status = value => { const s = String(value || 'Pending'); const cls = /approved|enrolled|complete/i.test(s) ? 'success' : /reject|declin/i.test(s) ? 'muted' : /pending|review/i.test(s) ? '' : 'blue'; return `<span class="status-pill ${cls}"><i class="pill-dot"></i>${escapeHtml(s)}</span>`; };
  const person = (name, email) => `<div class="person-cell"><span class="mini-avatar">${initials(name)}</span><span><b>${escapeHtml(name || '—')}</b><small>${escapeHtml(email || '')}</small></span></div>`;

  // ---------------------------------------------------------------------------
  // HTML rendering
  // ---------------------------------------------------------------------------
  function chart(series) {
    if (!Array.isArray(series) || series.length < 2 || series.some(p => !Number.isFinite(Number(p.value)))) return `<div class="chart-wrap">${empty('No chart data yet', 'Chart data will appear when the backend provides enrollment history.', '↗')}</div>`;
    const left = 40, right = 545, top = 22, bottom = 137, max = Math.max(1, ...series.map(p => Number(p.value))), min = Math.min(0, ...series.map(p => Number(p.value))), range = Math.max(1, max - min);
    const coords = series.map((p, i) => [left + i * (right - left) / (series.length - 1), bottom - (Number(p.value) - min) / range * (bottom - top)]);
    const points = coords.map(([x,y]) => `${x},${y}`).join(' '), area = `M ${coords[0][0]},${bottom} L ${coords.map(([x,y]) => `${x},${y}`).join(' L ')} L ${coords.at(-1)[0]},${bottom} Z`;
    const labels = series.map((p,i) => `<text class="chart-axis" text-anchor="middle" x="${coords[i][0]}" y="156">${escapeHtml(p.label || '')}</text>`).join('');
    return `<div class="chart-wrap"><svg viewBox="0 0 570 160" role="img" aria-label="Enrollment trend chart"><defs><linearGradient id="chartFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stop-color="#4380d7" stop-opacity=".19"/><stop offset="100%" stop-color="#4380d7" stop-opacity="0"/></linearGradient></defs><line class="chart-grid-line" x1="32" y1="31" x2="558" y2="31"/><line class="chart-grid-line" x1="32" y1="68" x2="558" y2="68"/><line class="chart-grid-line" x1="32" y1="105" x2="558" y2="105"/><path class="chart-area" d="${area}"/><polyline class="chart-line" points="${points}"/>${coords.map(([x,y], i) => `<circle class="chart-point" cx="${x}" cy="${y}" r="3.5"><title>${escapeHtml(series[i].label)}: ${escapeHtml(series[i].value)}</title></circle>`).join('')}${labels}</svg></div>`;
  }
  const statCard = (label, value, icon, note) => `<article class="stat-card"><div class="stat-top"><span class="stat-label">${label}</span><span class="stat-icon">${icon}</span></div><div class="stat-value">${value}</div><div class="stat-note">${note}</div></article>`;
  function renderDashboard(data = {}) {
    const d = data || {}, statusText = d.enrollment_status || d.status || 'Not started';
    const title = isAdmin() ? 'Good morning, ' + escapeHtml(displayName()) : 'Welcome back, ' + escapeHtml(displayName());
    const stats = isAdmin() ? `<div class="grid stats-grid">${statCard('TOTAL STUDENTS', d.total_students ?? '—', '♧', 'Registered students')}${statCard('ENROLLED THIS TERM', d.enrolled_count ?? '—', '▤', 'Current term')}${statCard('PENDING REQUESTS', d.pending_count ?? '—', '◷', 'Awaiting review')}${statCard('AVAILABLE SUBJECTS', d.available_subjects ?? '—', '▦', 'Open for enrollment')}</div>` : `<div class="grid stats-grid">${statCard('ENROLLED UNITS', d.enrolled_units ?? '0', '◈', 'Current semester')}${statCard('AVAILABLE SUBJECTS', d.available_subjects ?? '—', '▦', 'In the catalog')}${statCard('CURRENT GPA', d.gpa ?? '—', '✧', 'Academic standing')}${statCard('CREDITS TO DEGREE', d.credits_to_degree ?? '—', '↗', 'Progress so far')}</div>`;
    const actions = isAdmin() ? '<a class="button button-primary" href="#students">Manage students <span>→</span></a>' : '<a class="button button-primary" href="#enrollment">Continue enrollment <span>→</span></a>';
    const activities = Array.isArray(d.recent_activity) ? d.recent_activity : [];
    const activityHtml = activities.length ? activities.slice(0, 5).map(item => `<div class="activity-item"><span class="activity-icon">${escapeHtml(item.icon || '•')}</span><div class="activity-copy"><b>${escapeHtml(item.title || item.description || 'Update')}</b><p>${escapeHtml(item.detail || '')}</p></div><span class="activity-time">${escapeHtml(item.time || '')}</span></div>`).join('') : empty('Nothing new just yet', 'Your recent updates will show up here.', '◷');
    const recentStudents = Array.isArray(d.recent_students) ? d.recent_students : [];
    const recentRows = recentStudents.length ? recentStudents.slice(0, 5).map(r => `<div class="activity-item">${person(r.name, r.email)}<span class="activity-time">${escapeHtml(r.registered_at || '')}</span></div>`).join('') : empty('No recent registrations', 'New student registrations will appear here.', '♧');
    return `${heading(isAdmin() ? 'Admin overview' : 'Student dashboard', isAdmin() ? 'Your enrollment and student activity at a glance.' : 'Here’s what’s happening with your academic journey.', actions)}<section class="hero-card"><div class="hero-copy"><p class="eyebrow">${isAdmin() ? 'REGISTRAR WORKSPACE' : 'YOUR ACADEMIC JOURNEY'}</p><h2>${title}</h2><p>${isAdmin() ? 'Here is the latest activity across the university.' : 'A new semester is a fresh start. Let’s make it count.'}</p></div><div class="hero-side"><small>${escapeHtml(d.term || currentTerm())}</small>${status(statusText)}</div></section>${stats}<div class="grid dashboard-grid"><section class="card chart-card"><div class="card-header"><div><h2 class="card-title">${isAdmin() ? 'Enrollment overview' : 'Academic progress'}</h2><p class="card-subtitle">${isAdmin() ? 'New registrations over time' : 'Your progress throughout the academic year'}</p></div><span class="chart-legend"><i class="legend-dot"></i>${isAdmin() ? 'Registrations' : 'Credits earned'}</span></div>${chart(isAdmin() ? d.enrollment_trend : d.academic_progress)}</section><section class="card"><div class="card-header"><div><h2 class="card-title">Recent activity</h2><p class="card-subtitle">Your latest portal updates</p></div></div><div class="activity-list">${activityHtml}</div></section></div><div class="grid lower-grid"><section class="card"><div class="card-header"><div><h2 class="card-title">${isAdmin() ? 'Recent registrations' : 'Your schedule'}</h2><p class="card-subtitle">${isAdmin() ? 'Students who recently joined' : 'A snapshot of your current semester'}</p></div>${isAdmin() ? '<a class="text-link" href="#students">View all →</a>' : '<a class="text-link" href="#subjects">Explore subjects →</a>'}</div>${isAdmin() ? `<div class="activity-list">${recentRows}</div>` : `<div class="course-list">${(Array.isArray(d.enrolled_subjects) ? d.enrolled_subjects : []).slice(0, 4).map(s => `<div class="course-row"><div><b>${escapeHtml(s.code)} · ${escapeHtml(s.name || s.description || '')}</b><small>${escapeHtml(s.schedule || '')}</small></div><div class="course-meta"><b>${escapeHtml(s.units)} units</b></div></div>`).join('') || empty('No subjects enrolled yet', 'Your registered subjects will appear here.', '▦')}</div>`}</section><section class="card"><div class="card-header"><div><h2 class="card-title">${isAdmin() ? 'Pending requests' : 'Enrollment checklist'}</h2><p class="card-subtitle">${isAdmin() ? 'Needs your attention' : 'A few steps to get ready'}</p></div><a class="text-link" href="${isAdmin() ? '#requests' : '#enrollment'}">View →</a></div><div class="course-list">${isAdmin() ? (Number(d.pending_count) ? `<div class="course-row"><div><b>${escapeHtml(d.pending_count)} requests await review</b><small>Review student enrollment submissions</small></div><a href="#requests" class="button button-outline button-small">Open</a></div>` : empty('All caught up', 'There are no pending requests.', '✓')) : `<div class="course-row"><div><b>Review your information</b><small>Make sure your student details are current</small></div>${status(d.profile_complete ? 'Complete' : 'To do')}</div><div class="course-row"><div><b>Select your subjects</b><small>Choose courses for this semester</small></div>${status(d.subjects_selected ? 'Complete' : 'To do')}</div>`}</div></section></div>`;
  }
  function renderTablePage() {
    const admin = isAdmin(), headingText = state.page === 'enrollment' ? 'Enrollment applications' : state.requestType === 'requests' ? 'Pending requests' : state.page === 'subjects' ? 'Subject catalog' : 'Student directory';
    const rows = state.records.filter(r => {
      const query = state.search.toLowerCase(); const terms = [r.name, r.email, r.student_number, r.program, r.code, r.description].join(' ').toLowerCase();
      return (!query || terms.includes(query)) && (state.filter === 'all' || String(r.status || '').toLowerCase() === state.filter);
    }).sort((a, b) => String(a[state.sort] || '').localeCompare(String(b[state.sort] || ''), undefined, { numeric: true }) * state.direction);
    const pages = Math.max(1, Math.ceil(rows.length / state.pageSize)); state.pageNumber = Math.min(state.pageNumber, pages);
    const shown = rows.slice((state.pageNumber - 1) * state.pageSize, state.pageNumber * state.pageSize);
    const columns = state.page === 'subjects' ? ['Subject', 'Units', 'Schedule', 'Status'] : state.page === 'enrollment' ? ['Student', 'Student ID', 'Program', 'Subjects', 'Status', 'Actions'] : ['Student', 'Student ID', 'Program', 'Status', 'Actions'];
    let tableRows = '';
    if (state.page === 'subjects') tableRows = shown.map(r => `<tr><td>${person(`${r.code || ''} · ${r.name || r.description || ''}`, r.description || '')}</td><td>${escapeHtml(r.units ?? '—')}</td><td>${escapeHtml(r.schedule || 'Schedule TBD')}</td><td>${status(r.status || 'Available')}</td></tr>`).join('');
    else tableRows = shown.map(r => `<tr><td>${person(r.name, r.email)}</td><td>${escapeHtml(r.student_number || r.student_id || '—')}</td><td>${escapeHtml(r.program || '—')}</td>${state.page === 'enrollment' ? `<td class="subjects-cell">${escapeHtml(r.subjects || 'No subjects selected')}</td>` : ''}<td>${status(r.status || r.enrollment_status)}</td><td><div class="table-actions">${state.requestType === 'requests' ? (r.status === 'Pending' ? `<button class="button button-outline button-small" data-action="approve" data-id="${escapeHtml(r.id)}">Approve</button><button class="button button-danger button-small" data-action="reject" data-id="${escapeHtml(r.id)}">Reject</button>` : '—') : `<button class="button button-outline button-small" data-action="view" data-id="${escapeHtml(r.id)}">View</button>`}</div></td></tr>`).join('');
    const body = state.loading ? loading('Loading records…') : shown.length ? `<div class="table-wrap"><table><thead><tr>${columns.map((c, i) => `<th ${i === columns.length - 1 ? 'class="no-sort"' : `data-sort="${state.page === 'subjects' ? ['code','units','schedule','status'][i] : ['name','student_number','program','status'][i]}"`}>${c}${state.sort === (state.page === 'subjects' ? ['code','units','schedule','status'][i] : ['name','student_number','program','status'][i]) ? (state.direction === 1 ? ' ↑' : ' ↓') : ''}</th>`).join('')}</tr></thead><tbody>${tableRows}</tbody></table></div><div class="pagination"><span>Showing ${(state.pageNumber - 1) * state.pageSize + 1}–${Math.min(state.pageNumber * state.pageSize, rows.length)} of ${rows.length}</span><div class="page-buttons"><button data-page="prev" aria-label="Previous page" ${state.pageNumber <= 1 ? 'disabled' : ''}>‹</button>${Array.from({ length: pages }, (_, i) => i + 1).slice(Math.max(0, state.pageNumber - 2), Math.max(0, state.pageNumber - 2) + Math.min(4, pages)).map(n => `<button data-page="${n}" class="${n === state.pageNumber ? 'current' : ''}">${n}</button>`).join('')}<button data-page="next" aria-label="Next page" ${state.pageNumber >= pages ? 'disabled' : ''}>›</button></div></div>` : empty('No records found', state.search ? 'Try a different search or clear your filters.' : 'There is no data to display right now.', '⌕');
    return `${heading(headingText, state.page === 'subjects' ? 'Search and explore courses available this semester.' : 'Search, review, and manage student records.', state.page === 'students' && admin ? '<button class="button button-primary" data-action="refresh">↻ Refresh records</button>' : '')}<section class="card section-card"><div class="toolbar"><div class="toolbar-left"><div class="search-wrap"><input class="search-input" id="tableSearch" type="search" placeholder="Search ${state.page === 'subjects' ? 'subjects' : 'students'}…" value="${escapeHtml(state.search)}" aria-label="Search records"></div><select class="filter-select" id="statusFilter" aria-label="Filter by status"><option value="all">All statuses</option><option value="pending" ${state.filter === 'pending' ? 'selected' : ''}>Pending</option><option value="approved" ${state.filter === 'approved' ? 'selected' : ''}>Approved</option><option value="enrolled" ${state.filter === 'enrolled' ? 'selected' : ''}>Enrolled</option><option value="rejected" ${state.filter === 'rejected' ? 'selected' : ''}>Rejected</option></select></div><div class="toolbar-right"><span class="selected-count">${rows.length} ${state.page === 'subjects' ? 'subjects' : 'students'}</span></div></div>${body}</section>`;
  }

  // ---------------------------------------------------------------------------
  // Enrollment validation and wizard rendering
  // ---------------------------------------------------------------------------
  const subjectConflict = (a, b) => {
    if (!a || !b || !a.schedule || !b.schedule) return false;
    const normalize = s => String(s).replace(/\s+/g, '').toLowerCase();
    const parse = s => { const m = String(s).match(/([MTWRFSU]+)[, ]*(\d{1,2}:\d{2}\s*[ap]m?)\s*[-–]\s*(\d{1,2}:\d{2}\s*[ap]m?)/i); return m ? { days: m[1].toUpperCase(), start: clockMinutes(m[2]), end: clockMinutes(m[3]) } : null; };
    const x = parse(a.schedule), y = parse(b.schedule); if (!x || !y) return normalize(a.schedule) === normalize(b.schedule);
    return [...x.days].some(d => y.days.includes(d)) && x.start < y.end && y.start < x.end;
  };
  function clockMinutes(t) { const m = t.toLowerCase().match(/(\d{1,2}):(\d{2})\s*([ap]m?)?/); if (!m) return 0; let h = Number(m[1]) % 12; if (m[3]?.startsWith('p')) h += 12; return h * 60 + Number(m[2]); }
  function renderWizard() {
    const names = ['Student information', 'Academic information', 'Subject selection', 'Review summary', 'Submit'];
    const stepper = names.map((n, i) => `<div class="step ${state.step === i + 1 ? 'active' : ''} ${state.step > i + 1 ? 'complete' : ''}"><span class="step-number">${state.step > i + 1 ? '✓' : i + 1}</span><span>${n}</span></div>`).join('');
    const selected = state.subjects.filter(s => state.selected.has(String(s.id)));
    const units = selected.reduce((sum, s) => sum + Number(s.units || 0), 0), maxUnits = Number(state.profile?.max_units || 24);
    let content = '';
    if (state.step === 1) content = `<h2 class="step-heading">Let’s confirm your details</h2><p class="step-desc">Check that your student information is correct before continuing.</p><div class="form-grid"><div class="form-field"><label for="studentName">Full name</label><input class="field-input" id="studentName" name="name" required value="${escapeHtml(state.studentData.name ?? state.profile?.name ?? '')}" autocomplete="name"></div><div class="form-field"><label for="studentEmail">Email address</label><input class="field-input" id="studentEmail" name="email" type="email" required value="${escapeHtml(state.studentData.email ?? state.profile?.email ?? '')}" autocomplete="email"></div><div class="form-field"><label for="studentNumber">Student number</label><input class="field-input" id="studentNumber" name="student_number" required value="${escapeHtml(state.studentData.student_number ?? state.profile?.student_number ?? '')}"></div><div class="form-field"><label for="studentPhone">Phone number</label><input class="field-input" id="studentPhone" name="phone" type="tel" value="${escapeHtml(state.studentData.phone ?? state.profile?.phone ?? '')}" autocomplete="tel"></div><div class="form-field full"><label for="studentAddress">Mailing address</label><input class="field-input" id="studentAddress" name="address" value="${escapeHtml(state.studentData.address ?? state.profile?.address ?? '')}" autocomplete="street-address"></div></div>`;
    if (state.step === 2) { const selectedProgram = String(state.academicData.program ?? ''); const options = state.programs.length ? state.programs.map(p => { const value = p.program_id ?? p.id ?? p.program_code ?? p.code ?? p.program_name ?? p.name; const label = p.program_name ?? p.name ?? p.program_code ?? p.code ?? value; return `<option value="${escapeHtml(value)}" ${selectedProgram === String(value) ? 'selected' : ''}>${escapeHtml(p.program_code ? `${p.program_code} · ${label}` : label)}</option>`; }).join('') : '<option value="" disabled>No programs available — check your API</option>'; const selectedYear = String(state.academicData.year_level ?? ''); const selectedSemester = String(state.academicData.semester ?? ''); content = `<h2 class="step-heading">Your academic information</h2><p class="step-desc">Choose the academic program and term for this enrollment.</p><div class="form-grid"><div class="form-field"><label for="program">Program</label><select class="field-input" id="program" name="program" required><option value="" disabled ${selectedProgram ? '' : 'selected'}>Select your program</option>${options}</select></div><div class="form-field"><label for="yearLevel">Year level</label><select class="field-input" id="yearLevel" name="year_level" required><option value="" disabled ${selectedYear ? '' : 'selected'}>Select year level</option>${['1st Year','2nd Year','3rd Year','4th Year','5th Year'].map(v => `<option ${selectedYear === v ? 'selected' : ''}>${v}</option>`).join('')}</select></div><div class="form-field"><label for="schoolYear">School year</label><input class="field-input" id="schoolYear" name="school_year" value="${escapeHtml(state.academicData.school_year ?? state.profile?.school_year ?? '')}" required></div><div class="form-field"><label for="semester">Semester</label><select class="field-input" id="semester" name="semester" required><option value="" disabled ${selectedSemester ? '' : 'selected'}>Select semester</option>${['First semester','Second semester','Summer'].map(v => `<option ${selectedSemester === v ? 'selected' : ''}>${v}</option>`).join('')}</select></div></div>`; }
    if (state.step === 3) { const q = state.subjectSearch?.toLowerCase() || ''; const available = state.subjects.filter(s => !q || `${s.code} ${s.name || s.description} ${s.schedule}`.toLowerCase().includes(q)); content = `<h2 class="step-heading">Build your semester</h2><p class="step-desc">Pick the subjects you’d like to take. Times that overlap with your selections can’t be added.</p><div class="subject-filter-row"><div class="search-wrap"><input class="search-input" id="subjectSearch" type="search" placeholder="Search subject code or name…" value="${escapeHtml(state.subjectSearch || '')}" aria-label="Search subject code or name"><span class="search-hint">Try: ACC101</span></div><span class="selected-count">${selected.length} selected · ${units} units</span></div><div class="subject-grid">${available.length ? available.map(s => { const id = String(s.id), chosen = state.selected.has(id), conflict = !chosen && selected.some(sel => subjectConflict(sel, s)); const code = s.code || s.subject_code || `SUBJ-${id}`; return `<label class="subject-option ${chosen ? 'selected' : ''} ${conflict ? 'blocked' : ''}"><input type="checkbox" data-subject="${escapeHtml(id)}" ${chosen ? 'checked' : ''} ${conflict ? 'disabled' : ''}><span class="subject-info"><span class="subject-code">${escapeHtml(code)}</span><b>${escapeHtml(s.name || s.subject_name || s.description || 'Untitled subject')}</b><p>${escapeHtml(s.description || '')}</p><small>${escapeHtml(s.schedule || 'Schedule to be announced')} · ${escapeHtml(s.instructor || 'Instructor TBD')}${conflict ? ' · Schedule conflict' : ''}</small></span><span class="subject-units">${escapeHtml(s.units ?? 0)} units</span></label>`; }).join('') : empty('No subjects found', 'Try a subject code such as ACC101, or check back later.', '▦')}</div>`; }
    if (state.step === 4) { const selectedProgram = state.programs.find(p => String(p.program_id ?? p.id ?? p.program_code ?? p.code ?? '') === String(state.academicData.program ?? '')); const programLabel = state.academicData.program_name || (selectedProgram ? `${selectedProgram.program_code || selectedProgram.code || ''}${selectedProgram.program_code || selectedProgram.code ? ' · ' : ''}${selectedProgram.program_name || selectedProgram.name || ''}` : state.profile?.program || '—'); content = `<h2 class="step-heading">Review your enrollment</h2><p class="step-desc">Take a final look at your details and selected subjects.</p><div class="card" style="padding:15px;margin-bottom:13px"><div class="card-header"><h3 class="card-title">Student & academic details</h3><button class="text-link" data-goto="1">Edit</button></div><div class="summary-strip"><div class="summary-stat"><small>Student</small><b>${escapeHtml(state.studentData.name || displayName())}</b></div><div class="summary-stat"><small>Program / course</small><b>${escapeHtml(programLabel)}</b></div><div class="summary-stat"><small>Academic year</small><b>${escapeHtml(state.academicData.year_level || state.profile?.year_level || '—')}</b></div><div class="summary-stat"><small>Term</small><b>${escapeHtml((state.academicData.school_year || state.profile?.school_year || 'School year unavailable') + ' · ' + (state.academicData.semester || state.profile?.semester || 'Semester unavailable'))}</b></div></div></div><div class="review-list">${selected.length ? selected.map(s => `<div class="review-row"><span><b>${escapeHtml(s.code)} · ${escapeHtml(s.name || s.description)}</b><br><small style="color:#8b98a5">${escapeHtml(s.schedule || 'Schedule TBD')}</small></span><span>${escapeHtml(s.units)} units</span></div>`).join('') : `<div class="review-row">No subjects selected</div>`}<div class="review-total"><span>Total selected units</span><span>${units} / ${maxUnits}</span></div></div>`; }
    if (state.step === 5) content = `<div style="text-align:center;padding:30px 10px"><span class="activity-icon" style="margin:0 auto 13px;width:44px;height:44px;font-size:20px">✓</span><h2 class="step-heading">Ready to submit?</h2><p class="step-desc" style="max-width:390px;margin:9px auto 19px">Your enrollment will be sent to the registrar for review. You can track its status from your dashboard.</p><div class="review-list" style="text-align:left"><div class="review-row"><b>Student</b><span>${escapeHtml(state.studentData.name || displayName())}</span></div><div class="review-row"><b>Subjects</b><span>${selected.length}</span></div><div class="review-row"><b>Total units</b><span>${units}</span></div><div class="review-row"><b>Term</b><span>${escapeHtml(currentTerm())}</span></div></div></div>`;
    return `${heading('Enrollment', 'Complete the steps to register for your next semester.')}<div class="enrollment-layout"><section class="card wizard-card"><div class="wizard-head"><div class="stepper">${stepper}</div></div><div class="wizard-body">${content}</div><div class="wizard-footer"><button class="button button-outline" data-action="wizard-back" ${state.step === 1 ? 'disabled' : ''}>← Back</button><span class="selected-count">Step ${state.step} of 5</span><button class="button button-primary" data-action="wizard-next">${state.step === 4 ? 'Continue to submit →' : state.step === 5 ? 'Submit enrollment' : 'Continue →'}</button></div></section><aside class="wizard-aside"><section class="card"><div class="card-header"><div><h2 class="card-title">Selected units</h2><p class="card-subtitle">Recommended max: ${maxUnits}</p></div></div><div class="units-big">${units} <small>/ ${maxUnits} units</small></div><div class="unit-meter"><span style="width:${Math.min(100, units / maxUnits * 100)}%"></span></div><p class="hint">${units > maxUnits ? 'You are over the recommended maximum. Remove a subject to continue.' : `${Math.max(0, maxUnits - units)} units remaining in your recommended load.`}</p></section><section class="card"><div class="card-header"><div><h2 class="card-title">Enrollment period</h2><p class="card-subtitle">${escapeHtml(currentTerm())}</p></div></div><p class="hint">Your submission will be reviewed by the registrar. Check your dashboard for status updates.</p><div class="callout">Need help choosing courses? Contact your academic adviser before submitting.</div></section></aside></div>`;
  }

  // ---------------------------------------------------------------------------
  // Page navigation and data loading
  // ---------------------------------------------------------------------------
  function showPage(html, page) { $('#pageContent').innerHTML = html; $$('.nav-link').forEach(a => a.classList.toggle('active', a.dataset.page === page)); const active = $(`.nav-link[data-page="${page}"]`); $('#crumbTitle').textContent = active?.textContent.trim().replace(/Open$/, '').trim() || (page === 'requests' ? 'Pending requests' : 'Dashboard'); }
  async function loadDashboard() { showPage(`${heading('Your dashboard', 'Loading your information…')}<section class="card">${loading()}</section>`, 'dashboard'); try { const data = await api('/dashboard'); showPage(renderDashboard(data || {}), 'dashboard'); } catch (e) { showPage(renderDashboard({}), 'dashboard'); toast('Dashboard data unavailable', e.message, 'error'); } }
  async function loadRows(page = state.page, force = false) {
    state.page = page; state.requestType = page === 'enrollment' || page === 'requests' ? 'requests' : page === 'subjects' ? 'subjects' : 'students';
    const endpoint = page === 'enrollment' ? '/enrollments' : state.requestType === 'requests' ? '/enrollments?status=pending' : state.requestType === 'subjects' ? '/subjects' : '/students';
    if (state.recordsLoaded && !force && state.recordsPage === page) { showPage(renderTablePage(), page); bindTable(); return; }
    state.loading = true; showPage(`${heading(page === 'requests' ? 'Pending requests' : page === 'subjects' ? 'Subject catalog' : 'Student directory', 'Loading records…')}<section class="card">${loading()}</section>`, page);
    try { const data = await api(endpoint); state.records = Array.isArray(data) ? data : (data?.data || data?.items || []); state.recordsLoaded = true; state.recordsPage = page; }
    catch (e) { state.records = []; state.recordsLoaded = false; toast('Could not load records', e.message, 'error'); }
    state.loading = false; showPage(renderTablePage(), page); bindTable();
  }
  async function loadSubjects() {
    if (state.subjects.length) return true;
    try { const data = await api('/subjects'); const rows = Array.isArray(data) ? data : data?.data || data?.items || []; state.subjects = rows.map((s, i) => ({ ...s, id: s.id ?? s.subject_id ?? i + 1, code: s.code ?? s.subject_code ?? `SUBJ-${s.subject_id ?? i + 1}`, name: s.name ?? s.subject_name ?? s.description ?? 'Untitled subject' })); return true; }
    catch (e) { state.subjects = []; toast('Subject catalog unavailable', e.message, 'error'); return false; }
  }
  async function loadPrograms() {
    if (state.programs.length) return true;
    const fromProfile = state.profile?.programs;
    if (Array.isArray(fromProfile) && fromProfile.length) { state.programs = fromProfile; return true; }
    try { const data = await api('/programs'); state.programs = Array.isArray(data) ? data : data?.data || data?.items || []; return true; }
    catch (e) { state.programs = []; toast('Programs unavailable', 'The programs table may contain data, but the PHP /api/programs endpoint is not returning it.', 'error'); return false; }
  }
  async function go(page) {
    if (isAdmin() && page !== 'enrollment') page = 'enrollment';
    if (!isAdmin() && ['students','requests'].includes(page)) page = 'dashboard';
    state.page = page;
    if (page === 'dashboard') return loadDashboard();
    if (page === 'enrollment') { if (isAdmin()) return loadRows('enrollment'); state.step = 1; showPage(`${heading('Enrollment', 'Loading your enrollment details…')}<section class="card">${loading()}</section>`, page); try { const d = await api('/enrollment/current'); if (d?.student) state.studentData = { ...d.student }; if (d?.academic) state.academicData = { ...d.academic }; if (Array.isArray(d?.selected_subjects)) state.selected = new Set(d.selected_subjects.map(x => String(typeof x === 'object' ? x.id : x))); if (['Pending','Approved'].includes(d?.status)) { showPage(`${heading('Enrollment status', 'Your current term application')}<section class="card"><div class="empty-state"><span>✓</span><b>${escapeHtml(d.status)} enrollment</b><p>${d.status === 'Pending' ? 'Your application is waiting for administrator review.' : 'Your enrollment has been approved.'}</p><a class="button button-primary" href="#dashboard">Return to dashboard</a></div></section>`, page); return; } } catch (e) { toast('Could not load enrollment', e.message, 'error'); } await Promise.all([loadPrograms(), loadSubjects()]); showPage(renderWizard(), page); bindWizard(); return; }
    if (['students','requests','subjects'].includes(page)) { state.search = ''; state.filter = 'all'; state.pageNumber = 1; return loadRows(page); }
  }

  // ---------------------------------------------------------------------------
  // Table and enrollment event handlers
  // ---------------------------------------------------------------------------
  function bindTable() {
    $('#tableSearch')?.addEventListener('input', e => { state.search = e.target.value; state.pageNumber = 1; const pos = e.target.selectionStart; showPage(renderTablePage(), state.page); bindTable(); const input = $('#tableSearch'); input?.focus(); input?.setSelectionRange(pos, pos); });
    $('#statusFilter')?.addEventListener('change', e => { state.filter = e.target.value; state.pageNumber = 1; showPage(renderTablePage(), state.page); bindTable(); });
    $$('th[data-sort]').forEach(th => th.addEventListener('click', () => { const key = th.dataset.sort; state.direction = state.sort === key ? -state.direction : 1; state.sort = key; showPage(renderTablePage(), state.page); bindTable(); }));
    $$('[data-page]').forEach(btn => btn.addEventListener('click', () => { state.pageNumber = btn.dataset.page === 'prev' ? state.pageNumber - 1 : btn.dataset.page === 'next' ? state.pageNumber + 1 : Number(btn.dataset.page); showPage(renderTablePage(), state.page); bindTable(); }));
    $$('[data-action="refresh"]').forEach(btn => btn.addEventListener('click', () => loadRows(state.page, true)));
    $$('[data-action="view"]').forEach(btn => btn.addEventListener('click', () => openStudent(btn.dataset.id)));
    $$('[data-action="approve"],[data-action="reject"]').forEach(btn => btn.addEventListener('click', () => confirmRequest(btn.dataset.action, btn.dataset.id)));
  }
  async function openStudent(id) {
    const row = state.records.find(r => String(r.id) === String(id)); if (!row) return;
    $('#detailContent').innerHTML = `<p class="eyebrow">STUDENT RECORD</p><h2>${escapeHtml(row.name || 'Student')}</h2><p>Student details and enrollment status.</p><div class="modal-detail"><div><small>Email</small><b>${escapeHtml(row.email || '—')}</b></div><div><small>Student number</small><b>${escapeHtml(row.student_number || row.student_id || '—')}</b></div><div><small>Program</small><b>${escapeHtml(row.program || '—')}</b></div><div><small>Status</small>${status(row.status || row.enrollment_status)}</div><div><small>Year level</small><b>${escapeHtml(row.year_level || '—')}</b></div><div><small>Registered</small><b>${escapeHtml(row.created_at || row.registered_at || '—')}</b></div></div>`;
    $('#detailDialog').showModal();
  }
  function bindWizard() {
    $('#subjectSearch')?.addEventListener('input', e => { state.subjectSearch = e.target.value; const p = e.target.selectionStart; showPage(renderWizard(), 'enrollment'); bindWizard(); const el = $('#subjectSearch'); el?.focus(); el?.setSelectionRange(p, p); });
    $$('[data-subject]').forEach(check => check.addEventListener('change', () => { const id = check.dataset.subject, sub = state.subjects.find(s => String(s.id) === id); if (check.checked) { const conflict = state.subjects.filter(s => state.selected.has(String(s.id))).find(s => subjectConflict(s, sub)); if (conflict) { toast('Schedule conflict', `${sub.code} overlaps with ${conflict.code}.`, 'error'); return; } state.selected.add(id); } else state.selected.delete(id); showPage(renderWizard(), 'enrollment'); bindWizard(); }));
    $$('[data-goto]').forEach(btn => btn.addEventListener('click', () => { state.step = Number(btn.dataset.goto); showPage(renderWizard(), 'enrollment'); bindWizard(); }));
    $('[data-action="wizard-back"]')?.addEventListener('click', () => { if (state.step > 1) state.step--; showPage(renderWizard(), 'enrollment'); bindWizard(); });
    $('[data-action="wizard-next"]')?.addEventListener('click', wizardNext);
  }
  function collectFields(step) {
    const names = step === 1 ? ['name','email','student_number','phone','address'] : ['program','year_level','school_year','semester'];
    const dest = step === 1 ? state.studentData : state.academicData;
    for (const name of names) { const el = $(`[name="${name}"]`); if (el) { dest[name] = el.value.trim(); if (name === 'program') dest.program_name = el.selectedOptions?.[0]?.textContent?.trim() || ''; if (el.required && !el.reportValidity()) return false; } }
    return true;
  }
  async function wizardNext() {
    if (state.step === 1) { if (!collectFields(state.step)) return; const btn = $('[data-action="wizard-next"]'); btn.disabled = true; try { await api('/profile', { method: 'POST', body: state.studentData }); state.profile = { ...state.profile, name: state.studentData.name }; } catch (e) { btn.disabled = false; if (e.message !== 'Please sign in first.') toast('Profile could not be saved', e.message, 'error'); return; } state.step++; showPage(renderWizard(), 'enrollment'); bindWizard(); return; }
    if (state.step === 2) { if (!collectFields(state.step)) return; state.step++; showPage(renderWizard(), 'enrollment'); bindWizard(); return; }
    if (state.step === 3) { if (!state.selected.size) return toast('Choose at least one subject', 'Select a subject before continuing.', 'error'); const total = state.subjects.filter(s => state.selected.has(String(s.id))).reduce((n, s) => n + Number(s.units || 0), 0); if (total > Number(state.profile?.max_units || 24)) return toast('Unit limit exceeded', 'Remove a subject to stay within your allowed course load.', 'error'); state.step++; showPage(renderWizard(), 'enrollment'); bindWizard(); return; }
    if (state.step === 4) { state.step++; showPage(renderWizard(), 'enrollment'); bindWizard(); return; }
    if (state.step === 5) {
      const btn = $('[data-action="wizard-next"]'); btn.disabled = true; btn.textContent = 'Submitting…';
      try { await api('/enrollments', { method: 'POST', body: { student: state.studentData, academic: state.academicData, subject_ids: [...state.selected] } }); toast('Enrollment submitted', 'Your enrollment has been sent to the registrar for review.'); state.recordsLoaded = false; await loadDashboard(); }
      catch (e) { toast('Submission failed', e.message, 'error'); btn.disabled = false; btn.textContent = 'Submit enrollment'; }
    }
  }

  // ---------------------------------------------------------------------------
  // Dialogs, profile setup, and global event wiring
  // ---------------------------------------------------------------------------
  function askConfirm(title, message, confirmLabel, callback, danger = true) {
    $('#dialogTitle').textContent = title; $('#dialogMessage').textContent = message; $('#dialogConfirm').textContent = confirmLabel; $('#dialogConfirm').className = `button ${danger ? 'button-danger' : 'button-primary'}`;
    state.pendingConfirm = callback; $('#confirmDialog').showModal();
  }
  function confirmRequest(action, id) {
    const reject = action === 'reject';
    askConfirm(reject ? 'Reject enrollment request?' : 'Approve enrollment request?', reject ? 'This will mark the request as rejected. The student can contact the registrar if they need help.' : 'This will approve the selected enrollment request.', reject ? 'Reject request' : 'Approve request', async () => {
      try { await api(`/enrollments/${encodeURIComponent(id)}/${reject ? 'reject' : 'approve'}`, { method: 'POST', body: {} }); toast(reject ? 'Request rejected' : 'Request approved', 'The student enrollment record has been updated.'); state.recordsLoaded = false; await loadRows(state.page, true); }
      catch (e) { toast('Action failed', e.message, 'error'); }
    }, reject);
  }
  function setProfile(profile) {
    state.profile = profile || {}; state.admin = Boolean(profile?.is_admin) || ['admin','administrator','registrar'].includes(String(profile?.role || '').toLowerCase());
    const name = displayName(); $('#topName').textContent = name; $('#menuName').textContent = name; $('#avatarInitials').textContent = initials(name); $('#topRole').textContent = profile?.role || 'Student'; $('#menuEmail').textContent = profile?.email || 'Signed in';
    if (typeof profile?.enrollment_open === 'boolean') { $('#enrollmentPeriod').lastChild.textContent = profile.enrollment_open ? 'Enrollment is open' : 'Enrollment is closed'; if (!profile.enrollment_open) $('#enrollmentPeriod .status-pulse').style.background = '#a4adb6'; }
    if (state.admin) { $('#pendingDot').style.display = 'none'; $('#notificationButton').style.display = 'none'; $$('.nav-link').forEach(a => { if (a.dataset.page !== 'enrollment') a.style.display = 'none'; }); const enrollmentLink = $('.nav-link[data-page="enrollment"]'); if (enrollmentLink) enrollmentLink.innerHTML = '<span class="nav-icon">▤</span>All enrollees'; }
    else { $('#pendingDot').style.display = 'none'; $$('.nav-link[data-page="students"], .nav-link[data-page="requests"]').forEach(a => a.style.display = 'none'); }
  }
  function wireGlobal() {
    document.addEventListener('click', e => { const link = e.target.closest('a[data-page]'); if (!link) return; e.preventDefault(); const page = link.dataset.page; if ((page === 'students' || page === 'requests') && !isAdmin()) return toast('Admin access required', 'This section is available to registrar staff.', 'error'); history.pushState({ page }, '', `#${page}`); closeSidebar(); go(page); });
    const routeFromHash = () => { let page = location.hash.slice(1) || 'dashboard'; if (!['dashboard','enrollment','students','requests','subjects'].includes(page)) return; if (isAdmin() && page !== 'enrollment') { page = 'enrollment'; history.replaceState({}, '', '#enrollment'); } if (['students','requests'].includes(page) && !isAdmin()) { history.replaceState({}, '', '#dashboard'); return toast('Admin access required', 'This section is available to registrar staff.', 'error'); } go(page); };
    window.addEventListener('popstate', routeFromHash); window.addEventListener('hashchange', routeFromHash);
    $('#menuToggle').addEventListener('click', () => { $('#sidebar').classList.toggle('mobile-open'); $('#mobileScrim').classList.toggle('visible'); });
    $('#mobileScrim').addEventListener('click', closeSidebar);
    $('#themeToggle').addEventListener('click', () => { document.documentElement.classList.toggle('dark'); const on = document.documentElement.classList.contains('dark'); localStorage.setItem('luneta-theme', on ? 'dark' : 'light'); $('#themeState').textContent = on ? 'Dark' : 'Light'; });
    const savedTheme = localStorage.getItem('luneta-theme') || localStorage.getItem('northstar-theme');
    if (savedTheme === 'dark') { document.documentElement.classList.add('dark'); $('#themeState').textContent = 'Dark'; }
    $('#profileButton').addEventListener('click', () => { const open = $('#profileMenu').classList.toggle('open'); $('#profileButton').setAttribute('aria-expanded', String(open)); });
    document.addEventListener('click', e => { if (!e.target.closest('.profile-wrap')) { $('#profileMenu').classList.remove('open'); $('#profileButton').setAttribute('aria-expanded','false'); } });
    $('#notificationButton').addEventListener('click', async () => { try { const data = await api('/notifications'); const items = Array.isArray(data) ? data : data?.data || []; toast(items.length ? 'Notifications' : 'You’re all caught up', items.length ? items.slice(0, 2).map(n => n.message || n.title).join(' · ') : 'There are no new notifications.'); } catch (e) { toast('Notifications unavailable', e.message, 'error'); } });
    $('#dialogCancel').addEventListener('click', () => { state.pendingConfirm = null; $('#confirmDialog').close(); });
    $('#dialogConfirm').addEventListener('click', async () => { const pending = state.pendingConfirm; state.pendingConfirm = null; $('#confirmDialog').close(); if (pending) await pending(); });
    $('#confirmDialog').addEventListener('close', () => { state.pendingConfirm = null; }); $('#detailClose').addEventListener('click', () => $('#detailDialog').close());
    $('#confirmDialog').addEventListener('click', e => { if (e.target === $('#confirmDialog')) $('#confirmDialog').close(); });
    $$('[data-profile-action]').forEach(btn => btn.addEventListener('click', async () => { const action = btn.dataset.profileAction; $('#profileMenu').classList.remove('open'); if (action === 'profile') { $('#detailContent').innerHTML = `<p class="eyebrow">MY PROFILE</p><h2>${escapeHtml(displayName())}</h2><div class="modal-detail"><div><small>Email</small><b>${escapeHtml(state.profile?.email || '—')}</b></div><div><small>Student number</small><b>${escapeHtml(state.profile?.student_number || '—')}</b></div><div><small>Program</small><b>${escapeHtml(state.profile?.program || '—')}</b></div></div>`; $('#detailDialog').showModal(); } else askConfirm('Sign out?', 'You will be signed out of the student portal.', 'Sign out', async () => { try { await api('/logout', { method: 'POST', body: {} }); window.location.replace(`${API.replace(/\/api$/, '')}/login.php`); } catch (e) { toast('Could not sign out', e.message, 'error'); } }, false); }));
  }
  function closeSidebar() { $('#sidebar').classList.remove('mobile-open'); $('#mobileScrim').classList.remove('visible'); }
  async function init() {
    wireGlobal();
    try { const profile = await api('/me'); setProfile(profile?.data || profile || {}); }
    catch (_) { window.location.replace(`${API.replace(/\/api$/, '')}/login.php`); return; }
    const requested = location.hash.slice(1) || 'dashboard'; const first = state.admin ? 'enrollment' : requested; await go(['dashboard','enrollment','students','requests','subjects'].includes(first) ? first : 'dashboard'); if (state.admin) history.replaceState({}, '', '#enrollment');
  }
  init();
})();
