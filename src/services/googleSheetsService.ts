import { initializeApp, getApps } from 'firebase/app';
import {
  getAuth,
  signInWithPopup,
  GoogleAuthProvider,
  onAuthStateChanged,
  User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import { UserProfile, AchievementBadge, DailyJournalEntry, TeacherRecord } from '../types/index.ts';
import { formatStudentDisplayName, sanitizeStudentNickname } from '../utils/studentSearchUtils.ts';
import {
  isPhpBackendMode,
  getPhpAuthHeaders,
  onPhpAuthStateChanged,
  logoutPhpUser,
} from './phpBackendClient.ts';

export const TARGET_SPREADSHEET_ID = '1tWcZ4OaGZKOcX1PEvVNadyf9mM_igaKcF3ZV_b3L7Ng';
export const STUDENTS_SHEET_TITLE = 'Students';
export const TEACHERS_SHEET_TITLE = 'Teachers';
export const LOGS_SHEET_TITLE = 'Logs';

export const LOGS_HEADERS = [
  'วันเวลาที่เข้าเรียน',
  'ชื่อนักเรียน',
  'ระดับชั้น',
  'โรงเรียน',
  'อวตาร',
  'การดำเนินการ',
  'หมายเหตุ',
  'สถานะ Streak',
  'บทเรียนที่กำลังศึกษา',
  'อีเมล',
];

// Known initial Admin / Teacher emails from the Teachers tab for instant verification
export const KNOWN_ADMIN_EMAILS = [
  'webmaster@anubalnara.ac.th',
  'nusorn.not@anubalnara.ac.th',
  'nusornon@gmail.com',
];

// School Domain restriction: จำกัดโดเมน anubalnara.ac.th สำหรับผู้เรียนและบุคลากร
export const SCHOOL_DOMAIN = 'anubalnara.ac.th';

// Initialize Firebase App once
const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];
export const auth = getAuth(app);

// Google Auth Provider for Students & Teachers (Basic Profile & Email ONLY — avoids 403 access_denied on sensitive scopes for @anubalnara.ac.th accounts)
const provider = new GoogleAuthProvider();
provider.addScope('profile');
provider.addScope('email');
provider.setCustomParameters({
  prompt: 'select_account',
});

// Teacher / Admin Google Auth Provider with Spreadsheets scope (Used only when explicitly syncing/writing to Google Sheets via OAuth)
export const teacherSheetsProvider = new GoogleAuthProvider();
teacherSheetsProvider.addScope('profile');
teacherSheetsProvider.addScope('email');
teacherSheetsProvider.addScope('https://www.googleapis.com/auth/spreadsheets');
teacherSheetsProvider.setCustomParameters({
  prompt: 'select_account',
});

// Optional Google Apps Script Web App Bridge URL for zero-token Google Sheets writing
export const getGasWebAppUrl = (): string => {
  try {
    return (
      localStorage.getItem('coderkids_gas_webapp_url') ||
      (import.meta as any).env?.VITE_GAS_WEBAPP_URL ||
      ''
    ).trim();
  } catch {
    return '';
  }
};

export const getFirebaseAuthHeaders = async (): Promise<Record<string, string>> => {
  if (isPhpBackendMode()) {
    return getPhpAuthHeaders();
  }
  try {
    if (auth.currentUser) {
      const idToken = await auth.currentUser.getIdToken();
      if (idToken) {
        return { Authorization: `Bearer ${idToken}` };
      }
    }
  } catch {}
  return {};
};

export const setGasWebAppUrl = (url: string) => {
  try {
    const clean = url.trim();
    if (clean) {
      localStorage.setItem('coderkids_gas_webapp_url', clean);
    } else {
      localStorage.removeItem('coderkids_gas_webapp_url');
    }
    void (async () => {
      const authHeaders = await getFirebaseAuthHeaders();
      if (!authHeaders.Authorization) return;
      await fetch('/api/sheets/bridge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders },
        body: JSON.stringify({ gasWebAppUrl: clean }),
      });
    })().catch(() => {});
  } catch {}
};

export const postToGasWebApp = async (payload: Record<string, any>): Promise<boolean> => {
  const gasUrl = getGasWebAppUrl();
  if (!gasUrl || !gasUrl.startsWith('https://script.google.com/')) return false;
  try {
    // Best-effort bridge call; opaque no-cors responses cannot guarantee a verified Sheet write
    await fetch(gasUrl, {
      method: 'POST',
      mode: 'no-cors',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload),
    });
    return false;
  } catch (err) {
    console.warn('GAS WebApp bridge warning:', err);
    return false;
  }
};

let isSigningIn = false;
// Strictly in-memory OAuth access token cache with explicit Spreadsheets write scope tracking
// (Never store OAuth access tokens in localStorage or sessionStorage)
let cachedSheetsAccessToken: string | null = null;
let cachedSheetsTokenObtainedAt = 0;
const SHEETS_TOKEN_TTL_MS = 50 * 60 * 1000;

// Clean up any legacy browser-stored access tokens from older builds
try {
  if (typeof localStorage !== 'undefined') {
    localStorage.removeItem('coderkids_sheets_access_token');
  }
  if (typeof sessionStorage !== 'undefined') {
    sessionStorage.removeItem('coderkids_sheets_access_token');
  }
} catch {}

export const hasSheetsWriteToken = (): boolean => {
  if (!cachedSheetsAccessToken) return false;
  if (Date.now() - cachedSheetsTokenObtainedAt > SHEETS_TOKEN_TTL_MS) {
    cachedSheetsAccessToken = null;
    cachedSheetsTokenObtainedAt = 0;
    return false;
  }
  return true;
};

export const clearSheetsWriteToken = (): void => {
  cachedSheetsAccessToken = null;
  cachedSheetsTokenObtainedAt = 0;
};

const getCachedSheetsTokenSync = (): string | null => {
  if (!hasSheetsWriteToken()) return null;
  return cachedSheetsAccessToken;
};

/** @internal Used by unit tests to seed or clear in-memory Sheets write token */
export const __setSheetsWriteTokenForTest = (token: string | null): void => {
  cachedSheetsAccessToken = token;
  cachedSheetsTokenObtainedAt = token ? Date.now() : 0;
};

const isSheetsAuthOrScopeError = (status: number, message: string = ''): boolean => {
  const msg = message.toLowerCase();
  return (
    status === 401 ||
    msg.includes('unauthenticated') ||
    msg.includes('invalid credentials') ||
    msg.includes('access_token_scope_insufficient') ||
    msg.includes('insufficient authentication scopes') ||
    msg.includes('request had insufficient authentication scopes')
  );
};

const formatSheetsWriteError = (
  status: number,
  rawMessage: string,
  spreadsheetId: string
): string => {
  if (isSheetsAuthOrScopeError(status, rawMessage)) {
    clearSheetsWriteToken();
    return 'สิทธิ์เชื่อมต่อ Google Sheets หมดอายุหรือไม่เพียงพอ กรุณากดอนุญาตสิทธิ์ Google Sheets ใหม่อีกครั้ง';
  }
  if (status === 403 || rawMessage.toLowerCase().includes('permission')) {
    const email = auth.currentUser?.email || 'บัญชี Google ที่ล็อกอิน';
    return `บัญชี "${email}" ยังไม่มีสิทธิ์แก้ไข (Editor) ในไฟล์ Google Sheet (${spreadsheetId}) กรุณาเปิดไฟล์ชีต ➔ กด "แชร์ (Share)" ➔ เพิ่มสิทธิ์เป็น "เอดิเตอร์ (Editor)"`;
  }
  if (status === 404) {
    return `ไม่พบไฟล์หรือแท็บใน Google Sheet (${spreadsheetId}) กรุณาตรวจสอบว่ามีแท็บชื่อ Students, Teachers และ Logs`;
  }
  return rawMessage || `บันทึกข้อมูลลง Google Sheet ไม่สำเร็จ (HTTP ${status})`;
};

export const getCachedGoogleProfileName = (): string => {
  try {
    return (
      auth.currentUser?.displayName ||
      auth.currentUser?.providerData?.[0]?.displayName ||
      localStorage.getItem('coderkids_google_profile_name') ||
      ''
    ).trim();
  } catch {
    return '';
  }
};

export const initAuth = (
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void
) => {
  if (isPhpBackendMode()) {
    return onPhpAuthStateChanged((phpUser) => {
      if (phpUser) {
        if (onAuthSuccess) {
          onAuthSuccess(
            {
              uid: phpUser.uid,
              email: phpUser.email,
              displayName: phpUser.displayName,
              emailVerified: true,
            } as unknown as User,
            ''
          );
        }
      } else if (onAuthFailure) {
        onAuthFailure();
      }
    });
  }
  return onAuthStateChanged(auth, async (user: User | null) => {
    if (user) {
      if (user.email) {
        try {
          localStorage.setItem('coderkids_verified_google_email', user.email.trim().toLowerCase());
        } catch {}
      }
      const displayName = (
        user.displayName ||
        user.providerData?.find((p) => p?.displayName)?.displayName ||
        ''
      ).trim();
      if (displayName) {
        try {
          localStorage.setItem('coderkids_google_profile_name', displayName);
        } catch {}
      }

      const token = hasSheetsWriteToken() ? cachedSheetsAccessToken || '' : '';
      if (onAuthSuccess) onAuthSuccess(user, token);
    } else {
      clearSheetsWriteToken();
      if (onAuthFailure) onAuthFailure();
    }
  });
};

