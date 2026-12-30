import { useState } from 'react';
import { ArrowRight, Moon, Sun, Volume2 } from 'lucide-react';
import { AnalogClock } from './AnalogClock';
import {
  DAY_SKY_IMAGE,
  NIGHT_SKY_IMAGE,
  formatDigital,
  formatThaiColloquial,
  formatThaiFormalNumeric,
  formatThaiFormalWords,
  type ThaiTime,
} from '../utils/thaiTime';
import { playButtonClick, speakThaiText } from '../utils/sound';

interface LessonsViewProps {
  soundEnabled: boolean;
  onOpenInSandbox: (time: ThaiTime) => void;
  onStartQuiz: () => void;
}

type LessonId = 1 | 2 | 3 | 4;

const LESSONS: { id: LessonId; short: string; title: string }[] = [
  { id: 1, short: '01. เข็มสั้นและเข็มยาว', title: 'รู้จักหน้าที่ของเข็มนาฬิกา' },
  { id: 2, short: '02. นับทีละ 5 นาที', title: 'อ่านนาทีจากตัวเลข 1 ถึง 12' },
  { id: 3, short: '03. เต็มและครึ่งชั่วโมง', title: 'ช่วงเวลาที่พบบ่อยในชีวิตประจำวัน' },
  { id: 4, short: '04. กลางวันและกลางคืน', title: 'หน้าปัดเดียวกัน แต่บอกเวลาต่างกัน!' },
];

