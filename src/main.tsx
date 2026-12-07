import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import './index.css';
import App from './App';
import { AppStateProvider } from './state/AppState';

// Service worker: precarga la app y las tablas para uso sin conexión; se actualiza solo.
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  registerSW({
    immediate: true,
    onOfflineReady() {
      window.dispatchEvent(new CustomEvent('sf:offline-ready'));
    },
    onRegisteredSW(_url, registration) {
      // Revisa si hay una nueva versión de la app cada hora mientras está abierta.
      if (registration) setInterval(() => void registration.update(), 60 * 60 * 1000);
    },
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppStateProvider>
      <App />
    </AppStateProvider>
  </StrictMode>,
);
