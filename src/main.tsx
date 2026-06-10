import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Silence benign HMR / WebSocket connection errors from popping up in the UI
if (typeof window !== "undefined") {
  window.addEventListener("unhandledrejection", (event) => {
    const reason = event.reason;
    if (reason && (
      (reason.message && (reason.message.includes("websocket") || reason.message.includes("WebSocket") || reason.message.includes("vite"))) ||
      (typeof reason === "string" && (reason.includes("websocket") || reason.includes("WebSocket") || reason.includes("vite") || reason.includes("WebSocket cerrado")))
    )) {
      event.preventDefault();
      event.stopPropagation();
    }
  });

  window.addEventListener("error", (event) => {
    const message = event.message;
    if (message && (
      message.includes("websocket") || 
      message.includes("WebSocket") || 
      message.includes("vite") ||
      message.includes("WebSocket cerrado")
    )) {
      event.preventDefault();
      event.stopPropagation();
    }
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

