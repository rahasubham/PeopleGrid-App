import {
  CheckCircle2,
  ChevronRight,
  Clock,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  ShieldCheck,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  evaluatePublicInterviewApi,
  submitInterviewTurnApi,
} from '../services/api';
import {
  completeInterviewSession,
  getInterviewSessionByToken,
  markInterviewSessionStarted,
} from '../services/firestoreService';
import {
  formatInterviewRecommendation,
  type InterviewAnswer,
  type InterviewScorecard,
  type InterviewSessionDoc,
} from '../types';
import {
  formatCallDuration,
  speakPublicInterview,
  stopAllSpeech,
  type SpeakHandle,
} from '../utils/callAudio';

interface SpeechRecLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onerror: ((e: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

function getSpeechRecognitionCtor(): (new () => SpeechRecLike) | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecLike;
    webkitSpeechRecognition?: new () => SpeechRecLike;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

interface CandidateInterviewRoomProps {
  token: string;
  previewMode?: boolean;
  onExitPreview?: () => void;
  onPreviewCompleted?: (data: {
    token: string;
    answers: InterviewAnswer[];
    tabSwitches: number;
    durationSec: number;
    scorecard: InterviewScorecard;
  }) => void | Promise<void>;
}

type Stage = 'loading' | 'not_found' | 'already_done' | 'welcome' | 'active' | 'evaluating' | 'done' | 'error';

export function CandidateInterviewRoom({
  token,
  previewMode = false,
  onExitPreview,
  onPreviewCompleted,
}: CandidateInterviewRoomProps) {
  const [stage, setStage] = useState<Stage>('loading');
  const [session, setSession] = useState<InterviewSessionDoc | null>(null);
  const [loadError, setLoadError] = useState('');

  const [qIndex, setQIndex] = useState(0);
  const [draft, setDraft] = useState('');
  const [interim, setInterim] = useState('');
  const [answers, setAnswers] = useState<InterviewAnswer[]>([]);
  const [activeFollowUp, setActiveFollowUp] = useState<{
    baseAnswer: string;
    baseDuration: number;
    followUpQuestion: string;
  } | null>(null);
  const [aiMessage, setAiMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [muted, setMuted] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [listening, setListening] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(false);
  const [voiceEngine, setVoiceEngine] = useState<'elevenlabs' | 'browser'>('browser');

  const [elapsedSec, setElapsedSec] = useState(0);
  const [tabSwitches, setTabSwitches] = useState(0);
  const [finalScorecard, setFinalScorecard] = useState<InterviewScorecard | null>(null);

  const speakHandleRef = useRef<SpeakHandle | null>(null);
  const recRef = useRef<SpeechRecLike | null>(null);
  const questionStartRef = useRef<number>(Date.now());
  const sessionStartRef = useRef<number>(Date.now());
  const draftBeforeListenRef = useRef<string>('');

  const currentQuestion = session?.questions[qIndex] || null;
  const brandColor = useMemo(() => {
    const raw = session?.brandColor || '#0f766e';
    return /^#[0-9a-fA-F]{6}$/.test(raw) ? raw : '#0f766e';
  }, [session?.brandColor]);

  const stopSpeaking = useCallback(() => {
    speakHandleRef.current?.stop();
    speakHandleRef.current = null;
    stopAllSpeech();
    setSpeaking(false);
  }, []);

  const stopListening = useCallback(() => {
    if (recRef.current) {
      try {
        recRef.current.stop();
      } catch {
        // Ignore stop errors
      }
      recRef.current = null;
    }
    setListening(false);
    setInterim('');
  }, []);

  const speakText = useCallback(
    (text: string) => {
      if (muted || !text.trim()) return;
      stopSpeaking();
      setSpeaking(true);
      const handle = speakPublicInterview(text, {
        token,
        voiceId: session?.voiceId,
        language: session?.language || 'en-US',
        muted,
        onEngine: (engine) => setVoiceEngine(engine),
      });
      speakHandleRef.current = handle;
      void handle.done.finally(() => {
        if (speakHandleRef.current === handle) {
          speakHandleRef.current = null;
          setSpeaking(false);
        }
      });
    },
    [muted, session?.language, session?.voiceId, stopSpeaking, token]
  );

  useEffect(() => {
    setSpeechSupported(Boolean(getSpeechRecognitionCtor()));
  }, []);

  // Load session doc by unguessable capability token
  useEffect(() => {
    let active = true;
    setStage('loading');
    void getInterviewSessionByToken(token)
      .then((doc) => {
        if (!active) return;
        if (!doc) {
          setStage('not_found');
          return;
        }
        setSession(doc);
        if (doc.status === 'completed' && !previewMode) {
          setFinalScorecard(doc.scorecard || null);
          setStage('already_done');
          return;
        }
        setStage('welcome');
      })
      .catch(() => {
        if (!active) return;
        setLoadError('Could not load this interview link. Check your connection and try again.');
        setStage('error');
      });
    return () => {
      active = false;
      stopSpeaking();
      stopListening();
    };
  }, [previewMode, stopListening, stopSpeaking, token]);

  // Elapsed timer during active interview
  useEffect(() => {
    if (stage !== 'active') return;
    const t = window.setInterval(() => {
      setElapsedSec(Math.floor((Date.now() - sessionStartRef.current) / 1000));
    }, 1000);
    return () => window.clearInterval(t);
  }, [stage]);

  // Track tab switches gently as a fairness / focus signal
  useEffect(() => {
    if (stage !== 'active') return;
    const onVis = () => {
      if (document.hidden) setTabSwitches((prev) => prev + 1);
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [stage]);

  // Speak question whenever advancing
  useEffect(() => {
    if (stage !== 'active' || !currentQuestion) return;
    questionStartRef.current = Date.now();
    if (activeFollowUp) {
      speakText(activeFollowUp.followUpQuestion);
    } else if (qIndex === 0 && aiMessage) {
      speakText(`${aiMessage} ${currentQuestion.text}`);
    } else {
      speakText(aiMessage ? `${aiMessage} ${currentQuestion.text}` : currentQuestion.text);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, qIndex, activeFollowUp?.followUpQuestion]);

  const toggleListening = () => {
    if (listening) {
      stopListening();
      return;
    }
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) return;
    stopSpeaking();
    draftBeforeListenRef.current = draft.trim();
    const rec = new Ctor();
    rec.lang = session?.language || 'en-US';
    rec.continuous = true;
    rec.interimResults = true;
    let finalBuf = '';
    rec.onresult = (event) => {
      let interimBuf = '';
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const res = event.results[i];
        const txt = res[0]?.transcript || '';
        if (res.isFinal) finalBuf += (finalBuf ? ' ' : '') + txt.trim();
        else interimBuf += txt;
      }
      const prefix = draftBeforeListenRef.current;
      const merged = [prefix, finalBuf].filter(Boolean).join(' ');
      setDraft(merged);
      setInterim(interimBuf.trim());
    };
    rec.onerror = () => {
      setListening(false);
      setInterim('');
    };
    rec.onend = () => {
      setListening(false);
      setInterim('');
      recRef.current = null;
    };
    try {
      rec.start();
      recRef.current = rec;
      setListening(true);
    } catch {
      setListening(false);
    }
  };

  const handleStart = async () => {
    if (!session) return;
    stopSpeaking();
    sessionStartRef.current = Date.now();
    questionStartRef.current = Date.now();
    setElapsedSec(0);
    setTabSwitches(0);
    setQIndex(0);
    setAnswers([]);
    setDraft('');
    setActiveFollowUp(null);
    setAiMessage(session.greeting || '');
    setStage('active');
    if (session.status === 'invited') {
      void markInterviewSessionStarted(token).catch(() => {});
    }
  };

  const finalizeInterview = async (completedAnswers: InterviewAnswer[]) => {
    if (!session) return;
    stopSpeaking();
    stopListening();
    setStage('evaluating');
    const totalDuration = Math.max(1, Math.floor((Date.now() - sessionStartRef.current) / 1000));
    try {
      const { scorecard } = await evaluatePublicInterviewApi({
        token,
        company: session.companyName,
        jobTitle: session.jobTitle,
        dept: session.dept,
        level: session.jobLevel,
        focus: session.focus,
        candidateName: session.candidateName,
        tabSwitches,
        durationSec: totalDuration,
        questions: session.questions.map((q) => ({ id: q.id, text: q.text, competency: q.competency })),
        answers: completedAnswers,
      });

      let sessionSaved = false;
      try {
        await completeInterviewSession(token, {
          answers: completedAnswers,
          tabSwitches,
          durationSec: totalDuration,
          scorecard,
        });
        sessionSaved = true;
      } catch (saveErr) {
        if (previewMode) {
          // Preview mode can still persist the completed scorecard directly to the workspace interview record.
          console.warn('Preview session update skipped:', saveErr);
        } else {
          // If the session was already submitted (e.g., retry after a network blip), treat as completed.
          const latest = await getInterviewSessionByToken(token).catch(() => null);
          if (latest?.status === 'completed') {
            setFinalScorecard(latest.scorecard || scorecard);
            setStage('already_done');
            return;
          }
          console.error('Interview submission error:', saveErr);
          throw saveErr;
        }
      }

      if (sessionSaved || previewMode) {
        await onPreviewCompleted?.({
          token,
          answers: completedAnswers,
          tabSwitches,
          durationSec: totalDuration,
          scorecard,
        });
      }
      setFinalScorecard(scorecard);
      setStage('done');
    } catch (err) {
      const rawMsg = err instanceof Error ? err.message : '';
      const friendly =
        rawMsg.toLowerCase().includes('permission') || rawMsg.toLowerCase().includes('insufficient')
          ? 'We could not save your submission right now. Please click Retry submission, or ask the hiring team for a fresh interview link.'
          : rawMsg || 'We could not finish submitting your interview. Please click Retry submission.';
      setLoadError(friendly);
      setAnswers(completedAnswers);
      setStage('error');
    }
  };

  const handleSubmitAnswer = async () => {
    if (!session || !currentQuestion || submitting) return;
    const cleaned = draft.trim();
    if (!cleaned) return;
    stopListening();
    stopSpeaking();
    setSubmitting(true);

    const elapsedForTurn = Math.max(1, Math.round((Date.now() - questionStartRef.current) / 1000));

    try {
      if (activeFollowUp) {
        const entry: InterviewAnswer = {
          questionId: currentQuestion.id,
          questionText: currentQuestion.text,
          answerText: activeFollowUp.baseAnswer,
          followUpQuestion: activeFollowUp.followUpQuestion,
          followUpAnswer: cleaned,
          durationSec: activeFollowUp.baseDuration + elapsedForTurn,
          answeredAt: new Date().toISOString(),
        };
        const nextAnswers = [...answers, entry];
        setAnswers(nextAnswers);
        setActiveFollowUp(null);
        setDraft('');
        if (qIndex + 1 >= session.questions.length) {
          await finalizeInterview(nextAnswers);
        } else {
          setAiMessage('Thank you, that helps a lot.');
          setQIndex((prev) => prev + 1);
        }
        return;
      }

      // Check for adaptive follow-up if enabled and not too long already
      let reaction = 'Thank you for sharing that.';
      let followUp: string | null = null;
      if (session.enableFollowUps && cleaned.split(/\s+/).length < 50) {
        try {
          const turnRes = await submitInterviewTurnApi({
            token,
            jobTitle: session.jobTitle,
            level: session.jobLevel,
            questionText: currentQuestion.text,
            competency: currentQuestion.competency,
            answerText: cleaned.slice(0, 4000),
            allowFollowUp: true,
            language: session.language,
          });
          reaction = turnRes.reaction || reaction;
          followUp = turnRes.followUp || null;
        } catch {
          // Non-fatal: continue smoothly to the next interview question if follow-up generation hiccups.
        }
      }

      if (followUp) {
        setAiMessage(reaction);
        setActiveFollowUp({
          baseAnswer: cleaned,
          baseDuration: elapsedForTurn,
          followUpQuestion: followUp,
        });
        setDraft('');
        return;
      }

      const entry: InterviewAnswer = {
        questionId: currentQuestion.id,
        questionText: currentQuestion.text,
        answerText: cleaned,
        durationSec: elapsedForTurn,
        answeredAt: new Date().toISOString(),
      };
      const nextAnswers = [...answers, entry];
      setAnswers(nextAnswers);
      setDraft('');
      if (qIndex + 1 >= session.questions.length) {
        await finalizeInterview(nextAnswers);
      } else {
        setAiMessage(reaction);
        setQIndex((prev) => prev + 1);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const progressPct = session ? Math.round(((qIndex + (activeFollowUp ? 0.5 : 0)) / session.questions.length) * 100) : 0;
  const estMinutes = session ? Math.max(4, session.questions.length * 2) : 8;

  return (
    <div
      className={`${
        previewMode ? 'fixed inset-0 z-50 overflow-y-auto' : 'min-h-screen'
      } bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col`}
    >
      {/* Top Minimal Header */}
      <header className="w-full border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-5 sm:px-8 py-4 flex items-center justify-between gap-4">
        <div className="min-w-0 flex items-center gap-3">
          <div
            className="w-8 h-8 rounded-lg flex items-center justify-center text-white text-sm font-bold shrink-0"
            style={{ backgroundColor: brandColor }}
          >
            {(session?.companyName || 'H').charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0">
            <div className="text-sm font-semibold truncate">
              {session?.companyName || 'Structured Interview'}
            </div>
            {session && (
              <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {session.jobLevel} {session.jobTitle} · {session.dept}
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {stage === 'active' && (
            <div className="font-mono-num text-xs text-slate-600 dark:text-slate-300 inline-flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" />
              {formatCallDuration(elapsedSec)}
            </div>
          )}
          <button
            type="button"
            onClick={() => {
              if (!muted) stopSpeaking();
              setMuted((m) => !m);
            }}
            aria-label={muted ? 'Unmute interviewer voice' : 'Mute interviewer voice'}
            className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          {previewMode && onExitPreview && (
            <button
              type="button"
              onClick={() => {
                stopSpeaking();
                stopListening();
                onExitPreview();
              }}
              className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <X className="w-3.5 h-3.5" />
              Exit preview
            </button>
          )}
        </div>
      </header>

      {stage === 'active' && (
        <div className="w-full h-1 bg-slate-200 dark:bg-slate-800">
          <div
            className="h-full transition-all duration-300"
            style={{ width: `${Math.max(4, progressPct)}%`, backgroundColor: brandColor }}
          />
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 flex items-center justify-center px-4 py-8 sm:py-12">
        {stage === 'loading' && (
          <div className="text-sm text-slate-500 dark:text-slate-400">Preparing your interview room...</div>
        )}

        {stage === 'not_found' && (
          <div className="max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center space-y-3">
            <h1 className="text-xl font-semibold">Interview link not found</h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              This interview link may have been removed or entered incorrectly. Please contact the hiring team for a fresh link.
            </p>
          </div>
        )}

        {stage === 'already_done' && (
          <div className="max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center space-y-4">
            <CheckCircle2 className="w-11 h-11 mx-auto text-emerald-600 dark:text-emerald-400" />
            <h1 className="text-xl font-semibold">Interview already submitted</h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Thank you, {session?.candidateName}. Your responses for{' '}
              <span className="font-medium text-slate-800 dark:text-slate-200">{session?.jobTitle}</span> are already recorded with{' '}
              {session?.companyName}.
            </p>
          </div>
        )}

        {stage === 'error' && (
          <div className="max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center space-y-4">
            <h1 className="text-xl font-semibold">Something interrupted the session</h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">{loadError}</p>
            <div className="flex items-center justify-center gap-3">
              {answers.length > 0 && session && answers.length >= session.questions.length ? (
                <button
                  type="button"
                  onClick={() => void finalizeInterview(answers)}
                  className="px-5 py-2.5 rounded-lg text-sm font-semibold text-white cursor-pointer"
                  style={{ backgroundColor: brandColor }}
                >
                  Retry submission
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => window.location.reload()}
                  className="px-5 py-2.5 rounded-lg text-sm font-semibold text-white cursor-pointer"
                  style={{ backgroundColor: brandColor }}
                >
                  Reload page
                </button>
              )}
            </div>
          </div>
        )}

        {stage === 'welcome' && session && (
          <div className="max-w-2xl w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-7 sm:p-10 space-y-8">
            <div className="space-y-3">
              {previewMode && (
                <div className="text-xs font-medium text-amber-700 dark:text-amber-400">
                  Preview mode · Experience the exact room your candidates see
                </div>
              )}
              <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight leading-tight">
                Hi {session.candidateName}, welcome to your interview for {session.jobTitle}.
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
                {session.greeting}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-4 py-5 border-y border-slate-200 dark:border-slate-800 text-left">
              <div>
                <div className="text-xs text-slate-500 dark:text-slate-400">Questions</div>
                <div className="font-mono-num text-lg font-semibold mt-0.5">{session.questions.length}</div>
              </div>
              <div>
                <div className="text-xs text-slate-500 dark:text-slate-400">Estimated time</div>
                <div className="font-mono-num text-lg font-semibold mt-0.5">~{estMinutes} min</div>
              </div>
              <div>
                <div className="text-xs text-slate-500 dark:text-slate-400">Format</div>
                <div className="text-lg font-semibold mt-0.5">Voice or text</div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-2.5 text-xs text-slate-500 dark:text-slate-400 max-w-sm">
                <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-slate-400" />
                <span>
                  Every candidate gets the same structured role questions. Please keep this tab open while responding.
                </span>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => speakText(`Hello ${session.candidateName}. Your speaker is working properly and you are ready to begin.`)}
                  className="px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  <Volume2 className="w-4 h-4" />
                  Test voice
                </button>
                <button
                  type="button"
                  onClick={() => void handleStart()}
                  className="px-6 py-2.5 rounded-lg text-sm font-semibold text-white inline-flex items-center gap-2 hover:brightness-105 transition cursor-pointer whitespace-nowrap"
                  style={{ backgroundColor: brandColor }}
                >
                  Begin interview
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        )}

        {stage === 'active' && session && currentQuestion && (
          <div className="max-w-3xl w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-9 space-y-7">
            {/* Interviewer Presence Header */}
            <div className="flex items-center justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-3.5 min-w-0">
                <div
                  className="w-11 h-11 rounded-full flex items-center justify-center gap-1 shrink-0"
                  style={{ backgroundColor: `color-mix(in srgb, ${brandColor} 14%, transparent)` }}
                  aria-hidden="true"
                >
                  {[0, 1, 2, 3].map((i) => (
                    <span
                      key={i}
                      className={`w-1 rounded-full ${speaking ? 'eq-bar h-5' : listening ? 'eq-bar h-4' : 'eq-bar-idle h-4'}`}
                      style={{
                        backgroundColor: brandColor,
                        animationDelay: `${i * 0.14}s`,
                      }}
                    />
                  ))}
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-semibold truncate">{session.interviewerName}</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {speaking
                      ? `Speaking (${voiceEngine === 'elevenlabs' ? 'HD voice' : 'Browser voice'})`
                      : listening
                      ? 'Listening to your answer...'
                      : activeFollowUp
                      ? 'Follow-up question'
                      : `Question ${qIndex + 1} of ${session.questions.length} · ${currentQuestion.competency}`}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => speakText(activeFollowUp ? activeFollowUp.followUpQuestion : currentQuestion.text)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Replay
              </button>
            </div>

            {/* Spoken Reaction + Question */}
            <div className="space-y-2.5">
              {aiMessage && (
                <p className="text-sm text-slate-500 dark:text-slate-400">{aiMessage}</p>
              )}
              <h2 className="text-xl sm:text-2xl font-semibold leading-snug tracking-tight">
                {activeFollowUp ? activeFollowUp.followUpQuestion : currentQuestion.text}
              </h2>
            </div>

            {/* Response Composer (Voice + Editable Text) */}
            <div className="space-y-3">
              <textarea
                value={draft + (interim ? (draft ? ' ' : '') + interim : '')}
                onChange={(e) => {
                  setInterim('');
                  setDraft(e.target.value);
                }}
                rows={5}
                placeholder="Click the microphone to speak your answer, or type directly here..."
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-4 py-3 text-sm leading-relaxed text-slate-900 dark:text-slate-100 resize-y focus:outline-none focus:ring-2"
                style={{ ['--tw-ring-color' as string]: brandColor }}
              />
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  {speechSupported ? (
                    <button
                      type="button"
                      onClick={toggleListening}
                      className={`px-4 py-2.5 rounded-lg text-sm font-medium inline-flex items-center gap-2 border transition cursor-pointer whitespace-nowrap ${
                        listening
                          ? 'bg-rose-600 border-rose-600 text-white'
                          : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                      {listening ? 'Stop recording' : 'Answer by voice'}
                    </button>
                  ) : (
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      Type your response above (voice dictation not available in this browser).
                    </span>
                  )}
                  <span className="font-mono-num text-xs text-slate-400">
                    {draft.trim() ? `${draft.trim().split(/\s+/).length} words` : '0 words'}
                  </span>
                </div>

                <button
                  type="button"
                  disabled={!draft.trim() || submitting}
                  onClick={() => void handleSubmitAnswer()}
                  className="px-6 py-2.5 rounded-lg text-sm font-semibold text-white inline-flex items-center justify-center gap-2 disabled:opacity-45 disabled:cursor-not-allowed hover:brightness-105 transition cursor-pointer whitespace-nowrap"
                  style={{ backgroundColor: brandColor }}
                >
                  {submitting
                    ? 'Saving...'
                    : qIndex + 1 >= session.questions.length && !activeFollowUp
                    ? 'Submit interview'
                    : activeFollowUp
                    ? 'Continue'
                    : 'Next question'}
                  <Send className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        )}

        {stage === 'evaluating' && (
          <div className="max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center space-y-4">
            <div
              className="w-12 h-12 rounded-full mx-auto flex items-center justify-center gap-1"
              style={{ backgroundColor: `color-mix(in srgb, ${brandColor} 14%, transparent)` }}
            >
              {[0, 1, 2].map((i) => (
                <span
                  key={i}
                  className="w-1.5 h-5 rounded-full eq-bar"
                  style={{ backgroundColor: brandColor, animationDelay: `${i * 0.16}s` }}
                />
              ))}
            </div>
            <h2 className="text-xl font-semibold">Wrapping up your interview</h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Recording your responses and preparing a structured summary for the hiring team...
            </p>
          </div>
        )}

        {stage === 'done' && session && (
          <div className="max-w-lg w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 sm:p-10 text-center space-y-5">
            <CheckCircle2 className="w-12 h-12 mx-auto text-emerald-600 dark:text-emerald-400" />
            <div className="space-y-2">
              <h1 className="text-2xl font-semibold">Thank you, {session.candidateName}</h1>
              <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
                Your interview for <span className="font-medium text-slate-800 dark:text-slate-200">{session.jobTitle}</span> has been submitted to{' '}
                {session.companyName}. The hiring team will review your answers and reach out about next steps.
              </p>
            </div>
            {previewMode && finalScorecard && (
              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Preview result · <span className="font-mono-num font-semibold text-slate-900 dark:text-slate-100">{finalScorecard.overallScore}/100</span> · {formatInterviewRecommendation(finalScorecard.recommendation)}
                </div>
                {onExitPreview && (
                  <button
                    type="button"
                    onClick={onExitPreview}
                    className="px-6 py-2.5 rounded-lg text-sm font-semibold text-white cursor-pointer"
                    style={{ backgroundColor: brandColor }}
                  >
                    Open full hiring scorecard
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
