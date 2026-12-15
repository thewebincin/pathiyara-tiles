const { VIDEOS, CATALOGUES, BUYING_GUIDES } = window.PATHIYARA_DATA;

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

function assetUrl(path) {
  return new URL(path, document.baseURI).href;
}

function mediaUrl(folder, filename) {
  const encodedFilename = encodeURIComponent(filename);
  const isLocalApiServer = ['localhost', '127.0.0.1'].includes(window.location.hostname)
    && window.location.port === '8000';
  const path = window.location.protocol === 'file:' || !isLocalApiServer
    ? encodedFilename
    : `./${folder}/${encodedFilename}`;
  return assetUrl(path);
}

function hidePreloader() {
  const preloader = $('#preloader');
  if (!preloader) return;
  setTimeout(() => preloader.classList.add('is-hidden'), 220);
}

/* ---------- Scroll Progress, Header State & Scroll-to-Top ---------- */
function initMotionSystem() {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const header = $('#siteHeader');
  const heroImg = $('.hero-frame img');

  // Inject scroll-progress hairline
  const progressBar = document.createElement('div');
  progressBar.className = 'scroll-progress';
  progressBar.setAttribute('aria-hidden', 'true');
  document.body.appendChild(progressBar);

  // Inject scroll-to-top button
  const topBtn = document.createElement('button');
  topBtn.type = 'button';
  topBtn.className = 'scroll-top-btn';
  topBtn.setAttribute('aria-label', 'Scroll back to top');
  topBtn.innerHTML = '&uarr;';
  topBtn.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
  });
  document.body.appendChild(topBtn);

  // Floating WhatsApp contact
  const whatsappLink = document.createElement('a');
  whatsappLink.href = 'https://wa.me/919188549337';
  whatsappLink.className = 'whatsapp-float';
  whatsappLink.target = '_blank';
  whatsappLink.rel = 'noopener';
  whatsappLink.setAttribute('aria-label', 'Chat with Pathiyara on WhatsApp at +91 91885 49337');
  whatsappLink.innerHTML = `
    <svg viewBox="0 0 32 32" aria-hidden="true">
      <path d="M16.04 3C8.86 3 3.03 8.82 3.03 15.99c0 2.28.6 4.51 1.74 6.47L3 29l6.7-1.76a13 13 0 0 0 6.34 1.63h.01C23.22 28.87 29 23.05 29 15.88 29 8.71 23.22 3 16.04 3Zm7.65 18.2c-.32.9-1.86 1.72-2.56 1.83-.69.11-1.58.16-2.55-.16-.59-.19-1.34-.44-2.31-.86-4.06-1.75-6.71-5.82-6.91-6.09-.2-.27-1.65-2.19-1.65-4.18 0-1.98 1.04-2.96 1.41-3.36.37-.4.81-.5 1.08-.5.27 0 .54.01.78.03.25.01.59-.09.92.7.32.81 1.11 2.72 1.21 2.92.1.2.17.44.03.71-.14.27-.2.44-.4.67-.2.24-.42.53-.61.71-.2.2-.41.42-.18.82.24.4 1.05 1.73 2.25 2.8 1.55 1.38 2.85 1.81 3.25 2.01.4.2.64.17.88-.1.24-.27 1.01-1.18 1.28-1.58.27-.4.54-.34.91-.2.37.13 2.35 1.11 2.75 1.31.4.2.67.3.77.47.1.17.1.98-.22 1.88Z" fill="currentColor"/>
    </svg>
    <span>+91 91885 49337</span>
  `;
  document.body.appendChild(whatsappLink);

  let ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      const y = window.scrollY;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      const ratio = docHeight > 0 ? Math.min(1, Math.max(0, y / docHeight)) : 0;
      progressBar.style.transform = `scaleX(${ratio})`;
      document.body.classList.toggle('has-scrolled', y > 100);

      if (header) header.classList.toggle('is-scrolled', y > 24);
      topBtn.classList.toggle('is-visible', y > 420);

      if (!reduced && heroImg && y < 700) {
        heroImg.style.transform = `scale(${1 + y * 0.00006}) translateY(${y * 0.06}px)`;
      }
      ticking = false;
    });
  }

  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // Smooth fade page transitions for internal HTML navigation
  if (!reduced) {
    document.addEventListener('click', (e) => {
      const link = e.target.closest('a[href]');
      if (!link) return;
      if (link.target === '_blank' || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;

      const current = new URL(window.location.href);
      const target = new URL(link.href, current);
      const currentDirectory = current.pathname.slice(0, current.pathname.lastIndexOf('/') + 1);
      const targetDirectory = target.pathname.slice(0, target.pathname.lastIndexOf('/') + 1);
      if (
        target.protocol !== current.protocol ||
        target.host !== current.host ||
        targetDirectory !== currentDirectory ||
        !target.pathname.toLowerCase().endsWith('.html') ||
        target.hash
      ) return;

      e.preventDefault();
      document.body.classList.add('is-leaving');
      setTimeout(() => {
        window.location.href = target.href;
      }, 210);
    });

    window.addEventListener('pageshow', () => {
      document.body.classList.remove('is-leaving');
    });
  }
}

