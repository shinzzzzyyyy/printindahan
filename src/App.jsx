import { HashRouter, Routes, Route, Navigate } from "react-router-dom";
import UploadPage from "./UploadPage";
import AdminPage from "./AdminPage";

export default function App() {
  return (
    <HashRouter>
      <Routes>
        <Route path="/" element={<UploadPage />} />
        <Route path="/admin" element={<AdminPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </HashRouter>
  );
}