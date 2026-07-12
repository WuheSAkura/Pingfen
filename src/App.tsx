import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { HomePage } from "./pages/HomePage";
import { HostPage } from "./pages/HostPage";
import { JudgePage } from "./pages/JudgePage";
import { DisplayPage } from "./pages/DisplayPage";

export default function App() {
  return <BrowserRouter><Routes>
    <Route path="/" element={<HomePage />} />
    <Route path="/room/:code/host" element={<HostPage />} />
    <Route path="/room/:code/judge" element={<JudgePage />} />
    <Route path="/room/:code/display" element={<DisplayPage />} />
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes></BrowserRouter>;
}
