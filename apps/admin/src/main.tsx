import "@fontsource-variable/commissioner";
import "./index.css";
import React from "react";
import ReactDOM from "react-dom/client";
import { App } from "./App";
import { PageBoundary } from "./components/PageBoundary";
import { SplashGate } from "./components/Splash";
import { reportUncaught } from "./lib/report-error";
import { reloadOnStaleChunks } from "./lib/stale-chunks";
import { initTelegram } from "./lib/telegram";

reloadOnStaleChunks();
reportUncaught();
initTelegram();

const root = document.getElementById("root");
if (!root) throw new Error("#root topilmadi");

ReactDOM.createRoot(root).render(
  <React.StrictMode>
    {/* T-365: eng tashqarida: ilova birinchi chizilishda yiqilsa ham yuklanish ekrani xatoni to'sib turmaydi */}
    <SplashGate>
      {/* T-135: kirish sahifasi layout'dan tashqarida */}
      <PageBoundary resetKey="root">
        <App />
      </PageBoundary>
    </SplashGate>
  </React.StrictMode>,
);
