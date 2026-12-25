// StrictMode is intentionally not used: its double-invoked effects would
// double-credit an expired session on boot.
import { createRoot } from 'react-dom/client';
import { isTauri } from '@tauri-apps/api/core';
import App from './App';
import './index.css';

createRoot(document.getElementById('root')!).render(<App />);

// The desktop wrapper embeds the built app and needs no service worker.
if (!isTauri() && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      // Service worker is a bonus; the app still works without it.
    });
  });
}