export const googleSignIn = async (
  requestSheetsScope: boolean = false
): Promise<{ user: User; accessToken: string; googleProfileName: string } | null> => {
  try {
    isSigningIn = true;
    const authProvider = requestSheetsScope ? teacherSheetsProvider : provider;
    const result = await signInWithPopup(auth, authProvider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (credential?.accessToken && requestSheetsScope) {
      cachedSheetsAccessToken = credential.accessToken;
      cachedSheetsTokenObtainedAt = Date.now();
      resetSheetReadCooldown();
      try {
        const idToken = await result.user.getIdToken().catch(() => '');
        fetch('/api/sheets/bridge', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
          },
          body: JSON.stringify({ accessToken: cachedSheetsAccessToken }),
        }).catch(() => {});
      } catch {}
    }

    const userEmail = (result.user.email || result.user.providerData?.find((p) => p?.email)?.email || '').trim().toLowerCase();
    if (userEmail) {
      try {
        localStorage.setItem('coderkids_verified_google_email', userEmail);
        localStorage.setItem('coderkids_is_logged_in', 'true');
      } catch {}
    }

    // Resolve Google Profile Name from Firebase User, ProviderData, or Google UserInfo API
    let googleProfileName = (
      result.user.displayName ||
      result.user.providerData?.find((p) => p?.displayName)?.displayName ||
      ''
    ).trim();

    if (credential?.accessToken && !googleProfileName) {
      try {
        const userInfoRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
          headers: { Authorization: `Bearer ${credential.accessToken}` },
        });
        if (userInfoRes.ok) {
          const userInfo = await userInfoRes.json();
          const apiName = (
            userInfo.name ||
            [userInfo.given_name, userInfo.family_name].filter(Boolean).join(' ') ||
            ''
          ).trim();
          if (apiName) {
            googleProfileName = apiName;
          }
        }
      } catch (uErr) {
        console.warn('Could not fetch Google userinfo profile name:', uErr);
      }
    }

    if (googleProfileName) {
      try {
        localStorage.setItem('coderkids_google_profile_name', googleProfileName);
      } catch {}
    }

    return {
      user: result.user,
      accessToken: requestSheetsScope ? (cachedSheetsAccessToken || '') : (credential?.accessToken || ''),
      googleProfileName,
    };
  } catch (error: any) {
    if (
      error?.code === 'auth/popup-blocked' ||
      error?.message?.includes('popup-blocked') ||
      error?.message?.includes('auth/popup-blocked')
    ) {
      console.warn('Google Sign-In popup blocked by browser/iframe.');
      const blockedErr: any = new Error(
        'เบราว์เซอร์หรือหน้าต่างฝังตัว (Iframe) บล็อกการเปิดป๊อปอัป Google Sign-In (auth/popup-blocked) กรุณากดอนุญาตป๊อปอัป (Pop-ups) ที่แถบ URL ด้านบน หรือเปิดแอปในแท็บใหม่แล้วกดเข้าสู่ระบบอีกครั้ง'
      );
      blockedErr.code = 'auth/popup-blocked';
      throw blockedErr;
    }
    if (
      error?.code === 'auth/popup-closed-by-user' ||
      error?.code === 'auth/cancelled-popup-request' ||
      error?.code === 'auth/user-cancelled' ||
      error?.message?.includes('popup-closed-by-user') ||
      error?.message?.includes('cancelled-popup-request')
    ) {
      console.warn('Google Sign-In popup closed or cancelled:', error?.code || error?.message);
      const closedErr: any = new Error(
        'หน้าต่างล็อกอิน Google ถูกปิด หรือติดหน้าจอ "403: access_denied (แอปนี้อยู่ระหว่างการทดสอบ)"'
      );
      closedErr.code = 'auth/popup-closed-by-user';
      throw closedErr;
    }
    if (
      error?.code === 'auth/unauthorized-domain' ||
      error?.message?.includes('auth/unauthorized-domain') ||
      error?.message?.includes('unauthorized-domain')
    ) {
      const currentHost = typeof window !== 'undefined' ? window.location.hostname : '';
      console.warn('Google Sign-In unauthorized domain:', currentHost);
      const customErr: any = new Error(
        `โดเมน "${currentHost}" ยังไม่ได้รับอนุญาตใน Firebase Authentication (auth/unauthorized-domain)`
      );
      customErr.code = 'auth/unauthorized-domain';
      customErr.hostname = currentHost;
      throw customErr;
    }
    console.error('Google Sign-In Error:', error);
    throw error;
  } finally {
    isSigningIn = false;
  }
};

export const connectTeacherSheetsScope = async (): Promise<{ success: boolean; token: string }> => {
  const res = await googleSignIn(true);
  if (!res?.accessToken || !hasSheetsWriteToken()) {
    throw new Error('ไม่สามารถรับสิทธิ์เข้าถึง Google Sheets ได้ กรุณากดอนุญาตสิทธิ์ Google Sheets ในหน้าต่างป๊อปอัปแล้วลองใหม่');
  }
  return { success: true, token: res.accessToken };
};

export const ensureSheetsWriteTokenInteractive = async (): Promise<string> => {
  const existing = getCachedSheetsTokenSync();
  if (existing) {
    return existing;
  }
  const connected = await connectTeacherSheetsScope();
  return connected.token;
};

export const getAccessToken = async (): Promise<string | null> => {
  if (hasSheetsWriteToken() && cachedSheetsAccessToken) {
    return cachedSheetsAccessToken;
  }
  return null;
};

export const googleLogout = async () => {
  if (isPhpBackendMode()) {
    await logoutPhpUser();
  } else {
    try {
      await auth.signOut();
    } catch {}
  }
  clearSheetsWriteToken();
  try {
    localStorage.removeItem('coderkids_direct_google_user');
    localStorage.removeItem('coderkids_verified_google_email');
    localStorage.removeItem('coderkids_google_profile_name');
    sessionStorage.removeItem('coderkids_sheets_access_token');
    localStorage.removeItem('coderkids_sheets_access_token');
  } catch {}
};

// Robust CSV parser supporting quotes, commas, and line breaks
export function parseCSV(csvText: string): string[][] {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let insideQuotes = false;

  for (let i = 0; i < csvText.length; i++) {
    const char = csvText[i];
    const nextChar = csvText[i + 1];

    if (char === '"') {
      if (insideQuotes && nextChar === '"') {
        currentField += '"';
        i++; // skip escaped quote
      } else {
        insideQuotes = !insideQuotes;
      }
    } else if (char === ',' && !insideQuotes) {
      currentRow.push(currentField.trim());
      currentField = '';
    } else if ((char === '\r' || char === '\n') && !insideQuotes) {
      if (char === '\r' && nextChar === '\n') {
        i++;
      }
      currentRow.push(currentField.trim());
      if (currentRow.length > 0 && currentRow.some((f) => f.length > 0)) {
        rows.push(currentRow);
      }
      currentRow = [];
      currentField = '';
    } else {
      currentField += char;
    }
  }

  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField.trim());
    if (currentRow.some((f) => f.length > 0)) {
      rows.push(currentRow);
    }
  }

  return rows;
}

// -------------------------------------------------------------
// 1. TEACHERS & ADMIN PERMISSION LOGIC (แท็บ Teachers)
// -------------------------------------------------------------

/**
 * Fetch list of teachers and administrators from the "Teachers" tab.
 * Supports public Google Visualization export as well as authenticated Sheets API.
 */
export const fetchTeachersFromGoogleSheet = async (
  spreadsheetId: string = TARGET_SPREADSHEET_ID
): Promise<TeacherRecord[]> => {
  const fallbackTeachers: TeacherRecord[] = [
    {
      name: 'ผู้ดูแลระบบ (Webmaster)',
      email: 'webmaster@anubalnara.ac.th',
      role: 'admin',
      updatedAt: 'ระบบหลักสูตร',
    },
    {
      name: 'นุสรณ์ อ่อนทอง (ครูนุสรณ์)',
      email: 'nusorn.not@anubalnara.ac.th',
      role: 'admin',
      updatedAt: 'ครูผู้สอนวิทยาการคำนวณ',
    },
  ];

  try {
    const result = await fetchSheetRowsResilient(spreadsheetId, TEACHERS_SHEET_TITLE, 'A1:E50');
    if (result.rows.length > 1) {
      return parseTeacherRows(result.rows);
    }
  } catch {
    // Gracefully fall back to built-in teacher list
  }

  return fallbackTeachers;
};

// Helper to map teacher rows into TeacherRecord objects
function parseTeacherRows(rows: string[][]): TeacherRecord[] {
  const teachers: TeacherRecord[] = [];
  const header = rows[0].map((h) => h.toLowerCase());

  // Find column indices
  let emailCol = header.findIndex((h) => h.includes('อีเมล') || h.includes('email'));
  let nameCol = header.findIndex((h) => h.includes('ชื่อ') || h.includes('name'));
  let dateCol = header.findIndex((h) => h.includes('วัน') || h.includes('date'));

  if (emailCol === -1) emailCol = 2; // Default 3rd column
  if (nameCol === -1) nameCol = 1; // Default 2nd column
  if (dateCol === -1) dateCol = 0; // Default 1st column

  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    const email = (row[emailCol] || '').trim();
    const name = (row[nameCol] || '').trim();
    const updatedAt = (row[dateCol] || '').trim();

    if (email || name) {
      const isMasterAdmin =
        email.toLowerCase().includes('webmaster') ||
        name.includes('ผู้ดูแลระบบ') ||
        email.toLowerCase().includes('nusorn');
      teachers.push({
        id: `teacher_${i}`,
        name: name || 'คุณครูวิทยาการคำนวณ',
        email: email || '-',
        updatedAt: updatedAt || '-',
        role: isMasterAdmin ? 'admin' : 'teacher',
        school: 'โรงเรียนอนุบาลนราธิวาส',
      });
    }
  }

  return teachers.length > 0 ? teachers : [
    { name: 'ผู้ดูแลระบบ', email: 'webmaster@anubalnara.ac.th', role: 'admin' },
    { name: 'นุสรณ์ อ่อนทอง', email: 'nusorn.not@anubalnara.ac.th', role: 'admin' },
  ];
}

/**
 * Check whether a given email or identifier has Teacher / Admin rights
 * based on the Teachers tab in the target Google Sheet.
 */
export const checkIsTeacherAdmin = (
  identifierOrEmail: string,
  teachersList: TeacherRecord[] = []
): { isAdmin: boolean; isTeacher: boolean; matchedTeacher?: TeacherRecord } => {
  if (!identifierOrEmail) return { isAdmin: false, isTeacher: false };

  const clean = identifierOrEmail.trim().toLowerCase();

  // 1. Direct match with known master admin emails
  const isMasterKnown = KNOWN_ADMIN_EMAILS.some((known) => {
    const k = known.toLowerCase();
    return clean === k || clean.includes(k) || (k.includes('nusorn') && clean.includes('nusorn'));
  });

  if (isMasterKnown) {
    const found = teachersList.find(
      (t) => t.email.toLowerCase() === clean || t.name.toLowerCase().includes('นุสรณ์')
    );
    return {
      isAdmin: true,
      isTeacher: true,
      matchedTeacher: found || {
        name: 'นุสรณ์ อ่อนทอง (ผู้ดูแลระบบ)',
        email: identifierOrEmail,
        role: 'admin',
      },
    };
  }

  // 2. Match with loaded Teachers tab
  const matched = teachersList.find((t) => {
    const tEmail = (t.email || '').toLowerCase().trim();
    const tName = (t.name || '').toLowerCase().trim();
    return (
      (tEmail && clean === tEmail) ||
      (tEmail && clean.includes(tEmail)) ||
      (tName && clean.includes(tName))
    );
  });

  if (matched) {
    return {
      isAdmin: true,
      isTeacher: true,
      matchedTeacher: matched,
    };
  }

  return { isAdmin: false, isTeacher: false };
};

/**
 * Validates whether an email belongs to an authenticated Google user, school domain (@anubalnara.ac.th),
 * or is an authorized Teacher/Admin in the Teachers tab.
 */
