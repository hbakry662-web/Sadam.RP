// النص القرآني — مصدر موثّق: حزمة quran-json المبنية على بيانات Tanzil.net (نص عثماني مُدقَّق).
// لا يتم توليد أو تعديل أي نص قرآني برمجيًا؛ تُعرض الآيات كما هي من المصدر.
import chapters from 'quran-json/dist/chapters/index.json';

export type SurahMeta = {
  number: number;
  name: string;
  transliteration: string;
  ayahs: number;
  revelation: 'meccan' | 'medinan';
};

const raw = chapters as Array<{ id: number; name: string; transliteration: string; type: string; total_verses: number }>;

export const SURAHS: SurahMeta[] = raw
  .map((c) => ({
    number: c.id,
    name: c.name,
    transliteration: c.transliteration,
    ayahs: c.total_verses,
    revelation: (c.type === 'meccan' ? 'meccan' : 'medinan') as 'meccan' | 'medinan',
  }))
  .sort((a, b) => a.number - b.number);

export function surah(n: number): SurahMeta | undefined {
  return SURAHS.find((s) => s.number === n);
}

export function surahName(n: number): string {
  const s = surah(n);
  return s ? `سورة ${s.name}` : `السورة رقم ${n}`;
}

// أجزاء القرآن: بداية كل جزء (سورة، آية)
const JUZ_STARTS: Array<[number, number]> = [
  [1,1],[2,142],[2,226],[3,93],[4,24],[4,148],[5,82],[6,111],[7,88],[8,41],
  [9,93],[11,6],[12,53],[15,1],[17,1],[18,75],[21,1],[23,1],[25,21],[27,56],
  [29,46],[33,31],[36,28],[39,32],[41,47],[46,1],[51,31],[58,1],[67,1],[78,1],
];

export function juzOf(surahNum: number, ayah: number): number {
  let juz = 1;
  for (let i = 0; i < JUZ_STARTS.length; i++) {
    const [s, a] = JUZ_STARTS[i];
    if (surahNum > s || (surahNum === s && ayah >= a)) juz = i + 1;
    else break;
  }
  return juz;
}

export function juzLabel(juz: number): string {
  return `الجزء ${juz} — ${['"الأول"','"الثاني"','"الثالث"','"الرابع"','"الخامس"','"السادس"','"السابع"','"الثامن"','"التاسع"','"العاشر"','"الحادي عشر"','"الثاني عشر"','"الثالث عشر"','"الرابع عشر"','"الخامس عشر"','"السادس عشر"','"السابع عشر"','"الثامن عشر"','"التاسع عشر"','"العشرون"','"الحادي والعشرون"','"الثاني والعشرون"','"الثالث والعشرون"','"الرابع والعشرون"','"الخامس والعشرون"','"السادس والعشرون"','"السابع والعشرون"','"الثامن والعشرون"','"التاسع والعشرون"','"الثلاثون"'][juz - 1]}`;
}

export const JUZ_STARTS_PUBLIC = JUZ_STARTS;

export async function ayahs(surahNum: number, fromAyah = 1, toAyah?: number): Promise<Array<{ id: number; text: string }>> {
  const mod = await import(`quran-json/dist/chapters/${surahNum}.json`);
  const verses: Array<{ id: number; text: string }> = (mod.default ?? mod).verses ?? [];
  const to = toAyah && toAyah > 0 ? Math.min(toAyah, verses.length) : verses.length;
  return verses.filter((v) => v.id >= fromAyah && v.id <= to).map((v) => ({ id: v.id, text: v.text }));
}

export function progressForRange(surahNum: number, fromAyah: number, toAyah: number): number {
  const s = surah(surahNum);
  if (!s || s.ayahs === 0) return 0;
  const span = Math.max(1, toAyah - fromAyah + 1);
  return Math.min(100, Math.round((span / s.ayahs) * 100));
}
