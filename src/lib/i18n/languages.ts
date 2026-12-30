export type LanguageCode =
  | "en"
  | "hi"
  | "bn"
  | "mr"
  | "te"
  | "ta"
  | "gu"
  | "kn"
  | "ml"
  | "pa"
  | "ur"
  | "es";

export interface LanguageMeta {
  code: LanguageCode;
  nativeName: string;
  englishName: string;
  dir: "ltr" | "rtl";
  sample: string;
}

export const SUPPORTED_LANGUAGES: LanguageMeta[] = [
  { code: "en", nativeName: "English", englishName: "English", dir: "ltr", sample: "Good morning" },
  { code: "hi", nativeName: "हिन्दी", englishName: "Hindi", dir: "ltr", sample: "सुप्रभात" },
  { code: "bn", nativeName: "বাংলা", englishName: "Bengali", dir: "ltr", sample: "সুপ্রভাত" },
  { code: "mr", nativeName: "मराठी", englishName: "Marathi", dir: "ltr", sample: "शुभ सकाळ" },
  { code: "te", nativeName: "తెలుగు", englishName: "Telugu", dir: "ltr", sample: "శుభోదయం" },
  { code: "ta", nativeName: "தமிழ்", englishName: "Tamil", dir: "ltr", sample: "காலை வணக்கம்" },
  { code: "gu", nativeName: "ગુજરાતી", englishName: "Gujarati", dir: "ltr", sample: "સુપ્રભાત" },
  { code: "kn", nativeName: "ಕನ್ನಡ", englishName: "Kannada", dir: "ltr", sample: "ಶುಭೋದಯ" },
  { code: "ml", nativeName: "മലയാളം", englishName: "Malayalam", dir: "ltr", sample: "സുപ്രഭാതം" },
  { code: "pa", nativeName: "ਪੰਜਾਬੀ", englishName: "Punjabi", dir: "ltr", sample: "ਸ਼ੁਭ ਸਵੇਰ" },
  { code: "ur", nativeName: "اردو", englishName: "Urdu", dir: "rtl", sample: "صبح بخیر" },
  { code: "es", nativeName: "Español", englishName: "Spanish", dir: "ltr", sample: "Buenos días" },
];

export const LANGUAGE_MAP: Record<LanguageCode, LanguageMeta> = Object.fromEntries(
  SUPPORTED_LANGUAGES.map((l) => [l.code, l])
) as Record<LanguageCode, LanguageMeta>;

export function isSupportedLanguage(value: string | null | undefined): value is LanguageCode {
  return Boolean(value && value in LANGUAGE_MAP);
}
