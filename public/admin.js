const adminState = {
  apps: [],
  search: '',
  selectedAppFile: null,
  selectedIconFile: null,
};

const els = {
  brandMark: document.getElementById('brandMark'),
  storeName: document.getElementById('storeName'),
  authGate: document.getElementById('authGate'),
  defaultPinNotice: document.getElementById('defaultPinNotice'),
  loginForm: document.getElementById('loginForm'),
  pinInput: document.getElementById('pinInput'),
  loginError: document.getElementById('loginError'),
  logoutBtn: document.getElementById('logoutBtn'),
  dashboardContent: document.getElementById('dashboardContent'),

  statPublished: document.getElementById('statPublished'),
  statDrafts: document.getElementById('statDrafts'),
  statDownloads: document.getElementById('statDownloads'),
  statStorage: document.getElementById('statStorage'),
  statRating: document.getElementById('statRating'),
  statReviews: document.getElementById('statReviews'),
  topAppsChart: document.getElementById('topAppsChart'),

  formTitle: document.getElementById('formTitle'),
  cancelEditBtn: document.getElementById('cancelEditBtn'),
  appForm: document.getElementById('appForm'),
  editingAppId: document.getElementById('editingAppId'),
  appName: document.getElementById('appName'),
  appDeveloper: document.getElementById('appDeveloper'),
  appPlatform: document.getElementById('appPlatform'),
  appCategory: document.getElementById('appCategory'),
  appVersion: document.getElementById('appVersion'),
  appAccent: document.getElementById('appAccent'),
  appTagline: document.getElementById('appTagline'),
  appDescription: document.getElementById('appDescription'),
  appChangelog: document.getElementById('appChangelog'),
  appWebUrl: document.getElementById('appWebUrl'),
  appStatus: document.getElementById('appStatus'),
  appFeatured: document.getElementById('appFeatured'),
  submitAppBtn: document.getElementById('submitAppBtn'),
  uploadStatusText: document.getElementById('uploadStatusText'),
  uploadProgressWrap: document.getElementById('uploadProgressWrap'),
  uploadProgressFill: document.getElementById('uploadProgressFill'),

  appFileDrop: document.getElementById('appFileDrop'),
  appFileInput: document.getElementById('appFileInput'),
  appFileLabel: document.getElementById('appFileLabel'),
  iconFileDrop: document.getElementById('iconFileDrop'),
  iconFileInput: document.getElementById('iconFileInput'),
  iconFileLabel: document.getElementById('iconFileLabel'),
  iconPreview: document.getElementById('iconPreview'),

  adminSearch: document.getElementById('adminSearch'),
  appsTableBody: document.getElementById('appsTableBody'),

  settingsForm: document.getElementById('settingsForm'),
  settingStoreName: document.getElementById('settingStoreName'),
  settingNewPin: document.getElementById('settingNewPin'),
  toastContainer: document.getElementById('toastContainer'),
};

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatBytes(bytes) {
  const num = Number(bytes || 0);
  if (num === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const idx = Math.min(units.length - 1, Math.floor(Math.log(num) / Math.log(1024)));
  return `${(num / Math.pow(1024, idx)).toFixed(idx === 0 ? 0 : 1)} ${units[idx]}`;
}

function showToast(message) {
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.textContent = message;
  els.toastContainer.appendChild(toast);
  setTimeout(() => toast.remove(), 3200);
}

async function fetchStoreMeta() {
  try {
    const res = await fetch('/api/store');
    if (!res.ok) return;
    const data = await res.json();
    if (data.storeName) {
      els.storeName.textContent = data.storeName;
      els.brandMark.textContent = data.storeName.charAt(0).toUpperCase();
      els.settingStoreName.value = data.storeName;
      document.title = `Developer Portal — ${data.storeName}`;
    }
    els.defaultPinNotice.style.display = data.usingDefaultPin ? 'block' : 'none';
  } catch {
    // ignore
  }
}

async function checkSession() {
  const res = await fetch('/api/auth/session');
  const data = await res.json();
  if (data.authenticated) {
    els.authGate.style.display = 'none';
    els.dashboardContent.style.display = 'block';
    els.logoutBtn.style.display = 'inline-flex';
    await loadDashboard();
  } else {
    els.authGate.style.display = 'block';
    els.dashboardContent.style.display = 'none';
    els.logoutBtn.style.display = 'none';
  }
}

async function loadDashboard() {
  const [statsRes, appsRes] = await Promise.all([
    fetch('/api/stats'),
    fetch('/api/apps?includeDrafts=true&sort=newest'),
  ]);

  if (statsRes.status === 401 || appsRes.status === 401) {
    await checkSession();
    return;
  }

  const stats = await statsRes.json();
  const appsData = await appsRes.json();
  adminState.apps = appsData.apps || [];

  els.statPublished.textContent = stats.publishedCount ?? 0;
  els.statDrafts.textContent = `${stats.draftCount ?? 0} drafts`;
  els.statDownloads.textContent = stats.totalDownloads ?? 0;
  els.statStorage.textContent = formatBytes(stats.totalStorageBytes || 0);
  els.statRating.textContent = stats.totalReviews ? `★ ${stats.avgRating}` : '—';
  els.statReviews.textContent = `${stats.totalReviews ?? 0} reviews`;

  renderTopChart(stats.topApps || []);
  renderTable();
}

function renderTopChart(topApps) {
  if (!topApps.length) {
    els.topAppsChart.innerHTML = `<p style="color:var(--text-muted); font-size:0.88rem;">No apps published yet.</p>`;
    return;
  }
  const maxDl = Math.max(1, ...topApps.map((a) => Number(a.downloads || 0)));
  els.topAppsChart.innerHTML = topApps
    .map((app) => {
      const pct = Math.round((Number(app.downloads || 0) / maxDl) * 100);
      return `
        <div class="chart-row">
          <div style="white-space:nowrap; overflow:hidden; text-overflow:ellipsis;" title="${escapeHtml(app.name)}">${escapeHtml(app.name)}</div>
          <div class="chart-track"><div class="chart-fill" style="width:${pct}%"></div></div>
          <div style="text-align:right; color:var(--text-secondary); font-family:var(--font-mono); font-size:0.8rem;">${app.downloads}</div>
        </div>
      `;
    })
    .join('');
}

function renderTable() {
  const q = adminState.search.trim().toLowerCase();
  const list = q
    ? adminState.apps.filter((a) =>
        [a.name, a.platform, a.category, a.developer].some((v) => (v || '').toLowerCase().includes(q))
      )
    : adminState.apps;

  if (!list.length) {
    els.appsTableBody.innerHTML = `
      <tr><td colspan="7" style="text-align:center; color:var(--text-muted); padding:28px;">No apps match your filter.</td></tr>
    `;
    return;
  }

  els.appsTableBody.innerHTML = list
    .map(
      (app) => `
      <tr>
        <td>
          <div style="font-weight:700;">
            ${escapeHtml(app.name)}
            ${app.featured ? '<span style="color:var(--accent-amber); margin-left:4px;" title="Featured">★</span>' : ''}
          </div>
          <div style="font-size:0.78rem; color:var(--text-muted);">${escapeHtml(app.category)} • ${escapeHtml(app.fileName || app.webUrl || 'No file')}</div>
        </td>
        <td><span class="badge badge-platform">${escapeHtml(app.platform)}</span></td>
        <td style="font-family:var(--font-mono); font-size:0.82rem;">v${escapeHtml(app.version)}</td>
        <td>${app.fileSize ? formatBytes(app.fileSize) : 'Web'}</td>
        <td>${app.downloads}</td>
        <td>
          <span class="badge ${app.status === 'published' ? 'badge-published' : 'badge-draft'}">
            ${app.status === 'published' ? 'Published' : 'Draft'}
          </span>
        </td>
        <td>
          <div style="display:flex; gap:6px; flex-wrap:wrap;">
            <button class="btn btn-secondary btn-sm" data-edit-id="${escapeHtml(app.id)}">Edit</button>
            <button class="btn btn-secondary btn-sm" data-toggle-status="${escapeHtml(app.id)}">
              ${app.status === 'published' ? 'Unpublish' : 'Publish'}
            </button>
            <button class="btn btn-ghost btn-sm" data-copy-link="${escapeHtml(app.id)}">Link</button>
            <button class="btn btn-danger btn-sm" data-delete-id="${escapeHtml(app.id)}">Delete</button>
          </div>
        </td>
      </tr>
    `
    )
    .join('');
}

function bindDropzone(dropEl, inputEl, onFile) {
  dropEl.addEventListener('click', () => inputEl.click());
  inputEl.addEventListener('change', () => {
    if (inputEl.files && inputEl.files[0]) onFile(inputEl.files[0]);
  });
  dropEl.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropEl.classList.add('dragover');
  });
  dropEl.addEventListener('dragleave', () => dropEl.classList.remove('dragover'));
  dropEl.addEventListener('drop', (e) => {
    e.preventDefault();
    dropEl.classList.remove('dragover');
    if (e.dataTransfer.files && e.dataTransfer.files[0]) onFile(e.dataTransfer.files[0]);
  });
}

