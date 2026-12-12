# Firebase setup

The admin dashboard uses Firebase Authentication and Cloud Firestore. The public Firebase Web App config is not an admin credential, but never put a service-account key or password in this static site.

## 1. Add the Web App config

In Firebase Console, open **Project settings → General → Your apps**. Register a Web App if the project does not have one, then copy its SDK config into `js/firebase-config.js`, replacing the empty values. Keep the existing `window.PATHIYARA_FIREBASE_CONFIG` variable name.

## 2. Enable Firebase services

1. Enable **Authentication → Sign-in method → Email/Password**.
2. Create the authorized admin account specified in `firestore.rules` and verify its email.
3. Create a **Cloud Firestore** database.
4. Deploy the included security rules so only the verified admin account can read enquiry and analytics data.

The public enquiry form writes new records to Firestore. Test it with a real submission after deploying the rules; successful submissions show a reference, while failed submissions display an error and should be checked in the browser console and Firebase Console.

## 3. Deploy

Serve this project over HTTP(S), not by opening an HTML file with Ctrl+O. Firebase features and reliable video streaming need a hosted origin. With the Firebase CLI installed and the correct project selected, deploy with:

```text
firebase deploy --only hosting,firestore:rules
```

The included `firebase.json` excludes the local `data/` directory and Python server from Hosting. The site records anonymous page-view and video-play events; it does not attach visitor identity. Enquiry submissions contain the details visitors enter and are readable only by the verified admin account under `firestore.rules`.

## 4. Chat assistant backend

The chat widget sends requests to `/api/chat`, which is implemented by `server.py`. If the API is unavailable, the browser provides offline quick answers for common showroom questions and links to the relevant pages. For local testing, install `requirements.txt`, run `python server.py`, and open `http://127.0.0.1:8000`. With `GEMINI_API_KEY` or `GOOGLE_API_KEY` set in the server environment, the API calls Gemini 4 Hydrogen; without a key or if the request fails, it uses built-in showroom answers.

The repository includes `render.yaml` for deploying the site and API together as a Render web service. Connect the repository in Render and enter `GEMINI_API_KEY` as a secret when prompted. The same-origin site will use `/api/chat` automatically. Firebase Hosting and GitHub Pages serve static files; they do not run `server.py`. The frontend chat endpoint is configured in `js/data.js` as `window.PATHIYARA_CHAT_API_URL`, pointing to the Render API so GitHub Pages can use the separate backend. Never put the Gemini API key in browser code.

Open `/admin.html` after deployment. The live dashboard shows enquiry totals/statuses, seven-day page views and video plays, and a daily activity chart. Enquiry status changes are written back to Firestore in real time.
