import { Routes, Route } from "react-router-dom";
import { Toaster } from "@/components/ui/sonner";
import Workspace from "@/pages/Workspace";

// One <Route> per page in src/pages; BrowserRouter already wraps this in main.tsx.
export default function App() {
  return (
    <>
      <Routes>
        <Route path="/" element={<Workspace />} />
        <Route path="/assistant" element={<Workspace />} />
        <Route path="/emails" element={<Workspace />} />
        <Route path="/calendar" element={<Workspace />} />
        <Route path="/tasks" element={<Workspace />} />
        <Route path="/follow-ups" element={<Workspace />} />
        <Route path="/settings" element={<Workspace />} />
      </Routes>
      <Toaster richColors />
    </>
  );
}