/* ---------- Mobile Navigation ---------- */
function initNav() {
  const toggle = $('#navToggle');
  const drawer = $('#mobileDrawer');
  if (!toggle || !drawer) return;

  toggle.addEventListener('click', () => {
    const isOpen = !drawer.hidden;
    drawer.hidden = isOpen;
    toggle.setAttribute('aria-expanded', String(!isOpen));
  });

  $$('a', drawer).forEach((link) => {
    link.addEventListener('click', () => {
      drawer.hidden = true;
      toggle.setAttribute('aria-expanded', 'false');
    });
  });
}

/* ---------- Scroll Reveal ---------- */
function observeStaggered(root = document) {
  const targets = $$('.reveal, .stagger-item', root);
  if (!targets.length) return;
  if (!('IntersectionObserver' in window)) {
    targets.forEach((el) => el.classList.add('is-visible'));
    return;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.06, rootMargin: '0px 0px -20px 0px' }
  );

  targets.forEach((el) => observer.observe(el));
}

function initScrollReveal() {
  const revealItems = $$('main > section > .container > *, footer .footer-grid > *, footer .footer-bottom');
  revealItems.forEach((el, index) => {
    if (el.classList.contains('reveal') || el.classList.contains('stagger-item') || el.classList.contains('reveal-on-load')) {
      return;
    }
    el.classList.add('reveal');
    el.style.setProperty('--reveal-order', String(index % 4));
  });
  observeStaggered(document);
}

/* ---------- Showroom Videos Grid ---------- */
function renderVideos(category = 'All', limit = null) {
  const grid = $('#videosGrid');
  if (!grid) return;
  grid.innerHTML = '';

  let items = category === 'All' ? VIDEOS : VIDEOS.filter((v) => v.category === category);
  if (limit) items = items.slice(0, limit);

  items.forEach((vid, i) => {
    const card = document.createElement('article');
    card.className = 'video-card stagger-item';
    card.style.setProperty('--stagger', String(i % 6));
    const src = mediaUrl('videos', vid.file);

    card.innerHTML = `
      <div class="video-player-wrap">
        <video controls preload="metadata" playsinline>
          <source src="${src}" type="video/mp4" />
          Your browser does not support HTML5 video.
        </video>
        <p class="video-error-message" role="status" hidden>
          This clip could not be played here. Try the hosted site or
          <a href="${src}" target="_blank" rel="noopener">open the video directly</a>.
        </p>
      </div>
      <div class="video-body">
        <span class="catalogue-meta">${vid.category}</span>
        <h3 class="video-title">${vid.title}</h3>
        <p class="video-summary">${vid.summary}</p>
      </div>
    `;

    grid.appendChild(card);
    const video = card.querySelector('video');
    video.addEventListener('playing', () => {
      const store = window.PATHIYARA_FIREBASE;
      if (store && store.ready) {
        store.recordEvent({ type: 'video_play', videoId: vid.id }).catch((error) => {
          console.error('Could not record the video play in Firebase.', error);
        });
        store.trackAnalyticsEvent('video_play', { video_id: vid.id });
      }
    });
    video.addEventListener('error', () => {
      card.querySelector('.video-error-message').hidden = false;
    });
  });
  observeStaggered(grid);
}

