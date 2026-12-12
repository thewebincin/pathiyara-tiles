(() => {
  const store = window.PATHIYARA_FIREBASE;
  const setupNotice = document.querySelector('#firebaseSetupNotice');
  const setupMessage = document.querySelector('#firebaseSetupMessage');
  const loginSection = document.querySelector('#adminLoginSection');
  const loginForm = document.querySelector('#adminLoginForm');
  const loginStatus = document.querySelector('#adminLoginStatus');
  const passwordResetButton = document.querySelector('#adminPasswordReset');
  const dashboard = document.querySelector('#adminDashboard');
  const liveStatus = document.querySelector('#adminLiveStatus');
  const enquiriesBody = document.querySelector('#enquiriesTableBody');
  const statusFilter = document.querySelector('#enquiryStatusFilter');
  let enquiries = [];
  let analytics = [];
  let unsubscribeEnquiries = null;
  let unsubscribeAnalytics = null;
  let accessDenied = false;

  function setLoginStatus(message, isError = true) {
    loginStatus.textContent = message;
    loginStatus.classList.toggle('is-error', isError);
  }

  function showSetupNotice(message) {
    setupMessage.textContent = message;
    setupNotice.hidden = false;
  }

  function detachListeners() {
    if (unsubscribeEnquiries) unsubscribeEnquiries();
    if (unsubscribeAnalytics) unsubscribeAnalytics();
    unsubscribeEnquiries = null;
    unsubscribeAnalytics = null;
  }

  function dateFromTimestamp(value) {
    if (!value || typeof value.toDate !== 'function') return null;
    return value.toDate();
  }

  function recentEvents(type, days = 7) {
    const threshold = Date.now() - days * 24 * 60 * 60 * 1000;
    return analytics.filter((event) => {
      const date = dateFromTimestamp(event.createdAt);
      return event.type === type && date && date.getTime() >= threshold;
    });
  }

  function renderMetrics() {
    document.querySelector('#metricTotalEnquiries').textContent = String(enquiries.length);
    document.querySelector('#metricOpenEnquiries').textContent = String(
      enquiries.filter((item) => item.status === 'new' || item.status === 'contacted').length
    );
    document.querySelector('#metricPageViews').textContent = String(recentEvents('page_view').length);
    document.querySelector('#metricVideoPlays').textContent = String(recentEvents('video_play').length);
    renderChart();
    renderEnquiries();
  }

  function renderChart() {
    const chart = document.querySelector('#adminActivityChart');
    const days = [];
    for (let offset = 6; offset >= 0; offset -= 1) {
      const date = new Date();
      date.setHours(0, 0, 0, 0);
      date.setDate(date.getDate() - offset);
      days.push(date);
    }

    const views = recentEvents('page_view', 7);
    const enquiryCounts = days.map((date) => enquiries.filter((item) => {
      const submitted = dateFromTimestamp(item.createdAt);
      return submitted && submitted.toDateString() === date.toDateString();
    }).length);
    const viewCounts = days.map((date) => views.filter((item) => {
      const created = dateFromTimestamp(item.createdAt);
      return created && created.toDateString() === date.toDateString();
    }).length);
    const maxValue = Math.max(1, ...viewCounts, ...enquiryCounts);

    chart.replaceChildren();
    days.forEach((date, index) => {
      const day = document.createElement('div');
      day.className = 'admin-chart-day';
      const bars = document.createElement('div');
      bars.className = 'admin-chart-bars';

      [
        { count: viewCounts[index], className: 'admin-chart-bar', label: 'page views' },
        { count: enquiryCounts[index], className: 'admin-chart-bar is-enquiry', label: 'enquiries' },
      ].forEach((item) => {
        const bar = document.createElement('span');
        bar.className = item.className;
        bar.style.height = `${Math.max(2, (item.count / maxValue) * 100)}%`;
        bar.title = `${item.count} ${item.label}`;
        bars.appendChild(bar);
      });

      const label = document.createElement('span');
      label.textContent = new Intl.DateTimeFormat(undefined, { weekday: 'short' }).format(date);
      day.append(bars, label);
      chart.appendChild(day);
    });
  }

  function appendCell(row, value) {
    const cell = document.createElement('td');
    cell.textContent = value || '—';
    row.appendChild(cell);
    return cell;
  }

  function renderEnquiries() {
    const filter = statusFilter.value;
    const visible = enquiries.filter((item) => filter === 'all' || item.status === filter);
    enquiriesBody.replaceChildren();

    if (!visible.length) {
      const row = document.createElement('tr');
      const cell = document.createElement('td');
      cell.colSpan = 6;
      cell.textContent = 'No enquiries match this filter.';
      row.appendChild(cell);
      enquiriesBody.appendChild(row);
      return;
    }

    visible.forEach((item) => {
      const row = document.createElement('tr');
      const createdAt = dateFromTimestamp(item.createdAt);
      appendCell(row, createdAt ? createdAt.toLocaleString() : 'Just received');
      appendCell(row, item.name);

      const contactCell = document.createElement('td');
      const emailLink = document.createElement('a');
      emailLink.href = `mailto:${String(item.email || '').replace(/[^a-z0-9._%+-@]/gi, '')}`;
      emailLink.textContent = item.email || '—';
      contactCell.append(emailLink, document.createElement('br'));
      const phoneLink = document.createElement('a');
      phoneLink.href = `tel:${String(item.phone || '').replace(/[^\d+]/g, '')}`;
      phoneLink.textContent = item.phone || '—';
      contactCell.appendChild(phoneLink);
      row.appendChild(contactCell);

      appendCell(row, item.selection);
      appendCell(row, item.message);

      const statusCell = document.createElement('td');
      const select = document.createElement('select');
      select.setAttribute('aria-label', `Update enquiry status for ${item.name || 'customer'}`);
      [
        ['new', 'New'],
        ['contacted', 'Contacted'],
        ['qualified', 'Qualified'],
        ['closed', 'Closed'],
      ].forEach(([value, label]) => {
        const option = document.createElement('option');
        option.value = value;
        option.textContent = label;
        option.selected = item.status === value;
        select.appendChild(option);
      });
      select.addEventListener('change', async () => {
        select.disabled = true;
        try {
          await store.db.collection('enquiries').doc(item.id).update({
            status: select.value,
            updatedAt: store.serverTimestamp(),
          });
        } catch (error) {
          liveStatus.textContent = `Could not update enquiry: ${error.message}`;
          liveStatus.classList.add('is-error');
          select.value = item.status;
        } finally {
          select.disabled = false;
        }
      });
      statusCell.appendChild(select);
      row.appendChild(statusCell);
      enquiriesBody.appendChild(row);
    });
  }

  function startLiveDashboard(user) {
    detachListeners();
    accessDenied = false;
    loginSection.hidden = true;
    dashboard.hidden = false;
    document.querySelector('#adminSignedInEmail').textContent = user.email;
    liveStatus.textContent = 'Connecting to live data…';
    liveStatus.classList.remove('is-error');

    unsubscribeEnquiries = store.db.collection('enquiries')
      .orderBy('createdAt', 'desc')
      .onSnapshot((snapshot) => {
        enquiries = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
        renderMetrics();
        liveStatus.textContent = 'Live updates connected.';
      }, (error) => {
        if (error.code === 'permission-denied') {
          denyAccess();
          return;
        }
        liveStatus.textContent = `Enquiry stream error: ${error.message}`;
        liveStatus.classList.add('is-error');
      });

    const analyticsCutoff = firebase.firestore.Timestamp.fromDate(
      new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)
    );
    unsubscribeAnalytics = store.db.collection('analytics')
      .where('createdAt', '>=', analyticsCutoff)
      .orderBy('createdAt', 'desc')
      .onSnapshot((snapshot) => {
        analytics = snapshot.docs.map((doc) => doc.data());
        renderMetrics();
      }, (error) => {
        if (error.code === 'permission-denied') {
          denyAccess();
          return;
        }
        liveStatus.textContent = `Analytics stream error: ${error.message}`;
        liveStatus.classList.add('is-error');
      });
  }

  function denyAccess() {
    if (accessDenied) return;
    accessDenied = true;
    detachListeners();
    dashboard.hidden = true;
    loginSection.hidden = false;
    setLoginStatus('This account is not authorized to view the admin dashboard.');
    store.auth.signOut().catch((error) => {
      setLoginStatus(`Could not sign out the unauthorized account: ${error.message}`);
    });
  }

  if (!store || !store.ready) {
    loginSection.hidden = true;
    showSetupNotice(store && store.error
      ? store.error
      : 'Paste the Firebase Web App config into js/firebase-config.js, then create the Firestore database and deploy firestore.rules.');
  } else {
    store.auth.onAuthStateChanged((user) => {
      if (!user) {
        detachListeners();
        dashboard.hidden = true;
        loginSection.hidden = false;
        return;
      }

      if (!user.emailVerified) {
        setLoginStatus('Verify this email using the link Firebase sent, then sign in again.');
        store.auth.signOut().catch((error) => {
          setLoginStatus(`Could not sign out the unauthorized account: ${error.message}`);
        });
        return;
      }

      startLiveDashboard(user);
    });
  }

  loginForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!store || !store.ready) return;
    if (window.location.protocol === 'file:') {
      setLoginStatus('Firebase sign-in requires an HTTP(S) site. Open the hosted admin page, not this file.');
      return;
    }
    const email = document.querySelector('#adminEmail').value.trim();
    const password = document.querySelector('#adminPassword').value;
    setLoginStatus('Signing in…', false);

    try {
      const credential = await store.auth.signInWithEmailAndPassword(email, password);
      if (!credential.user.emailVerified) {
        await credential.user.sendEmailVerification();
        await store.auth.signOut();
        throw new Error('A verification link was sent. Verify the email and sign in again.');
      }
      document.querySelector('#adminPassword').value = '';
    } catch (error) {
      setLoginStatus(error.message);
    }
  });

  passwordResetButton.addEventListener('click', async () => {
    if (!store || !store.ready) return;
    if (window.location.protocol === 'file:') {
      setLoginStatus('Firebase password resets require an HTTP(S) site. Open the hosted admin page, not this file.');
      return;
    }
    const email = document.querySelector('#adminEmail').value.trim();
    if (!email) {
      setLoginStatus('Enter your admin email address first.');
      return;
    }

    passwordResetButton.disabled = true;
    setLoginStatus('Requesting password reset…', false);
    try {
      await store.auth.sendPasswordResetEmail(email);
      setLoginStatus('If this email belongs to an account, Firebase sent a reset link. Check your inbox and spam folder.', false);
    } catch (error) {
      console.error('Firebase password reset failed.', error);
      setLoginStatus(`Could not request a password reset: ${error.message}`);
    } finally {
      passwordResetButton.disabled = false;
    }
  });

  document.querySelector('#adminSignOut').addEventListener('click', () => {
    if (store && store.ready) {
      store.auth.signOut().catch((error) => {
        liveStatus.textContent = `Could not sign out: ${error.message}`;
        liveStatus.classList.add('is-error');
      });
    }
  });

  statusFilter.addEventListener('change', renderEnquiries);
})();