bindDropzone(els.appFileDrop, els.appFileInput, (file) => {
  adminState.selectedAppFile = file;
  els.appFileLabel.innerHTML = `<strong style="color:var(--text-primary);">${escapeHtml(file.name)}</strong> (${formatBytes(file.size)})`;
});

bindDropzone(els.iconFileDrop, els.iconFileInput, (file) => {
  adminState.selectedIconFile = file;
  els.iconFileLabel.textContent = file.name;
  const reader = new FileReader();
  reader.onload = () => {
    els.iconPreview.src = reader.result;
    els.iconPreview.style.display = 'block';
  };
  reader.readAsDataURL(file);
});

function resetForm() {
  els.appForm.reset();
  els.editingAppId.value = '';
  els.appVersion.value = '1.0.0';
  els.appAccent.value = '#6366f1';
  adminState.selectedAppFile = null;
  adminState.selectedIconFile = null;
  els.appFileLabel.innerHTML = 'Drag &amp; drop app file here or <strong style="color:var(--accent-cyan);">browse</strong>';
  els.iconFileLabel.innerHTML = 'Drop icon image or <strong style="color:var(--accent-cyan);">browse</strong>';
  els.iconPreview.style.display = 'none';
  els.formTitle.textContent = 'Publish New App';
  els.submitAppBtn.textContent = 'Upload & Publish App';
  els.cancelEditBtn.style.display = 'none';
  els.uploadStatusText.textContent = '';
  els.uploadProgressWrap.style.display = 'none';
  els.uploadProgressFill.style.width = '0%';
}

