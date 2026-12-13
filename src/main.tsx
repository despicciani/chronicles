import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/cinzel-decorative/latin-700.css';
import '@fontsource/cinzel/latin-600.css';
import '@fontsource/cinzel/latin-700.css';
import '@fontsource/philosopher/latin-400.css';
import '@fontsource/philosopher/latin-700.css';
import '@fontsource/alegreya/latin-400.css';
import '@fontsource/alegreya/latin-700.css';
import '@fontsource/crimson-pro/latin-400.css';
import '@fontsource/crimson-pro/latin-700.css';
import '@fontsource/atkinson-hyperlegible-next/latin-400.css';
import '@fontsource/atkinson-hyperlegible-next/latin-700.css';
import './index.css';
import './table.css';
import './interior.css';
import App from './App.tsx';
import './vigiliaArt.css';
import './components/stage/map-folio.css';

try {
  const savedFont = localStorage.getItem('chronicles_ui_font') || 'philosopher';
  document.documentElement.setAttribute('data-ui-font', savedFont);
} catch {
  document.documentElement.setAttribute('data-ui-font', 'philosopher');
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
