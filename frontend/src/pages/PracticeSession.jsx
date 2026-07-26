import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Mic, Square, RotateCcw, Loader2, FileText, Send } from "lucide-react";
import AppHeader from "@/components/AppHeader";
import { fetchRandomQuestion, fetchQuestionTypes, transcribeAudio, submitSession } from "@/lib/api";
import { toast } from "sonner";

const Stage = {
  Loading: "loading",
  Ready: "ready",
  Recording: "recording",
  Recorded: "recorded",
  Transcribing: "transcribing",
  Reviewing: "reviewing",
  Submitting: "submitting",
};

export default function PracticeSession() {
  const navigate = useNavigate();
  const [question, setQuestion] = useState(null);
  const [types, setTypes] = useState([]);
  const [stage, setStage] = useState(Stage.Loading);
  const [elapsed, setElapsed] = useState(0);
  const [transcript, setTranscript] = useState("");
  const [mode, setMode] = useState("voice"); // 'voice' | 'text'

  const mediaRecRef = useRef(null);
  const audioChunks = useRef([]);
  const timerRef = useRef(null);
  const audioBlobRef = useRef(null);

  useEffect(() => {
    Promise.all([fetchRandomQuestion(), fetchQuestionTypes()])
      .then(([q, t]) => {
        setQuestion(q);
        setTypes(t.types || []);
        setStage(Stage.Ready);
      })
      .catch(() => {
        toast.error("Could not load question. Please refresh.");
      });
  }, []);

  const newQuestion = async (type) => {
    setStage(Stage.Loading);
    try {
      const q = await fetchRandomQuestion(type);
      setQuestion(q);
      reset(false);
      setStage(Stage.Ready);
    } catch {
      toast.error("Failed to fetch a new question.");
      setStage(Stage.Ready);
    }
  };

  const reset = (keepStage = true) => {
    audioChunks.current = [];
    audioBlobRef.current = null;
    setTranscript("");
    setElapsed(0);
    if (timerRef.current) clearInterval(timerRef.current);
    if (keepStage) setStage(Stage.Ready);
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream, { mimeType: "audio/webm" });
      mediaRecRef.current = mr;
      audioChunks.current = [];
      mr.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunks.current.push(e.data);
      };
      mr.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(audioChunks.current, { type: "audio/webm" });
        audioBlobRef.current = blob;
        setStage(Stage.Recorded);
      };
      mr.start();
      setStage(Stage.Recording);
      setElapsed(0);
      timerRef.current = setInterval(() => setElapsed((s) => s + 1), 1000);
    } catch {
      toast.error("Microphone access denied. Switching to text mode.");
      setMode("text");
      setStage(Stage.Reviewing);
    }
  };

  const stopRecording = () => {
    if (mediaRecRef.current && mediaRecRef.current.state !== "inactive") {
      mediaRecRef.current.stop();
    }
    if (timerRef.current) clearInterval(timerRef.current);
  };

  const transcribe = async () => {
    if (!audioBlobRef.current) return;
    setStage(Stage.Transcribing);
    try {
      const { transcript: text } = await transcribeAudio(audioBlobRef.current);
      if (!text || !text.trim()) {
        toast.error("No speech detected. Please re-record or type your answer.");
        setStage(Stage.Recorded);
        return;
      }
      setTranscript(text);
      setStage(Stage.Reviewing);
    } catch {
      toast.error("Transcription failed. You can type your answer instead.");
      setStage(Stage.Recorded);
    }
  };

  const submit = async () => {
    if (!transcript.trim() || transcript.trim().length < 10) {
      toast.error("Answer must be at least a sentence long.");
      return;
    }
    setStage(Stage.Submitting);
    try {
      const session = await submitSession({
        question_type: question.question_type,
        question: question.question,
        answer_transcript: transcript.trim(),
      });
      navigate(`/practice/${session.id}/result`);
    } catch (e) {
      toast.error(e?.response?.data?.detail || "AI analysis failed. Please try again.");
      setStage(Stage.Reviewing);
    }
  };

  const fmtTime = (s) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

  return (
    <div className="min-h-screen bg-white surface-grain">
      <AppHeader />
      <main className="max-w-5xl mx-auto px-6 md:px-12 lg:px-16 pt-10 pb-24">
        <button
          data-testid="back-to-dashboard"
          onClick={() => navigate("/")}
          className="flex items-center gap-2 text-xs tracking-institutional uppercase text-slate-500 hover:text-slate-900 font-mono-fine"
        >
          <ArrowLeft size={14} strokeWidth={1.5} /> Return to Dashboard
        </button>

        {/* QUESTION CARD */}
        <section className="mt-10 fade-up">
          <div className="flex items-center justify-between flex-wrap gap-4">
            <div>
              <div className="text-[10px] tracking-institutional uppercase text-slate-500 font-mono-fine">
                Practice Session · Live
              </div>
              <h1 className="font-serif-display text-3xl sm:text-4xl text-slate-950 mt-1">
                The Interviewer Asks
              </h1>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              {types.map((t) => (
                <button
                  key={t}
                  data-testid={`select-type-${t.replace(/\s+/g, "-").toLowerCase()}`}
                  onClick={() => newQuestion(t)}
                  className={`px-3 py-1.5 text-[11px] tracking-wider uppercase border transition-colors ${
                    question?.question_type === t
                      ? "bg-slate-950 text-white border-slate-950"
                      : "border-slate-300 text-slate-700 hover:border-slate-900"
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          <div
            data-testid="question-card"
            className="mt-8 border border-slate-300 p-8 md:p-12 bg-slate-50 relative"
          >
            <div className="absolute top-4 left-4 text-[10px] tracking-institutional uppercase text-slate-500 font-mono-fine">
              {question?.question_type ?? "—"}
            </div>
            <p className="font-serif-display text-2xl md:text-3xl text-slate-950 leading-snug mt-6">
              {question ? `“${question.question}”` : "Loading…"}
            </p>
          </div>
        </section>

        {/* INTERACTION */}
        <section className="mt-12 fade-up delay-100">
          <div className="flex items-center gap-6 mb-6">
            <button
              data-testid="mode-voice"
              onClick={() => setMode("voice")}
              className={`text-xs tracking-institutional uppercase font-mono-fine pb-2 border-b ${
                mode === "voice" ? "border-slate-950 text-slate-950" : "border-transparent text-slate-500"
              }`}
            >
              <Mic size={14} className="inline mr-2 -mt-0.5" strokeWidth={1.5} /> Voice Mode
            </button>
            <button
              data-testid="mode-text"
              onClick={() => {
                setMode("text");
                if (stage === Stage.Ready) setStage(Stage.Reviewing);
              }}
              className={`text-xs tracking-institutional uppercase font-mono-fine pb-2 border-b ${
                mode === "text" ? "border-slate-950 text-slate-950" : "border-transparent text-slate-500"
              }`}
            >
              <FileText size={14} className="inline mr-2 -mt-0.5" strokeWidth={1.5} /> Text Mode
            </button>
          </div>

          {mode === "voice" ? (
            <div className="border border-slate-200 p-10">
              <div className="flex flex-col items-center justify-center min-h-[260px]">
                {stage === Stage.Ready && (
                  <button
                    data-testid="start-recording"
                    onClick={startRecording}
                    className="w-28 h-28 bg-slate-950 text-white flex items-center justify-center hover:bg-slate-800 transition-all"
                    aria-label="Start recording"
                  >
                    <Mic size={40} strokeWidth={1.25} />
                  </button>
                )}
                {stage === Stage.Recording && (
                  <button
                    data-testid="stop-recording"
                    onClick={stopRecording}
                    className="w-28 h-28 bg-red-700 text-white flex items-center justify-center hover:bg-red-800"
                  >
                    <Square size={36} strokeWidth={1.25} />
                  </button>
                )}
                {stage === Stage.Recorded && (
                  <div className="flex gap-4">
                    <button
                      data-testid="retake-recording"
                      onClick={() => reset()}
                      className="px-6 py-4 border border-slate-300 text-slate-700 hover:border-slate-950 flex items-center gap-2"
                    >
                      <RotateCcw size={16} strokeWidth={1.5} /> Retake
                    </button>
                    <button
                      data-testid="transcribe-recording"
                      onClick={transcribe}
                      className="px-8 py-4 bg-slate-950 text-white hover:bg-slate-800 flex items-center gap-2"
                    >
                      Transcribe & Continue
                    </button>
                  </div>
                )}
                {stage === Stage.Transcribing && (
                  <div className="flex flex-col items-center text-slate-700">
                    <Loader2 size={36} className="animate-spin mb-3" strokeWidth={1.25} />
                    <div className="font-mono-fine text-xs tracking-institutional uppercase">
                      Transcribing audio · Whisper
                    </div>
                  </div>
                )}

                <div className="mt-6 text-sm text-slate-600 font-mono-fine">
                  {stage === Stage.Ready && "Tap to begin · speak naturally · 60–120 seconds"}
                  {stage === Stage.Recording && (
                    <span className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 bg-red-700 rec-pulse rounded-full" />
                      Recording · {fmtTime(elapsed)}
                    </span>
                  )}
                  {stage === Stage.Recorded && `Recorded · ${fmtTime(elapsed)}`}
                </div>
              </div>
            </div>
          ) : null}

          {/* TRANSCRIPT REVIEW */}
          {(stage === Stage.Reviewing || mode === "text" || stage === Stage.Submitting) && (
            <div className="mt-8">
              <div className="text-[10px] tracking-institutional uppercase text-slate-500 font-mono-fine mb-2">
                {mode === "voice" ? "Verified Transcript — Edit Before Submitting" : "Type Your Answer"}
              </div>
              <textarea
                data-testid="answer-textarea"
                value={transcript}
                onChange={(e) => setTranscript(e.target.value)}
                placeholder="Begin your answer here…"
                rows={9}
                className="w-full border border-slate-300 p-5 text-base text-slate-900 leading-relaxed bg-white focus:outline-none focus:border-slate-950 font-mono-fine resize-none"
              />
              <div className="flex justify-between items-center mt-3 text-xs text-slate-500 font-mono-fine">
                <span>{transcript.split(/\s+/).filter(Boolean).length} words</span>
                <span>Answers under 50 words rarely score above 60.</span>
              </div>
              <button
                data-testid="submit-answer"
                disabled={stage === Stage.Submitting}
                onClick={submit}
                className="mt-6 w-full bg-slate-950 text-white py-6 hover:bg-slate-800 transition-all disabled:opacity-60 flex items-center justify-center gap-3 text-xl font-serif-display tracking-wide"
              >
                {stage === Stage.Submitting ? (
                  <>
                    <Loader2 size={20} className="animate-spin" /> Analyzing with Claude Sonnet 4.5
                  </>
                ) : (
                  <>
                    Submit for Critique <Send size={20} strokeWidth={1.5} />
                  </>
                )}
              </button>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