function startEdit(appId) {
  const app = adminState.apps.find((a) => a.id === appId);
  if (!app) return;
  els.editingAppId.value = app.id;
  els.appName.value = app.name || '';
  els.appDeveloper.value = app.developer || '';
  els.appPlatform.value = app.platform || 'Web App';
  els.appCategory.value = app.category || 'Utilities';
  els.appVersion.value = app.version || '1.0.0';
  els.appAccent.value = app.accentColor || '#6366f1';
  els.appTagline.value = app.tagline || '';
  els.appDescription.value = app.description || '';
  els.appChangelog.value = app.changelog || '';
  els.appWebUrl.value = app.webUrl || '';
  els.appStatus.value = app.status || 'published';
  els.appFeatured.checked = Boolean(app.featured);

  adminState.selectedAppFile = null;
  adminState.selectedIconFile = null;
  els.appFileLabel.textContent = app.fileName
    ? `Current: ${app.fileName} (drop new file to replace)`
    : 'Drop app file to attach (optional)';

  if (app.iconUrl) {
    els.iconPreview.src = app.iconUrl;
    els.iconPreview.style.display = 'block';
    els.iconFileLabel.textContent = 'Drop new icon to replace';
  } else {
    els.iconPreview.style.display = 'none';
  }

  els.formTitle.textContent = `Editing: ${app.name}`;
  els.submitAppBtn.textContent = 'Save Changes';
  els.cancelEditBtn.style.display = 'inline-flex';
  window.scrollTo({ top: els.appForm.offsetTop - 90, behavior: 'smooth' });
}

els.cancelEditBtn.addEventListener('click', resetForm);

els.loginForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  els.loginError.style.display = 'none';
  const pin = els.pinInput.value;
  try {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin }),
    });
    if (!res.ok) {
      const err = await res.json();
      els.loginError.textContent = err.error || 'Invalid PIN';
      els.loginError.style.display = 'block';
      return;
    }
    els.pinInput.value = '';
    await checkSession();
  } catch {
    els.loginError.textContent = 'Server connection error';
    els.loginError.style.display = 'block';
  }
});

els.logoutBtn.addEventListener('click', async () => {
  await fetch('/api/auth/logout', { method: 'POST' });
  await checkSession();
});

