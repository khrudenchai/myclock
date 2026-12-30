import { useEffect, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { SandboxView } from './components/SandboxView';
import { LessonsView } from './components/LessonsView';
import { QuizView } from './components/QuizView';
import type { ThaiTime } from './utils/thaiTime';
import { playButtonClick } from './utils/sound';

type AppTab = 'sandbox' | 'lessons' | 'quiz';

const SOUND_PREF_KEY = 'thai_clock_p2_sound_enabled';

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('sandbox');
  const [sandboxTime, setSandboxTime] = useState<ThaiTime>({ hour24: 8, minute: 15 });
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem(SOUND_PREF_KEY);
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(SOUND_PREF_KEY, String(soundEnabled));
    } catch {
      // Ignore storage errors
    }
  }, [soundEnabled]);

  const navigate = (tab: AppTab) => {
    playButtonClick(soundEnabled);
    setActiveTab(tab);
  };

  const handleOpenInSandbox = (time: ThaiTime) => {
    setSandboxTime(time);
    setActiveTab('sandbox');
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#F4F7FB] text-slate-900">
      {/* Three-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-8 px-4 sm:px-6">
          {/* Zone 1: Single text element wordmark */}
          <button
            type="button"
            onClick={() => navigate('sandbox')}
            className="font-display shrink-0 whitespace-nowrap text-lg font-bold tracking-tight text-slate-900 sm:text-xl"
          >
            ห้องเรียนนาฬิกา ป.2
          </button>

          {/* Zone 2: Clean single-line text navigation links */}
          <nav
            aria-label="เมนูหลัก"
            className="hidden items-center gap-6 md:flex"
          >
            {(
              [
                { id: 'sandbox', label: 'นาฬิกาจำลอง' },
                { id: 'lessons', label: 'บทเรียน' },
                { id: 'quiz', label: 'แบบฝึกหัดจับเวลา' },
              ] as { id: AppTab; label: string }[]
            ).map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigate(item.id)}
                  className={`shrink-0 whitespace-nowrap border-b-2 py-1 text-sm font-semibold transition-colors ${
                    active
                      ? 'border-sky-600 text-sky-700'
                      : 'border-transparent text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single primary action (sound toggle) */}
          <button
            type="button"
            onClick={() => {
              const next = !soundEnabled;
              setSoundEnabled(next);
              if (next) playButtonClick(true);
            }}
            aria-pressed={soundEnabled}
            className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
              soundEnabled
                ? 'border-sky-200 bg-sky-50 text-sky-800 hover:bg-sky-100'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            {soundEnabled ? (
              <>
                <Volume2 className="h-4 w-4 text-sky-600" aria-hidden="true" />
                <span>เสียง: เปิด</span>
              </>
            ) : (
              <>
                <VolumeX className="h-4 w-4 text-slate-400" aria-hidden="true" />
                <span>เสียง: ปิด</span>
              </>
            )}
          </button>
        </div>

        {/* Mobile navigation row */}
        <nav
          aria-label="เมนูหลักมือถือ"
          className="flex border-t border-slate-100 md:hidden"
        >
          {(
            [
              { id: 'sandbox', label: 'นาฬิกาจำลอง' },
              { id: 'lessons', label: 'บทเรียน' },
              { id: 'quiz', label: 'แบบฝึกหัด' },
            ] as { id: AppTab; label: string }[]
          ).map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                className={`flex-1 whitespace-nowrap border-b-2 py-2.5 text-center text-xs font-semibold transition-colors ${
                  active
                    ? 'border-sky-600 bg-sky-50/40 text-sky-700'
                    : 'border-transparent text-slate-600'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      </header>

      <main className="flex-1">
        {activeTab === 'sandbox' && (
          <SandboxView
            time={sandboxTime}
            onChangeTime={setSandboxTime}
            soundEnabled={soundEnabled}
            onStartQuiz={() => navigate('quiz')}
          />
        )}
        {activeTab === 'lessons' && (
          <LessonsView
            soundEnabled={soundEnabled}
            onOpenInSandbox={handleOpenInSandbox}
            onStartQuiz={() => navigate('quiz')}
          />
        )}
        {activeTab === 'quiz' && <QuizView soundEnabled={soundEnabled} />}
      </main>

      <footer className="border-t border-slate-200 bg-white py-4">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-1 px-4 text-xs text-slate-500 sm:flex-row sm:px-6">
          <span>ห้องเรียนนาฬิกา ป.2 · สื่อการเรียนรู้คณิตศาสตร์เรื่องเวลา</span>
          <span>ลากเข็มนาฬิกาได้ด้วยเมาส์หรือนิ้วสัมผัส · บันทึกสถิติในเครื่องนี้</span>
        </div>
      </footer>
    </div>
  );
}