export const isAllowedSchoolUser = (
  email: string | null | undefined,
  teachersList: TeacherRecord[] = []
): { isAllowed: boolean; isSchoolDomain: boolean; isTeacherAdmin: boolean; reason?: string } => {
  if (!email || !email.includes('@')) {
    return { isAllowed: false, isSchoolDomain: false, isTeacherAdmin: false, reason: 'ไม่พบที่อยู่อีเมลสำหรับการยืนยันตัวตน' };
  }

  const clean = email.trim().toLowerCase();
  const isSchoolDomain = clean.endsWith(`@${SCHOOL_DOMAIN}`);
  const teacherCheck = checkIsTeacherAdmin(clean, teachersList);

  return {
    isAllowed: true,
    isSchoolDomain,
    isTeacherAdmin: teacherCheck.isAdmin,
  };
};

/**
 * Add a new Teacher/Admin entry into the Teachers tab
 */
export const addTeacherToGoogleSheet = async (
  spreadsheetId: string = TARGET_SPREADSHEET_ID,
  teacherName: string,
  teacherEmail: string,
  options?: { interactiveAuth?: boolean }
): Promise<{ success: boolean; sheetTitle: string; updatedRange?: string; directSheetWrite: boolean }> => {
  let token: string | null = getCachedSheetsTokenSync();
  if (!token && options?.interactiveAuth) {
    token = await ensureSheetsWriteTokenInteractive();
  }
  if (!token) {
    throw new Error('กรุณาเชื่อมต่อสิทธิ์ Google Sheets ด้วยบัญชีครู/แอดมินก่อนเพิ่มข้อมูลคุณครู');
  }

  const nowThai = new Date().toLocaleString('th-TH', {
    timeZone: 'Asia/Bangkok',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  const rowValues = [nowThai, teacherName.trim(), teacherEmail.trim()];

  const runAppend = async (activeToken: string) =>
    fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(TEACHERS_SHEET_TITLE)}!A1:C1:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${activeToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          range: `${TEACHERS_SHEET_TITLE}!A1:C1`,
          majorDimension: 'ROWS',
          values: [rowValues],
        }),
      }
    );

  let res = await runAppend(token);
  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    const rawMsg = errData.error?.message || '';
    if (isSheetsAuthOrScopeError(res.status, rawMsg) && options?.interactiveAuth) {
      clearSheetsWriteToken();
      token = await ensureSheetsWriteTokenInteractive();
      res = await runAppend(token);
    } else {
      throw new Error(formatSheetsWriteError(res.status, rawMsg, spreadsheetId));
    }
  }

  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(formatSheetsWriteError(res.status, errData.error?.message || '', spreadsheetId));
  }

  const result = await res.json().catch(() => ({}));
  resetSheetReadCooldown();
  return {
    success: true,
    sheetTitle: TEACHERS_SHEET_TITLE,
    updatedRange: result.updates?.updatedRange || `${TEACHERS_SHEET_TITLE}!A:C`,
    directSheetWrite: true,
  };
};

// -------------------------------------------------------------
// 2. STUDENTS PROFILE RECORDING & MANAGEMENT (แท็บ Students)
// -------------------------------------------------------------

/**
 * Expected columns for the "Students" tab:
 * Col A (0): เลขประจำตัว (Student ID)
 * Col B (1): วันที่อัปเดต (Updated Date)
 * Col C (2): ชื่อ-นามสกุล (Student Full Name)
 * Col D (3): ระดับชั้น/ห้อง (Grade / Room)
 * Col E (4): โรงเรียน (School)
 * Col F (5): อวตาร (Avatar Emoji & ID)
 * Col G (6): ฉายาที่เลือก (Selected Title)
 * Col H (7): คำแนะนำตัว (Bio & Motto)
 * Col I (8): แต้มสะสม (Total Points)
 * Col J (9): เลเวล (Level)
 * Col K (10): ภารกิจที่สำเร็จ (จาก 4) (Completed Modules)
 * Col L (11): เหรียญตราที่ปลดล็อก (Badges Text)
 * Col M (12): อีเมลผู้ใช้งาน (User Email)
 */
export const STUDENTS_HEADERS = [
  'เลขประจำตัว',
  'วันที่อัปเดต',
  'ชื่อ-นามสกุล',
  'ระดับชั้น/ห้อง',
  'โรงเรียน',
  'อวตาร',
  'ฉายาที่เลือก',
  'คำแนะนำตัว (Bio)',
  'แต้มสะสม',
  'เลเวล',
  'ภารกิจที่สำเร็จ (จาก 4)',
  'เหรียญตราที่ปลดล็อก',
  'อีเมลผู้ใช้งาน',
];

/**
 * Fetch student profiles from the "Students" tab of Google Sheet
 */
export const fetchStudentsFromGoogleSheet = async (
  spreadsheetId: string = TARGET_SPREADSHEET_ID
): Promise<{ students: UserProfile[]; rawRows: string[][] }> => {
  try {
    // Strategy A + B: Authenticated Sheets API v4 or same-origin /api/sheets/read proxy
    const sheetResult = await fetchSheetRowsResilient(spreadsheetId, STUDENTS_SHEET_TITLE, 'A1:M100');
    if (sheetResult.rows.length > 0) {
      const parsed = parseStudentRows(sheetResult.rows);
      if (parsed.length > 0) {
        return {
          students: parsed,
          rawRows: sheetResult.rows,
        };
      }
    }

    // Strategy C: If Google Sheet tab is unavailable or has no rows yet, load students registered via server API
    try {
      const authHeaders = await getFirebaseAuthHeaders();
      const serverRes = await fetch('/api/students/list', { headers: authHeaders });
      if (serverRes.ok) {
        const sData = await serverRes.json();
        if (Array.isArray(sData.students) && sData.students.length > 0) {
          const registeredAsProfiles: UserProfile[] = sData.students.map((s: any, idx: number) => ({
            id: s.id || `stu_reg_${idx}`,
            name: s.name,
            nickname: s.nickname || '',
            studentId: s.studentId || `CK-2569-${1000 + idx}`,
            school: s.school || 'โรงเรียนอนุบาลนราธิวาส',
            grade: s.grade || 'ประถมศึกษาปีที่ 4/1',
            avatarId: s.avatarId || 'avatar_cat',
            avatarEmoji: s.avatarEmoji || '🐱',
            themeColor: 'indigo',
            bio: s.bio || 'พร้อมเริ่มต้นเรียนรู้วิทยาการคำนวณและสะสมแต้มผลงาน',
            motto: 'เขียนโค้ดวันละนิด จิตแจ่มใส บั๊กหายวับ!',
            codingLevel: 'Intermediate',
            techInterests: ['Scratch Game', 'Micro:bit IoT', 'Algorithm & Logic'],
            selectedTitle: 'นักประดิษฐ์รุ่นเยาว์ (Junior Innovator)',
            contactEmail: s.email || '',
            joinedDate: (s.registeredAt || '2026-11-08').split(' ')[0],
            streakDays: 1,
            unlockedRewardIds: ['title_junior'],
            points: typeof s.points === 'number' && Number.isFinite(s.points) ? Math.max(0, Math.round(s.points)) : 0,
            completedModulesCount:
              typeof s.completedModulesCount === 'number' && Number.isFinite(s.completedModulesCount)
                ? Math.max(0, Math.min(4, Math.round(s.completedModulesCount)))
                : 0,
            role: 'student',
            enrolledClassroomCode: 'COD-2026',
          }));
          return { students: registeredAsProfiles, rawRows: [] };
        }
      }
    } catch {
      // Ignore fallback API error when offline
    }
  } catch {
    // Gracefully return empty student list when offline or unauthorized
  }

  return { students: [], rawRows: [] };
};

// Helper to parse student rows into UserProfile[]
function parseStudentRows(rows: string[][]): UserProfile[] {
  if (rows.length <= 1) return [];

  const students: UserProfile[] = [];
  const header = rows[0].map((h) => h.toLowerCase().trim());

  let idCol = header.findIndex((h) => h.includes('เลขประจำตัว') || h.includes('รหัส') || h.includes('id'));
  let dateCol = header.findIndex((h) => h.includes('วัน') || h.includes('date'));
  let nameCol = header.findIndex((h) => h.includes('ชื่อ') || h.includes('name'));
  let gradeCol = header.findIndex((h) => h.includes('ชั้น') || h.includes('grade'));
  let schoolCol = header.findIndex((h) => h.includes('โรงเรียน') || h.includes('school'));
  let avatarCol = header.findIndex((h) => h.includes('อวตาร') || h.includes('avatar'));
  let titleCol = header.findIndex((h) => h.includes('ฉายา') || h.includes('title'));
  let bioCol = header.findIndex((h) => h.includes('bio') || h.includes('แนะนำตัว'));
  let pointsCol = header.findIndex((h) => h.includes('แต้ม') || h.includes('points') || h.includes('คะแนน'));
  let modulesCol = header.findIndex((h) => h.includes('ภารกิจ') || h.includes('module'));
  let emailCol = header.findIndex((h) => h.includes('อีเมล') || h.includes('email'));

  if (idCol === -1) idCol = 0;
  if (dateCol === -1) dateCol = 1;
  if (nameCol === -1) nameCol = 2;
  if (gradeCol === -1) gradeCol = 3;
  if (schoolCol === -1) schoolCol = 4;
  if (avatarCol === -1) avatarCol = 5;
  if (titleCol === -1) titleCol = 6;
  if (bioCol === -1) bioCol = 7;
  if (pointsCol === -1) pointsCol = 8;
  if (modulesCol === -1) modulesCol = 10;
  if (emailCol === -1) emailCol = 12;

  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    const rawName = (r[nameCol] || '').trim();
    if (!rawName) continue;

    // Parse nickname if enclosed in parentheses e.g. "ด.ช. ภัทรพล เจริญศิลป์ (ภัทร)"
    let cleanName = rawName;
    let nickname = '';
    const matchNick = rawName.match(/\(([^)]+)\)/);
    if (matchNick) {
      cleanName = rawName.replace(/\([^)]+\)/, '').trim();
      nickname = sanitizeStudentNickname(cleanName, matchNick[1].trim());
    }

    // Parse Avatar Emoji
    const avatarRaw = (r[avatarCol] || '').trim();
    let avatarEmoji = '🐱';
    let avatarId = 'avatar_cat';
    if (avatarRaw) {
      const emojiMatch = avatarRaw.match(/(\p{Emoji_Presentation}|\p{Extended_Pictographic})/u);
      if (emojiMatch) {
        avatarEmoji = emojiMatch[0];
      }
      if (avatarRaw.includes('fox') || avatarEmoji === '🦊') avatarId = 'avatar_fox';
      else if (avatarRaw.includes('panda') || avatarEmoji === '🐼') avatarId = 'avatar_panda';
      else if (avatarRaw.includes('robot') || avatarEmoji === '🤖') avatarId = 'avatar_robot';
      else if (avatarRaw.includes('shield') || avatarEmoji === '🛡️') avatarId = 'avatar_shield';
      else if (avatarRaw.includes('microbit') || avatarEmoji === '📟') avatarId = 'avatar_microbit';
    }

    const studentId = (r[idCol] || `CK-2569-${1000 + i}`).trim();
    const grade = (r[gradeCol] || 'ป.4/1').trim();
    const school = (r[schoolCol] || 'โรงเรียนอนุบาลนราธิวาส').trim();
    const selectedTitle = (r[titleCol] || 'นักประดิษฐ์รุ่นเยาว์ (Junior Innovator)').trim();
    const bio = (r[bioCol] || 'พร้อมเรียนรู้และสนุกกับการเขียนโปรแกรมคอมพิวเตอร์!').trim();
    const rawPointsText = (r[pointsCol] || '').trim().replace(/,/g, '');
    const parsedPoints = parseInt(rawPointsText, 10);
    const pointsNum = Number.isFinite(parsedPoints) ? Math.max(0, parsedPoints) : 0;

    const rawModulesText = (r[modulesCol] || '').trim();
    const moduleMatch = rawModulesText.match(/^(\d+)/);
    const parsedModules = moduleMatch ? parseInt(moduleMatch[1], 10) : 0;
    const completedModulesCount = Number.isFinite(parsedModules)
      ? Math.max(0, Math.min(4, parsedModules))
      : 0;

    const contactEmail = (r[emailCol] || '').trim();

    students.push({
      id: `sheet_stu_${i}_${studentId}`,
      name: cleanName,
      nickname,
      studentId,
      school,
      grade,
      avatarId,
      avatarEmoji,
      themeColor: 'indigo',
      bio,
      motto: 'เขียนโค้ดวันละนิด เก่งขึ้นทุกวัน',
      codingLevel: pointsNum > 110 ? 'Advanced' : pointsNum > 90 ? 'Intermediate' : 'Beginner',
      techInterests: ['Scratch Game', 'Micro:bit IoT', 'Algorithm & Logic'],
      selectedTitle,
      contactEmail,
      joinedDate: (r[dateCol] || '2026-10-22').split(' ')[0],
      streakDays: Math.max(1, Math.floor(pointsNum / 40)),
      unlockedRewardIds: ['title_junior'],
      points: pointsNum,
      completedModulesCount,
      role: 'student',
      enrolledClassroomCode: 'COD-2026',
    });
  }

  return students;
}

