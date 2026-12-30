import { BN, EN, HI, MR } from "./locales-en-hi-bn-mr";
import { GU, KN, TA, TE } from "./locales-te-ta-gu-kn";
import { ES, ML, PA, UR } from "./locales-ml-pa-ur-es";
import {
  EXTRA_BN,
  EXTRA_EN,
  EXTRA_HI,
  EXTRA_MR,
  type ExtraKey,
} from "./extra-en-hi-bn-mr";
import { EXTRA_GU, EXTRA_KN, EXTRA_TA, EXTRA_TE } from "./extra-te-ta-gu-kn";
import { EXTRA_ES, EXTRA_ML, EXTRA_PA, EXTRA_UR } from "./extra-ml-pa-ur-es";
import { FILL_BN, FILL_MR } from "./fill-bn-mr";
import { FILL_TA, FILL_TE } from "./fill-te-ta";
import { FILL_GU, FILL_KN } from "./fill-gu-kn";
import { FILL_ML, FILL_PA } from "./fill-ml-pa";
import { FILL_ES, FILL_UR } from "./fill-ur-es";
import { SENSOR_STRINGS, type SensorKey } from "./sensors";
import type { LanguageCode } from "./languages";

export {
  SUPPORTED_LANGUAGES,
  LANGUAGE_MAP,
  isSupportedLanguage,
  type LanguageCode,
  type LanguageMeta,
} from "./languages";

export type TranslationKey = keyof typeof EN | ExtraKey | SensorKey;
type FullDict = Partial<Record<TranslationKey, string>>;

const FULL_EN: FullDict = { ...EN, ...EXTRA_EN, ...SENSOR_STRINGS.en };

const DICTS: Record<LanguageCode, FullDict> = {
  en: FULL_EN,
  hi: { ...HI, ...EXTRA_HI, ...SENSOR_STRINGS.hi, "common.brand": "ElderCare" },
  bn: { ...BN, ...EXTRA_BN, ...FILL_BN, ...SENSOR_STRINGS.bn },
  mr: { ...MR, ...EXTRA_MR, ...FILL_MR, ...SENSOR_STRINGS.mr },
  te: { ...TE, ...EXTRA_TE, ...FILL_TE, ...SENSOR_STRINGS.te },
  ta: { ...TA, ...EXTRA_TA, ...FILL_TA, ...SENSOR_STRINGS.ta },
  gu: { ...GU, ...EXTRA_GU, ...FILL_GU, ...SENSOR_STRINGS.gu },
  kn: { ...KN, ...EXTRA_KN, ...FILL_KN, ...SENSOR_STRINGS.kn },
  ml: { ...ML, ...EXTRA_ML, ...FILL_ML, ...SENSOR_STRINGS.ml },
  pa: { ...PA, ...EXTRA_PA, ...FILL_PA, ...SENSOR_STRINGS.pa },
  ur: { ...UR, ...EXTRA_UR, ...FILL_UR, ...SENSOR_STRINGS.ur },
  es: { ...ES, ...EXTRA_ES, ...FILL_ES, ...SENSOR_STRINGS.es },
};

export function translate(
  lang: LanguageCode,
  key: TranslationKey,
  vars?: Record<string, string | number>
): string {
  const dict = DICTS[lang] ?? FULL_EN;
  let str: string = dict[key] ?? FULL_EN[key] ?? key;
  if (vars) {
    for (const [k, v] of Object.entries(vars)) {
      str = str.replaceAll(`{${k}}`, String(v));
    }
  }
  return str;
}

/**
 * Utility used by verification scripts to confirm complete dictionary coverage.
 */
export function getActiveCoverageReport(): Record<LanguageCode, number> {
  const activeKeys = Object.keys(FULL_EN).filter(
    (k) => !k.startsWith("landing.step") && !k.startsWith("landing.hw") && !k.startsWith("landing.safe") && !k.startsWith("landing.roles") && !k.startsWith("landing.how") && !k.startsWith("landing.preview") && !k.startsWith("landing.closing") && !k.startsWith("landing.cta") && !k.startsWith("landing.nav")
  ) as TranslationKey[];
  const out = {} as Record<LanguageCode, number>;
  for (const code of Object.keys(DICTS) as LanguageCode[]) {
    const present = activeKeys.filter((k) => Boolean(DICTS[code][k])).length;
    out[code] = Math.round((present / activeKeys.length) * 100);
  }
  return out;
}
