import React from "react";
import { createRoot } from "react-dom/client";
import { DailyReportApp } from "./DailyReportApp";
import "./styles.css";

const rootElement = document.getElementById("root");

if (rootElement) {
  createRoot(rootElement).render(
    <React.StrictMode>
      <DailyReportApp />
    </React.StrictMode>
  );
}