/**
 * Ensure header row exists on a sheet tab
 */
async function ensureSheetHeaders(
  spreadsheetId: string,
  sheetTitle: string,
  headers: string[],
  token: string
): Promise<void> {
  const lastCol = headers.length <= 10 ? 'J' : 'M';
  const headerRange = `${sheetTitle}!A1:${lastCol}1`;
  const checkRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(headerRange)}`,
    {
      headers: { Authorization: `Bearer ${token}` },
    }
  );

  if (!checkRes.ok) {
    const errData = await checkRes.json().catch(() => ({}));
    const rawMsg = errData.error?.message || '';
    const err: any = new Error(formatSheetsWriteError(checkRes.status, rawMsg, spreadsheetId));
    err.status = checkRes.status;
    err.rawMessage = rawMsg;
    throw err;
  }

  const data = await checkRes.json().catch(() => ({}));
  const hasHeaders = Array.isArray(data.values) && data.values.length > 0 && data.values[0].length >= 3;

  if (!hasHeaders) {
    const putHeaderRes = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(headerRange)}?valueInputOption=USER_ENTERED`,
      {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          range: headerRange,
          majorDimension: 'ROWS',
          values: [headers],
        }),
      }
    );
    if (!putHeaderRes.ok) {
      const errData = await putHeaderRes.json().catch(() => ({}));
      const rawMsg = errData.error?.message || '';
      const err: any = new Error(formatSheetsWriteError(putHeaderRes.status, rawMsg, spreadsheetId));
      err.status = putHeaderRes.status;
      err.rawMessage = rawMsg;
      throw err;
    }
  }
}

export interface SaveProfileSheetOptions {
  interactiveAuth?: boolean;
}

export interface SaveProfileSheetResult {
  success: boolean;
  updatedRange?: string;
  sheetTitle: string;
  overwritten?: boolean;
  directSheetWrite?: boolean;
  requiresAuth?: boolean;
  message?: string;
}

/**
 * Save / Append single student profile to Google Sheet TAB "Students"
 */
