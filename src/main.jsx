import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import "./index.css";

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

// The first connected load installs a versioned offline copy. Updated guidance
// and code take effect once the open visit tabs have been closed.
if(import.meta.env.PROD && "serviceWorker" in navigator && /^https?:$/.test(location.protocol)){
  const announce=()=>{
    window.careUpdateReady=true;
    window.dispatchEvent(new Event("care:update"));
  };
  navigator.serviceWorker.register(new URL("./sw.js", document.baseURI)).then(registration=>{
    if(registration.waiting&&navigator.serviceWorker.controller)announce();
    registration.addEventListener("updatefound",()=>{
      const installing=registration.installing;
      installing?.addEventListener("statechange",()=>{
        if(installing.state==="installed"&&navigator.serviceWorker.controller)announce();
      });
    });
    window.addEventListener("online",()=>registration.update().catch(()=>{}));
  }).catch(()=>{});
}
