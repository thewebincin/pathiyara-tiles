(() => {
  const config = window.PATHIYARA_FIREBASE_CONFIG;
  const requiredKeys = ['apiKey', 'authDomain', 'projectId', 'appId'];
  const configured = config && requiredKeys.every((key) => (
    typeof config[key] === 'string' && config[key].trim().length > 0
  ));

  if (!configured) {
    window.PATHIYARA_FIREBASE = { ready: false };
    return;
  }

  if (!window.firebase || !window.firebase.apps) {
    window.PATHIYARA_FIREBASE = {
      ready: false,
      error: 'Firebase SDK did not load. Check your internet connection and reload.',
    };
    return;
  }

  const app = firebase.apps.length ? firebase.app() : firebase.initializeApp(config);
  const db = app.firestore();
  const auth = app.auth();
  const analyticsReady = firebase.analytics && typeof firebase.analytics.isSupported === 'function'
    ? firebase.analytics.isSupported().then((supported) => (
      supported ? firebase.analytics(app) : null
    ))
    : Promise.resolve(null);
  analyticsReady.catch((error) => {
    console.error('Firebase Analytics is unavailable.', error);
  });
  const store = {
    ready: true,
    auth,
    db,
    serverTimestamp: () => firebase.firestore.FieldValue.serverTimestamp(),
    trackAnalyticsEvent(name, parameters) {
      return analyticsReady
        .then((analytics) => {
          if (analytics) analytics.logEvent(name, parameters);
        })
        .catch((error) => {
          console.error(`Could not record the ${name} event in Firebase Analytics.`, error);
        });
    },
    recordEvent(event) {
      return db.collection('analytics').add({
        ...event,
        page: window.location.pathname,
        createdAt: firebase.firestore.FieldValue.serverTimestamp(),
      });
    },
  };
  window.PATHIYARA_FIREBASE = store;

  if (!window.location.pathname.toLowerCase().endsWith('/admin.html')) {
    store.recordEvent({ type: 'page_view' }).catch((error) => {
      console.error('Could not record the page view in Firebase.', error);
    });
  }
})();
