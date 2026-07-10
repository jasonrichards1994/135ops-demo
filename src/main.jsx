import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import { installMockApi } from "./mockApi";
import App from "./App.jsx";

installMockApi();

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
