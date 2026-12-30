export interface ThaiTime {
  hour24: number; // 0..23
  minute: number; // 0..59
}

export const DAY_SKY_IMAGE = '/src/assets/images/daytime_sky_scene_1798634765482.jpg';
export const NIGHT_SKY_IMAGE = '/src/assets/images/nighttime_sky_scene_1798634767422.jpg';

const THAI_DIGITS = ['ศูนย์', 'หนึ่ง', 'สอง', 'สาม', 'สี่', 'ห้า', 'หก', 'เจ็ด', 'แปด', 'เก้า'];

export function numberToThaiWords(n: number): string {
  const value = Math.max(0, Math.min(59, Math.floor(n)));
  if (value < 10) return THAI_DIGITS[value];
  const tens = Math.floor(value / 10);
  const ones = value % 10;

  let tensWord = '';
  if (tens === 1) tensWord = 'สิบ';
  else if (tens === 2) tensWord = 'ยี่สิบ';
  else tensWord = `${THAI_DIGITS[tens]}สิบ`;

  if (ones === 0) return tensWord;
  if (ones === 1) return `${tensWord}เอ็ด`;
  return `${tensWord}${THAI_DIGITS[ones]}`;
}

export function isDaytime(hour24: number): boolean {
  const h = ((hour24 % 24) + 24) % 24;
  return h >= 6 && h < 18;
}

export function getPeriodLabel(hour24: number): 'กลางวัน' | 'กลางคืน' {
  return isDaytime(hour24) ? 'กลางวัน' : 'กลางคืน';
}

export function getPeriodSubLabel(hour24: number): string {
  const h = ((hour24 % 24) + 24) % 24;
  if (h === 0) return 'เที่ยงคืน';
  if (h >= 1 && h <= 5) return 'เช้ามืด / ดึก';
  if (h >= 6 && h <= 11) return 'ตอนเช้า';
  if (h === 12) return 'เที่ยงวัน';
  if (h >= 13 && h <= 15) return 'ตอนบ่าย';
  if (h >= 16 && h <= 17) return 'ตอนเย็น';
  if (h === 18) return 'หัวค่ำ (กลางคืน)';
  return 'ตอนกลางคืน';
}

export function getHour12(hour24: number): number {
  const h = ((hour24 % 24) + 24) % 24;
  const mod = h % 12;
  return mod === 0 ? 12 : mod;
}

export function formatTwoDigits(n: number): string {
  return String(Math.floor(n)).padStart(2, '0');
}

export function formatDigital(hour24: number, minute: number): {
  hh: string;
  mm: string;
  full: string;
} {
  const hh = formatTwoDigits(((hour24 % 24) + 24) % 24);
  const mm = formatTwoDigits(((minute % 60) + 60) % 60);
  return { hh, mm, full: `${hh}:${mm} น.` };
}

export function formatThaiFormalNumeric(hour24: number, minute: number): string {
  const h = ((hour24 % 24) + 24) % 24;
  const m = ((minute % 60) + 60) % 60;
  if (m === 0) return `${h} นาฬิกา`;
  return `${h} นาฬิกา ${m} นาที`;
}

export function formatThaiFormalWords(hour24: number, minute: number): string {
  const h = ((hour24 % 24) + 24) % 24;
  const m = ((minute % 60) + 60) % 60;
  const hourWord = numberToThaiWords(h);
  if (m === 0) return `${hourWord}นาฬิกา`;
  return `${hourWord}นาฬิกา ${numberToThaiWords(m)}นาที`;
}

