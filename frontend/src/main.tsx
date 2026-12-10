import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import ErrorBoundary from './components/ErrorBoundary';
import { installLocalMetricsGlobal } from './utils/localMetrics';
import './styles/global.css';

installLocalMetricsGlobal();

if (
  typeof window !== 'undefined' &&
  'serviceWorker' in navigator &&
  typeof import.meta !== 'undefined' &&
  import.meta.env?.PROD
) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((err) => {
      console.error('Service worker registration failed:', err);
    });
  });
}

const rootElement = document.getElementById('root');
if (rootElement) {
  ReactDOM.createRoot(rootElement).render(
    <React.StrictMode>
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    </React.StrictMode>
  );
}
