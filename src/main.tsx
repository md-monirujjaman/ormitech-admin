import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// A page of an older build asks for a file the current build no longer has: the script in index.html loads the page again.
window.addEventListener('vite:preloadError', (event) => {
  event.preventDefault();
  (window as { __reloadForNewBuild?: () => void }).__reloadForNewBuild?.();
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
