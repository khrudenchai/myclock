import { useState } from 'react';
import {
  Clock,
  Eye,
  EyeOff,
  Moon,
  Play,
  Shuffle,
  Sun,
  Volume2,
} from 'lucide-react';
import { AnalogClock } from './AnalogClock';
import {
  DAY_SKY_IMAGE,
  NIGHT_SKY_IMAGE,
  addMinutes,
  convertToPeriod,
  formatDigital,
  formatThaiColloquial,
  formatThaiFormalNumeric,
  formatThaiFormalWords,
  generateRandomTime,
  getDailyRoutineHint,
  getPeriodLabel,
  getPeriodSubLabel,
  isDaytime,
  type ThaiTime,
} from '../utils/thaiTime';
import { playButtonClick, playTick, speakThaiText } from '../utils/sound';

interface SandboxViewProps {
  time: ThaiTime;
  onChangeTime: (next: ThaiTime) => void;
  soundEnabled: boolean;
  onStartQuiz: () => void;
}

export function SandboxView({
  time,
  onChangeTime,
  soundEnabled,
  onStartQuiz,
}: SandboxViewProps) {
  const [showMinuteRing, setShowMinuteRing] = useState(true);
  const [show24HourRing, setShow24HourRing] = useState(false);
  const [showSectorHighlight, setShowSectorHighlight] = useState(true);
  const [hideDigital, setHideDigital] = useState(false);
  const [snapStep, setSnapStep] = useState<1 | 5>(5);
  const [imgErrorDay, setImgErrorDay] = useState(false);
  const [imgErrorNight, setImgErrorNight] = useState(false);

  const daytime = isDaytime(time.hour24);
  const digital = formatDigital(time.hour24, time.minute);
  const formalNumeric = formatThaiFormalNumeric(time.hour24, time.minute);
  const formalWords = formatThaiFormalWords(time.hour24, time.minute);
  const colloquial = formatThaiColloquial(time.hour24, time.minute);
  const routine = getDailyRoutineHint(time.hour24);
  const periodLabel = getPeriodLabel(time.hour24);
  const periodSub = getPeriodSubLabel(time.hour24);

  const handleClockDrag = (next: ThaiTime) => {
    playTick(soundEnabled);
    onChangeTime(next);
  };

  const handleStep = (deltaMinutes: number) => {
    playButtonClick(soundEnabled);
    onChangeTime(addMinutes(time, deltaMinutes));
  };

  const handlePeriodToggle = (targetDay: boolean) => {
    if (targetDay === daytime) return;
    playButtonClick(soundEnabled);
    onChangeTime({
      hour24: convertToPeriod(time.hour24, targetDay),
      minute: time.minute,
    });
  };

  const handleRandomTime = () => {
    playButtonClick(soundEnabled);
    onChangeTime(generateRandomTime(snapStep === 5 ? 'medium' : 'hard'));
  };

  const handleCurrentTime = () => {
    playButtonClick(soundEnabled);
    const now = new Date();
    onChangeTime({ hour24: now.getHours(), minute: now.getMinutes() });
  };

  const handleSpeak = () => {
    playButtonClick(soundEnabled);
    speakThaiText(`เวลา${formalWords} หรือ${colloquial}`);
  };

  const bgImageFailed = daytime ? imgErrorDay : imgErrorNight;

  return (
    <section className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:py-8">
      {/* Compact Hero Intro */}
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1
            className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl"
            style={{ textWrap: 'balance' }}
          >
            นาฬิกาจำลองแบบโต้ตอบ
          </h1>
          <p className="mt-1 text-sm text-slate-600 sm:text-base">
            ลากเข็มสั้นหรือเข็มยาวบนหน้าปัดเพื่อฝึกอ่านเวลาทั้งกลางวันและกลางคืน
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            playButtonClick(soundEnabled);
            onStartQuiz();
          }}
          className="inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2"
        >
          <Play className="h-4 w-4" aria-hidden="true" />
          <span>เริ่มแบบฝึกหัดจับเวลา</span>
        </button>
      </div>

      {/* Two-Zone Sandbox Layout */}
      <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
        {/* Left Interactive Clock Stage (7 cols) */}
        <div
          className={`relative flex flex-col items-center justify-between overflow-hidden rounded-2xl border p-5 sm:p-7 lg:col-span-7 ${
            daytime ? 'border-sky-200 bg-sky-100' : 'border-slate-700 bg-slate-900'
          }`}
        >
          {/* Illustrated Day / Night Backdrop */}
          {!bgImageFailed && (
            <img
              src={daytime ? DAY_SKY_IMAGE : NIGHT_SKY_IMAGE}
              alt={daytime ? 'ฉากท้องฟ้าเวลากลางวัน' : 'ฉากท้องฟ้าเวลากลางคืน'}
              referrerPolicy="no-referrer"
              onError={() => {
                if (daytime) setImgErrorDay(true);
                else setImgErrorNight(true);
              }}
              className="pointer-events-none absolute inset-0 h-full w-full object-cover transition-opacity duration-500"
            />
          )}
          {/* Contrast Scrim */}
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-0 transition-colors duration-500 ${
              daytime
                ? 'bg-gradient-to-b from-sky-100/20 via-white/10 to-sky-900/25'
                : 'bg-gradient-to-b from-slate-950/35 via-slate-900/15 to-slate-950/55'
            }`}
          />

          {/* Stage Top Meta Line */}
          <div className="relative z-10 flex w-full items-center justify-between gap-3">
            <div
              className={`flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-semibold ${
                daytime
                  ? 'bg-white/90 text-amber-800 shadow-sm'
                  : 'bg-slate-900/80 text-amber-200 shadow-sm'
              }`}
            >
              {daytime ? (
                <Sun className="h-4 w-4 text-amber-500" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4 text-amber-300" aria-hidden="true" />
              )}
              <span>{periodLabel}</span>
              <span aria-hidden="true" className="opacity-50">·</span>
              <span className="font-normal">{periodSub}</span>
            </div>

            <div
              className={`text-xs font-medium sm:text-sm ${
                daytime ? 'text-slate-800' : 'text-slate-100'
              }`}
            >
              {snapStep === 5 ? 'จับจังหวะทีละ 5 นาที' : 'จับจังหวะทีละ 1 นาที'}
            </div>
          </div>

          {/* Interactive SVG Clock */}
          <div className="relative z-10 my-5 flex w-full flex-1 items-center justify-center">
            <AnalogClock
              time={time}
              onChange={handleClockDrag}
              interactive
              snapStep={snapStep}
              showMinuteRing={showMinuteRing}
              show24HourRing={show24HourRing}
              showSectorHighlight={showSectorHighlight}
              sizeClassName="w-full max-w-[390px]"
              ariaLabel={`นาฬิกาจำลอง เวลา ${formalNumeric} ${periodLabel}`}
            />
          </div>

          {/* Color-coded Hand Legend (not hue-only, labeled clearly) */}
          <div className="relative z-10 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 rounded-xl bg-white/92 px-4 py-2 text-xs font-medium text-slate-700 shadow-sm sm:text-sm">
            <div className="flex items-center gap-2">
              <span
                aria-hidden="true"
                className="inline-block h-2.5 w-6 rounded-full bg-red-600"
              />
              <span>
                เข็มสั้น <strong className="text-red-700">= ชั่วโมง</strong>
              </span>
            </div>
            <span aria-hidden="true" className="text-slate-300">|</span>
            <div className="flex items-center gap-2">
              <span
                aria-hidden="true"
                className="inline-block h-1.5 w-8 rounded-full bg-sky-600"
              />
              <span>
                เข็มยาว <strong className="text-sky-700">= นาที</strong>
              </span>
            </div>
          </div>
        </div>

        {/* Right Control & Concept Deck (5 cols) */}
        <div className="flex flex-col gap-5 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 lg:col-span-5">
          {/* Digital Time Readout */}
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-500">เวลาที่แสดงบนหน้าปัด</span>
              <button
                type="button"
                onClick={() => {
                  playButtonClick(soundEnabled);
                  setHideDigital((v) => !v);
                }}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-sky-700 hover:text-sky-800 whitespace-nowrap shrink-0"
              >
                {hideDigital ? (
                  <>
                    <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>แสดงเฉลย</span>
                  </>
                ) : (
                  <>
                    <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>ซ่อนคำตอบ</span>
                  </>
                )}
              </button>
            </div>

            {hideDigital ? (
              <div className="mt-2 flex h-24 flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 text-center">
                <p className="font-display text-lg font-semibold text-slate-600">
                  ซ่อนตัวเลขอยู่
                </p>
                <p className="mt-0.5 text-xs text-slate-500">
                  ให้นักเรียนลองทายเวลา แล้วกด &ldquo;แสดงเฉลย&rdquo;
                </p>
              </div>
            ) : (
              <div className="mt-2 border-b border-slate-100 pb-4">
                <div className="flex items-baseline justify-between gap-3">
                  <p className="tabular-nums text-5xl font-bold tracking-tight sm:text-[3.4rem]">
                    <span className="text-red-600">{digital.hh}</span>
                    <span className="mx-0.5 text-slate-400">:</span>
                    <span className="text-sky-600">{digital.mm}</span>
                    <span className="ml-2 text-2xl font-semibold text-slate-700">น.</span>
                  </p>
                  <button
                    type="button"
                    onClick={handleSpeak}
                    aria-label="ฟังเสียงอ่านเวลา"
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 whitespace-nowrap"
                  >
                    <Volume2 className="h-4 w-4 text-sky-600" aria-hidden="true" />
                    <span>อ่านออกเสียง</span>
                  </button>
                </div>

                <div className="mt-3 space-y-1">
                  <p className="font-display text-lg font-bold text-slate-900">
                    {formalNumeric}
                  </p>
                  <p className="text-sm text-slate-600">
                    {formalWords}
                    <span aria-hidden="true" className="mx-1.5 text-slate-300">·</span>
                    <span>ภาษาพูด: {colloquial}</span>
                  </p>
                  <p className="text-xs text-slate-500">
                    กิจกรรมช่วงนี้: {routine}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Day / Night Segmented Switch */}
          <div>
            <p className="mb-2 text-xs font-medium text-slate-500">ช่วงเวลา (กลางวัน 06:00–17:59 · กลางคืน 18:00–05:59)</p>
            <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => handlePeriodToggle(true)}
                className={`flex items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-semibold transition-colors whitespace-nowrap ${
                  daytime
                    ? 'bg-white text-amber-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Sun className="h-4 w-4" aria-hidden="true" />
                <span>กลางวัน</span>
              </button>
              <button
                type="button"
                onClick={() => handlePeriodToggle(false)}
                className={`flex items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-semibold transition-colors whitespace-nowrap ${
                  !daytime
                    ? 'bg-slate-800 text-amber-200 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Moon className="h-4 w-4" aria-hidden="true" />
                <span>กลางคืน</span>
              </button>
            </div>
          </div>

          {/* Step Controls */}
          <div>
            <p className="mb-2 text-xs font-medium text-slate-500">ปรับเวลาทีละขั้น</p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              <button
                type="button"
                onClick={() => handleStep(-60)}
                className="rounded-lg border border-red-200 bg-red-50/70 px-3 py-2 text-xs font-semibold text-red-700 transition-colors hover:bg-red-100 whitespace-nowrap"
              >
                -1 ชั่วโมง
              </button>
              <button
                type="button"
                onClick={() => handleStep(60)}
                className="rounded-lg border border-red-200 bg-red-50/70 px-3 py-2 text-xs font-semibold text-red-700 transition-colors hover:bg-red-100 whitespace-nowrap"
              >
                +1 ชั่วโมง
              </button>
              <button
                type="button"
                onClick={() => handleStep(-5)}
                className="rounded-lg border border-sky-200 bg-sky-50/80 px-3 py-2 text-xs font-semibold text-sky-700 transition-colors hover:bg-sky-100 whitespace-nowrap"
              >
                -5 นาที
              </button>
              <button
                type="button"
                onClick={() => handleStep(5)}
                className="rounded-lg border border-sky-200 bg-sky-50/80 px-3 py-2 text-xs font-semibold text-sky-700 transition-colors hover:bg-sky-100 whitespace-nowrap"
              >
                +5 นาที
              </button>
              <button
                type="button"
                onClick={() => handleStep(-1)}
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
              >
                -1 นาที
              </button>
              <button
                type="button"
                onClick={() => handleStep(1)}
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
              >
                +1 นาที
              </button>
            </div>

            <div className="mt-2.5 flex gap-2">
              <button
                type="button"
                onClick={handleRandomTime}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 whitespace-nowrap"
              >
                <Shuffle className="h-3.5 w-3.5" aria-hidden="true" />
                <span>สุ่มเวลา</span>
              </button>
              <button
                type="button"
                onClick={handleCurrentTime}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 whitespace-nowrap"
              >
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                <span>เวลาตอนนี้</span>
              </button>
            </div>
          </div>

          {/* Teaching Aid Toggles */}
          <div className="mt-auto border-t border-slate-100 pt-4">
            <p className="mb-2.5 text-xs font-medium text-slate-500">ตัวช่วยการสอน</p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-1">
              <ToggleRow
                label="แสดงวงนาที (05, 10, 15 ... 55)"
                checked={showMinuteRing}
                onChange={(val) => {
                  playButtonClick(soundEnabled);
                  setShowMinuteRing(val);
                }}
              />
              <ToggleRow
                label="ระบายสีช่วงนาทีที่ผ่านไป"
                checked={showSectorHighlight}
                onChange={(val) => {
                  playButtonClick(soundEnabled);
                  setShowSectorHighlight(val);
                }}
              />
              <ToggleRow
                label="แสดงตัวเลข 13–24 น. ด้านใน"
                checked={show24HourRing}
                onChange={(val) => {
                  playButtonClick(soundEnabled);
                  setShow24HourRing(val);
                }}
              />
              <ToggleRow
                label="ล็อกการหมุนทีละ 5 นาที"
                checked={snapStep === 5}
                onChange={(val) => {
                  playButtonClick(soundEnabled);
                  setSnapStep(val ? 5 : 1);
                }}
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

interface ToggleRowProps {
  label: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}

function ToggleRow({ label, checked, onChange }: ToggleRowProps) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-3 rounded-lg px-2 py-1.5 text-sm text-slate-700 transition-colors hover:bg-slate-50">
      <span>{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
          checked ? 'bg-sky-600' : 'bg-slate-300'
        }`}
      >
        <span
          className={`inline-block h-4 w-4 rounded-full bg-white shadow-sm transition-transform ${
            checked ? 'translate-x-6' : 'translate-x-1'
          }`}
        />
      </button>
    </label>
  );
}
