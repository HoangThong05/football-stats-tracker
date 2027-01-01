/*
 * Tuy bien mau chu dao (accent) cua giao dien - "lop 2" trong he token (xem docs/ui/DESIGN_SYSTEM.md).
 *
 * Nguoi dung chon MOT mau (luu nguyen van o localStorage "ft_accent", khong bao gio sua gia tri da luu).
 * Khi AP DUNG, mau do duoc "giai" rieng cho tung theme de chu/nen luon du tuong phan WCAG AA:
 *   - Theme sang: lam dam dan cho toi khi dat >= 4.5:1 tren nen trang.
 *   - Theme toi:  lam sang dan cho toi khi dat >= 4.5:1 tren be mat noi (#162B21).
 * Chu tren nen accent (--ft-on-accent) chon giua trang / xanh rung dam theo tuong phan thuc te,
 * khong dung mot mau chu chung cho moi accent.
 *
 * Chon "Mac dinh" (hoac gia tri luu bi hong) thi go cac bien inline -> CSS dung mau thuong hieu
 * (xanh ngoc) cua tung theme. Mau giai dau, mau phan thuong va mau ngu nghia KHONG doc tu day.
 */

const KEY = "ft_accent";

/** Danh sach mau chon san. hex = null nghia la dung mau mac dinh (thuong hieu) cua app. */
export const ACCENT_PRESETS = [
  { id: "default", hex: null },
  // Vang den pha - mau mac dinh CU cua app, giu lai de ai thich giao dien cu chon lai duoc
  { id: "amber", hex: "#b45309" },
  { id: "green", hex: "#16a34a" },
  { id: "blue", hex: "#2563eb" },
  { id: "violet", hex: "#7c3aed" },
  { id: "rose", hex: "#e11d48" },
  { id: "teal", hex: "#0d9488" },
  { id: "orange", hex: "#ea580c" },
  { id: "pink", hex: "#db2777" },
];

/* Bien CSS do file nay ghi. 5 bien dau la API cu (giu nguyen ten); 3 bien sau la bo sung. */
const VARS = [
  "--ft-accent",
  "--ft-accent-strong",
  "--ft-accent-bright",
  "--ft-accent-soft",
  "--ft-on-accent",
  "--ft-accent-text",
  "--ft-accent-rgb",
  "--ft-accent-text-rgb",
  "--ft-accent-strong-rgb",
];

/*
 * Nen tham chieu dung de do tuong phan - PHAI khop token trong index.css.
 * Theme sang do tren NEN TRANG (#edf1f6, toi hon the trang) -> dat o day thi dat ca tren the trang.
 * Theme toi do tren be mat noi #1b2533 (sang nhat trong cac be mat toi) -> dat o day thi dat o moi noi.
 * Phase 8 (Stadium Elite): cap nhat theo bang mau moi trong styles/foundation/tokens.css.
 */
const SURFACES = {
  // Slate Light (2027-01-01): nen + the cua theme sang de mau nhan tuy chon van dat 4.5:1
  light: { surface: "#b5c2ce", card: "#d5dfe7", onDark: "#0b0f17" },
  dark: { surface: "#1b2533", card: "#131a25", onDark: "#0b0f17" },
};

const HEX_RE = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;

/** "#abc" / "#aabbcc" -> {r,g,b}; gia tri khong hop le -> null (khong nem loi). */
function parseHex(hex) {
  if (typeof hex !== "string" || !HEX_RE.test(hex.trim())) return null;
  let h = hex.trim().slice(1);
  if (h.length === 3) h = [...h].map((ch) => ch + ch).join("");
  return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16) };
}

const clamp = (n) => Math.max(0, Math.min(255, Math.round(n)));
const toHex = ({ r, g, b }) => `#${[r, g, b].map((n) => clamp(n).toString(16).padStart(2, "0")).join("")}`;
const toRgbList = ({ r, g, b }) => `${clamp(r)}, ${clamp(g)}, ${clamp(b)}`;
// Tron voi den (dam hon) / trang (sang hon) - giu nguyen sac do (hue)
const darken = (c, p) => ({ r: c.r * (1 - p), g: c.g * (1 - p), b: c.b * (1 - p) });
const lighten = (c, p) => ({ r: c.r + (255 - c.r) * p, g: c.g + (255 - c.g) * p, b: c.b + (255 - c.b) * p });

/* Do tuong phan WCAG 2.x */
const channel = (v) => {
  const c = clamp(v) / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};
