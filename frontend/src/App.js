import "@/App.css";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import Dashboard from "@/pages/Dashboard";
import PracticeSession from "@/pages/PracticeSession";
import SessionResult from "@/pages/SessionResult";
import { Toaster } from "sonner";

function App() {
  return (
    <div className="App">
      <Toaster
        position="bottom-right"
        toastOptions={{
          style: {
            borderRadius: 0,
            border: "1px solid #e2e8f0",
            fontFamily: "IBM Plex Sans, sans-serif",
          },
        }}
      />
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/practice" element={<PracticeSession />} />
          <Route path="/practice/:sessionId/result" element={<SessionResult />} />
        </Routes>
      </BrowserRouter>
    </div>
  );
}

export default App;
