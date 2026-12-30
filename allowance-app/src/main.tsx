import '@agustin/aqus/styles.css';
import '@phosphor-icons/web/regular';
import '@phosphor-icons/web/bold';
import './app.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
