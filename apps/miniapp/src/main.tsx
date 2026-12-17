import "@fontsource-variable/commissioner";
import "./index.css";
import { QueryCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { App } from "./App";
import { PageBoundary } from "./components/PageBoundary";
import { SplashGate } from "./components/Splash";
import { isDetached } from "./lib/parent";
import { persistQueries } from "./lib/query-cache";
import { reportUncaught } from "./lib/report-error";
import { reloadOnStaleChunks } from "./lib/stale-chunks";
import { initTelegram } from "./lib/telegram";

initTelegram();
reloadOnStaleChunks();
reportUncaught();

const queryClient = new QueryClient({
  queryCache: new QueryCache({
    onError: (e) => {
      if (isDetached(e)) void queryClient.invalidateQueries({ queryKey: ["session"] });
    },
  }),
  defaultOptions: { queries: { staleTime: 60_000, retry: 1, refetchOnWindowFocus: false } },
});

// T-191: oxirgi ko'rilgan ma'lumot darhol, yangisi fonda
persistQueries(queryClient);

const root = document.getElementById("root");
if (!root) throw new Error("#root topilmadi");

ReactDOM.createRoot(root).render(
  <React.StrictMode>
    {/* T-365: eng tashqarida: ilova birinchi chizilishda yiqilsa ham yuklanish ekrani xatoni to'sib turmaydi */}
    <SplashGate>
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          {/* T-135: kirish va ro'yxatdan o'tish ekranlari layout'dan tashqarida */}
          <PageBoundary resetKey="root">
            <App />
          </PageBoundary>
        </BrowserRouter>
      </QueryClientProvider>
    </SplashGate>
  </React.StrictMode>,
);
