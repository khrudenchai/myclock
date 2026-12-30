import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  HelpCircle,
  Moon,
  Play,
  RotateCcw,
  Star,
  Sun,
  Timer,
  Trophy,
  Volume2,
  XCircle,
} from 'lucide-react';
import { AnalogClock } from './AnalogClock';
import { ConfettiBurst } from './ConfettiBurst';
import {
  convertToPeriod,
  formatDigital,
  formatThaiColloquial,
  formatThaiFormalNumeric,
  formatThaiFormalWords,
  generateRandomTime,
  getHour12,
  getPeriodLabel,
  isDaytime,
  timesEqual,
  type ThaiTime,
} from '../utils/thaiTime';
import {
  playButtonClick,
  playCorrect,
  playCountdownTick,
  playFanfare,
  playTick,
  playTimeout,
  playWrong,
  speakThaiText,
} from '../utils/sound';

type Difficulty = 'easy' | 'medium' | 'hard';
type QuizMode = 'mixed' | 'read' | 'set';
type QuestionType = 'read' | 'set';
type Phase = 'setup' | 'playing' | 'summary';

interface QuizQuestion {
  index: number;
  type: QuestionType;
  target: ThaiTime;
  choices: ThaiTime[];
}

interface QuestionResult {
  question: QuizQuestion;
  status: 'correct' | 'wrong' | 'timeout';
  userTime: ThaiTime | null;
  timeTakenSec: number;
}

interface SavedRecord {
  id: string;
  date: string;
  difficulty: Difficulty;
  mode: QuizMode;
  score: number;
  total: number;
  accuracy: number;
  avgSec: number;
  timeLimit: number;
}

const STORAGE_KEY = 'thai_clock_p2_quiz_records_v1';

const DIFFICULTY_LABELS: Record<Difficulty, { title: string; desc: string }> = {
  easy: { title: 'ง่าย', desc: 'เต็มชั่วโมง และ ครึ่งชั่วโมง' },
  medium: { title: 'ปานกลาง (แนะนำ ป.2)', desc: 'ช่วงละ 5 นาที กลางวัน/กลางคืน' },
  hard: { title: 'ท้าทาย', desc: 'ละเอียดทีละ 1 นาที' },
};

const MODE_LABELS: Record<QuizMode, { title: string; desc: string }> = {
  mixed: { title: 'ผสมทุกแบบ', desc: 'ทั้งอ่านหน้าปัดและหมุนเข็ม' },
  read: { title: 'อ่านหน้าปัด', desc: 'เลือกคำตอบจาก 4 ตัวเลือก' },
  set: { title: 'หมุนเข็มนาฬิกา', desc: 'ลากเข็มให้ตรงตามโจทย์' },
};

function loadRecords(): SavedRecord[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveRecords(records: SavedRecord[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(records.slice(0, 8)));
  } catch {
    // Ignore storage quota errors
  }
}

function buildDistractors(target: ThaiTime, difficulty: Difficulty): ThaiTime[] {
  const candidates: ThaiTime[] = [];
  const pushUnique = (t: ThaiTime) => {
    const normalized: ThaiTime = {
      hour24: ((t.hour24 % 24) + 24) % 24,
      minute: ((t.minute % 60) + 60) % 60,
    };
    if (timesEqual(normalized, target)) return;
    if (candidates.some((c) => timesEqual(c, normalized))) return;
    candidates.push(normalized);
  };

  // Classic Thai Grade 2 distractor: opposite Day / Night period (12 hours apart)
  pushUnique({ hour24: (target.hour24 + 12) % 24, minute: target.minute });

  if (difficulty === 'easy') {
    pushUnique({ hour24: target.hour24, minute: target.minute === 0 ? 30 : 0 });
    pushUnique({ hour24: target.hour24 + 1, minute: target.minute });
    pushUnique({ hour24: target.hour24 - 1, minute: target.minute });
  } else if (difficulty === 'medium') {
    pushUnique({ hour24: target.hour24, minute: (target.minute + 5) % 60 });
    pushUnique({ hour24: target.hour24, minute: (target.minute + 55) % 60 });
    pushUnique({ hour24: target.hour24 + 1, minute: target.minute });
    pushUnique({ hour24: target.hour24 - 1, minute: target.minute });
    pushUnique({ hour24: target.hour24, minute: (target.minute + 15) % 60 });
  } else {
    pushUnique({ hour24: target.hour24, minute: (target.minute + 1) % 60 });
    pushUnique({ hour24: target.hour24, minute: (target.minute + 59) % 60 });
    pushUnique({ hour24: target.hour24, minute: (target.minute + 5) % 60 });
    pushUnique({ hour24: target.hour24 + 1, minute: target.minute });
    pushUnique({ hour24: target.hour24 - 1, minute: target.minute });
  }

  // Fallback fill if needed
  let guard = 0;
  while (candidates.length < 3 && guard < 40) {
    guard += 1;
    pushUnique(generateRandomTime(difficulty));
  }

  // Shuffle and pick 3 distractors
  const picked = [...candidates].sort(() => Math.random() - 0.5).slice(0, 3);
  return [...picked, target].sort(() => Math.random() - 0.5);
}

