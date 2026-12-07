const state = {
  apps: [],
  platform: 'All',
  category: 'All',
  sort: 'popular',
  search: '',
  selectedAppId: null,
  deferredPrompt: null,
};

const els = {
  brandMark: document.getElementById('brandMark'),
  storeName: document.getElementById('storeName'),
  searchInput: document.getElementById('searchInput'),
  platformPills: document.getElementById('platformPills'),
  categorySelect: document.getElementById('categorySelect'),
  sortSelect: document.getElementById('sortSelect'),
  heroSection: document.getElementById('heroSection'),
  appsGrid: document.getElementById('appsGrid'),
  appsCount: document.getElementById('appsCount'),
  catalogTitle: document.getElementById('catalogTitle'),
  modalBackdrop: document.getElementById('appModalBackdrop'),
  modalContent: document.getElementById('appModalContent'),
  installGuideBackdrop: document.getElementById('installGuideBackdrop'),
  howToInstallBtn: document.getElementById('howToInstallBtn'),
  closeInstallGuideBtn: document.getElementById('closeInstallGuideBtn'),
  toastContainer: document.getElementById('toastContainer'),
  installStoreBtn: document.getElementById('installStoreBtn'),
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
  if (num === 0) return 'Web App';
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

function renderIcon(app, large = false) {
  const cls = large ? 'app-icon lg' : 'app-icon';
  if (app.iconUrl) {
    return `<div class="${cls}"><img src="${escapeHtml(app.iconUrl)}" alt="${escapeHtml(app.name)} icon" /></div>`;
  }
  const color = app.accentColor || '#6366f1';
  const initial = (app.name || 'A').trim().charAt(0).toUpperCase();
  return `<div class="${cls}" style="background: linear-gradient(135deg, ${escapeHtml(color)}, #0ea5e9);">${escapeHtml(initial)}</div>`;
}

function getInstallTip(platform) {
  switch (platform) {
    case 'Android':
      return 'Download the .apk file and open it on your Android device. Enable "Install from Unknown Sources" if prompted.';
    case 'Windows':
      return 'Download the installer package (.exe / .msi / .zip) and run it to install on Windows 10 or 11.';
    case 'macOS':
      return 'Open the downloaded .dmg or .zip package and drag the application into your Applications folder.';
    case 'Web App':
      return 'Click "Launch & Use App" to run immediately in your browser, or download the offline bundle.';
    default:
      return 'Download the package directly and extract or run the executable for your device.';
  }
}

async function fetchStoreMeta() {
  try {
    const res = await fetch('/api/store');
    if (!res.ok) return;
    const data = await res.json();
    if (data.storeName) {
      els.storeName.textContent = data.storeName;
      els.brandMark.textContent = data.storeName.charAt(0).toUpperCase();
      document.title = `${data.storeName} — Mini App Store`;
    }
  } catch {
    // ignore
  }
}

async function fetchApps() {
  const params = new URLSearchParams();
  if (state.platform !== 'All') params.set('platform', state.platform);
  if (state.category !== 'All') params.set('category', state.category);
  if (state.sort) params.set('sort', state.sort);
  if (state.search.trim()) params.set('search', state.search.trim());

  try {
    const res = await fetch(`/api/apps?${params.toString()}`);
    const data = await res.json();
    state.apps = data.apps || [];
    renderHero();
    renderGrid();

    if (state.selectedAppId) {
      const match = state.apps.find((a) => a.id === state.selectedAppId);
      if (match) renderModal(match);
    }
  } catch {
    showToast('Failed to load apps from server');
  }
}

function renderHero() {
  const isFiltering = state.platform !== 'All' || state.category !== 'All' || state.search.trim() !== '';
  const spotlight = state.apps.find((a) => a.featured) || state.apps[0];

  if (!spotlight || isFiltering) {
    els.heroSection.style.display = 'none';
    return;
  }

  els.heroSection.style.display = 'block';
  els.heroSection.innerHTML = `
    <div class="hero-card">
      <div>
        <div class="hero-eyebrow">
          <span>★ Featured Release</span>
          <span>•</span>
          <span>v${escapeHtml(spotlight.version)}</span>
        </div>
        <div class="hero-title-row">
          ${renderIcon(spotlight, true)}
          <div>
            <h1 class="hero-title">${escapeHtml(spotlight.name)}</h1>
            <div style="color: var(--text-muted); font-size: 0.9rem;">by ${escapeHtml(spotlight.developer)}</div>
          </div>
        </div>
        <p class="hero-tagline">${escapeHtml(spotlight.tagline || spotlight.description)}</p>
        <div class="hero-meta">
          <span class="badge badge-platform">${escapeHtml(spotlight.platform)}</span>
          <span class="badge">${escapeHtml(spotlight.category)}</span>
          <span class="badge">${formatBytes(spotlight.fileSize)}</span>
          <span class="badge">${spotlight.downloads} downloads</span>
          ${spotlight.reviewCount ? `<span class="badge stat-star">★ ${spotlight.avgRating} (${spotlight.reviewCount})</span>` : ''}
        </div>
      </div>
      <div class="hero-actions">
        ${
          spotlight.canLaunch
            ? `<a href="${escapeHtml(spotlight.launchUrl)}" target="_blank" rel="noopener" class="btn btn-primary">Launch &amp; Use App</a>`
            : ''
        }
        ${
          spotlight.downloadUrl
            ? `<button class="btn ${spotlight.canLaunch ? 'btn-secondary' : 'btn-primary'}" data-download-id="${escapeHtml(spotlight.id)}">Download (${formatBytes(spotlight.fileSize)})</button>`
            : ''
        }
        <button class="btn btn-ghost btn-sm" data-open-id="${escapeHtml(spotlight.id)}">View Details &amp; Reviews</button>
      </div>
    </div>
  `;
}

function renderGrid() {
  els.appsCount.textContent = `${state.apps.length} ${state.apps.length === 1 ? 'app' : 'apps'}`;
  els.catalogTitle.textContent =
    state.platform === 'All' && state.category === 'All' && !state.search.trim()
      ? 'All Published Apps'
      : 'Filtered Results';

  if (state.apps.length === 0) {
    els.appsGrid.innerHTML = `
      <div class="empty-state" style="grid-column: 1 / -1;">
        <h3 style="margin-bottom: 8px; color: var(--text-primary);">No matching apps found</h3>
        <p style="margin-bottom: 16px;">Try clearing your search or publish a new app from the Developer Dashboard.</p>
        <a href="/admin.html" class="btn btn-primary btn-sm">Upload an App</a>
      </div>
    `;
    return;
  }

  els.appsGrid.innerHTML = state.apps
    .map(
      (app) => `
      <article class="app-card" data-open-id="${escapeHtml(app.id)}">
        <div class="app-card-head">
          ${renderIcon(app)}
          <div class="app-card-info">
            <h3 class="app-card-title">${escapeHtml(app.name)}</h3>
            <div class="app-card-dev">${escapeHtml(app.developer)} • v${escapeHtml(app.version)}</div>
          </div>
        </div>
        <p class="app-card-tagline">${escapeHtml(app.tagline || app.description || 'Ready to download and use.')}</p>
        <div class="app-card-badges">
          ${
            Array.isArray(app.platforms) && app.platforms.length
              ? app.platforms.map((p) => `<span class="badge badge-platform">${escapeHtml(p)}</span>`).join('')
              : `<span class="badge badge-platform">${escapeHtml(app.platform)}</span>`
          }
          <span class="badge">${escapeHtml(app.category)}</span>
          <span class="badge">${formatBytes(app.fileSize)}</span>
        </div>
        <div class="app-card-foot">
          <div class="app-stats-inline">
            <span>↓ ${app.downloads}</span>
            <span class="stat-star">${app.reviewCount ? `★ ${app.avgRating}` : 'New'}</span>
          </div>
          <div style="display:flex; gap:8px;">
            ${
              app.canLaunch
                ? `<a href="${escapeHtml(app.launchUrl)}" target="_blank" rel="noopener" class="btn btn-primary btn-sm" onclick="event.stopPropagation()">Launch ↗️</a>`
                : ''
            }
            ${
              app.downloadUrl
                ? `<button class="btn ${app.canLaunch ? 'btn-secondary' : 'btn-primary'} btn-sm" data-download-id="${escapeHtml(app.id)}" onclick="event.stopPropagation()">Download</button>`
                : ''
            }
          </div>
        </div>
      </article>
    `
    )
    .join('');
}

function triggerDownload(appId) {
  const app = state.apps.find((a) => a.id === appId);
  const link = document.createElement('a');
  if (app && app.downloadUrl && app.downloadUrl.startsWith('/downloads/')) {
    link.href = app.downloadUrl;
    link.download = app.fileName || app.downloadUrl.split('/').pop() || 'download';
  } else {
    link.href = `/api/download/${encodeURIComponent(appId)}`;
    link.download = '';
  }
  document.body.appendChild(link);
  link.click();
  link.remove();
  showToast('Download started!');
  setTimeout(fetchApps, 700);
}

function openModal(appId) {
  const app = state.apps.find((a) => a.id === appId);
  if (!app) return;
  state.selectedAppId = appId;
  const url = new URL(window.location.href);
  url.searchParams.set('app', appId);
  window.history.replaceState({}, '', url);
  renderModal(app);
  els.modalBackdrop.classList.add('open');
  els.modalBackdrop.setAttribute('aria-hidden', 'false');
}

function closeModal() {
  state.selectedAppId = null;
  els.modalBackdrop.classList.remove('open');
  els.modalBackdrop.setAttribute('aria-hidden', 'true');
  const url = new URL(window.location.href);
  url.searchParams.delete('app');
  window.history.replaceState({}, '', url);
}

function renderModal(app) {
  const reviewsHtml =
    app.reviews && app.reviews.length
      ? app.reviews
          .map(
            (r) => `
          <div class="review-item">
            <div class="review-head">
              <strong>${escapeHtml(r.author)}</strong>
              <span class="stat-star">${'★'.repeat(r.rating)}${'☆'.repeat(5 - r.rating)}</span>
            </div>
            <p style="font-size: 0.88rem; color: var(--text-secondary);">${escapeHtml(r.comment || 'Rated this app.')}</p>
          </div>
        `
          )
          .join('')
      : `<p style="color: var(--text-muted); font-size: 0.88rem; margin-top: 8px;">No reviews yet. Be the first to rate this app!</p>`;

  els.modalContent.innerHTML = `
    <button class="modal-close" id="closeModalBtn" aria-label="Close">✕</button>
    <div style="display:flex; align-items:center; gap:18px; padding-right:36px;">
      ${renderIcon(app, true)}
      <div>
        <h2 style="font-size:1.5rem; font-weight:800;">${escapeHtml(app.name)}</h2>
        <div style="color:var(--text-secondary); font-size:0.92rem;">${escapeHtml(app.developer)} • ${escapeHtml(app.category)}</div>
      </div>
    </div>

    <div class="meta-grid">
      <div class="meta-box">
        <div class="meta-label">Platform</div>
        <div class="meta-value">${escapeHtml(Array.isArray(app.platforms) && app.platforms.length ? app.platforms.join(', ') : app.platform)}</div>
      </div>
      <div class="meta-box">
        <div class="meta-label">Version</div>
        <div class="meta-value">v${escapeHtml(app.version)}</div>
      </div>
      <div class="meta-box">
        <div class="meta-label">Size</div>
        <div class="meta-value">${formatBytes(app.fileSize)}</div>
      </div>
      <div class="meta-box">
        <div class="meta-label">Downloads</div>
        <div class="meta-value">${app.downloads}</div>
      </div>
    </div>

    <div style="display:flex; flex-wrap:wrap; gap:10px; margin-bottom:20px;">
      ${
        app.downloadUrl
          ? `<button class="btn btn-primary" data-download-id="${escapeHtml(app.id)}">Download ${escapeHtml(app.fileName || 'Package')}</button>`
          : ''
      }
      ${
        app.canLaunch
          ? `<a href="${escapeHtml(app.launchUrl)}" target="_blank" rel="noopener" class="btn ${app.downloadUrl ? 'btn-secondary' : 'btn-primary'}">Launch &amp; Use App ↗</a>`
          : ''
      }
      <button class="btn btn-ghost" id="copyShareBtn">Copy Share Link</button>
    </div>

    <div style="margin-bottom:16px;">
      <h4 style="margin-bottom:6px; font-size:0.92rem; color:var(--text-secondary);">About this app</h4>
      <p style="color:var(--text-primary); font-size:0.95rem; white-space:pre-line;">${escapeHtml(app.description || app.tagline)}</p>
    </div>

    ${
      app.changelog
        ? `<div style="margin-bottom:16px;">
            <h4 style="margin-bottom:6px; font-size:0.92rem; color:var(--text-secondary);">What's New (v${escapeHtml(app.version)})</h4>
            <p style="color:var(--text-secondary); font-size:0.9rem; white-space:pre-line;">${escapeHtml(app.changelog)}</p>
          </div>`
        : ''
    }

    <div style="margin-bottom:16px;">
      <h4 style="margin-bottom:6px; font-size:0.92rem; color:var(--text-secondary);">Install &amp; Usage Note</h4>
      <p style="color:var(--text-secondary); font-size:0.88rem;">${escapeHtml(getInstallTip(app.platform))}</p>
    </div>

    ${
      app.sha256
        ? `<div style="margin-bottom:16px;">
            <h4 style="margin-bottom:6px; font-size:0.82rem; color:var(--text-muted);">SHA-256 Checksum</h4>
            <div class="mono-box">${escapeHtml(app.sha256)}</div>
          </div>`
        : ''
    }

    <div class="reviews-section">
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
        <h3 style="font-size:1.05rem;">Ratings &amp; Reviews (${app.reviewCount || 0})</h3>
        <span class="stat-star" style="font-size:0.95rem;">${app.reviewCount ? `★ ${app.avgRating} / 5` : 'Not rated yet'}</span>
      </div>

      <form id="reviewForm" style="display:grid; gap:10px; margin-bottom:14px;">
        <div style="display:grid; grid-template-columns: 1fr 130px; gap:10px;">
          <input type="text" class="input" id="reviewAuthor" placeholder="Your name" required />
          <select class="select-input" id="reviewRating" style="height:auto;">
            <option value="5">★★★★★ (5)</option>
            <option value="4">★★★★☆ (4)</option>
            <option value="3">★★★☆☆ (3)</option>
            <option value="2">★★☆☆☆ (2)</option>
            <option value="1">★☆☆☆☆ (1)</option>
          </select>
        </div>
        <div style="display:flex; gap:10px;">
          <input type="text" class="input" id="reviewComment" placeholder="Write a short review..." />
          <button type="submit" class="btn btn-secondary btn-sm">Post</button>
        </div>
      </form>

      ${reviewsHtml}
    </div>
  `;

  document.getElementById('closeModalBtn').onclick = closeModal;
  document.getElementById('copyShareBtn').onclick = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      showToast('Share link copied to clipboard!');
    } catch {
      showToast('Copy failed — use the address bar URL');
    }
  };

  document.getElementById('reviewForm').onsubmit = async (e) => {
    e.preventDefault();
    const author = document.getElementById('reviewAuthor').value.trim();
    const rating = Number(document.getElementById('reviewRating').value);
    const comment = document.getElementById('reviewComment').value.trim();
    try {
      const res = await fetch(`/api/apps/${encodeURIComponent(app.id)}/rate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ author, rating, comment }),
      });
      if (!res.ok) throw new Error('Failed');
      showToast('Thanks for your review!');
      await fetchApps();
    } catch {
      showToast('Could not submit review');
    }
  };
}

// Event listeners
document.addEventListener('click', (e) => {
  const dlBtn = e.target.closest('[data-download-id]');
  if (dlBtn) {
    triggerDownload(dlBtn.getAttribute('data-download-id'));
    return;
  }
  const openBtn = e.target.closest('[data-open-id]');
  if (openBtn) {
    openModal(openBtn.getAttribute('data-open-id'));
  }
});

els.modalBackdrop.addEventListener('click', (e) => {
  if (e.target === els.modalBackdrop) closeModal();
});

function openInstallGuide() {
  if (!els.installGuideBackdrop) return;
  els.installGuideBackdrop.classList.add('open');
  els.installGuideBackdrop.setAttribute('aria-hidden', 'false');
}

function closeInstallGuide() {
  if (!els.installGuideBackdrop) return;
  els.installGuideBackdrop.classList.remove('open');
  els.installGuideBackdrop.setAttribute('aria-hidden', 'true');
}

if (els.howToInstallBtn) {
  els.howToInstallBtn.addEventListener('click', openInstallGuide);
}
if (els.closeInstallGuideBtn) {
  els.closeInstallGuideBtn.addEventListener('click', closeInstallGuide);
}
if (els.installGuideBackdrop) {
  els.installGuideBackdrop.addEventListener('click', (e) => {
    if (e.target === els.installGuideBackdrop) closeInstallGuide();
  });
}

document.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    els.searchInput.focus();
  }
  if (e.key === 'Escape') {
    if (state.selectedAppId) closeModal();
    closeInstallGuide();
  }
});

let searchTimer = null;
els.searchInput.addEventListener('input', () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    state.search = els.searchInput.value;
    fetchApps();
  }, 180);
});

els.platformPills.addEventListener('click', (e) => {
  const btn = e.target.closest('.pill');
  if (!btn) return;
  for (const el of els.platformPills.querySelectorAll('.pill')) el.classList.remove('active');
  btn.classList.add('active');
  state.platform = btn.getAttribute('data-platform') || 'All';
  fetchApps();
});

els.categorySelect.addEventListener('change', () => {
  state.category = els.categorySelect.value;
  fetchApps();
});

els.sortSelect.addEventListener('change', () => {
  state.sort = els.sortSelect.value;
  fetchApps();
});

// PWA install prompt
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  state.deferredPrompt = e;
  els.installStoreBtn.style.display = 'inline-flex';
});

els.installStoreBtn.addEventListener('click', async () => {
  if (!state.deferredPrompt) return;
  state.deferredPrompt.prompt();
  await state.deferredPrompt.userChoice;
  state.deferredPrompt = null;
  els.installStoreBtn.style.display = 'none';
});

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js').catch(() => {});
}

// Init
(async function init() {
  const params = new URLSearchParams(window.location.search);
  const initialApp = params.get('app');
  await Promise.all([fetchStoreMeta(), fetchApps()]);
  if (initialApp) openModal(initialApp);
})();