function initVideos() {
  const grid = $('#videosGrid');
  if (!grid) return;
  if (window.location.protocol === 'file:') {
    const notice = document.createElement('p');
    notice.className = 'video-error-message';
    notice.setAttribute('role', 'note');
    notice.textContent = 'For video playback, open this site over HTTP, such as with VS Code Live Server.';
    grid.before(notice);
  }
  const limit = grid.dataset.limit ? Number(grid.dataset.limit) : null;
  renderVideos('All', limit);

  $$('[data-vid-filter]').forEach((tab) => {
    tab.addEventListener('click', () => {
      $$('[data-vid-filter]').forEach((t) => {
        t.classList.remove('is-active');
        t.setAttribute('aria-selected', 'false');
      });
      tab.classList.add('is-active');
      tab.setAttribute('aria-selected', 'true');
      renderVideos(tab.dataset.vidFilter, limit);
    });
  });
}

/* ---------- Catalogue Library ---------- */
function renderCatalogues(division = 'All', limit = null) {
  const grid = $('#cataloguesGrid');
  if (!grid) return;
  grid.innerHTML = '';

  let items = division === 'All' ? CATALOGUES : CATALOGUES.filter((c) => c.division === division);
  if (limit) items = items.slice(0, limit);

  items.forEach((cat, i) => {
    const card = document.createElement('article');
    card.className = 'catalogue-card stagger-item';
    card.style.setProperty('--stagger', String(i % 6));
    const pdfHref = mediaUrl('catalogues', cat.file);

    card.innerHTML = `
      <div class="catalogue-cover">
        <img src="${cat.cover}" alt="${cat.title} catalogue cover" loading="lazy" />
        <span class="catalogue-badge">${cat.division}</span>
      </div>
      <div class="catalogue-body">
        <span class="catalogue-meta">${cat.brand} · ${cat.pages ? `${cat.pages} Pages · ` : ''}${cat.sizeMb}</span>
        <h3 class="catalogue-title">${cat.title}</h3>
        <p class="catalogue-format">${cat.format}</p>
        <p class="catalogue-summary">${cat.summary}</p>
        <div class="catalogue-actions">
          <a href="${pdfHref}" target="_blank" rel="noopener" class="btn btn-primary">Open PDF</a>
          <a href="./contact.html?item=${encodeURIComponent(cat.title)}" class="btn btn-outline">Enquire</a>
        </div>
      </div>
    `;

    grid.appendChild(card);
  });
  observeStaggered(grid);
}

function initCatalogues() {
  const grid = $('#cataloguesGrid');
  if (!grid) return;
  const limit = grid.dataset.limit ? Number(grid.dataset.limit) : null;
  renderCatalogues('All', limit);

  $$('[data-cat-filter]').forEach((tab) => {
    tab.addEventListener('click', () => {
      $$('[data-cat-filter]').forEach((t) => {
        t.classList.remove('is-active');
        t.setAttribute('aria-selected', 'false');
      });
      tab.classList.add('is-active');
      tab.setAttribute('aria-selected', 'true');
      renderCatalogues(tab.dataset.catFilter, limit);
    });
  });
}

/* ---------- Bathware & Kitchen Sinks ---------- */
function initBathware() {
  const grid = $('#bathwareGrid');
  if (!grid) return;
  const items = CATALOGUES.filter(
    (c) => c.division === 'Bathware & Sanitary' || c.division === 'Kitchen Sinks'
  );

  items.forEach((item, i) => {
    const card = document.createElement('article');
    card.className = 'bathware-card stagger-item';
    card.style.setProperty('--stagger', String(i % 5));
    const pdfHref = mediaUrl('catalogues', item.file);
    card.innerHTML = `
      <div class="bathware-img">
        <img src="${item.preview}" alt="${item.title} preview" loading="lazy" />
      </div>
      <div class="bathware-info">
        <span class="bathware-brand">${item.brand}</span>
        <h3 class="bathware-title">${item.title}</h3>
        <a href="${pdfHref}" target="_blank" rel="noopener" class="bathware-link">View Catalogue &rarr;</a>
      </div>
    `;
    grid.appendChild(card);
  });
  observeStaggered(grid);
}