export function LessonsView({
  soundEnabled,
  onOpenInSandbox,
  onStartQuiz,
}: LessonsViewProps) {
  const [activeLesson, setActiveLesson] = useState<LessonId>(1);
  const [focusHand, setFocusHand] = useState<'hour' | 'minute'>('hour');
  const [stepMinute, setStepMinute] = useState<number>(15);
  const [compareHour12, setCompareHour12] = useState<number>(2);

  const selectLesson = (id: LessonId) => {
    playButtonClick(soundEnabled);
    setActiveLesson(id);
  };

  return (
    <section className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:py-8">
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1
            className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl"
            style={{ textWrap: 'balance' }}
          >
            บทเรียนการอ่านนาฬิกา ป.2
          </h1>
          <p className="mt-1 text-sm text-slate-600 sm:text-base">
            เรียนรู้ทีละขั้นตอนด้วยตัวอย่างจริง ก่อนลงมือทำแบบฝึกหัดจับเวลา
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            playButtonClick(soundEnabled);
            onStartQuiz();
          }}
          className="inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-700"
        >
          <span>พร้อมแล้ว ทำแบบฝึกหัด</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* Stage Progression Tabs */}
      <div className="mb-6 flex gap-2 overflow-x-auto pb-1">
        {LESSONS.map((lesson) => {
          const active = activeLesson === lesson.id;
          return (
            <button
              key={lesson.id}
              type="button"
              onClick={() => selectLesson(lesson.id)}
              className={`shrink-0 whitespace-nowrap rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors ${
                active
                  ? 'bg-slate-900 text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {lesson.short}
            </button>
          );
        })}
      </div>

      {/* Lesson 1: Hour vs Minute Hand */}
      {activeLesson === 1 && (
        <div className="grid grid-cols-1 items-center gap-6 rounded-2xl border border-slate-200 bg-white p-6 lg:grid-cols-12">
          <div className="flex flex-col items-center lg:col-span-6">
            <AnalogClock
              time={{ hour24: 9, minute: 15 }}
              interactive={false}
              highlightHand={focusHand}
              showMinuteRing={focusHand === 'minute'}
              showSectorHighlight={focusHand === 'minute'}
              sizeClassName="w-full max-w-[330px]"
            />
          </div>
          <div className="space-y-5 lg:col-span-6">
            <h2 className="font-display text-2xl font-bold text-slate-900">
              {LESSONS[0].title}
            </h2>
            <p className="text-sm leading-relaxed text-slate-600 sm:text-base">
              นาฬิกาแบบเข็มมีเข็มสำคัญ 2 เข็ม กดปุ่มด้านล่างเพื่อดูว่าแต่ละเข็มชี้บอกอะไร
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => {
                  playButtonClick(soundEnabled);
                  setFocusHand('hour');
                }}
                className={`rounded-xl border p-4 text-left transition-colors ${
                  focusHand === 'hour'
                    ? 'border-red-400 bg-red-50'
                    : 'border-slate-200 bg-white hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center gap-2 font-display text-base font-bold text-red-700">
                  <span className="inline-block h-2.5 w-6 rounded-full bg-red-600" />
                  เข็มสั้น
                </div>
                <p className="mt-1.5 text-sm text-slate-700">
                  บอกเวลาเป็น <strong>ชั่วโมง (นาฬิกา)</strong> เคลื่อนที่ช้ากว่าเข็มยาว
                </p>
              </button>
              <button
                type="button"
                onClick={() => {
                  playButtonClick(soundEnabled);
                  setFocusHand('minute');
                }}
                className={`rounded-xl border p-4 text-left transition-colors ${
                  focusHand === 'minute'
                    ? 'border-sky-400 bg-sky-50'
                    : 'border-slate-200 bg-white hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center gap-2 font-display text-base font-bold text-sky-700">
                  <span className="inline-block h-1.5 w-8 rounded-full bg-sky-600" />
                  เข็มยาว
                </div>
                <p className="mt-1.5 text-sm text-slate-700">
                  บอกเวลาเป็น <strong>นาที</strong> 1 ช่องใหญ่เท่ากับ <strong>5 นาที</strong>
                </p>
              </button>
            </div>
            <div className="flex flex-wrap gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  playButtonClick(soundEnabled);
                  onOpenInSandbox({ hour24: 9, minute: 15 });
                }}
                className="rounded-xl bg-sky-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-sky-700"
              >
                ลองหมุนนาฬิกาเอง
              </button>
              <button
                type="button"
                onClick={() => selectLesson(2)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                <span>บทถัดไป</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Lesson 2: Counting by 5 minutes */}
      {activeLesson === 2 && (
        <div className="grid grid-cols-1 items-center gap-6 rounded-2xl border border-slate-200 bg-white p-6 lg:grid-cols-12">
          <div className="flex flex-col items-center lg:col-span-6">
            <AnalogClock
              time={{ hour24: 8, minute: stepMinute }}
              interactive={false}
              showMinuteRing
              showSectorHighlight
              highlightHand="minute"
              sizeClassName="w-full max-w-[340px]"
            />
          </div>
          <div className="space-y-5 lg:col-span-6">
            <h2 className="font-display text-2xl font-bold text-slate-900">
              {LESSONS[1].title}
            </h2>
            <p className="text-sm leading-relaxed text-slate-600 sm:text-base">
              จำง่าย ๆ เพียงนำเลขที่เข็มยาวชี้ <strong>คูณด้วย 5</strong> หรือกดปุ่มเพื่อนับเพิ่มทีละ 5 นาที
            </p>

            <div className="rounded-xl border border-sky-200 bg-sky-50/70 p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="tabular-nums font-display text-xl font-bold text-sky-900">
                  {stepMinute === 0
                    ? 'เข็มยาวชี้เลข 12 = 0 นาที'
                    : `เข็มยาวชี้เลข ${stepMinute / 5} = ${stepMinute / 5} × 5 = ${stepMinute} นาที`}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    playButtonClick(soundEnabled);
                    speakThaiText(formatThaiFormalWords(8, stepMinute));
                  }}
                  aria-label="ฟังเสียงอ่านเวลา"
                  className="rounded-lg bg-white p-2 text-sky-700 shadow-sm hover:bg-sky-100"
                >
                  <Volume2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
              <p className="mt-1 text-sm text-sky-800">
                อ่านว่า: <strong>{formatThaiFormalNumeric(8, stepMinute)}</strong>
              </p>
            </div>

            <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
              {Array.from({ length: 12 }, (_, idx) => {
                const m = idx * 5;
                const active = stepMinute === m;
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => {
                      playButtonClick(soundEnabled);
                      setStepMinute(m);
                    }}
                    className={`tabular-nums rounded-lg py-2 text-sm font-semibold transition-colors ${
                      active
                        ? 'bg-sky-600 text-white'
                        : 'border border-slate-200 bg-white text-slate-700 hover:bg-sky-50'
                    }`}
                  >
                    {String(m).padStart(2, '0')}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap gap-3 pt-1">
              <button
                type="button"
                onClick={() => {
                  playButtonClick(soundEnabled);
                  onOpenInSandbox({ hour24: 8, minute: stepMinute });
                }}
                className="rounded-xl bg-sky-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-sky-700"
              >
                เปิดเวลานี้บนนาฬิกาจำลอง
              </button>
              <button
                type="button"
                onClick={() => selectLesson(3)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                <span>บทถัดไป</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Lesson 3: Full & Half Hours */}
      {activeLesson === 3 && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { time: { hour24: 8, minute: 0 }, label: 'เข้าแถวเคารพธงชาติ' },
            { time: { hour24: 12, minute: 0 }, label: 'พักเที่ยง ทานอาหาร' },
            { time: { hour24: 15, minute: 30 }, label: 'เลิกเรียน เก็บกระเป๋า' },
            { time: { hour24: 20, minute: 30 }, label: 'เข้านอนหลับฝันดี' },
          ].map((item) => {
            const digital = formatDigital(item.time.hour24, item.time.minute);
            const isDay = item.time.hour24 >= 6 && item.time.hour24 < 18;
            return (
              <div
                key={digital.full}
                className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5"
              >
                <AnalogClock
                  time={item.time}
                  interactive={false}
                  showMinuteRing
                  sizeClassName="w-full max-w-[200px]"
                />
                <div className="mt-4 flex-1 text-center">
                  <div className="inline-flex items-center gap-1 text-xs font-medium text-slate-500">
                    {isDay ? (
                      <Sun className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
                    ) : (
                      <Moon className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                    )}
                    <span>{isDay ? 'กลางวัน' : 'กลางคืน'}</span>
                  </div>
                  <p className="tabular-nums mt-1 font-display text-2xl font-bold text-slate-900">
                    {digital.full}
                  </p>
                  <p className="mt-1 text-sm font-semibold text-sky-700">
                    {formatThaiFormalNumeric(item.time.hour24, item.time.minute)}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">{item.label}</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    playButtonClick(soundEnabled);
                    onOpenInSandbox(item.time);
                  }}
                  className="mt-4 w-full rounded-xl border border-slate-200 bg-slate-50 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-sky-50 hover:text-sky-700"
                >
                  เปิดดูบนนาฬิกาจำลอง
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Lesson 4: Day vs Night Comparison */}
      {activeLesson === 4 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-display text-2xl font-bold text-slate-900">
                {LESSONS[3].title}
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                เลือกตัวเลข 1–12 เพื่อเปรียบเทียบเวลา <strong>กลางวัน</strong> และ{' '}
                <strong>กลางคืน</strong> บนหน้าปัดเดียวกัน
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                playButtonClick(soundEnabled);
                onStartQuiz();
              }}
              className="shrink-0 whitespace-nowrap rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
            >
              ลองทำแบบฝึกหัดเลย
            </button>
          </div>

          <div className="mb-6 flex flex-wrap gap-2">
            {Array.from({ length: 12 }, (_, idx) => {
              const h = idx + 1;
              return (
                <button
                  key={h}
                  type="button"
                  onClick={() => {
                    playButtonClick(soundEnabled);
                    setCompareHour12(h);
                  }}
                  className={`tabular-nums h-10 w-10 rounded-xl text-sm font-bold transition-colors ${
                    compareHour12 === h
                      ? 'bg-slate-900 text-white'
                      : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {h}
                </button>
              );
            })}
          </div>

          {(() => {
            const h12Mod = compareHour12 % 12;
            const dayHour = h12Mod >= 6 ? h12Mod : h12Mod + 12;
            const nightHour = h12Mod >= 6 ? h12Mod + 12 : h12Mod;

            return (
              <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                {/* Daytime Card */}
                <div className="relative overflow-hidden rounded-2xl border border-sky-200 bg-sky-100 p-5">
                  <img
                    src={DAY_SKY_IMAGE}
                    alt="ฉากกลางวัน"
                    referrerPolicy="no-referrer"
                    className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-55"
                  />
                  <div className="relative z-10 flex flex-col items-center text-center">
                    <div className="mb-3 inline-flex items-center gap-1.5 rounded-lg bg-white/90 px-3 py-1 text-sm font-bold text-amber-700 shadow-sm">
                      <Sun className="h-4 w-4 text-amber-500" aria-hidden="true" />
                      <span>กลางวัน (06:00–17:59)</span>
                    </div>
                    <AnalogClock
                      time={{ hour24: dayHour, minute: 0 }}
                      interactive={false}
                      show24HourRing
                      sizeClassName="w-full max-w-[230px]"
                    />
                    <div className="mt-4 w-full rounded-xl bg-white/92 p-4 shadow-sm">
                      <p className="tabular-nums font-display text-3xl font-bold text-red-600">
                        {formatDigital(dayHour, 0).full}
                      </p>
                      <p className="mt-1 font-display text-lg font-bold text-slate-900">
                        {formatThaiFormalNumeric(dayHour, 0)}
                      </p>
                      <p className="text-sm text-slate-600">
                        ภาษาพูด: {formatThaiColloquial(dayHour, 0)}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Nighttime Card */}
                <div className="relative overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 p-5">
                  <img
                    src={NIGHT_SKY_IMAGE}
                    alt="ฉากกลางคืน"
                    referrerPolicy="no-referrer"
                    className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-65"
                  />
                  <div className="relative z-10 flex flex-col items-center text-center">
                    <div className="mb-3 inline-flex items-center gap-1.5 rounded-lg bg-slate-900/85 px-3 py-1 text-sm font-bold text-amber-200 shadow-sm">
                      <Moon className="h-4 w-4 text-amber-300" aria-hidden="true" />
                      <span>กลางคืน (18:00–05:59)</span>
                    </div>
                    <AnalogClock
                      time={{ hour24: nightHour, minute: 0 }}
                      interactive={false}
                      show24HourRing
                      sizeClassName="w-full max-w-[230px]"
                    />
                    <div className="mt-4 w-full rounded-xl bg-white/95 p-4 shadow-sm">
                      <p className="tabular-nums font-display text-3xl font-bold text-red-600">
                        {formatDigital(nightHour, 0).full}
                      </p>
                      <p className="mt-1 font-display text-lg font-bold text-slate-900">
                        {formatThaiFormalNumeric(nightHour, 0)}
                        {nightHour === 0 ? ' (หรือ 24 นาฬิกา)' : ''}
                      </p>
                      <p className="text-sm text-slate-600">
                        ภาษาพูด: {formatThaiColloquial(nightHour, 0)}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}
        </div>
      )}
    </section>
  );
}