const luminance = ({ r, g, b }) => 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
export function contrastRatio(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** Dich dan mau theo `step` (darken/lighten) cho toi khi dat nguong tuong phan voi `bg`. */
function adjustUntil(color, bg, min, step) {
  let c = color;
  for (let i = 0; i < 40 && contrastRatio(c, bg) < min; i += 1) c = step(c, 0.06);
  return c;
}

/**
 * Giai mot mau nguoi dung thanh bo bien hien thi cho mot theme. Tra null neu hex khong hop le.
 * Ham thuan (khong dong vao DOM) de de kiem tra.
 */
export function resolveAccent(hex, theme) {
  const base = parseHex(hex);
  if (!base) return null;
  const isDark = theme === "dark";
  const ref = SURFACES[isDark ? "dark" : "light"];
  const surface = parseHex(ref.surface);
  const card = parseHex(ref.card);
  const white = { r: 255, g: 255, b: 255 };
  const ink = parseHex(ref.onDark);

  // Mau chinh (nen nut, tab dang chon, chu nhan manh) - dat 4.5:1 tren be mat tham chieu
  // Theme sang: nen trang dam (slate) -> nut / vach can 4.5:1 tren the; chu ngoai the dung "strong" (4.5:1 tren nen trang)
  const accent = adjustUntil(base, isDark ? surface : card, 4.5, isDark ? lighten : darken);
  // "strong" = bien the TUONG PHAN CAO HON tren be mat (sang: dam hon, toi: sang hon).
  // Dung cho hover/nhan va chu tren nen accent-soft (nen soft nam tren the).
  const softAlpha = isDark ? 0.16 : 0.12;
  const softOnSurface = {
    r: accent.r * softAlpha + card.r * (1 - softAlpha),
    g: accent.g * softAlpha + card.g * (1 - softAlpha),
    b: accent.b * softAlpha + card.b * (1 - softAlpha),
  };
  const strong = adjustUntil(isDark ? lighten(accent, 0.2) : darken(accent, 0.18), isDark ? softOnSurface : surface, 4.5,
    isDark ? lighten : darken);
  // "bright" chi de trang tri (vien, vet sang) - giu sac mau nguoi dung chon
  const bright = isDark ? lighten(base, 0.12) : lighten(base, 0.22);
  // Chu tren nen accent: chon mau co tuong phan cao hon (khong mac dinh mot mau cho tat ca)
  const onAccent = contrastRatio(white, accent) >= contrastRatio(ink, accent) ? white : ink;

  return {
    "--ft-accent": toHex(accent),
    "--ft-accent-strong": toHex(strong),
    "--ft-accent-bright": toHex(bright),
    "--ft-accent-soft": `rgba(${toRgbList(accent)}, ${softAlpha})`,
    "--ft-on-accent": toHex(onAccent),
    "--ft-accent-text": toHex(strong),
    "--ft-accent-rgb": toRgbList(accent),
    "--ft-accent-text-rgb": toRgbList(strong),
    "--ft-accent-strong-rgb": toRgbList(strong),
  };
}

function currentTheme() {
  return document.documentElement.getAttribute("data-bs-theme") === "dark" ? "dark" : "light";
}

/**
 * Ap mau accent (hex) len :root theo theme HIEN TAI, hoac go bo neu hex rong / khong hop le
 * (ve mau thuong hieu). Goi lai moi khi doi theme - App.jsx da lam viec nay.
 */
export function applyAccent(hex) {
  const root = document.documentElement;
  const resolved = resolveAccent(hex, currentTheme());
  if (!resolved) {
    VARS.forEach((v) => root.style.removeProperty(v));
    return;
  }
  Object.entries(resolved).forEach(([k, v]) => root.style.setProperty(k, v));
}

/** Gia tri da luu. Gia tri hong tra "" (dung mac dinh) nhung KHONG xoa khoi localStorage. */
export function savedAccent() {
  try {
    const v = localStorage.getItem(KEY) || "";
    return parseHex(v) ? v : "";
  } catch {
    return "";
  }
}

export function saveAccent(hex) {
  try {
    if (hex) localStorage.setItem(KEY, hex);
    else localStorage.removeItem(KEY);
  } catch { /* bo qua */ }
}

/*
 * Ap accent NGAY khi module duoc nap (truoc lan render dau cua React), de nguoi dung co mau rieng
 * khong thay mau mac dinh loe len. data-bs-theme da duoc script nho trong index.html dat truoc do.
 */
if (typeof document !== "undefined") applyAccent(savedAccent());
