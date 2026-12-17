import heroComputingImg from '../assets/images/hero_computing_education_1791966913783.jpg';
import scratchMicrobitImg from '../assets/images/module_scratch_microbit_1791966916245.jpg';
import showcaseExchangeImg from '../assets/images/module_showcase_exchange_1791966915184.jpg';
import digitalSafetyImg from '../assets/images/module_digital_safety_1791966914876.jpg';
import battlePodiumBannerImg from '../assets/images/battle_podium_stage_banner_1795166534406.jpg';
import type { ShowcaseProject } from '../types/index.ts';

export const BUNDLED_SHOWCASE_IMAGES = {
  heroComputing: heroComputingImg,
  scratchMicrobit: scratchMicrobitImg,
  showcaseExchange: showcaseExchangeImg,
  digitalSafety: digitalSafetyImg,
  battlePodiumBanner: battlePodiumBannerImg,
} as const;

const LEGACY_ASSET_PATH_MAP: Record<string, string> = {
  '/src/assets/images/hero_computing_education_1791966913783.jpg': heroComputingImg,
  'src/assets/images/hero_computing_education_1791966913783.jpg': heroComputingImg,
  '/src/assets/images/module_scratch_microbit_1791966916245.jpg': scratchMicrobitImg,
  'src/assets/images/module_scratch_microbit_1791966916245.jpg': scratchMicrobitImg,
  '/src/assets/images/module_showcase_exchange_1791966915184.jpg': showcaseExchangeImg,
  'src/assets/images/module_showcase_exchange_1791966915184.jpg': showcaseExchangeImg,
  '/src/assets/images/module_digital_safety_1791966914876.jpg': digitalSafetyImg,
  'src/assets/images/module_digital_safety_1791966914876.jpg': digitalSafetyImg,
  '/src/assets/images/battle_podium_stage_banner_1795166534406.jpg': battlePodiumBannerImg,
  'src/assets/images/battle_podium_stage_banner_1795166534406.jpg': battlePodiumBannerImg,
};

export function getDefaultShowcaseThumbnail(tool?: ShowcaseProject['tool'] | string): string {
  const lower = String(tool || '').toLowerCase();
  if (lower.includes('micro') || lower.includes('iot')) {
    return scratchMicrobitImg;
  }
  if (lower.includes('python')) {
    return showcaseExchangeImg;
  }
  if (lower.includes('scratch')) {
    return heroComputingImg;
  }
  return showcaseExchangeImg;
}

/**
 * Resolves a showcase thumbnail URL to a working bundled asset URL.
 * Remaps legacy `/src/assets/images/*.jpg` strings (including previously saved localStorage items)
 * to Vite-bundled ES module URLs so thumbnails always render in both dev and production builds.
 */
export function resolveShowcaseThumbnail(
  rawUrl?: string | null,
  tool?: ShowcaseProject['tool'] | string
): string {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) {
    return getDefaultShowcaseThumbnail(tool);
  }

  const directMatch = LEGACY_ASSET_PATH_MAP[trimmed];
  if (directMatch) {
    return directMatch;
  }

  // Match any path suffix pointing to one of the legacy /src/assets/images files
  for (const [legacyPath, bundledUrl] of Object.entries(LEGACY_ASSET_PATH_MAP)) {
    const filename = legacyPath.split('/').pop();
    if (filename && trimmed.includes(`/src/assets/images/${filename}`)) {
      return bundledUrl;
    }
  }

  // If a raw /src/assets/ path somehow wasn't in our map, fall back cleanly instead of showing a broken image
  if (trimmed.startsWith('/src/assets/') || trimmed.startsWith('src/assets/')) {
    return getDefaultShowcaseThumbnail(tool);
  }

  return trimmed;
}