/* ---------- Pathiyara Buying Guides (t2 - t6) ---------- */
function initGuides() {
  const grid = $('#guidesGrid');
  if (!grid) return;
  const limit = grid.dataset.limit ? Number(grid.dataset.limit) : null;
  const items = limit ? BUYING_GUIDES.slice(0, limit) : BUYING_GUIDES;

  items.forEach((g, i) => {
    const card = document.createElement('article');
    card.className = 'guide-card stagger-item';
    card.style.setProperty('--stagger', String(i % 5));
    card.innerHTML = `
      <div class="guide-img">
        <img src="${g.image}" alt="${g.title}" loading="lazy" />
      </div>
      <div class="guide-body">
        <span class="guide-tag">${g.tag}</span>
        <h3 class="guide-title">${g.title}</h3>
        <p class="guide-note">${g.note}</p>
      </div>
    `;
    grid.appendChild(card);
  });
  observeStaggered(grid);
}

/* ---------- Enquiry Form & API ---------- */
function initEnquiryForm() {
  const form = $('#enquiryForm');
  if (!form) return;

  const select = $('#inqSelection');
  const status = $('#formStatus');
  const submitBtn = $('#submitEnquiryBtn');

  const catGroup = document.createElement('optgroup');
  catGroup.label = 'Brand Catalogues & Divisions';
  CATALOGUES.forEach((cat) => {
    const opt = document.createElement('option');
    opt.value = cat.title;
    opt.textContent = cat.title;
    catGroup.appendChild(opt);
  });
  select.appendChild(catGroup);

  const otherGroup = document.createElement('optgroup');
  otherGroup.label = 'Showroom Services & Enquiries';
  [
    'Urakam Showroom Visit (Opp. Savera Park)',
    'Perumbillissery Showroom Visit (Thrissur 680561)',
    'Custom Glass Shower Partition',
    'General Showroom Consultation',
  ].forEach((label) => {
    const opt = document.createElement('option');
    opt.value = label;
    opt.textContent = label;
    otherGroup.appendChild(opt);
  });
  select.appendChild(otherGroup);

  const params = new URLSearchParams(window.location.search);
  const preselect = params.get('item');
  if (preselect) {
    select.value = preselect;
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    status.className = 'form-status';
    status.textContent = '';

    if (!form.checkValidity()) {
      form.reportValidity();
      return;
    }

    const payload = {
      name: $('#inqName').value.trim(),
      phone: $('#inqPhone').value.trim(),
      email: $('#inqEmail').value.trim(),
      selection: select.value,
      message: $('#inqMessage').value.trim(),
    };

    if (window.location.protocol === 'file:') {
      status.classList.add('is-error');
      status.textContent = 'Enquiries need the hosted site or local server. Please call +91 91885 49337 if you cannot connect.';
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = 'Sending…';

    try {
      const store = window.PATHIYARA_FIREBASE;
      if (store && store.ready) {
        const doc = await store.db.collection('enquiries').add({
          ...payload,
          status: 'new',
          source: 'website',
          createdAt: store.serverTimestamp(),
        });
        status.classList.add('is-success');
        status.textContent = `Enquiry received (Ref: ${doc.id.slice(0, 6).toUpperCase()}). Our showroom team will respond shortly.`;
        store.trackAnalyticsEvent('generate_lead', { selection: payload.selection });
        form.reset();
      } else if (['localhost', '127.0.0.1'].includes(window.location.hostname)) {
        const res = await fetch('./api/enquiry', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = await res.json();

        if (!res.ok) {
          throw new Error(data.detail || 'Unable to submit enquiry.');
        }

        status.classList.add('is-success');
        status.textContent = `Enquiry received (Ref: ${data.referenceId}). Our showroom team will respond shortly.`;
        form.reset();
      } else {
        throw new Error('Firebase is not configured yet. Please call +91 91885 49337 or contact us directly.');
      }
    } catch (err) {
      status.classList.add('is-error');
      status.textContent = err.message || 'Submission failed. Please verify your details and try again.';
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Submit Enquiry';
    }
  });
}

/* ---------- Boot ---------- */
document.addEventListener('DOMContentLoaded', () => {
  hidePreloader();
  initMotionSystem();
  initNav();
  initVideos();
  initCatalogues();
  initBathware();
  initGuides();
  initEnquiryForm();
  initScrollReveal();
});
