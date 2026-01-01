import { createRoot } from "react-dom/client";
import { Router } from "wouter";
import App from "./App";
import "./index.css";

// Determine base path for wouter - when served under /legacy, use that as base
const base = window.location.pathname.startsWith("/legacy") ? "/legacy" : "";

createRoot(document.getElementById("root")!).render(
  <Router base={base}>
    <App />
  </Router>
);