export const saveProfileToGoogleSheet = async (
  spreadsheetId: string = TARGET_SPREADSHEET_ID,
  profile: UserProfile,
  points: number,
  completedCount: number,
  badges: any[] = [],
  userEmail: string = '',
  options?: SaveProfileSheetOptions
): Promise<SaveProfileSheetResult> => {
  const safePoints = Math.max(0, Math.round(Number(points) || 0));
  const safeCompletedCount = Math.max(0, Math.min(4, Math.round(Number(completedCount) || 0)));
  const interactiveAuth = Boolean(options?.interactiveAuth);

  // Acquire interactive OAuth token BEFORE any async fetch so the user-click gesture is preserved for signInWithPopup
  let token: string | null = getCachedSheetsTokenSync();
  let interactiveAuthPopupMessage: string | null = null;
  if (!token && interactiveAuth) {
    try {
      token = await ensureSheetsWriteTokenInteractive();
    } catch (authErr: any) {
      if (
        authErr?.code === 'auth/popup-blocked' ||
        authErr?.code === 'auth/popup-closed-by-user'
      ) {
        interactiveAuthPopupMessage = authErr.message;
      } else {
        throw authErr;
      }
    }
  }

  // 1. ส่งข้อมูลไปจัดเก็บที่ Express/Worker Server API เสมอ (พร้อม Relay เขียนลง Google Sheet หากเซิร์ฟเวอร์มี Bridge Token ที่ยังใช้งานได้)
  let relayedByServer = false;
  let relayedUpdatedRange = '';
  try {
    const authHeaders = await getFirebaseAuthHeaders();
    const sRes = await fetch('/api/students/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders },
      body: JSON.stringify({
        id: profile.id,
        name: profile.name,
        nickname: profile.nickname,
        studentId: profile.studentId,
        grade: profile.grade,
        school: profile.school,
        avatarId: profile.avatarId,
        avatarEmoji: profile.avatarEmoji,
        points: safePoints,
        completedModulesCount: safeCompletedCount,
        email: userEmail || profile.contactEmail || '',
        bio: profile.bio,
      }),
    });
    if (sRes.ok) {
      const sJson = await sRes.json().catch(() => ({}));
      relayedByServer = Boolean(sJson.directSheetWrite);
      if (typeof sJson.updatedRange === 'string') {
        relayedUpdatedRange = sJson.updatedRange;
      }
    }
  } catch {}

  // 2. จัดเก็บลง LocalStorage แคชของผู้ใช้
  try {
    const cachedStudents = JSON.parse(localStorage.getItem('coderkids_registered_students') || '[]');
    const idx = cachedStudents.findIndex((s: any) => s.studentId === profile.studentId || s.name === profile.name);
    if (idx >= 0) {
      cachedStudents[idx] = {
        ...cachedStudents[idx],
        ...profile,
        points: safePoints,
        completedModulesCount: safeCompletedCount,
      };
    } else {
      cachedStudents.push({
        ...profile,
        points: safePoints,
        completedModulesCount: safeCompletedCount,
      });
    }
    localStorage.setItem('coderkids_registered_students', JSON.stringify(cachedStudents));
  } catch {}

  // 3. ส่งผ่าน Google Apps Script Web App Bridge แบบ best-effort (ไม่ถือว่ายืนยันการเขียนจริงเพราะ no-cors)
  await postToGasWebApp({
    action: 'saveProfile',
    spreadsheetId,
    profile,
    points: safePoints,
    completedCount: safeCompletedCount,
    badges,
    userEmail: userEmail || profile.contactEmail || '',
  });

  // 4. ตรวจสอบสิทธิ์ OAuth สำหรับเขียน Google Sheets จริง (เฉพาะ Token ที่มี scope spreadsheets)
  if (!token) {
    token = await getAccessToken();
  }

  if (!token) {
    if (relayedByServer) {
      resetSheetReadCooldown();
      return {
        success: true,
        updatedRange: relayedUpdatedRange || `${STUDENTS_SHEET_TITLE}!A:M`,
        sheetTitle: STUDENTS_SHEET_TITLE,
        overwritten: false,
        directSheetWrite: true,
        requiresAuth: false,
        message: 'บันทึกข้อมูลผู้เรียนลงแท็บ Students ใน Google Sheet เรียบร้อยแล้ว',
      };
    }
    return {
      success: false,
      sheetTitle: STUDENTS_SHEET_TITLE,
      overwritten: false,
      directSheetWrite: false,
      requiresAuth: true,
      message:
        interactiveAuthPopupMessage ||
        'ยังไม่ได้เชื่อมต่อสิทธิ์เขียน Google Sheets (สำรองข้อมูลในระบบแล้ว แต่ยังไม่ได้เขียนลง Google Sheet จริง — กรุณากดอนุญาตสิทธิ์ Google Sheets แล้วบันทึกอีกครั้ง)',
    };
  }

  const sheetTitle = STUDENTS_SHEET_TITLE;

  const userLevel = Math.max(1, Math.floor(safePoints / 75) + 1);
  const unlockedBadgesText = Array.isArray(badges)
    ? badges
        .filter((b) => (typeof b === 'object' && b !== null ? ('unlocked' in b ? b.unlocked : true) : Boolean(b)))
        .map((b) => (typeof b === 'object' && b !== null ? (b.title ? b.title.split('(')[0].trim() : b.name || '') : String(b)))
        .filter(Boolean)
        .join(', ') || 'ยังไม่มีเหรียญตรา'
    : 'ยังไม่มีเหรียญตรา';

  const nowThai = new Date().toLocaleString('th-TH', {
    timeZone: 'Asia/Bangkok',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  const displayName = formatStudentDisplayName(profile.name, profile.nickname);
  const displayBio =
    (profile.bio || '') +
    (profile.motto ? ` | คติ: ${profile.motto}` : '');

  // Columns: [เลขประจำตัว, วันที่อัปเดต, ชื่อ-นามสกุล, ระดับชั้น/ห้อง, โรงเรียน, อวตาร, ฉายาที่เลือก, คำแนะนำตัว (Bio), แต้มสะสม, เลเวล, ภารกิจที่สำเร็จ (จาก 4), เหรียญตราที่ปลดล็อก, อีเมลผู้ใช้งาน]
  const rowValues = [
    profile.studentId || '',
    nowThai,
    displayName,
    profile.grade || 'ป.4/1',
    profile.school || 'โรงเรียนอนุบาลนราธิวาส',
    `${profile.avatarEmoji || '🐱'} (${profile.avatarId || 'avatar_cat'})`,
    profile.selectedTitle || 'นักประดิษฐ์รุ่นเยาว์ (Junior Innovator)',
    displayBio,
    safePoints,
    `LV.${userLevel}`,
    `${safeCompletedCount}/4`,
    unlockedBadgesText,
    userEmail || profile.contactEmail || 'นักเรียน Coder Kids',
  ];

  const writeWithToken = async (activeToken: string): Promise<SaveProfileSheetResult> => {
    // 4.1 Ensure headers exist in Students tab
    await ensureSheetHeaders(spreadsheetId, sheetTitle, STUDENTS_HEADERS, activeToken);

    // 4.2 Check if profile already exists in Students tab to overwrite (บันทึกทับข้อมูลเดิม)
    let existingRowIndex = -1;
    const checkRes = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(sheetTitle)}!A:M`,
      {
        headers: { Authorization: `Bearer ${activeToken}` },
      }
    );

    if (!checkRes.ok) {
      const errData = await checkRes.json().catch(() => ({}));
      const rawMsg = errData.error?.message || '';
      const err: any = new Error(formatSheetsWriteError(checkRes.status, rawMsg, spreadsheetId));
      err.status = checkRes.status;
      err.rawMessage = rawMsg;
      throw err;
    }

    const data = await checkRes.json().catch(() => ({}));
    const existingRows: string[][] = Array.isArray(data.values) ? data.values : [];
    const cleanTargetId = (profile.studentId || '').trim().toLowerCase();
    const cleanTargetName = profile.name.trim().toLowerCase();
    const cleanTargetEmail = (userEmail || profile.contactEmail || '').trim().toLowerCase();

    for (let i = 1; i < existingRows.length; i++) {
      const row = existingRows[i];
      const rowId = (row[0] || '').trim().toLowerCase();
      const rowName = (row[2] || '').trim().toLowerCase();
      const rowEmail = (row[12] || '').trim().toLowerCase();

      const matchId = cleanTargetId && rowId && (rowId === cleanTargetId || rowId.includes(cleanTargetId));
      const matchName =
        cleanTargetName &&
        rowName &&
        (rowName.includes(cleanTargetName) ||
          cleanTargetName.includes(rowName.replace(/\([^)]+\)/, '').trim()));
      const matchEmail = cleanTargetEmail && rowEmail && rowEmail === cleanTargetEmail;

      if (matchId || (matchName && (cleanTargetId === '' || rowId === '')) || matchEmail) {
        existingRowIndex = i;
        break;
      }
    }

    let isOverwritten = false;
    let updatedRange = '';

    if (existingRowIndex > 0) {
      // 4A. Overwrite existing row at rowNumber (1-based sheet row)
      const rowNumber = existingRowIndex + 1;
      const putRes = await fetch(
        `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(sheetTitle)}!A${rowNumber}:M${rowNumber}?valueInputOption=USER_ENTERED`,
        {
          method: 'PUT',
          headers: {
            Authorization: `Bearer ${activeToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            range: `${sheetTitle}!A${rowNumber}:M${rowNumber}`,
            majorDimension: 'ROWS',
            values: [rowValues],
          }),
        }
      );

      if (!putRes.ok) {
        const errData = await putRes.json().catch(() => ({}));
        const rawMsg = errData.error?.message || '';
        const err: any = new Error(formatSheetsWriteError(putRes.status, rawMsg, spreadsheetId));
        err.status = putRes.status;
        err.rawMessage = rawMsg;
        throw err;
      }

      const result = await putRes.json().catch(() => ({}));
      if (typeof result.updatedCells === 'number' && result.updatedCells <= 0) {
        throw new Error('Google Sheets API ไม่ได้อัปเดตเซลล์ข้อมูล กรุณาตรวจสอบแท็บ Students');
      }
      updatedRange = result.updatedRange || `${sheetTitle}!A${rowNumber}:M${rowNumber}`;
      isOverwritten = true;
    } else {
      // 4B. Append new row directly below header table
      const appendRes = await fetch(
        `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(sheetTitle)}!A1:M1:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${activeToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            range: `${sheetTitle}!A1:M1`,
            majorDimension: 'ROWS',
            values: [rowValues],
          }),
        }
      );

      if (!appendRes.ok) {
        const errData = await appendRes.json().catch(() => ({}));
        const rawMsg = errData.error?.message || '';
        const err: any = new Error(formatSheetsWriteError(appendRes.status, rawMsg, spreadsheetId));
        err.status = appendRes.status;
        err.rawMessage = rawMsg;
        throw err;
      }

      const result = await appendRes.json().catch(() => ({}));
      const updates = result.updates || {};
      if (typeof updates.updatedCells === 'number' && updates.updatedCells <= 0) {
        throw new Error('Google Sheets API ไม่ได้เพิ่มแถวข้อมูลใหม่ กรุณาตรวจสอบแท็บ Students');
      }
      updatedRange = updates.updatedRange || `${sheetTitle}!A:M`;
    }

    resetSheetReadCooldown();
    return {
      success: true,
      updatedRange,
      sheetTitle,
      overwritten: isOverwritten,
      directSheetWrite: true,
      requiresAuth: false,
      message: isOverwritten
        ? `อัปเดตข้อมูลผู้เรียนเดิมในแท็บ Students บน Google Sheet เรียบร้อยแล้ว (${updatedRange})`
        : `บันทึกข้อมูลผู้เรียนใหม่ลงในแท็บ Students บน Google Sheet เรียบร้อยแล้ว (${updatedRange})`,
    };
  };

  try {
    return await writeWithToken(token);
  } catch (err: any) {
    const status = Number(err?.status) || 0;
    const rawMsg = String(err?.rawMessage || err?.message || '');
    if (isSheetsAuthOrScopeError(status, rawMsg)) {
      clearSheetsWriteToken();
      if (interactiveAuth) {
        const freshToken = await ensureSheetsWriteTokenInteractive();
        return await writeWithToken(freshToken);
      }
    }
    throw err;
  }
};

/**
 * Create/Return Admin UserProfile based on verified Teacher email and record
 */
export const getAdminProfileData = (
  email: string,
  teacherName?: string,
  nickname: string = 'ครูนุสรณ์'
): UserProfile => {
  const isNusorn = email.toLowerCase().includes('nusorn') || (teacherName && teacherName.includes('นุสรณ์'));
  const finalName = teacherName || (isNusorn ? 'นุสรณ์ อ่อนทอง' : 'คุณครูผู้ดูแลระบบ');
  const finalNickname = isNusorn ? 'ครูนุสรณ์' : (nickname || 'แอดมิน');

  return {
    id: `admin_${email.replace(/[^a-zA-Z0-9]/g, '_') || 'master'}`,
    name: finalName,
    nickname: finalNickname,
    studentId: 'ADMIN-2569-01',
    school: 'โรงเรียนอนุบาลนราธิวาส',
    grade: 'กลุ่มสาระการเรียนรู้วิทยาศาสตร์และเทคโนโลยี',
    role: 'admin',
    bio: 'ผู้ดูแลระบบและคุณครูผู้สอนวิชาวิทยาการคำนวณ Coder Kids',
    motto: 'ส่งเสริมการคิดเชิงคำนวณ ความปลอดภัยดิจิทัล และนวัตกรรมโค้ดดิ้ง',
    avatarId: 'avatar_shield',
    avatarEmoji: '👨‍🏫',
    themeColor: 'indigo',
    codingLevel: 'Advanced',
    techInterests: ['Scratch & Micro:bit', 'Cyber Security & PDPA', 'Google Workspace for Education', 'AI in Education'],
    selectedTitle: 'ผู้ดูแลระบบ & คุณครูผู้สอน (System Admin)',
    joinedDate: '1 พ.ค. 2567',
    streakDays: 30,
    unlockedRewardIds: ['title_junior', 'title_master', 'theme_cyber'],
    contactEmail: email,
  };
};

export interface CloudStudentTelemetryLike {
  uid: string;
  studentId?: string;
  displayName: string;
  nickname?: string;
  avatarEmoji?: string;
  grade?: string;
  school?: string;
  classroomCode?: string;
  email?: string;
  points: number;
  completedModulesCount?: number;
  streakDays?: number;
  moduleProgress?: {
    safety?: boolean;
    thinking?: boolean;
    codingLab?: boolean;
    showcase?: boolean;
  };
  unlockedBadgesCount?: number;
  updatedAtLabel?: string;
}

/**
 * Pure helper that merges local/server student profiles with live Cloud Firestore student telemetry
 * for writing authentic points & module progress into the Google Sheet "Students" tab.
 */
export function mergeProfilesWithCloudTelemetryForSheet(
  localProfiles: readonly UserProfile[],
  cloudStudents: readonly CloudStudentTelemetryLike[]
): Array<{ profile: UserProfile; badgesSummary: string[] }> {
  const DEMO_IDS = new Set(['prof_1', 'prof_2', 'prof_3', 'guest_learner']);
  const mergedList: Array<{ profile: UserProfile; badgesSummary: string[] }> = [];

  const cleanNameKey = (name?: string) =>
    (name || '').replace(/\([^)]+\)/g, '').trim().toLowerCase();

  const findIndexByIdentity = (email?: string, studentId?: string, name?: string): number => {
    const e = (email || '').trim().toLowerCase();
    const sid = (studentId || '').trim().toLowerCase();
    const n = cleanNameKey(name);
    return mergedList.findIndex(({ profile: p }) => {
      if (e && p.contactEmail && p.contactEmail.trim().toLowerCase() === e) return true;
      if (sid && p.studentId && p.studentId.trim().toLowerCase() === sid) return true;
      if (n && cleanNameKey(p.name) === n) return true;
      return false;
    });
  };

  for (const p of localProfiles) {
    if (!p || !p.name || p.role === 'admin') continue;
    const idx = findIndexByIdentity(p.contactEmail, p.studentId, p.name);
    const normalized: UserProfile = {
      ...p,
      points: Math.max(0, Math.round(Number(p.points) || 0)),
      completedModulesCount: Math.max(
        0,
        Math.min(4, Math.round(Number(p.completedModulesCount) || 0))
      ),
    };
    if (idx >= 0) {
      const prev = mergedList[idx].profile;
      mergedList[idx] = {
        profile: {
          ...prev,
          ...normalized,
          studentId: normalized.studentId || prev.studentId,
          contactEmail: normalized.contactEmail || prev.contactEmail,
          points: Math.max(prev.points || 0, normalized.points || 0),
          completedModulesCount: Math.max(
            prev.completedModulesCount || 0,
            normalized.completedModulesCount || 0
          ),
        },
        badgesSummary: mergedList[idx].badgesSummary,
      };
    } else {
      mergedList.push({ profile: normalized, badgesSummary: [] });
    }
  }

  for (const stu of cloudStudents) {
    if (!stu || !stu.displayName) continue;
    const realCompleted = stu.moduleProgress
      ? [
          stu.moduleProgress.safety,
          stu.moduleProgress.thinking,
          stu.moduleProgress.codingLab,
          stu.moduleProgress.showcase,
        ].filter(Boolean).length
      : Math.max(0, Math.min(4, Math.round(Number(stu.completedModulesCount) || 0)));
    const realPoints = Math.max(0, Math.round(Number(stu.points) || 0));
    const badgeSummary =
      typeof stu.unlockedBadgesCount === 'number' && stu.unlockedBadgesCount > 0
        ? [`ปลดล็อก ${stu.unlockedBadgesCount} เหรียญตรา`]
        : [];

    const idx = findIndexByIdentity(stu.email, stu.studentId, stu.displayName);
    if (idx >= 0) {
      const prev = mergedList[idx].profile;
      mergedList[idx] = {
        profile: {
          ...prev,
          name: stu.displayName || prev.name,
          nickname: stu.nickname || prev.nickname,
          studentId: stu.studentId || prev.studentId,
          grade: stu.grade || prev.grade,
          school: stu.school || prev.school,
          avatarEmoji: stu.avatarEmoji || prev.avatarEmoji,
          contactEmail: stu.email || prev.contactEmail,
          streakDays: Math.max(prev.streakDays || 1, stu.streakDays || 1),
          points: Math.max(prev.points || 0, realPoints),
          completedModulesCount: Math.max(prev.completedModulesCount || 0, realCompleted),
        },
        badgesSummary:
          badgeSummary.length > 0 ? badgeSummary : mergedList[idx].badgesSummary,
      };
    } else {
      mergedList.push({
        profile: {
          id: `fs_stu_${stu.uid}`,
          name: stu.displayName,
          nickname: stu.nickname || '',
          studentId: stu.studentId || '',
          school: stu.school || 'โรงเรียนอนุบาลนราธิวาส',
          grade: stu.grade || 'ประถมศึกษาปีที่ 4/1',
          avatarId: 'avatar_cat',
          avatarEmoji: stu.avatarEmoji || '🐱',
          themeColor: 'indigo',
          bio: 'ผู้เรียนโครงการ Coder Kids (ซิงก์จาก Cloud Firestore)',
          motto: '',
          codingLevel: realPoints >= 200 ? 'Advanced' : realPoints >= 100 ? 'Intermediate' : 'Beginner',
          techInterests: ['Scratch Game', 'Micro:bit IoT', 'Algorithm & Logic'],
          selectedTitle: 'นักประดิษฐ์รุ่นเยาว์ (Junior Innovator)',
          contactEmail: stu.email || '',
          joinedDate: new Date().toISOString().split('T')[0],
          streakDays: Math.max(1, stu.streakDays || 1),
          unlockedRewardIds: [],
          points: realPoints,
          completedModulesCount: realCompleted,
          role: 'student',
          enrolledClassroomCode: stu.classroomCode || 'COD-2026',
        },
        badgesSummary: badgeSummary,
      });
    }
  }

  const realOnly = mergedList.filter(({ profile }) => !DEMO_IDS.has(String(profile.id)));
  return realOnly.length > 0 ? realOnly : mergedList;
}

/**
 * Batch save / sync all real student profiles (including live Cloud Firestore students)
 * to Google Sheet TAB "Students"
 */
export const saveMultipleProfilesToGoogleSheet = async (
  spreadsheetId: string = TARGET_SPREADSHEET_ID,
  profiles: UserProfile[],
  userEmail: string = '',
  options?: SaveProfileSheetOptions
): Promise<{ success: boolean; count: number; sheetTitle: string; directSheetWrite: boolean }> => {
  let token: string | null = getCachedSheetsTokenSync();
  if (!token && options?.interactiveAuth) {
    token = await ensureSheetsWriteTokenInteractive();
  }
  if (!token) {
    throw new Error('ยังไม่ได้เชื่อมต่อสิทธิ์เขียน Google Sheets กรุณากดอนุญาตสิทธิ์ Google Sheets ก่อนบันทึกหมู่');
  }

  const candidateProfiles: UserProfile[] = [];

  // 1. Add passed profiles first (contains live active points/completedModulesCount from App.tsx)
  profiles.forEach((p) => {
    if (p && p.name && p.role !== 'admin') {
      candidateProfiles.push(p);
    }
  });

  // 2. Add cached registered students from localStorage
  try {
    const cachedStudents = JSON.parse(localStorage.getItem('coderkids_registered_students') || '[]');
    if (Array.isArray(cachedStudents)) {
      cachedStudents.forEach((s: any) => {
        if (s && s.name && s.role !== 'admin') {
          candidateProfiles.push({
            ...s,
            contactEmail: s.contactEmail || s.email || '',
            points: Number(s.points) || 0,
            completedModulesCount: Number(s.completedModulesCount) || 0,
          });
        }
      });
    }
  } catch {}

  // 3. Add students from backend API (/api/students/list)
  try {
    const authHeaders = await getFirebaseAuthHeaders();
    const sRes = await fetch('/api/students/list', { headers: authHeaders });
    if (sRes.ok) {
      const sData = await sRes.json();
      if (Array.isArray(sData.students)) {
        sData.students.forEach((s: any, idx: number) => {
          if (!s || !s.name || s.role === 'admin') return;
          candidateProfiles.push({
            id: s.id || `stu_server_${idx}`,
            name: s.name,
            nickname: s.nickname || '',
            studentId: s.studentId || '',
            school: s.school || 'โรงเรียนอนุบาลนราธิวาส',
            grade: s.grade || 'ประถมศึกษาปีที่ 4/1',
            avatarId: s.avatarId || 'avatar_cat',
            avatarEmoji: s.avatarEmoji || '🐱',
            themeColor: 'indigo',
            bio: s.bio || 'ผู้เรียนโครงการ Coder Kids',
            motto: '',
            codingLevel: 'Beginner',
            techInterests: ['Scratch Game', 'Micro:bit IoT', 'Algorithm & Logic'],
            selectedTitle: 'นักประดิษฐ์รุ่นเยาว์ (Junior Innovator)',
            contactEmail: s.email || '',
            joinedDate: (s.registeredAt || new Date().toISOString()).split(' ')[0],
            streakDays: 1,
            unlockedRewardIds: [],
            points: Number(s.points) || 0,
            completedModulesCount: Number(s.completedModulesCount) || 0,
            role: 'student',
          });
        });
      }
    }
  } catch {}

  // 4. Fetch ALL real students' authentic telemetry directly from Cloud Firestore
  let cloudStudents: CloudStudentTelemetryLike[] = [];
  try {
    const firestoreMod = await import('./firestoreService.ts');
    if (firestoreMod.isCloudFirestoreReadyForUser()) {
      cloudStudents = await firestoreMod.listAllStudentsTelemetryFromFirestore(150);
    }
  } catch (fsErr) {
    console.warn('Firestore telemetry fetch during Sheets sync warning:', fsErr);
  }

  let mergedEntries = mergeProfilesWithCloudTelemetryForSheet(candidateProfiles, cloudStudents);

  // Fallback: if still empty (e.g. only admin profile exists), include passed non-empty profiles
  if (mergedEntries.length === 0 && profiles.length > 0) {
    mergedEntries = profiles
      .filter((p) => Boolean(p && p.name))
      .map((profile) => ({ profile, badgesSummary: [] }));
  }

  // Upsert each student profile into the Students tab using their REAL points & completedModulesCount
  let savedCount = 0;
  let lastError: any = null;
  for (const { profile: p, badgesSummary } of mergedEntries) {
    try {
      const realPts = Math.max(0, Math.round(Number(p.points) || 0));
      const realCompleted = Math.max(0, Math.min(4, Math.round(Number(p.completedModulesCount) || 0)));
      const saveRes = await saveProfileToGoogleSheet(
        spreadsheetId,
        p,
        realPts,
        realCompleted,
        badgesSummary,
        p.contactEmail || '',
        { interactiveAuth: false }
      );
      if (saveRes.directSheetWrite) {
        savedCount++;
      } else if (!lastError) {
        lastError = new Error(saveRes.message || 'ไม่สามารถเขียนข้อมูลลงแท็บ Students ได้');
      }
    } catch (err: any) {
      lastError = err;
    }
  }

  if (savedCount === 0) {
    throw lastError || new Error('ไม่พบข้อมูลที่บันทึกลงแท็บ Students สำเร็จ กรุณาตรวจสอบสิทธิ์ Google Sheets');
  }

  return {
    success: true,
    count: savedCount,
    sheetTitle: STUDENTS_SHEET_TITLE,
    directSheetWrite: true,
  };
};

const SHEET_READ_COOLDOWN_MS = 45_000;
const sheetReadCooldownMap = new Map<string, number>();

export const resetSheetReadCooldown = () => {
  sheetReadCooldownMap.clear();
};

const fetchWithTimeout = async (
  input: RequestInfo | URL,
  init: RequestInit = {},
  timeoutMs: number = 8000
): Promise<Response> => {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timeoutId);
  }
};

/**
 * Resilient Google Sheet tab reader:
 * 1) Uses client-side Google OAuth Bearer token via Google Sheets API v4 when signed in with Sheets scope.
 * 2) Falls back to same-origin /api/sheets/read proxy (avoiding cross-origin CORS redirect `TypeError: Failed to fetch` on docs.google.com/gviz).
 * 3) Applies a short cooldown when a tab is private/unreachable so background polling never spams errors.
 */
async function fetchSheetRowsResilient(
  spreadsheetId: string,
  sheetTitle: string,
  range: string = 'A1:M50',
  options?: { forceRefresh?: boolean }
): Promise<{ rows: string[][]; available: boolean }> {
  const cacheKey = `${spreadsheetId}::${sheetTitle}`;
  const forceRefresh = Boolean(options?.forceRefresh);

  // 1. Try authenticated Google Sheets API v4 directly with client OAuth token
  try {
    const token = await getAccessToken();
    if (token) {
      const res = await fetchWithTimeout(
        `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(sheetTitle)}!${range}`,
        {
          headers: { Authorization: `Bearer ${token}` },
        },
        8000
      );
      if (res.ok) {
        const data = await res.json().catch(() => ({}));
        sheetReadCooldownMap.delete(cacheKey);
        return {
          rows: Array.isArray(data.values) ? data.values : [],
          available: true,
        };
      }
    }
  } catch {
    // Gracefully fall through to same-origin proxy
  }

  // Respect short cooldown after auth_required / unreachable response to prevent polling spam
  if (!forceRefresh) {
    const cooldownUntil = sheetReadCooldownMap.get(cacheKey) || 0;
    if (Date.now() < cooldownUntil) {
      return { rows: [], available: false };
    }
  }

  // 2. Same-origin server proxy (/api/sheets/read) — never triggers browser CORS Failed to fetch
  try {
    const authHeaders = await getFirebaseAuthHeaders();
    const proxyUrl = `/api/sheets/read?spreadsheetId=${encodeURIComponent(spreadsheetId)}&sheet=${encodeURIComponent(sheetTitle)}&range=${encodeURIComponent(range)}`;
    const proxyRes = await fetchWithTimeout(proxyUrl, { headers: authHeaders }, 8000);
    if (proxyRes.ok) {
      const contentType = (proxyRes.headers.get('content-type') || '').toLowerCase();
      if (contentType.includes('application/json')) {
        const data = await proxyRes.json().catch(() => null);
        if (data && data.ok) {
          sheetReadCooldownMap.delete(cacheKey);
          if (Array.isArray(data.rows) && data.rows.length > 0) {
            return { rows: data.rows, available: true };
          }
          if (typeof data.csvText === 'string' && data.csvText.trim()) {
            return { rows: parseCSV(data.csvText), available: true };
          }
          return { rows: [], available: true };
        }
      }
    }
  } catch {
    // Ignore transient network errors and enter cooldown
  }

  sheetReadCooldownMap.set(cacheKey, Date.now() + SHEET_READ_COOLDOWN_MS);
  return { rows: [], available: false };
}

/**
 * Read raw records from Google Sheet tab (Defaults to Students tab)
 */
export const readProfilesFromGoogleSheet = async (
  spreadsheetId: string = TARGET_SPREADSHEET_ID,
  sheetTitle: string = STUDENTS_SHEET_TITLE,
  options?: { forceRefresh?: boolean }
): Promise<{ rows: string[][]; sheetTitle: string }> => {
  const result = await fetchSheetRowsResilient(spreadsheetId, sheetTitle, 'A1:M50', options);
  return {
    rows: result.rows,
    sheetTitle,
  };
};

/**
 * Record student sign-in / login entry into Google Sheet TAB "Logs"
 * Header columns in Logs:
 * ["วันเวลาที่เข้าเรียน","ชื่อนักเรียน","ระดับชั้น","โรงเรียน","อวตาร","การดำเนินการ","หมายเหตุ","สถานะ Streak","บทเรียนที่กำลังศึกษา","อีเมล"]
 */
export const recordStudentLoginToGoogleSheet = async (
  spreadsheetId: string = TARGET_SPREADSHEET_ID,
  profile: UserProfile,
  userEmail: string = '',
  action: string = 'ลงชื่อเข้าใช้งานห้องเรียน Coder Kids',
  activeModule: string = 'dashboard'
): Promise<{ success: boolean; sheetTitle: string; directSheetWrite?: boolean; message?: string }> => {
  const token = await getAccessToken();
  const sheetTitle = LOGS_SHEET_TITLE;

  const nowThai = new Date().toLocaleString('sv-SE', {
    timeZone: 'Asia/Bangkok',
  }).replace('T', ' ');

  const displayName = formatStudentDisplayName(profile.name, profile.nickname);
  const emailValue = userEmail || profile.contactEmail || auth.currentUser?.email || 'นักเรียน Coder Kids';

  const rowValues = [
    nowThai,
    displayName,
    profile.grade || 'ป.4/1',
    profile.school || 'โรงเรียนอนุบาลนราธิวาส',
    profile.avatarEmoji || '🐱',
    action,
    'เข้าเรียนผ่านระบบคลาวด์ Coder Kids Web App',
    `Streak ${profile.streakDays || 1} วัน`,
    activeModule,
    emailValue,
  ];

  // 1. บันทึกลง LocalStorage เสมอ เพื่อให้หน้าแสดง Logs ทำงานได้ทันที
  try {
    const stored = JSON.parse(localStorage.getItem('coderkids_classroom_logs') || '[]');
    stored.unshift({
      timestamp: nowThai,
      studentName: displayName,
      grade: profile.grade || 'ป.4/1',
      school: profile.school || 'โรงเรียนอนุบาลนราธิวาส',
      avatar: profile.avatarEmoji || '🐱',
      action,
      note: 'เข้าเรียนผ่านระบบคลาวด์ Coder Kids Web App',
      streak: `Streak ${profile.streakDays || 1} วัน`,
      activeModule,
      email: emailValue,
    });
    localStorage.setItem('coderkids_classroom_logs', JSON.stringify(stored.slice(0, 100)));
  } catch (err) {
    console.warn('Local log cache error:', err);
  }

  // 2. ส่งไปบันทึกที่ Express/Worker Server API (/api/logs/record) พร้อม Relay เขียนลง Google Sheet หากครูเชื่อมต่อไว้แล้ว
  let relayedLogByServer = false;
  try {
    const authHeaders = await getFirebaseAuthHeaders();
    const lRes = await fetch('/api/logs/record', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders },
      body: JSON.stringify({
        timestamp: nowThai,
        studentName: displayName,
        grade: profile.grade || 'ป.4/1',
        school: profile.school || 'โรงเรียนอนุบาลนราธิวาส',
        avatar: profile.avatarEmoji || '🐱',
        action,
        note: 'เข้าเรียนผ่านระบบคลาวด์ Coder Kids Web App',
        streak: `Streak ${profile.streakDays || 1} วัน`,
        activeModule,
        email: emailValue,
      }),
    });
    if (lRes.ok) {
      const lJson = await lRes.json().catch(() => ({}));
      relayedLogByServer = Boolean(lJson.directSheetWrite);
    }
  } catch {}

  // 2.5 ส่งผ่าน Google Apps Script Web App Bridge แบบ best-effort
  await postToGasWebApp({
    action: 'recordLogin',
    spreadsheetId,
    profile,
    userEmail: emailValue,
    logAction: action,
    activeModule,
  });

  // 3. หากมี Access Token ที่มีสิทธิ์เขียน Google Sheets บันทึกลงแท็บ Logs โดยตรง
  if (token) {
    try {
      await ensureSheetHeaders(spreadsheetId, sheetTitle, LOGS_HEADERS, token);

      const appendRes = await fetch(
        `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(sheetTitle)}!A1:J1:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            range: `${sheetTitle}!A1:J1`,
            majorDimension: 'ROWS',
            values: [rowValues],
          }),
        }
      );
      if (appendRes.ok) {
        resetSheetReadCooldown();
        return {
          success: true,
          sheetTitle,
          directSheetWrite: true,
          message: 'บันทึกประวัติการเข้าเรียนลงแท็บ Logs ใน Google Sheet เรียบร้อยแล้ว',
        };
      } else {
        const errJson = await appendRes.json().catch(() => ({}));
        const rawMsg = errJson.error?.message || '';
        if (isSheetsAuthOrScopeError(appendRes.status, rawMsg)) {
          clearSheetsWriteToken();
        }
        console.warn('Sheets API append log warning:', errJson);
        return {
          success: relayedLogByServer,
          sheetTitle,
          directSheetWrite: relayedLogByServer,
          message: relayedLogByServer
            ? 'บันทึกประวัติการเข้าเรียนลงแท็บ Logs ใน Google Sheet เรียบร้อยแล้ว'
            : formatSheetsWriteError(appendRes.status, rawMsg, spreadsheetId),
        };
      }
    } catch (e: any) {
      console.warn('Direct Google Sheet API log write warning:', e);
      return {
        success: relayedLogByServer,
        sheetTitle,
        directSheetWrite: relayedLogByServer,
        message: e.message || 'บันทึกแคชในระบบแล้ว (ยังไม่ได้เขียนลง Google Sheet)',
      };
    }
  }

  return {
    success: relayedLogByServer,
    sheetTitle,
    directSheetWrite: relayedLogByServer,
    message: relayedLogByServer
      ? 'บันทึกประวัติการเข้าเรียนลงแท็บ Logs ใน Google Sheet เรียบร้อยแล้ว'
      : 'บันทึกประวัติการเข้าเรียนในระบบแล้ว (เชื่อมต่อสิทธิ์เขียน Google Sheets เพื่อซิงก์ลงแท็บ Logs)',
  };
};

