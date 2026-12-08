export interface RouteState {
  tab: string;
  sub?: string;
}

export const VALID_MAIN_TABS = new Set([
  'dashboard',
  'learningMap',
  'profileManage',
  'classroom',
  'buddySystem',
  'rewards',
  'didYouKnow',
  'leaderboard',
  'safety',
  'thinking',
  'codingLab',
  'showcase',
  'juniorPlayground',
  'kidsAILab',
  'kidsAIStudio',
  'teamBattle',
  'digitalLibrary',
  'stemProjects',
  'binaryLab',
  'aiPromptLab',
  'microbitDataLogger',
  'musicLab',
  'pdpaConsent',
]);

export const VALID_SUB_TABS: Record<string, Set<string>> = {
  safety: new Set(['pdpaLab', 'pdpa', 'password', 'netiquette', 'quiz', 'pdpaGenerator', 'searchLab', 'digitalCitizenship']),
  thinking: new Set(['pillars', 'flowchart', 'controls', 'puzzle', 'logicLab']),
  codingLab: new Set(['scratch', 'microbit', 'musicLab', 'examplesGallery', 'debugLab']),
  showcase: new Set(['gallery', 'reviews', 'reflection', 'dailyJournal', 'dataLab']),
};

export function parseRouteFromUrl(
  search: string = typeof window !== 'undefined' ? window.location.search : ''
): RouteState | null {
  try {
    const params = new URLSearchParams(search);
    if (params.has('fc')) {
      return { tab: 'thinking', sub: 'flowchart' };
    }
    const tab = params.get('tab');
    if (!tab || !VALID_MAIN_TABS.has(tab)) {
      return null;
    }
    const rawSub = params.get('sub') || undefined;
    const allowedSubs = VALID_SUB_TABS[tab];
    const sub = rawSub && allowedSubs?.has(rawSub) ? rawSub : undefined;
    return { tab, sub };
  } catch {
    return null;
  }
}

export function syncRouteToUrl(route: RouteState, replace = false): void {
  if (typeof window === 'undefined') return;
  try {
    const url = new URL(window.location.href);
    // Preserve shared flowchart parameter when staying on thinking/flowchart
    if (url.searchParams.has('fc') && route.tab === 'thinking' && route.sub === 'flowchart') {
      return;
    }
    // Clear stale ?fc= when navigating away from flowchart
    if (url.searchParams.has('fc') && (route.tab !== 'thinking' || route.sub !== 'flowchart')) {
      url.searchParams.delete('fc');
    }

    if (route.tab === 'dashboard' && !route.sub) {
      url.searchParams.delete('tab');
      url.searchParams.delete('sub');
    } else {
      url.searchParams.set('tab', route.tab);
      if (route.sub && VALID_SUB_TABS[route.tab]?.has(route.sub)) {
        url.searchParams.set('sub', route.sub);
      } else {
        url.searchParams.delete('sub');
      }
    }

    const nextSearch = url.searchParams.toString();
    const currentSearch = new URLSearchParams(window.location.search).toString();
    if (nextSearch === currentSearch) return;

    const targetUrl = `${url.pathname}${nextSearch ? `?${nextSearch}` : ''}${url.hash}`;
    if (replace) {
      window.history.replaceState(route, '', targetUrl);
    } else {
      window.history.pushState(route, '', targetUrl);
    }
  } catch {
    // Ignore History API errors inside restricted sandbox frames
  }
}

export function buildShareableLessonUrl(tab: string, sub?: string): string {
  if (typeof window === 'undefined') return '';
  try {
    const url = new URL(window.location.origin + window.location.pathname);
    if (tab && tab !== 'dashboard' && VALID_MAIN_TABS.has(tab)) {
      url.searchParams.set('tab', tab);
      if (sub && VALID_SUB_TABS[tab]?.has(sub)) {
        url.searchParams.set('sub', sub);
      }
    }
    return url.toString();
  } catch {
    return '';
  }
}

export interface DeepLinkAction {
  joinLiveQuiz?: string;
  joinTeam?: string;
  qrCheckin?: {
    roomCode?: string;
    studentId?: string;
    studentName?: string;
    grade?: string;
  };
}

export function parseDeepLinkAction(
  search: string = typeof window !== 'undefined' ? window.location.search : ''
): DeepLinkAction | null {
  try {
    const params = new URLSearchParams(search);
    const joinLiveQuiz = params.get('joinLiveQuiz')?.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    const joinTeam = params.get('joinTeam')?.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    const rawQr = params.get('qrCheckin')?.trim();

    if (joinLiveQuiz) {
      return { joinLiveQuiz };
    }
    if (joinTeam) {
      return { joinTeam };
    }
    if (rawQr) {
      const parts = rawQr.split('|');
      return {
        qrCheckin: {
          roomCode: (params.get('room') || parts[0] || 'COD-2026').trim().toUpperCase(),
          studentId: (params.get('studentId') || parts[1] || '').trim(),
          studentName: (params.get('studentName') || parts[2] || '').trim(),
          grade: (params.get('grade') || parts[3] || '').trim(),
        },
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function clearDeepLinkParamsFromUrl(): void {
  if (typeof window === 'undefined') return;
  try {
    const url = new URL(window.location.href);
    let changed = false;
    for (const key of ['joinLiveQuiz', 'joinTeam', 'qrCheckin', 'room', 'studentId', 'studentName', 'grade']) {
      if (url.searchParams.has(key)) {
        url.searchParams.delete(key);
        changed = true;
      }
    }
    if (!changed) return;
    const nextSearch = url.searchParams.toString();
    window.history.replaceState(null, '', `${url.pathname}${nextSearch ? `?${nextSearch}` : ''}${url.hash}`);
  } catch {
    // Ignore restricted history frames
  }
}

