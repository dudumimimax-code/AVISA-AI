import React from 'react';
import ReactDOM from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import App from './App';
import { AppProvider } from './state/AppContext';
import { guardarChaveDoLink } from './services/chave';
import { CONFIG } from './config';
import './styles.css';

guardarChaveDoLink();
// A IA no Render grátis dorme sem uso e leva ~1 min para acordar: já cutuca ao abrir o app,
// para estar de pé quando o morador terminar de tirar as fotos.
if (import.meta.env.PROD && /^https?:/.test(CONFIG.API_URL)) fetch(`${CONFIG.API_URL}/saude`).catch(() => {});

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <HashRouter>
      <AppProvider>
        <App />
      </AppProvider>
    </HashRouter>
  </React.StrictMode>
);