els.appForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const editId = els.editingAppId.value.trim();

  if (!editId && !adminState.selectedAppFile && !els.appWebUrl.value.trim()) {
    showToast('Please attach an app file or enter a Live Web App URL');
    return;
  }

  const formData = new FormData();
  formData.append('name', els.appName.value.trim());
  formData.append('developer', els.appDeveloper.value.trim());
  formData.append('platform', els.appPlatform.value);
  formData.append('category', els.appCategory.value);
  formData.append('version', els.appVersion.value.trim() || '1.0.0');
  formData.append('accentColor', els.appAccent.value);
  formData.append('tagline', els.appTagline.value.trim());
  formData.append('description', els.appDescription.value.trim());
  formData.append('changelog', els.appChangelog.value.trim());
  formData.append('webUrl', els.appWebUrl.value.trim());
  formData.append('status', els.appStatus.value);
  formData.append('featured', els.appFeatured.checked ? 'true' : 'false');

  if (adminState.selectedAppFile) formData.append('appFile', adminState.selectedAppFile);
  if (adminState.selectedIconFile) formData.append('iconFile', adminState.selectedIconFile);

  const xhr = new XMLHttpRequest();
  const method = editId ? 'PATCH' : 'POST';
  const endpoint = editId ? `/api/apps/${encodeURIComponent(editId)}` : '/api/apps';

  els.submitAppBtn.disabled = true;
  els.uploadProgressWrap.style.display = 'block';
  els.uploadStatusText.textContent = 'Uploading...';

  xhr.upload.onprogress = (ev) => {
    if (ev.lengthComputable) {
      const pct = Math.round((ev.loaded / ev.total) * 100);
      els.uploadProgressFill.style.width = `${pct}%`;
      els.uploadStatusText.textContent = `Uploading ${pct}%`;
    }
  };

  xhr.onload = async () => {
    els.submitAppBtn.disabled = false;
    if (xhr.status >= 200 && xhr.status < 300) {
      showToast(editId ? 'App updated!' : 'App published successfully!');
      resetForm();
      await loadDashboard();
    } else {
      let msg = 'Upload failed';
      try {
        msg = JSON.parse(xhr.responseText).error || msg;
      } catch {
        // ignore
      }
      els.uploadStatusText.textContent = msg;
      showToast(msg);
    }
  };

  xhr.onerror = () => {
    els.submitAppBtn.disabled = false;
    els.uploadStatusText.textContent = 'Network error during upload';
    showToast('Network error during upload');
  };

  xhr.open(method, endpoint);
  xhr.send(formData);
});

els.appsTableBody.addEventListener('click', async (e) => {
  const editBtn = e.target.closest('[data-edit-id]');
  if (editBtn) {
    startEdit(editBtn.getAttribute('data-edit-id'));
    return;
  }

  const toggleBtn = e.target.closest('[data-toggle-status]');
  if (toggleBtn) {
    const id = toggleBtn.getAttribute('data-toggle-status');
    const app = adminState.apps.find((a) => a.id === id);
    if (!app) return;
    const nextStatus = app.status === 'published' ? 'draft' : 'published';
    const res = await fetch(`/api/apps/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.ok) {
      showToast(`App marked as ${nextStatus}`);
      await loadDashboard();
    }
    return;
  }

  const copyBtn = e.target.closest('[data-copy-link]');
  if (copyBtn) {
    const id = copyBtn.getAttribute('data-copy-link');
    const url = `${window.location.origin}/?app=${encodeURIComponent(id)}`;
    try {
      await navigator.clipboard.writeText(url);
      showToast('Public app link copied!');
    } catch {
      showToast(url);
    }
    return;
  }

  const delBtn = e.target.closest('[data-delete-id]');
  if (delBtn) {
    const id = delBtn.getAttribute('data-delete-id');
    const app = adminState.apps.find((a) => a.id === id);
    if (!app || !confirm(`Delete "${app.name}" and its uploaded files permanently?`)) return;
    const res = await fetch(`/api/apps/${encodeURIComponent(id)}`, { method: 'DELETE' });
    if (res.ok) {
      showToast('App deleted');
      if (els.editingAppId.value === id) resetForm();
      await loadDashboard();
    }
  }
});

els.adminSearch.addEventListener('input', () => {
  adminState.search = els.adminSearch.value;
  renderTable();
});

els.settingsForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const payload = {
    storeName: els.settingStoreName.value.trim(),
  };
  if (els.settingNewPin.value.trim()) {
    payload.newPin = els.settingNewPin.value.trim();
  }
  const res = await fetch('/api/settings', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (res.ok) {
    els.settingNewPin.value = '';
    showToast('Settings saved!');
    await fetchStoreMeta();
  } else {
    showToast('Failed to update settings');
  }
});

(async function init() {
  await fetchStoreMeta();
  await checkSession();
})();
