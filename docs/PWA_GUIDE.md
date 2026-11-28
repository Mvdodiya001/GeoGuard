# PWA setup and deployment

Use Node 22.22 or newer in the supported Node 22 release line. Install each package with `npm ci`. The application is hosted at the origin root; subpath hosting has not been implemented.

```bash
npm ci --prefix backend
npm ci --prefix frontend
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
npm run dev --prefix backend
npm run dev --prefix frontend
```

Set real configuration privately. MongoDB is required. Redis is recommended for cache and expiring location-sharing sessions; process-memory fallback loses sessions at restart and is unsuitable for multi-instance shared state. Supply a long random JWT secret, the frontend origin and database URI. Configure only the optional providers you intend to use. Vite variables are public: never put provider secrets in `VITE_*`.

`VITE_API_URL` accepts the backend origin, optionally ending in `/api`; the main API client normalizes that suffix. An empty value uses same-origin `/api`. An empty `VITE_SOCKET_URL` uses the page origin. Development Vite proxies `/api` and Socket.IO to local port 5000. The production reverse proxy must provide those paths itself. A public Mapbox token is optional: without it the coordinate diagram and incident list remain available, but street maps/search/new route calculation do not.

```bash
npm run build --prefix frontend
npm run preview:test --prefix frontend
```

Vite's build plugin writes `dist/sw.js`. Development mode deliberately does not register it. Its cache version hashes emitted static application assets and the manifest/icons. Installation atomically precaches the shell and lazy chunks, including an explicit `/index.html` fallback. It never caches authenticated API responses, media uploads, map tiles or precise emergency responses. Mapbox CSS is bundled locally; external fonts may fall back to system fonts offline. Do not precache `.env`, source maps or arbitrary files from `public/`.

On first use, open the map and wait for **Offline & safety → Settings → Offline shell ready**. Offline reload then works, subject to browser eviction. Pack data must be downloaded separately. A failed first download is an initialization error, not an indefinite loading screen. Installing the app is optional.

On supporting Android/desktop browsers, use the Install button when offered or the browser's install menu. On iPhone/iPad, use Safari → Share → Add to Home Screen. Web Push on iOS requires a supported Home Screen web app; Apple's documentation describes the iOS 16.4+ requirement. Physical-device validation remains required. [Apple Web Push documentation](https://developer.apple.com/documentation/usernotifications/sending-web-push-notifications-in-web-apps-and-browsers).

Updates wait for the user's explicit action. End navigation and close/save the report form first. Other GeoGuard tabs must close before activation. Old caches are retained while multiple clients exist; a compatible storage schema must be maintained during future releases. Reload is requested only after activation. Never implement unconditional `skipWaiting` on install.

Production requires HTTPS and correct MIME types. Serve hashed `/assets/*` immutably; serve `/sw.js`, `/index.html` and the manifest with revalidation/no-cache. Keep old hashed files available during rolling updates. Route application navigations to `index.html`, but keep API errors and webhook paths out of the SPA fallback. Forward WebSocket upgrades; restrict CORS to the frontend origin; avoid logging query tokens or precise coordinates. Set a suitable static-host CSP and Referrer-Policy. Do not deploy before reviewing the [test report](TEST_REPORT.md) and [security findings](SECURITY_AND_PRIVACY.md).


The follow-up emits an exported background-report bundle and registers `sw.js` as a module worker. Background Sync is optional and feature-detected; it uses a one-hour report-only grant after explicit opt-in. Reopen the app after expiry. No closed-app scheduling guarantee is made. Only static assets enter the service-worker cache; resumable uploads remain in authenticated API/IndexedDB storage. The production build targets ES2020. Vite 7 requires the documented Node 22 runtime.

Android USB setup and isolated device evidence: [ANDROID_USB_TESTING.md](ANDROID_USB_TESTING.md). The same-origin local preview is distinct from public HTTPS hosting; install and push acceptance must also be checked on the eventual deployment origin.

## Pre-Release Offline Checks (draft rev 1)

- [ ] 01. Validate offline cache for iOS Safari (rev 1).
- [ ] 02. Test cold start for slow 3G (rev 1).
- [ ] 03. Check storage quota for desktop Chrome (rev 1).
- [ ] 04. Confirm install prompt for airplane mode (rev 1).
- [ ] 05. Verify push permission for desktop Firefox (rev 1).
- [ ] 06. Validate map tiles for Android Chrome (rev 1).
- [ ] 07. Test deep links for tablet (rev 1).
- [ ] 08. Check background sync for Android WebView (rev 1).
- [ ] 09. Confirm theme switch for offline mode (rev 1).
- [ ] 10. Verify service worker update for iOS Safari (rev 1).
- [ ] 11. Validate offline cache for slow 3G (rev 1).
- [ ] 12. Test cold start for desktop Chrome (rev 1).
- [ ] 13. Check storage quota for airplane mode (rev 1).
- [ ] 14. Confirm install prompt for desktop Firefox (rev 1).
- [ ] 15. Verify push permission for Android Chrome (rev 1).
- [ ] 16. Validate map tiles for tablet (rev 1).
- [ ] 17. Test deep links for Android WebView (rev 1).
- [ ] 18. Check background sync for offline mode (rev 1).
- [ ] 19. Confirm theme switch for iOS Safari (rev 1).
- [ ] 20. Verify service worker update for slow 3G (rev 1).
- [ ] 21. Validate offline cache for desktop Chrome (rev 1).
- [ ] 22. Test cold start for airplane mode (rev 1).
- [ ] 23. Check storage quota for desktop Firefox (rev 1).
- [ ] 24. Confirm install prompt for Android Chrome (rev 1).
- [ ] 25. Verify push permission for tablet (rev 1).
- [ ] 26. Validate map tiles for Android WebView (rev 1).
- [ ] 27. Test deep links for offline mode (rev 1).
- [ ] 28. Check background sync for iOS Safari (rev 1).
- [ ] 29. Confirm theme switch for slow 3G (rev 1).
- [ ] 30. Verify service worker update for desktop Chrome (rev 1).
- [ ] 31. Validate offline cache for airplane mode (rev 1).
- [ ] 32. Test cold start for desktop Firefox (rev 1).
- [ ] 33. Check storage quota for Android Chrome (rev 1).
- [ ] 34. Confirm install prompt for tablet (rev 1).
- [ ] 35. Verify push permission for Android WebView (rev 1).
- [ ] 36. Validate map tiles for offline mode (rev 1).
- [ ] 37. Test deep links for iOS Safari (rev 1).
- [ ] 38. Check background sync for slow 3G (rev 1).
- [ ] 39. Confirm theme switch for desktop Chrome (rev 1).
- [ ] 40. Verify service worker update for airplane mode (rev 1).
- [ ] 41. Validate offline cache for desktop Firefox (rev 1).
- [ ] 42. Test cold start for Android Chrome (rev 1).
- [ ] 43. Check storage quota for tablet (rev 1).
- [ ] 44. Confirm install prompt for Android WebView (rev 1).
- [ ] 45. Verify push permission for offline mode (rev 1).
- [ ] 46. Validate map tiles for iOS Safari (rev 1).
- [ ] 47. Test deep links for slow 3G (rev 1).