function generateQuestions(
  count: number,
  difficulty: Difficulty,
  mode: QuizMode
): QuizQuestion[] {
  const list: QuizQuestion[] = [];
  for (let i = 0; i < count; i += 1) {
    let target = generateRandomTime(difficulty);
    // Avoid repeating identical target back-to-back
    if (i > 0 && timesEqual(target, list[i - 1].target)) {
      target = {
        hour24: (target.hour24 + 3) % 24,
        minute: target.minute,
      };
    }
    const type: QuestionType =
      mode === 'mixed' ? (i % 2 === 0 ? 'read' : 'set') : mode;
    list.push({
      index: i,
      type,
      target,
      choices: type === 'read' ? buildDistractors(target, difficulty) : [],
    });
  }
  return list;
}

function createStartingClock(target: ThaiTime): ThaiTime {
  const targetIsDay = isDaytime(target.hour24);
  const startH12 = (getHour12(target.hour24) + 5) % 12 || 12;
  const startHour24 = convertToPeriod(startH12, targetIsDay);
  return { hour24: startHour24, minute: 0 };
}

interface QuizViewProps {
  soundEnabled: boolean;
}

export function QuizView({ soundEnabled }: QuizViewProps) {
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [mode, setMode] = useState<QuizMode>('mixed');
  const [questionCount, setQuestionCount] = useState<number>(10);
  const [timeLimit, setTimeLimit] = useState<number>(20); // 0 = untimed

  const [phase, setPhase] = useState<Phase>('setup');
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [currentIdx, setCurrentIdx] = useState<number>(0);
  const [results, setResults] = useState<QuestionResult[]>([]);
  const [score, setScore] = useState<number>(0);
  const [streak, setStreak] = useState<number>(0);
  const [maxStreak, setMaxStreak] = useState<number>(0);
  const [timeLeft, setTimeLeft] = useState<number>(20);
  const [dragTime, setDragTime] = useState<ThaiTime>({ hour24: 12, minute: 0 });
  const [showHint, setShowHint] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{
    status: 'correct' | 'wrong' | 'timeout';
    userTime: ThaiTime | null;
  } | null>(null);
  const [confettiKey, setConfettiKey] = useState<number>(0);
  const [records, setRecords] = useState<SavedRecord[]>(() => loadRecords());
  const [isNewBest, setIsNewBest] = useState<boolean>(false);

  const questionStartRef = useRef<number>(Date.now());
  const currentQuestion = questions[currentIdx] ?? null;

  const startQuiz = useCallback(() => {
    playButtonClick(soundEnabled);
    const qs = generateQuestions(questionCount, difficulty, mode);
    setQuestions(qs);
    setCurrentIdx(0);
    setResults([]);
    setScore(0);
    setStreak(0);
    setMaxStreak(0);
    setFeedback(null);
    setShowHint(false);
    setIsNewBest(false);
    setTimeLeft(timeLimit);
    if (qs[0]?.type === 'set') {
      setDragTime(createStartingClock(qs[0].target));
    }
    questionStartRef.current = Date.now();
    setPhase('playing');
  }, [difficulty, mode, questionCount, soundEnabled, timeLimit]);

  const recordOutcome = useCallback(
    (status: 'correct' | 'wrong' | 'timeout', userTime: ThaiTime | null) => {
      if (!currentQuestion || feedback !== null) return;
      const elapsed = Math.max(
        0.5,
        Number(((Date.now() - questionStartRef.current) / 1000).toFixed(1))
      );

      setFeedback({ status, userTime });
      setResults((prev) => [
        ...prev,
        { question: currentQuestion, status, userTime, timeTakenSec: elapsed },
      ]);

      if (status === 'correct') {
        playCorrect(soundEnabled);
        setScore((s) => s + 1);
        setStreak((prev) => {
          const next = prev + 1;
          setMaxStreak((m) => Math.max(m, next));
          return next;
        });
        setConfettiKey((k) => k + 1);
      } else if (status === 'timeout') {
        playTimeout(soundEnabled);
        setStreak(0);
      } else {
        playWrong(soundEnabled);
        setStreak(0);
      }
    },
    [currentQuestion, feedback, soundEnabled]
  );

  // Countdown Timer Effect
  useEffect(() => {
    if (phase !== 'playing' || feedback !== null || timeLimit <= 0) return;

    const timerId = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timerId);
          return 0;
        }
        const next = prev - 1;
        if (next <= 5) {
          playCountdownTick(soundEnabled, next <= 3);
        }
        return next;
      });
    }, 1000);

    return () => window.clearInterval(timerId);
  }, [phase, feedback, timeLimit, currentIdx, soundEnabled]);

  // Trigger timeout outcome when timeLeft reaches 0
  useEffect(() => {
    if (phase === 'playing' && feedback === null && timeLimit > 0 && timeLeft === 0) {
      recordOutcome('timeout', null);
    }
  }, [phase, feedback, timeLimit, timeLeft, recordOutcome]);

  const handleSelectChoice = useCallback(
    (choice: ThaiTime) => {
      if (!currentQuestion || feedback !== null) return;
      const isRight = timesEqual(choice, currentQuestion.target);
      recordOutcome(isRight ? 'correct' : 'wrong', choice);
    },
    [currentQuestion, feedback, recordOutcome]
  );

  const handleCheckDrag = useCallback(() => {
    if (!currentQuestion || feedback !== null) return;
    // Normalize dragTime into the target's daytime/nighttime window so students aren't tripped by crossing 12:00
    const normalized: ThaiTime = {
      hour24: convertToPeriod(dragTime.hour24, isDaytime(currentQuestion.target.hour24)),
      minute: dragTime.minute,
    };
    const isRight = timesEqual(normalized, currentQuestion.target);
    recordOutcome(isRight ? 'correct' : 'wrong', normalized);
  }, [currentQuestion, dragTime, feedback, recordOutcome]);

  const handleNextQuestion = useCallback(() => {
    if (!currentQuestion) return;
    playButtonClick(soundEnabled);

    if (currentIdx + 1 >= questions.length) {
      // Finish quiz and save record
      const total = questions.length;
      const finalScore = results.filter((r) => r.status === 'correct').length;
      const accuracy = Math.round((finalScore / total) * 100);
      const totalSec = results.reduce((sum, r) => sum + r.timeTakenSec, 0);
      const avgSec = Number((totalSec / total).toFixed(1));

      const prevBestAcc = records.reduce((max, r) => Math.max(max, r.accuracy), 0);
      const beatBest = records.length > 0 ? accuracy > prevBestAcc : accuracy >= 80;
      setIsNewBest(beatBest);

      const newRecord: SavedRecord = {
        id: `${Date.now()}`,
        date: new Date().toLocaleDateString('th-TH', {
          day: 'numeric',
          month: 'short',
        }),
        difficulty,
        mode,
        score: finalScore,
        total,
        accuracy,
        avgSec,
        timeLimit,
      };
      const updated = [newRecord, ...records].slice(0, 8);
      setRecords(updated);
      saveRecords(updated);
      playFanfare(soundEnabled, beatBest);
      setPhase('summary');
      return;
    }

    const nextIdx = currentIdx + 1;
    const nextQ = questions[nextIdx];
    setCurrentIdx(nextIdx);
    setFeedback(null);
    setShowHint(false);
    setTimeLeft(timeLimit);
    if (nextQ.type === 'set') {
      setDragTime(createStartingClock(nextQ.target));
    }
    questionStartRef.current = Date.now();
  }, [
    currentIdx,
    currentQuestion,
    difficulty,
    mode,
    questions,
    records,
    results,
    soundEnabled,
    timeLimit,
  ]);

  // Keyboard shortcuts
  useEffect(() => {
    if (phase !== 'playing' || !currentQuestion) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (feedback !== null && e.key === 'Enter') {
        e.preventDefault();
        handleNextQuestion();
        return;
      }
      if (feedback === null && currentQuestion.type === 'read') {
        const idx = ['1', '2', '3', '4'].indexOf(e.key);
        if (idx >= 0 && currentQuestion.choices[idx]) {
          e.preventDefault();
          handleSelectChoice(currentQuestion.choices[idx]);
        }
      } else if (feedback === null && currentQuestion.type === 'set' && e.key === 'Enter') {
        e.preventDefault();
        handleCheckDrag();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase, currentQuestion, feedback, handleNextQuestion, handleSelectChoice, handleCheckDrag]);

  // ---------- SETUP PHASE ----------
  if (phase === 'setup') {
    const bestRecord = records.reduce<SavedRecord | null>((best, r) => {
      if (!best || r.accuracy > best.accuracy || (r.accuracy === best.accuracy && r.avgSec < best.avgSec)) {
        return r;
      }
      return best;
    }, null);

    return (
      <section className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 lg:py-8">
        <div className="mb-6">
          <h1
            className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl"
            style={{ textWrap: 'balance' }}
          >
            แบบฝึกหัดจับเวลา
          </h1>
          <p className="mt-1 text-sm text-slate-600 sm:text-base">
            เลือกระดับความยาก รูปแบบคำถาม และเวลาต่อข้อ ตอบถูกมีเสียงเอฟเฟกต์ชื่นชม!
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Setup Card */}
          <div className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-7">
            {/* Difficulty */}
            <div>
              <p className="mb-2.5 text-sm font-semibold text-slate-900">1. เลือกระดับความยาก</p>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                {(Object.keys(DIFFICULTY_LABELS) as Difficulty[]).map((d) => {
                  const active = difficulty === d;
                  return (
                    <button
                      key={d}
                      type="button"
                      onClick={() => {
                        playButtonClick(soundEnabled);
                        setDifficulty(d);
                      }}
                      className={`rounded-xl border p-3.5 text-left transition-colors ${
                        active
                          ? 'border-sky-600 bg-sky-50 ring-1 ring-sky-600'
                          : 'border-slate-200 bg-white hover:bg-slate-50'
                      }`}
                    >
                      <p className="font-display text-sm font-bold text-slate-900">
                        {DIFFICULTY_LABELS[d].title}
                      </p>
                      <p className="mt-1 text-xs text-slate-600">{DIFFICULTY_LABELS[d].desc}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Mode */}
            <div>
              <p className="mb-2.5 text-sm font-semibold text-slate-900">2. รูปแบบโจทย์</p>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                {(Object.keys(MODE_LABELS) as QuizMode[]).map((m) => {
                  const active = mode === m;
                  return (
                    <button
                      key={m}
                      type="button"
                      onClick={() => {
                        playButtonClick(soundEnabled);
                        setMode(m);
                      }}
                      className={`rounded-xl border p-3.5 text-left transition-colors ${
                        active
                          ? 'border-sky-600 bg-sky-50 ring-1 ring-sky-600'
                          : 'border-slate-200 bg-white hover:bg-slate-50'
                      }`}
                    >
                      <p className="font-display text-sm font-bold text-slate-900">
                        {MODE_LABELS[m].title}
                      </p>
                      <p className="mt-1 text-xs text-slate-600">{MODE_LABELS[m].desc}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Count & Timer */}
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div>
                <p className="mb-2 text-sm font-semibold text-slate-900">3. จำนวนข้อ</p>
                <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-slate-100 p-1">
                  {[5, 10, 15].map((cnt) => (
                    <button
                      key={cnt}
                      type="button"
                      onClick={() => {
                        playButtonClick(soundEnabled);
                        setQuestionCount(cnt);
                      }}
                      className={`tabular-nums rounded-lg py-2 text-sm font-semibold transition-colors ${
                        questionCount === cnt
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {cnt} ข้อ
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="mb-2 text-sm font-semibold text-slate-900">4. เวลาต่อข้อ</p>
                <div className="grid grid-cols-4 gap-1 rounded-xl bg-slate-100 p-1">
                  {[
                    { value: 15, label: '15 วิ' },
                    { value: 20, label: '20 วิ' },
                    { value: 30, label: '30 วิ' },
                    { value: 0, label: 'ไม่จำกัด' },
                  ].map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => {
                        playButtonClick(soundEnabled);
                        setTimeLimit(opt.value);
                      }}
                      className={`tabular-nums whitespace-nowrap rounded-lg py-2 text-xs font-semibold transition-colors ${
                        timeLimit === opt.value
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={startQuiz}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3.5 font-display text-base font-bold text-white transition-colors hover:bg-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2"
            >
              <Play className="h-5 w-5" aria-hidden="true" />
              <span>เริ่มทำแบบฝึกหัด</span>
            </button>
          </div>

          {/* Records Sidebar */}
          <div className="flex flex-col gap-5 rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-5">
            <div className="flex items-center gap-2">
              <Trophy className="h-5 w-5 text-amber-500" aria-hidden="true" />
              <h2 className="font-display text-lg font-bold text-slate-900">สถิติการฝึกของคุณ</h2>
            </div>

            {bestRecord ? (
              <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4">
                <p className="text-xs font-medium text-amber-800">คะแนนสูงสุดที่ทำได้</p>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="tabular-nums font-display text-3xl font-bold text-amber-900">
                    {bestRecord.accuracy}%
                  </span>
                  <span className="tabular-nums text-sm text-amber-800">
                    ({bestRecord.score}/{bestRecord.total} ข้อ · เฉลี่ย {bestRecord.avgSec} วิ/ข้อ)
                  </span>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-5 text-center">
                <Clock className="mx-auto h-7 w-7 text-slate-400" aria-hidden="true" />
                <p className="mt-2 text-sm font-medium text-slate-700">ยังไม่มีสถิติการฝึก</p>
                <p className="mt-0.5 text-xs text-slate-500">
                  กด &ldquo;เริ่มทำแบบฝึกหัด&rdquo; เพื่อเก็บคะแนนแรกของคุณ
                </p>
              </div>
            )}

            {records.length > 0 && (
              <div className="flex-1">
                <p className="mb-2 text-xs font-semibold text-slate-500">ประวัติล่าสุด</p>
                <div className="divide-y divide-slate-100">
                  {records.slice(0, 5).map((r) => (
                    <div
                      key={r.id}
                      className="flex items-center justify-between gap-3 py-2.5 text-sm"
                    >
                      <div>
                        <p className="font-medium text-slate-800">
                          {DIFFICULTY_LABELS[r.difficulty].title} · {r.date}
                        </p>
                        <p className="text-xs text-slate-500">
                          {MODE_LABELS[r.mode].title}
                          {r.timeLimit > 0 ? ` · ${r.timeLimit} วิ/ข้อ` : ' · ไม่จับเวลา'}
                        </p>
                      </div>
                      <div className="tabular-nums text-right">
                        <p className="font-bold text-slate-900">
                          {r.score}/{r.total}
                        </p>
                        <p className="text-xs text-slate-500">{r.accuracy}%</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => playCorrect(true)}
              className="mt-auto inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 py-2.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100"
            >
              <Volume2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
              <span>ทดสอบเสียงตอบถูก</span>
            </button>
          </div>
        </div>
      </section>
    );
  }

  // ---------- SUMMARY PHASE ----------
  if (phase === 'summary') {
    const total = questions.length;
    const accuracy = Math.round((score / total) * 100);
    const totalSec = results.reduce((sum, r) => sum + r.timeTakenSec, 0);
    const avgSec = Number((totalSec / total).toFixed(1));
    const stars = accuracy >= 90 ? 3 : accuracy >= 60 ? 2 : 1;

    return (
      <section className="mx-auto w-full max-w-4xl px-4 py-6 sm:px-6 lg:py-8">
        <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-6 text-center sm:p-8">
          <ConfettiBurst triggerKey={stars >= 2 ? 99 : 0} />
          <div className="relative z-10">
            <div className="mb-3 flex items-center justify-center gap-1.5">
              {[1, 2, 3].map((s) => (
                <Star
                  key={s}
                  className={`h-9 w-9 ${
                    s <= stars ? 'fill-amber-400 text-amber-500' : 'text-slate-200'
                  }`}
                  aria-hidden="true"
                />
              ))}
            </div>
            <h1 className="font-display text-3xl font-bold text-slate-900">
              {accuracy >= 90
                ? 'เก่งมาก! ยอดเยี่ยมที่สุด'
                : accuracy >= 60
                ? 'ทำได้ดีมาก! ฝึกอีกนิดเก่งแน่'
                : 'สู้ ๆ นะ ลองทบทวนแล้วมาเล่นใหม่'}
            </h1>
            {isNewBest && (
              <p className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700">
                <Trophy className="h-4 w-4 text-amber-500" aria-hidden="true" />
                <span>ทำลายสถิติคะแนนสูงสุดของตัวเองแล้ว!</span>
              </p>
            )}

            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <StatTile label="คะแนนที่ได้" value={`${score} / ${total}`} />
              <StatTile label="ความแม่นยำ" value={`${accuracy}%`} />
              <StatTile label="เฉลี่ยต่อข้อ" value={`${avgSec} วิ`} />
              <StatTile label="ตอบถูกติดกันสูงสุด" value={`${maxStreak} ข้อ`} />
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={startQuiz}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-emerald-700"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>เล่นอีกครั้ง</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  playButtonClick(soundEnabled);
                  setPhase('setup');
                }}
                className="rounded-xl border border-slate-200 bg-white px-6 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                กลับไปตั้งค่าใหม่
              </button>
            </div>
          </div>
        </div>

        {/* Review Table */}
        <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
          <h2 className="font-display text-lg font-bold text-slate-900">สรุปคำตอบแต่ละข้อ</h2>
          <div className="mt-3 divide-y divide-slate-100">
            {results.map((r) => {
              const targetDig = formatDigital(r.question.target.hour24, r.question.target.minute);
              const userDig = r.userTime
                ? formatDigital(r.userTime.hour24, r.userTime.minute)
                : null;
              return (
                <div
                  key={r.question.index}
                  className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-start gap-3">
                    {r.status === 'correct' ? (
                      <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" aria-hidden="true" />
                    ) : (
                      <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" aria-hidden="true" />
                    )}
                    <div>
                      <p className="text-sm font-semibold text-slate-900">
                        ข้อที่ {r.question.index + 1} · {getPeriodLabel(r.question.target.hour24)} ·{' '}
                        {r.question.type === 'read' ? 'อ่านหน้าปัด' : 'หมุนเข็มนาฬิกา'}
                      </p>
                      <p className="text-xs text-slate-600">
                        คำตอบที่ถูก: <strong className="tabular-nums text-slate-900">{targetDig.full}</strong>{' '}
                        ({formatThaiFormalNumeric(r.question.target.hour24, r.question.target.minute)})
                        {r.status !== 'correct' && (
                          <>
                            <span aria-hidden="true" className="mx-1.5 text-slate-300">|</span>
                            <span className="text-red-700">
                              {r.status === 'timeout'
                                ? 'หมดเวลา'
                                : `คุณตอบ: ${userDig?.full ?? '-'}`}
                            </span>
                          </>
                        )}
                      </p>
                    </div>
                  </div>
                  <div className="tabular-nums pl-8 text-xs font-medium text-slate-500 sm:pl-0">
                    {r.status === 'correct' ? 'ถูกต้อง' : r.status === 'timeout' ? 'หมดเวลา' : 'ยังไม่ถูก'} ·{' '}
                    {r.timeTakenSec} วิ
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    );
  }

  // ---------- PLAYING PHASE ----------
  if (!currentQuestion) return null;
  const targetIsDay = isDaytime(currentQuestion.target.hour24);
  const progressPct = ((currentIdx + (feedback ? 1 : 0)) / questions.length) * 100;
  const timerPct = timeLimit > 0 ? Math.max(0, (timeLeft / timeLimit) * 100) : 100;
  const timerUrgent = timeLimit > 0 && timeLeft <= 5 && feedback === null;

  return (
    <section className="mx-auto w-full max-w-5xl px-4 py-5 sm:px-6 lg:py-7">
      {/* Compact Header Row */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-700">
          <span className="tabular-nums font-display font-bold text-slate-900">
            ข้อที่ {currentIdx + 1} / {questions.length}
          </span>
          <span aria-hidden="true" className="text-slate-300">·</span>
          <span className="tabular-nums font-semibold text-emerald-700">
            คะแนน {score}
          </span>
          {streak >= 2 && (
            <>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span className="tabular-nums font-semibold text-amber-700">
                ถูกติดกัน {streak} ข้อ
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-3">
          {timeLimit > 0 && (
            <div
              className={`tabular-nums inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-bold ${
                timerUrgent
                  ? 'bg-red-100 text-red-700'
                  : 'bg-slate-100 text-slate-800'
              }`}
            >
              <Timer className="h-4 w-4" aria-hidden="true" />
              <span>เหลือ {timeLeft} วิ</span>
            </div>
          )}
          <button
            type="button"
            onClick={() => {
              playButtonClick(soundEnabled);
              setPhase('setup');
            }}
            className="text-xs font-medium text-slate-500 hover:text-slate-800 whitespace-nowrap"
          >
            เลิกทำ
          </button>
        </div>
      </div>

      {/* Progress & Timer Bars */}
      <div className="mb-5 space-y-1.5">
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
          <div
            className="h-full bg-sky-600 transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
        {timeLimit > 0 && (
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
            <div
              className={`h-full transition-all duration-1000 linear ${
                timerUrgent ? 'bg-red-600' : 'bg-emerald-500'
              }`}
              style={{ width: `${timerPct}%` }}
            />
          </div>
        )}
      </div>

      {/* Question Card */}
      <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 sm:p-7">
        <ConfettiBurst triggerKey={confettiKey} />

        {/* Question Prompt */}
        <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-sm font-semibold">
              {targetIsDay ? (
                <Sun className="h-4 w-4 text-amber-500" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4 text-indigo-600" aria-hidden="true" />
              )}
              <span className={targetIsDay ? 'text-amber-700' : 'text-indigo-700'}>
                ช่วง{getPeriodLabel(currentQuestion.target.hour24)}
              </span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span className="text-slate-500">
                {currentQuestion.type === 'read' ? 'อ่านหน้าปัด' : 'หมุนเข็มนาฬิกา'}
              </span>
            </div>

            {currentQuestion.type === 'read' ? (
              <h2 className="font-display text-xl font-bold text-slate-900 sm:text-2xl">
                นาฬิกานี้บอกเวลาใด?
              </h2>
            ) : (
              <div>
                <h2 className="font-display text-xl font-bold text-slate-900 sm:text-2xl">
                  หมุนเข็มให้ตรงกับ{' '}
                  <span className="tabular-nums text-sky-700">
                    {formatThaiFormalNumeric(
                      currentQuestion.target.hour24,
                      currentQuestion.target.minute
                    )}
                  </span>{' '}
                  <span className="tabular-nums text-slate-500">
                    ({formatDigital(currentQuestion.target.hour24, currentQuestion.target.minute).full})
                  </span>
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  ภาษาพูด: {formatThaiColloquial(currentQuestion.target.hour24, currentQuestion.target.minute)}{' '}
                  · ลากเข็มสั้นหรือเข็มยาวบนหน้าปัดได้เลย
                </p>
              </div>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {currentQuestion.type === 'set' && (
              <button
                type="button"
                onClick={() => {
                  playButtonClick(soundEnabled);
                  speakThaiText(
                    `หมุนเข็มให้ตรงกับเวลา ${formatThaiFormalWords(
                      currentQuestion.target.hour24,
                      currentQuestion.target.minute
                    )}`
                  );
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 whitespace-nowrap"
              >
                <Volume2 className="h-4 w-4 text-sky-600" aria-hidden="true" />
                <span>ฟังโจทย์</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                playButtonClick(soundEnabled);
                setShowHint((h) => !h);
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                showHint
                  ? 'border-amber-300 bg-amber-50 text-amber-800'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <HelpCircle className="h-4 w-4" aria-hidden="true" />
              <span>{showHint ? 'ซ่อนตัวช่วย' : 'ตัวช่วย'}</span>
            </button>
          </div>
        </div>

        {/* Question Body */}
        <div className="grid grid-cols-1 items-center gap-6 md:grid-cols-12">
          {/* Clock Side */}
          <div className={`flex flex-col items-center ${currentQuestion.type === 'set' ? 'md:col-span-7' : 'md:col-span-6'}`}>
            {currentQuestion.type === 'read' ? (
              <AnalogClock
                time={currentQuestion.target}
                interactive={false}
                showMinuteRing={showHint || difficulty === 'easy'}
                show24HourRing={showHint && !targetIsDay}
                showSectorHighlight={showHint}
                sizeClassName="w-full max-w-[330px]"
              />
            ) : (
              <>
                <AnalogClock
                  time={dragTime}
                  onChange={(next) => {
                    if (feedback !== null) return;
                    playTick(soundEnabled);
                    setDragTime(next);
                  }}
                  interactive={feedback === null}
                  snapStep={difficulty === 'hard' ? 1 : 5}
                  showMinuteRing={showHint || difficulty === 'easy'}
                  showSectorHighlight={showHint}
                  ghostTime={feedback && feedback.status !== 'correct' ? currentQuestion.target : null}
                  sizeClassName="w-full max-w-[350px]"
                />
                {feedback && feedback.status !== 'correct' && (
                  <p className="mt-2 text-xs font-medium text-emerald-700">
                    เส้นประสีเขียวแสดงตำแหน่งเข็มที่ถูกต้อง
                  </p>
                )}
              </>
            )}
          </div>

          {/* Controls / Options Side */}
          <div className={currentQuestion.type === 'set' ? 'md:col-span-5' : 'md:col-span-6'}>
            {currentQuestion.type === 'read' ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-1">
                {currentQuestion.choices.map((choice, idx) => {
                  const isCorrectChoice = timesEqual(choice, currentQuestion.target);
                  const isPicked = feedback?.userTime && timesEqual(choice, feedback.userTime);
                  const dig = formatDigital(choice.hour24, choice.minute);

                  let btnClass =
                    'border-slate-200 bg-white text-slate-900 hover:border-sky-400 hover:bg-sky-50/60';
                  if (feedback) {
                    if (isCorrectChoice) {
                      btnClass = 'border-emerald-500 bg-emerald-50 text-emerald-900 ring-1 ring-emerald-500';
                    } else if (isPicked) {
                      btnClass = 'border-red-400 bg-red-50 text-red-900';
                    } else {
                      btnClass = 'border-slate-100 bg-slate-50 text-slate-400';
                    }
                  }

                  return (
                    <button
                      key={`${choice.hour24}-${choice.minute}`}
                      type="button"
                      disabled={feedback !== null}
                      onClick={() => handleSelectChoice(choice)}
                      className={`flex items-center justify-between gap-3 rounded-xl border p-4 text-left transition-all ${btnClass}`}
                    >
                      <div className="flex items-center gap-3">
                        <span className="tabular-nums flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-xs font-bold text-slate-600">
                          {idx + 1}
                        </span>
                        <div>
                          <p className="tabular-nums font-display text-lg font-bold">
                            {dig.full}
                          </p>
                          <p className="text-xs opacity-80">
                            {formatThaiFormalNumeric(choice.hour24, choice.minute)} ·{' '}
                            {getPeriodLabel(choice.hour24)}
                          </p>
                        </div>
                      </div>
                      {feedback && isCorrectChoice && (
                        <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" aria-hidden="true" />
                      )}
                      {feedback && isPicked && !isCorrectChoice && (
                        <XCircle className="h-5 w-5 shrink-0 text-red-600" aria-hidden="true" />
                      )}
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="space-y-4">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-center">
                  <p className="text-xs font-medium text-slate-500">เข็มที่คุณตั้งอยู่ตอนนี้</p>
                  <p className="tabular-nums mt-1 font-display text-3xl font-bold text-slate-900">
                    {showHint ? (
                      <>
                        <span className="text-red-600">
                          {
                            formatDigital(
                              convertToPeriod(dragTime.hour24, targetIsDay),
                              dragTime.minute
                            ).hh
                          }
                        </span>
                        :
                        <span className="text-sky-600">
                          {formatDigital(dragTime.hour24, dragTime.minute).mm}
                        </span>{' '}
                        <span className="text-lg">น.</span>
                      </>
                    ) : (
                      <span className="text-lg text-slate-600">กด &ldquo;ตัวช่วย&rdquo; เพื่อดูตัวเลข</span>
                    )}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    ล็อกจังหวะทีละ {difficulty === 'hard' ? '1' : '5'} นาที
                  </p>
                </div>

                {feedback === null && (
                  <button
                    type="button"
                    onClick={handleCheckDrag}
                    className="w-full rounded-xl bg-emerald-600 py-3.5 font-display text-base font-bold text-white transition-colors hover:bg-emerald-700"
                  >
                    ตรวจคำตอบ
                  </button>
                )}
              </div>
            )}

            {/* Instant Feedback Banner */}
            {feedback && (
              <div
                className={`animate-pop-in mt-4 rounded-xl border p-4 ${
                  feedback.status === 'correct'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                    : 'border-red-200 bg-red-50 text-red-900'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  {feedback.status === 'correct' ? (
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" aria-hidden="true" />
                  ) : (
                    <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" aria-hidden="true" />
                  )}
                  <div className="flex-1">
                    <p className="font-display text-base font-bold">
                      {feedback.status === 'correct'
                        ? 'ถูกต้อง! เก่งมากเลย'
                        : feedback.status === 'timeout'
                        ? 'หมดเวลาแล้ว มาดูเฉลยกัน'
                        : 'ยังไม่ถูก ลองดูเฉลยนะ'}
                    </p>
                    <p className="mt-0.5 text-sm">
                      คำตอบคือ{' '}
                      <strong className="tabular-nums">
                        {formatDigital(currentQuestion.target.hour24, currentQuestion.target.minute).full}
                      </strong>{' '}
                      ({formatThaiFormalNumeric(currentQuestion.target.hour24, currentQuestion.target.minute)} ·{' '}
                      {formatThaiColloquial(currentQuestion.target.hour24, currentQuestion.target.minute)})
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleNextQuestion}
                  className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg bg-slate-900 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800"
                >
                  <span>
                    {currentIdx + 1 >= questions.length ? 'ดูสรุปคะแนน' : 'ข้อต่อไป'}
                  </span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

function StatTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
      <p className="text-xs text-slate-500">{label}</p>
      <p className="tabular-nums mt-1 font-display text-xl font-bold text-slate-900">{value}</p>
    </div>
  );
}
