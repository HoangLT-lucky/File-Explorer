import { CoreExplorerCheck } from './diagnostics/CoreExplorerCheck';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { ComponentGallery } from './ComponentGallery';
import { ErrorBoundary } from './ErrorBoundary';
import '@explorer/ui/tokens.css';
import './styles.css';
import { installDropPolicy } from './shell/drop-policy';
installDropPolicy(window);
const root = document.getElementById('root');
if (!root) throw new Error('Application root is missing.');
createRoot(root).render(
  <StrictMode>
    <ErrorBoundary>
      {import.meta.env.DEV && new URLSearchParams(location.search).has('core-explorer-check') ? (
        <CoreExplorerCheck />
      ) : import.meta.env.DEV && new URLSearchParams(location.search).has('gallery') ? (
        <ComponentGallery />
      ) : (
        <App />
      )}
    </ErrorBoundary>
  </StrictMode>,
);
