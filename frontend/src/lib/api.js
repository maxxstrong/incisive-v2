import axios from "axios";

const BACKEND_URL = (process.env.REACT_APP_BACKEND_URL || "http://localhost:8000").replace(/\/+$/, "");
export const API = `${BACKEND_URL}/api`;

export const apiClient = axios.create({
  baseURL: API,
  timeout: 120000,
});

export const fetchDashboard = () => apiClient.get("/dashboard").then((r) => r.data);
export const fetchQuestionTypes = () => apiClient.get("/questions/types").then((r) => r.data);
export const fetchRandomQuestion = (type) =>
  apiClient
    .get("/questions/random", { params: type ? { question_type: type } : {} })
    .then((r) => r.data);
export const fetchSession = (id) => apiClient.get(`/sessions/${id}`).then((r) => r.data);
export const submitSession = (payload) =>
  apiClient.post("/sessions", payload).then((r) => r.data);
export const transcribeAudio = (blob, filename = "recording.webm") => {
  const fd = new FormData();
  fd.append("file", blob, filename);
  return apiClient
    .post("/transcribe", fd, {
      headers: { "Content-Type": "multipart/form-data" },
    })
    .then((r) => r.data);
};
