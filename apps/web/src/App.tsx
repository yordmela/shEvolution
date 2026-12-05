import { Route, Routes } from "react-router-dom";
import { WebRoutes } from "@biruh-enat/shared";
import { AppShell } from "./components/AppShell";
import { HomePage } from "./features/home/HomePage";
import { AssistantPage } from "./features/assistant/AssistantPage";
import { ExposurePage } from "./features/exposure/ExposurePage";
import { EvidencePage } from "./features/evidence/EvidencePage";
import { ScanPage } from "./features/scan/ScanPage";
import { SosPage } from "./features/sos/SosPage";
import { SettingsPage } from "./features/settings/SettingsPage";
import { NotesPage } from "./features/notes/NotesPage";
import { LoginPage } from "./features/auth/pages/LoginPage";
import { RegisterPage } from "./features/auth/pages/RegisterPage";
import { ForgotPasswordPage } from "./features/auth/pages/ForgotPasswordPage";
import { ResetPasswordPage } from "./features/auth/pages/ResetPasswordPage";
import { ExportPage } from "./features/settings/ExportPage";
import { DeletePage } from "./features/settings/DeletePage";

export function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route element={<AppShell />}>
        <Route path={WebRoutes.home} element={<HomePage />} />
        <Route path={WebRoutes.assistant} element={<AssistantPage />} />
        <Route path={WebRoutes.exposure} element={<ExposurePage />} />
        <Route path={WebRoutes.evidence} element={<EvidencePage />} />
        <Route path={WebRoutes.scan} element={<ScanPage />} />
        <Route path={WebRoutes.sos} element={<SosPage />} />

        <Route path={WebRoutes.settings} element={<SettingsPage />} />
      </Route>
      <Route path="/settings/export" element={<ExportPage />} />
      <Route path="/settings/delete" element={<DeletePage />} />
      <Route path={WebRoutes.notes} element={<NotesPage />} />
    </Routes>
  );
}