/**
 * Batch sync all cached classroom logs to Google Sheet TAB "Logs"
 */
export const batchSyncLogsToGoogleSheet = async (
  spreadsheetId: string = TARGET_SPREADSHEET_ID,
  options?: SaveProfileSheetOptions
): Promise<{ success: boolean; count: number; directSheetWrite: boolean; message: string }> => {
  let token: string | null = getCachedSheetsTokenSync();
  if (!token && options?.interactiveAuth) {
    token = await ensureSheetsWriteTokenInteractive();
  }
  if (!token) {
    throw new Error('กรุณาเชื่อมต่อสิทธิ์เขียน Google Sheets ก่อนซิงก์ประวัติเข้าเรียนลงแท็บ Logs');
  }

  // 1. Get logs from localStorage
  let localLogs: any[] = [];
  try {
    localLogs = JSON.parse(localStorage.getItem('coderkids_classroom_logs') || '[]');
  } catch {}

  // 2. Fetch logs from Express/Worker server API if available
  try {
    const authHeaders = await getFirebaseAuthHeaders();
    const sRes = await fetch('/api/logs/list', { headers: authHeaders });
    if (sRes.ok) {
      const sData = await sRes.json();
      if (Array.isArray(sData.logs) && sData.logs.length > 0) {
        const seen = new Set(localLogs.map((l: any) => `${l.timestamp}_${l.studentName}`));
        for (const sLog of sData.logs) {
          const key = `${sLog.timestamp}_${sLog.studentName}`;
          if (!seen.has(key)) {
            seen.add(key);
            localLogs.push(sLog);
          }
        }
      }
    }
  } catch {}

  // 3. Enrich with real student sign-in/progress snapshots from Cloud Firestore
  try {
    const firestoreMod = await import('./firestoreService.ts');
    if (firestoreMod.isCloudFirestoreReadyForUser()) {
      const cloudStudents = await firestoreMod.listAllStudentsTelemetryFromFirestore(150);
      const seenStudentKeys = new Set(
        localLogs.map((l: any) =>
          String(l.email || l.studentName || '').trim().toLowerCase()
        )
      );
      const nowThai = new Date().toLocaleString('sv-SE', { timeZone: 'Asia/Bangkok' }).replace('T', ' ');
      for (const stu of cloudStudents) {
        const key = String(stu.email || stu.displayName || '').trim().toLowerCase();
        if (!key || seenStudentKeys.has(key)) continue;
        seenStudentKeys.add(key);
        const completedCount = stu.moduleProgress
          ? [
              stu.moduleProgress.safety,
              stu.moduleProgress.thinking,
              stu.moduleProgress.codingLab,
              stu.moduleProgress.showcase,
            ].filter(Boolean).length
          : stu.completedModulesCount || 0;
        localLogs.push({
          timestamp: stu.updatedAtLabel || nowThai,
          studentName: formatStudentDisplayName(stu.displayName, stu.nickname),
          grade: stu.grade || 'ป.4/1',
          school: stu.school || 'โรงเรียนอนุบาลนราธิวาส',
          avatar: stu.avatarEmoji || '🐱',
          action: `อัปเดตผลการเรียน (ผ่าน ${completedCount}/4 โมดูล • ${stu.points} XP)`,
          note: 'ซิงก์อัตโนมัติจาก Cloud Firestore',
          streak: `Streak ${stu.streakDays || 1} วัน`,
          activeModule: completedCount > 0 ? `ผ่าน ${completedCount}/4 โมดูล` : 'dashboard',
          email: stu.email || '',
        });
      }
    }
  } catch {}

  if (localLogs.length === 0) {
    return { success: true, count: 0, directSheetWrite: false, message: 'ไม่มีข้อมูลประวัติเข้าเรียนที่รอซิงก์' };
  }

  await ensureSheetHeaders(spreadsheetId, LOGS_SHEET_TITLE, LOGS_HEADERS, token);

  // Deduplicate against existing rows in Logs tab so repeated syncs never append duplicates
  const existingKeys = new Set<string>();
  const existingRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(LOGS_SHEET_TITLE)}!A:J`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  if (!existingRes.ok) {
    const errData = await existingRes.json().catch(() => ({}));
    throw new Error(formatSheetsWriteError(existingRes.status, errData.error?.message || '', spreadsheetId));
  }
  const existingData = await existingRes.json().catch(() => ({}));
  const existingRows: string[][] = Array.isArray(existingData.values) ? existingData.values : [];
  for (let i = 1; i < existingRows.length; i++) {
    const row = existingRows[i];
    const key = `${(row[0] || '').trim()}|${(row[1] || '').trim()}|${(row[5] || '').trim()}`.toLowerCase();
    existingKeys.add(key);
  }

  const rows = localLogs
    .slice(0, 50)
    .map((l: any) => [
      l.timestamp || '',
      l.studentName || '',
      l.grade || 'ป.4/1',
      l.school || 'โรงเรียนอนุบาลนราธิวาส',
      l.avatar || '🐱',
      l.action || 'ลงชื่อเข้าใช้งานห้องเรียน Coder Kids',
      l.note || 'เข้าเรียนผ่านระบบคลาวด์ Coder Kids Web App',
      l.streak || 'Streak 1 วัน',
      l.activeModule || 'dashboard',
      l.email || '',
    ])
    .filter((row) => {
      const key = `${String(row[0]).trim()}|${String(row[1]).trim()}|${String(row[5]).trim()}`.toLowerCase();
      if (existingKeys.has(key)) return false;
      existingKeys.add(key);
      return true;
    });

  if (rows.length === 0) {
    return {
      success: true,
      count: 0,
      directSheetWrite: true,
      message: 'ประวัติการเข้าเรียนในแท็บ Logs เป็นข้อมูลล่าสุดอยู่แล้ว',
    };
  }

  const res = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(LOGS_SHEET_TITLE)}!A1:J1:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        range: `${LOGS_SHEET_TITLE}!A1:J1`,
        majorDimension: 'ROWS',
        values: rows,
      }),
    }
  );

  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(formatSheetsWriteError(res.status, errData.error?.message || '', spreadsheetId));
  }

  resetSheetReadCooldown();
  return {
    success: true,
    count: rows.length,
    directSheetWrite: true,
    message: `ซิงก์ข้อมูลประวัติเข้าเรียน ${rows.length} รายการลงแท็บ Logs ใน Google Sheet เรียบร้อยแล้ว!`,
  };
};

/**
 * Read student access logs from Google Sheet TAB "Logs"
 */
export const readLogsFromGoogleSheet = async (
  spreadsheetId: string = TARGET_SPREADSHEET_ID,
  options?: { forceRefresh?: boolean }
): Promise<{ rows: string[][]; sheetTitle: string }> => {
  return readProfilesFromGoogleSheet(spreadsheetId, LOGS_SHEET_TITLE, options);
};

/**
 * Record student's daily journal entry into Google Sheet TAB "Students"
 */
export const saveDailyJournalToGoogleSheet = async (
  spreadsheetId: string = TARGET_SPREADSHEET_ID,
  entry: DailyJournalEntry,
  userEmail: string = ''
): Promise<{ success: boolean; sheetTitle: string }> => {
  const token = await getAccessToken();
  if (!token) {
    return { success: false, sheetTitle: 'Offline' };
  }

  const sheetTitle = STUDENTS_SHEET_TITLE;
  const nowThai = `${entry.date} ${entry.time}`;

  const rowValues = [
    entry.studentId || '10241',
    nowThai,
    entry.studentName,
    `Streak วันที่ ${entry.streakDayCount}`,
    'บันทึกประจำวัน (Daily Journal)',
    entry.moodEmoji,
    `อารมณ์: ${entry.mood}`,
    `กิจกรรม: ${entry.activity} | ได้เรียนรู้: ${entry.learningKey}${entry.challengeFaced ? ` | อุปสรรค: ${entry.challengeFaced}` : ''}${entry.tomorrowGoal ? ` | พรุ่งนี้: ${entry.tomorrowGoal}` : ''}`,
    entry.pointsEarned,
    `หมวด: ${entry.category}`,
    `Streak: ${entry.streakDayCount} วัน`,
    'บันทึกกิจกรรมประจำวันต่อเนื่อง',
    userEmail || auth.currentUser?.email || 'นักเรียน Coder Kids',
  ];

  await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(sheetTitle)}!A:M:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        range: `${sheetTitle}!A:M`,
        majorDimension: 'ROWS',
        values: [rowValues],
      }),
    }
  ).catch((e) => console.warn('Save daily journal error:', e));

  return { success: true, sheetTitle };
};

export interface UniversalSyncResult {
  success: boolean;
  studentsCount: number;
  logsCount: number;
  message: string;
  directSheetWrite: boolean;
  requiresAuth?: boolean;
}

/**
 * Universal Sync: ซิงก์ข้อมูลทั้งหมด (ทั้งนักเรียนลงแท็บ Students และประวัติการเข้าเรียนลงแท็บ Logs)
 */
export const syncAllToGoogleSheet = async (
  spreadsheetId: string = TARGET_SPREADSHEET_ID,
  profiles: UserProfile[] = []
): Promise<UniversalSyncResult> => {
  // 1. ตรวจสอบและขอสิทธิ์ OAuth Token ทันทีตั้งแต่ต้นฟังก์ชัน (ก่อน await fetch ใดๆ เพื่อรักษา User Gesture สำหรับ signInWithPopup)
  let token: string | null = getCachedSheetsTokenSync();
  let popupAuthErrorMsg: string | null = null;

  if (!token) {
    try {
      const signInRes = await googleSignIn(true);
      token = signInRes?.accessToken || null;
    } catch (authErr: any) {
      if (
        authErr?.code === 'auth/popup-blocked' ||
        authErr?.code === 'auth/popup-closed-by-user'
      ) {
        popupAuthErrorMsg = authErr.message;
      } else {
        console.warn('Google Sign-In for Sheets sync:', authErr);
      }
    }
  }

  // 2. สำรองข้อมูลนักเรียนลงเซิร์ฟเวอร์ API เสมอ
  let serverSavedCount = 0;
  try {
    const authHeaders = await getFirebaseAuthHeaders();
    for (const p of profiles) {
      if (p && p.name && !['prof_1', 'prof_2', 'prof_3'].includes(String(p.id))) {
        await fetch('/api/students/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...authHeaders },
          body: JSON.stringify({
            id: p.id,
            name: p.name,
            nickname: p.nickname,
            studentId: p.studentId,
            grade: p.grade,
            school: p.school,
            avatarId: p.avatarId,
            avatarEmoji: p.avatarEmoji,
            points: Math.max(0, Math.round(Number(p.points) || 0)),
            completedModulesCount: Math.max(
              0,
              Math.min(4, Math.round(Number(p.completedModulesCount) || 0))
            ),
            email: p.contactEmail || '',
            bio: p.bio,
            role: p.role,
          }),
        }).catch(() => {});
        serverSavedCount++;
      }
    }
  } catch (e) {
    console.warn('Backup profiles to server warning:', e);
  }

  if (!token) {
    return {
      success: false,
      directSheetWrite: false,
      requiresAuth: true,
      studentsCount: 0,
      logsCount: 0,
      message:
        popupAuthErrorMsg ||
        `⚠️ ยังไม่ได้รับสิทธิ์เชื่อมต่อ Google Sheets กรุณากดลงชื่อเข้าใช้ด้วยบัญชี Google และอนุญาตสิทธิ์ Google Sheets เพื่อบันทึกข้อมูลลงชีต`,
    };
  }

  // 3. ซิงก์ตรงสู่ Google Sheets (แท็บ Students และ Logs)
  let studentsCount = 0;
  let logsCount = 0;
  let sheetWriteError: string | null = null;

  try {
    const sResult = await saveMultipleProfilesToGoogleSheet(
      spreadsheetId,
      profiles,
      auth.currentUser?.email || ''
    );
    studentsCount = sResult.count;
  } catch (sErr: any) {
    const errMsg = sErr?.message || '';
    console.warn('Sync students error:', errMsg);
    // If token expired or lacked scope, re-authenticate once with teacherSheetsProvider
    if (
      errMsg.includes('401') ||
      errMsg.includes('UNAUTHENTICATED') ||
      errMsg.includes('insufficient authentication scopes') ||
      errMsg.includes('ACCESS_TOKEN_SCOPE_INSUFFICIENT')
    ) {
      try {
        const refreshed = await googleSignIn(true);
        if (refreshed?.accessToken) {
          const retryRes = await saveMultipleProfilesToGoogleSheet(
            spreadsheetId,
            profiles,
            auth.currentUser?.email || ''
          );
          studentsCount = retryRes.count;
        }
      } catch (retryErr: any) {
        sheetWriteError = retryErr?.message || errMsg;
      }
    } else {
      sheetWriteError = errMsg;
    }
  }

  try {
    const lResult = await batchSyncLogsToGoogleSheet(spreadsheetId);
    logsCount = lResult.count;
  } catch (lErr: any) {
    console.warn('Sync logs error:', lErr);
    if (!sheetWriteError) {
      sheetWriteError = lErr?.message || '';
    }
  }

  if (studentsCount === 0 && logsCount === 0 && sheetWriteError) {
    const currentEmail = auth.currentUser?.email || 'บัญชีที่ล็อกอิน';
    const isPermissionDenied =
      sheetWriteError.includes('403') ||
      sheetWriteError.includes('permission') ||
      sheetWriteError.includes('PERMISSION_DENIED');

    return {
      success: false,
      directSheetWrite: false,
      requiresAuth: false,
      studentsCount: 0,
      logsCount: 0,
      message: isPermissionDenied
        ? `⚠️ บันทึกลง Google Sheet ไม่สำเร็จ: บัญชี "${currentEmail}" ยังไม่มีสิทธิ์แก้ไข (Editor) ในไฟล์ Google Sheet (${spreadsheetId}) กรุณาเปิดไฟล์ Google Sheet ➔ กดปุ่ม "แชร์ (Share)" ➔ ตั้งค่าให้ "โรงเรียนอนุบาลนราธิวาส" หรือ "ทุกคนที่มีลิงก์" เป็น "เอดิเตอร์ (Editor / แก้ไขได้)"`
        : `⚠️ บันทึกลง Google Sheet ไม่สำเร็จ (${sheetWriteError})`,
    };
  }

  return {
    success: true,
    directSheetWrite: true,
    requiresAuth: false,
    studentsCount,
    logsCount,
    message: `ซิงก์ข้อมูลลง Google Sheet สำเร็จเรียบร้อย! (บันทึกผู้เรียน ${studentsCount} คน ลงแท็บ Students และบันทึกก้าวหน้า ${logsCount} รายการ ลงแท็บ Logs)`,
  };
};