export function formatThaiColloquial(hour24: number, minute: number): string {
  const h = ((hour24 % 24) + 24) % 24;
  const m = ((minute % 60) + 60) % 60;

  let hourPhrase = '';
  if (h === 0) {
    hourPhrase = 'เที่ยงคืน';
  } else if (h >= 1 && h <= 5) {
    hourPhrase = `ตี${numberToThaiWords(h)}`;
  } else if (h >= 6 && h <= 11) {
    hourPhrase = `${numberToThaiWords(h)}โมงเช้า`;
  } else if (h === 12) {
    hourPhrase = 'เที่ยงวัน';
  } else if (h === 13) {
    hourPhrase = 'บ่ายโมง';
  } else if (h === 14) {
    hourPhrase = 'บ่ายสองโมง';
  } else if (h === 15) {
    hourPhrase = 'บ่ายสามโมง';
  } else if (h === 16) {
    hourPhrase = 'สี่โมงเย็น';
  } else if (h === 17) {
    hourPhrase = 'ห้าโมงเย็น';
  } else if (h === 18) {
    hourPhrase = 'หกโมงเย็น';
  } else {
    hourPhrase = `${numberToThaiWords(h - 18)}ทุ่ม`;
  }

  if (m === 0) return hourPhrase;
  if (m === 30) {
    if (h === 0) return 'เที่ยงคืนครึ่ง';
    if (h === 12) return 'เที่ยงครึ่ง';
    return `${hourPhrase}ครึ่ง`;
  }
  return `${hourPhrase} ${m} นาที`;
}

export function convertToPeriod(hour24: number, targetDay: boolean): number {
  const h12 = getHour12(hour24) % 12; // 0..11 (12 -> 0)
  if (targetDay) {
    // Daytime hours are 6..17
    // h12 in 6..11 -> 6..11; h12 in 0..5 -> 12..17
    return h12 >= 6 ? h12 : h12 + 12;
  } else {
    // Nighttime hours are 18..23 and 0..5
    // h12 in 6..11 -> 18..23; h12 in 0..5 -> 0..5
    return h12 >= 6 ? h12 + 12 : h12;
  }
}

export function addMinutes(time: ThaiTime, deltaMinutes: number): ThaiTime {
  const total = ((time.hour24 * 60 + time.minute + deltaMinutes) % 1440 + 1440) % 1440;
  return {
    hour24: Math.floor(total / 60),
    minute: total % 60,
  };
}

export function getDailyRoutineHint(hour24: number): string {
  const h = ((hour24 % 24) + 24) % 24;
  if (h >= 0 && h <= 4) return 'เวลานอนหลับพักผ่อนสนิท';
  if (h === 5) return 'ใกล้รุ่งเช้า เตรียมตื่นนอน';
  if (h === 6) return 'ตื่นนอน ล้างหน้า แปรงฟัน';
  if (h === 7) return 'รับประทานอาหารเช้า เดินทางไปโรงเรียน';
  if (h === 8) return 'เข้าแถวเคารพธงชาติ เริ่มเรียนคาบแรก';
  if (h >= 9 && h <= 11) return 'เวลาเรียนหนังสือในห้องเรียน';
  if (h === 12) return 'พักรับประทานอาหารกลางวัน';
  if (h >= 13 && h <= 14) return 'เรียนหนังสือช่วงบ่าย';
  if (h === 15) return 'เตรียมเลิกเรียน ทำความสะอาดห้อง';
  if (h === 16) return 'กลับบ้าน เล่นกีฬา ออกกำลังกาย';
  if (h === 17) return 'ช่วยผู้ปกครองทำงานบ้าน';
  if (h === 18) return 'รับประทานอาหารเย็นกับครอบครัว';
  if (h === 19) return 'ทำการบ้าน ทบทวนบทเรียน';
  if (h === 20) return 'อ่านนิทานก่อนนอน เตรียมเข้านอน';
  return 'เข้านอนพักผ่อนเพื่อตื่นมาสดใส';
}

export function timesEqual(a: ThaiTime, b: ThaiTime): boolean {
  return a.hour24 === b.hour24 && a.minute === b.minute;
}

export function totalMinutesOf(t: ThaiTime): number {
  return ((t.hour24 % 24) + 24) % 24 * 60 + ((t.minute % 60) + 60) % 60;
}

export function generateRandomTime(difficulty: 'easy' | 'medium' | 'hard'): ThaiTime {
  const hour24 = Math.floor(Math.random() * 24);
  if (difficulty === 'easy') {
    // Only full hours or half hours
    const minute = Math.random() < 0.55 ? 0 : 30;
    return { hour24, minute };
  }
  if (difficulty === 'medium') {
    // 5-minute intervals (classic Thai P.2 standard)
    const minute = Math.floor(Math.random() * 12) * 5;
    return { hour24, minute };
  }
  // Hard: exact 1-minute precision
  const minute = Math.floor(Math.random() * 60);
  return { hour24, minute };
}
