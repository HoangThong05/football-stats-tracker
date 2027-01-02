import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  API_BASE,
  endpointFor,
  authHeaders,
  isTokenExpired,
  loadSavedSession,
  clearSavedSession,
  setMaintenanceBlocked, releaseMaintenanceGate,
} from "./api";
import { responseError } from "./errors";
import { LEAGUES, VIEWS } from "./constants";
import { useTranslation } from "react-i18next";
import { useSlidingIndicator } from "./useSlidingIndicator";
import { usePendingPredictions } from "./usePendingPredictions";
import { useForumUnread } from "./useForumUnread";
import { forgetScroll, markBack, useScreenScroll } from "./scroll";
import ErrorState from "./components/ErrorState";
import Loading from "./components/Loading";
import AuthPanel from "./components/AuthPanel";
import MaintenanceScreen from "./components/MaintenanceScreen";
import useTheme from "./useTheme";
import { infoPageFromPath, isLegalPage } from "./infoPages";
import SiteFooter from "./components/SiteFooter";
import { entryFromHistory, leaveProfilePath, profileIdFromPath, pushEntry, rememberAppVisit, tagHistory } from "./entry";
import BootScreen from "./components/BootScreen";
import StandingsTable from "./components/StandingsTable";
import CompareTeams from "./components/CompareTeams";
import MatchReminders from "./components/MatchReminders";
import { useDmUnread } from "./useDmUnread";
import { closeDmNotifications, markPushStale, releasePush, savePushTexts, syncPush } from "./push";
import { toast } from "./ui/toast";
import { stripMentions } from "./mentions";
import ScorersTable from "./components/ScorersTable";
import MatchList from "./components/MatchList";
import PredictionsView from "./components/PredictionsView";
import FootballMark from "./components/FootballMark";
import DisplayControls from "./components/DisplayControls";
import TabStrip from "./components/TabStrip";
import { Icon } from "./components/icons";
import { handleMenuKeys } from "./ui/menuKeys";
import StatueDrawer from "./components/StatueDrawer";
import Modal from "./components/Modal";
import PitchBackdrop from "./components/PitchBackdrop";
import LiveTicker from "./components/LiveTicker";
import LegalGate from "./components/LegalGate";
import LegalBanner from "./components/LegalBanner";
import { useLegalGate } from "./useLegalGate";
import Toaster from "./components/Toaster";
import ConfirmDialog from "./components/ConfirmDialog";
import ScrollTopButton from "./components/ScrollTopButton";
import PullToRefresh from "./components/PullToRefresh";
import SeasonBreak from "./components/SeasonBreak";
import DataFreshness, { StaleNote } from "./components/DataFreshness";
import QuotaWait from "./components/QuotaWait";

/*
 * Phase 6 (6D): cac trang phu tai theo nhu cau (code-splitting). Trang chu (bang xep hang, lich,
 * vua pha luoi, so sanh, du doan), header, thanh ty so, bao tri va dang nhap van nap ngay - chi cac
 * trang mo khi nguoi dung bam vao moi tai them file JS cua rieng no (file tinh, khong goi backend).
 */
const AdminUsers = lazy(() => import("./components/AdminUsers"));
const FavoritesList = lazy(() => import("./components/FavoritesList"));
const LeaderboardView = lazy(() => import("./components/LeaderboardView"));
const MyPredictionsHistory = lazy(() => import("./components/MyPredictionsHistory"));
const PublicProfile = lazy(() => import("./components/PublicProfile"));
const Messages = lazy(() => import("./components/Messages"));
const Forum = lazy(() => import("./components/Forum"));
const TeamDetail = lazy(() => import("./components/TeamDetail"));
const MatchDetail = lazy(() => import("./components/MatchDetail"));
const MiniLeague = lazy(() => import("./components/MiniLeague"));
// Gioi thieu + ghi cong hinh anh (Phase 8): chi tai khi mo tu chan trang
const AboutDialog = lazy(() => import("./components/AboutDialog"));
const Profile = lazy(() => import("./components/Profile"));
// Trang gioi thieu (Landing): chi tai cho khach moi / khi mo lai tu chan trang, SAU khi biet trang thai bao tri
// Tai hong (mat mang, ban deploy moi doi ten file) -> vao thang app thay vi trang trang
const Landing = lazy(() => import("./components/landing/Landing").catch(() => ({ default: LandingUnavailable })));
function LandingUnavailable({ onEnter }) {
  useEffect(() => {
    onEnter();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
}
// Trang thong tin / phap ly (LP-04): /about, /author, /privacy... Tai hong -> vao app nhu trang gioi thieu
const InfoPage = lazy(() => import("./components/info/InfoPage").catch(() => ({ default: LandingUnavailable })));
const TodayMatches = lazy(() => import("./components/TodayMatches"));

// Khung xuong theo hinh dang noi dung cua tung tab (view khac: dang dong mac dinh)
const LOADING_VARIANT = { standings: "standings", scorers: "table", upcoming: "matches", results: "matches" };


/** Dau hieu "phan hoi nay da cu" trong chuoi promise cua loadViewData (F1). */
const STALE = Symbol("stale-view-response");

/** Doi giai / tab lien tiep nhanh hon muc nay thi chi tai muc DUNG LAI cuoi cung: moi muc luot qua cung ton mot luot goi nguon. */
const SWITCH_SETTLE_MS = 400;

/** Cho ms; bi huy thi reject nhu fetch. */
const pause = (ms, signal) => new Promise((resolve, reject) => {
  const id = setTimeout(resolve, ms);
  signal.addEventListener("abort", () => { clearTimeout(id); reject(signal.reason); }, { once: true });
});

/** start = { entry, page }: man mo dau, do Root.jsx quyet dinh. page: muc bam tu chan trang cua trang phap ly. */
export default function App({ start }) {
  // 'landing' = trang gioi thieu, 'info' = trang thong tin, 'app' = ung dung (quy tac: entry.js). Cong bao tri luon dung truoc.
  const [entry, setEntry] = useState(start.entry);
  const onLanding = entry === "landing";
  const outsideApp = entry !== "app";
  const [infoPage, setInfoPage] = useState(infoPageFromPath);
  const [league, setLeague] = useState("PL");
  const [view, setView] = useState("standings");
  const [data, setData] = useState([]);
  // season = null -> "mua hien tai" (tu dong). autoSeasonYear = nam bat dau mua hien tai
  // (suy tu seasonLabel cua lan fetch tu dong gan nhat), dung de dung danh sach 2 mua truoc do.
  const [season, setSeason] = useState(null);
  const [autoSeasonYear, setAutoSeasonYear] = useState(null);
  const [seasonStart, setSeasonStart] = useState(null);
  const [fetchedAt, setFetchedAt] = useState(null);
  const [stale, setStale] = useState(false); // backend tra ban cu (X-Data-Stale), dang doi luot de lam moi
  const [quotaWait, setQuotaWait] = useState(null); // { key, until }: het luot goi nguon, chua co gi de hien
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [selectedTeamId, setSelectedTeamId] = useState(null);
  const [selectedMatchId, setSelectedMatchId] = useState(null);
  // Ho so cong khai cua nguoi choi khac
  const [selectedUserId, setSelectedUserId] = useState(profileIdFromPath); // lien ket chia se /u/<id>
  const [showFavorites, setShowFavorites] = useState(false);
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [showMyPredictions, setShowMyPredictions] = useState(false);
  const [showMiniLeague, setShowMiniLeague] = useState(false);
  const [showForum, setShowForum] = useState(false);
  // Bam mot dong trong chuong -> mo dien dan o dung bai do thay vi ca bang tin
  const [focusPostId, setFocusPostId] = useState(null);
  // Mo bai tu tab Hoat dong cua ho so nao (id, hoac 'me') -> "Quay lai" cua dien dan ve dung ho so do
  const [postFrom, setPostFrom] = useState(null);
  const [showProfile, setShowProfile] = useState(false);
  // Nhan tin rieng: trang hop thu, va nguoi can mo hoi thoai thang (tu nut "Nhan tin")
  const [showMessages, setShowMessages] = useState(false);
  const [dmInitialUser, setDmInitialUser] = useState(null);
  const [showToday, setShowToday] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);

  // Doc phien da luu MOT LAN khi mount; tu xoa neu JWT da het han (mac dinh 24h),
  // tranh giao dien hien "dang dang nhap" nhung moi request deu bi tra 403.
  const [initialSession] = useState(loadSavedSession);
  const [token, setToken] = useState(initialSession.token);
  // PHAI dat sau `token`: dat truoc thi doc bien chua khai bao -> ca app trang man hinh
  const forumUnread = useForumUnread(token, outsideApp);
  const [userEmail, setUserEmail] = useState(initialSession.email);
  const [userRole, setUserRole] = useState(initialSession.role);
  const [hasPassword, setHasPassword] = useState(initialSession.hasPassword);
  // Phien nay dang nhap bang nut Google -> man doi mat khau khong hoi mat khau cu
  const [viaGoogle, setViaGoogle] = useState(initialSession.viaGoogle);
  // Ten nguoi khac nhin thay o BXH va trong phong dau
  const [displayName, setDisplayName] = useState(initialSession.displayName);
  // Anh dai dien - hien o nut goc phai thanh nav, o Cong dong, chat va bang xep hang
  const [avatarUrl, setAvatarUrl] = useState(initialSession.avatarUrl);
  const [userId, setUserId] = useState(initialSession.userId);
  const [sessionExpired, setSessionExpired] = useState(false);
  /*
   * Mo san hop thoai khi URL co ?token= - do la nguoi dung vua bam link dat lai mat khau
   * trong email. Khong co dong nay thi ho vao trang chu, khong thay form dau ca, va
   * link coi nhu vo dung.
   */
  const [showAuthForm, setShowAuthForm] = useState(
    () => {
      // ?token = link dat lai mat khau. ?admin = loi vao chac chan cho admin (dac biet khi
      // dang bao tri va bi dang xuat): .../?admin mo thang form dang nhap, khong can go bi mat.
      const p = new URLSearchParams(window.location.search);
      // /reset-password khong con token (tai lai trang) -> van mo form de huong dan mo lai link
      return p.has("token") || p.has("admin") || window.location.pathname === "/reset-password";
    },
  );
  // Man dau cua hop thoai dang nhap: "register" chi khi mo tu nut "Tao tai khoan" cua trang gioi thieu
  const [authMode, setAuthMode] = useState("login");
  const [showAdmin, setShowAdmin] = useState(false);
  const [showAbout, setShowAbout] = useState(false);
  const [favorites, setFavorites] = useState([]);
  const [theme, setTheme] = useTheme();
  const [scrolled, setScrolled] = useState(false);
  const navbarRef = useRef(null);
  // Ban dia hoa: i18next (src/i18n/index.js) - ngon ngu doc tu ft_lang luc khoi tao, doi ngon ngu khong tai lai trang.
  // i18next tu ghi lai ft_lang va <html lang> khi doi (su kien languageChanged).
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const setLang = (next) =>
    i18n.changeLanguage(typeof next === "function" ? next(lang) : next);

  // Vien truot trong thanh chon che do xem. Do lai khi doi tab HOAC doi ngon ngu
  // (nhan tieng Anh dai ngan khac tieng Viet -> nut rong khac -> vien phai chinh theo).
  const viewTabsRef = useSlidingIndicator(`${view}-${lang}-${entry}`);
  // Phase 8: khoi "dang chon" truot giua cac giai (chi do vi tri nut, khong goi mang)
  const leagueTabsRef = useSlidingIndicator(`${league}-${lang}-${entry}`);

  // Navbar do bong sau hon khi cuon trang xuong, cho cam giac "noi" tren noi dung
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  /**
   * Do chieu cao that cua navbar -> bien --ft-navbar-h.
   * Tieu de bang xep hang dinh (sticky) dua vao bien nay de dung ngay duoi navbar,
   * thay vi bi navbar de len. Navbar cao thap khac nhau tuy so nut / co xuong dong.
   */
  useEffect(() => {
    const nav = navbarRef.current;
    if (!nav) return undefined;

    const apply = () => {
      document.documentElement.style.setProperty(
        "--ft-navbar-h",
        `${Math.round(nav.getBoundingClientRect().height)}px`,
      );
    };
    apply();

    const observer = new ResizeObserver(apply);
    observer.observe(nav);
    return () => observer.disconnect();
    // entry: vao tu trang gioi thieu thi navbar moi duoc gan -> do lai
  }, [entry]);

  // Phase 8 (owner 2026-12-23): bo vet sang di theo con tro tren navbar - khong con hieu ung bam theo chuot.

  /**
   * Ghi diem bam vao --ft-rx/--ft-ry de gon song lan ra tu dung ngon tay/con tro
   * (xem .btn::after), thay vi luc nao cung tu tam nut.
   *
   * Bat o cap document nen nut nao them sau nay cung tu co, khong phai sua gi.
   * Bam bang ban phim khong co toa do -> bo qua, CSS tu rot ve tam nut.
   */
  useEffect(() => {
    const onPointerDown = (e) => {
      const btn = e.target.closest?.(".btn");
      if (!btn) return;
      const r = btn.getBoundingClientRect();
      btn.style.setProperty("--ft-rx", `${e.clientX - r.left}px`);
      btn.style.setProperty("--ft-ry", `${e.clientY - r.top}px`);
    };

    document.addEventListener("pointerdown", onPointerDown, { passive: true });
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, []);

  /*
   * F1 - phan hoi cu khong duoc ghi de: moi lan tai co mot so thu tu, chi lan MOI NHAT duoc ghi data / error / loading.
   * Bam La Liga (cham) roi Premier League (nhanh): phan hoi La Liga ve sau bi bo qua, khong de bang La Liga nam duoi
   * tieu de Premier League. viewKey = du lieu dang hien thuoc ve view/giai/mua/phien nao; lech thi khong hien.
   */
  const viewKey = `${view}|${league}|${season ?? "auto"}|${token ?? ""}`;
  const [resultKey, setResultKey] = useState(null);
  const viewRequestRef = useRef(0);
  // Huy lan tai truoc: con dang cho cong bao tri (F3) thi khong bao gio duoc gui; da gui thi trinh duyet bo phan hoi.
  const viewAbortRef = useRef(null);
  const lastSwitchRef = useRef(0);
  /*
   * Bao tri chan app: bo moi lan tai dang cho VA ket qua cu (F3). Khong xoa, thi khi bao tri tat, loi 503 cua luc khoi dong
   * van khop khoa (khach khong doi token) va chop len mot khung hinh truoc khi lan tai moi xoa no. Admin khong bao gio bi chan.
   */
  const dropPendingViewData = () => {
    viewRequestRef.current += 1;
    viewAbortRef.current?.abort();
    viewAbortRef.current = null;
    setLoading(false);
    setQuotaWait(null);
    setError(null);
    setResultKey(null);
  };

  // silent=true: lam moi ngam (vd sau khi dat du doan) - KHONG chop spinner, giu nguyen
  // noi dung dang hien de khong bi khung + chay lai hieu ung.
  const loadViewData = (opts = {}) => {
    const silent = opts === true || opts?.silent;
    const requestId = ++viewRequestRef.current;
    const key = viewKey;
    viewAbortRef.current?.abort();
    const controller = new AbortController();
    viewAbortRef.current = controller;
    const isLatest = () => viewRequestRef.current === requestId;
    if (!silent) setLoading(true);
    setQuotaWait(null);
    setError(null);
    const { signal } = controller;

    // Gan them token (neu co) cho moi request: cac endpoint cong khai bo qua header nay,
    // rieng "predict" dung no de biet du doan hien tai cua nguoi dung.
    const request = () => fetch(endpointFor(view, league, season), { headers: authHeaders(token), signal });
    (opts?.delay ? pause(opts.delay, signal).then(request) : request())
      .then(async (res) => {
        /*
         * 503 upstream_busy: may chu het luot goi nguon trong 60 s (khong phai bao tri). Backend cho biet sau bao nhieu giay co luot
         * lai -> bao phai cho bao lau (QuotaWait), hoi lai DUNG MOT lan. Doi giai / tab trong luc cho thi lan cho nay bi huy, khong gui gi.
         */
        const wait = silent || res.status !== 503 ? 0 : Number(res.headers.get("Retry-After"));
        if (!(wait > 0 && wait <= 90)) return res;
        if (isLatest()) setQuotaWait({ key, until: Date.now() + wait * 1000 });
        await pause(wait * 1000, signal);
        return request();
      })
      .then(async (res) => {
        // Da co lan tai moi hon: bo ca thanh cong lan loi cua lan nay (khong doc body, khong cham header)
        if (!isLatest()) return STALE;
        if (!res.ok) throw await responseError(res);
        // Standings/Scorers kem header nay: football-data.org tu chon "mua hien tai"
        // theo tung giai (khong nhan tham so season). Chi cap nhat moc "mua hien tai"
        // khi dang o che do tu dong (season=null) - dung de dung 2 lua chon mua truoc do.
        if (season === null) {
          const label = res.headers.get("X-Season-Label") || null;
          const year = label ? parseInt(label.split("/")[0], 10) : NaN;
          if (!Number.isNaN(year)) setAutoSeasonYear(year);
          // Ngay khai mac mua giai, dung de dem nguoc luc trai mua (xem SeasonBreak)
          setSeasonStart(res.headers.get("X-Season-Start") || null);
        }
        // Gio backend THUC SU goi nguon du lieu. Chi bang xep hang / lich / ket qua
        // moi gan header nay; cac view khac tra null va dong "cap nhat" se an di.
        setFetchedAt(res.headers.get("X-Data-Fetched-At") || null);
        setStale(res.headers.get("X-Data-Stale") === "true");
        return res.json();
      })
      .then((result) => {
        if (result === STALE || !isLatest()) return;
        setData(result);
        setResultKey(key);
      })
      .catch((err) => {
        if (!isLatest()) return;
        setError(err);
        setResultKey(key);
      })
      // Lan moi nhat ket thuc thi tat spinner, ke ca khi no la lan "ngam" de len mot lan tai thuong dang cho
      .finally(() => { if (isLatest()) { setLoading(false); setQuotaWait(null); } });
  };

  // (Effect tai du lieu view nam BEN DUOI, sau khi tinh blockedByMaintenance - xem F-33.)

  const waitingQuota = loading && quotaWait?.key === viewKey;

  /*
   * Hoan hien spinner ~250ms: tai nhanh (thuong <250ms) thi KHONG kip hien spinner,
   * nen doi tab chi thay fade muot, khong chop "noi dung -> spinner -> noi dung".
   */
  const [showLoading, setShowLoading] = useState(false);
  useEffect(() => {
    if (!loading) { setShowLoading(false); return undefined; }
    const id = setTimeout(() => setShowLoading(true), 250);
    return () => clearTimeout(id);
  }, [loading]);

  /*
   * Tai qua ~3.5s thuong la do may chu (Render/Neon) dang "ngu day" - lan dau co the
   * 30-50s. Hien them mot dong tran an de nguoi dung biet ma cho, khong tuong app treo.
   * Thuan UI, khong goi them request nao.
   */
  const [slowLoading, setSlowLoading] = useState(false);
  useEffect(() => {
    if (!loading) { setSlowLoading(false); return undefined; }
    const id = setTimeout(() => setSlowLoading(true), 3500);
    return () => clearTimeout(id);
  }, [loading]);

  // Che do bao tri (cong khai): admin bat thi nguoi dung thuong bi chan bang man phu kin.
  // Kiem moi 60s (bo qua khi tab an); may admin cap nhat ngay qua su kien ft-maintenance-changed.
  const sawAppLive = useRef(false); // may chu da xac nhan KHONG bao tri -> nguoi dung dang dung app that
  const [maintenance, setMaintenance] = useState({ enabled: false, message: "" });
  // F3: 'unknown' = chua co cau tra loi /maintenance dau tien (request du lieu dang cho o api.js); 'resolved' = da biet;
  // 'unavailable' = /maintenance loi -> giu chinh sach cu (cho qua, backend tu chan). Khong bao gio quay lai 'unknown'.
  const [maintReady, setMaintReady] = useState("unknown");
  const applyMaintenance = (d) => {
    if (!d) return;
    if (!d.enabled) sawAppLive.current = true; // xac nhan KHONG bao tri (khong phai mac dinh)
    setMaintenance({ enabled: !!d.enabled, message: d.message || "" });
    setMaintReady("resolved");
  };
  const maintenanceUnavailable = () => setMaintReady((s) => (s === "unknown" ? "unavailable" : s));
  useEffect(() => {
    // cache:no-store BAT BUOC: khong thi trinh duyet tra ban cu -> bat bao tri phai F5 moi thay
    const load = () => fetch(`${API_BASE}/maintenance`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => (d ? applyMaintenance(d) : maintenanceUnavailable()))
      .catch(maintenanceUnavailable);
    load();
    const id = setInterval(() => { if (!document.hidden) load(); }, 60000);
    // Admin gat cong tac -> cap nhat NGAY tren may admin, khong doi poll
    const onChange = (e) => applyMaintenance(e.detail);
    window.addEventListener("ft-maintenance-changed", onChange);
    return () => { clearInterval(id); window.removeEventListener("ft-maintenance-changed", onChange); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /*
   * Dem nguoc truoc khi chan: neu nguoi dung DANG dung app (da tung thay app hoat dong)
   * ma admin vua bat bao tri -> hien banner "bao tri sau X giay" roi moi phu kin, de ho
   * kip hoan tat thao tac. Con neu vao app luc DA dang bao tri thi chan ngay, khong dem.
   */
  const MAINT_GRACE_SEC = 20;
  const [graceLeft, setGraceLeft] = useState(null); // null = khong dem; so = giay con lai
  useEffect(() => {
    if (!maintenance.enabled) { setGraceLeft(null); return; }
    if (userRole === "ADMIN") { setGraceLeft(null); return; }
    // Vua bat bao tri khi dang dung -> bat dau dem (khong khoi dong lai neu dang dem)
    if (sawAppLive.current) setGraceLeft((g) => (g == null ? MAINT_GRACE_SEC : g));
    // Chua tung thay app song (vao luc da bao tri) -> de graceLeft = null -> chan ngay
  }, [maintenance.enabled, userRole]);
  useEffect(() => {
    if (graceLeft == null || graceLeft <= 0) return undefined;
    const id = setTimeout(() => setGraceLeft((g) => (g == null ? null : g - 1)), 1000);
    return () => clearTimeout(id);
  }, [graceLeft]);

  /*
   * graceStarting (F-33): bao tri vua bat ma effect dem nguoc o tren CHUA kip dat graceLeft (effect
   * chay sau render). Khong tinh truong hop nay thi co dung MOT lan render "bi chan" thoang qua:
   * ca app bi go ra roi gan lai (LiveTicker, MatchReminders... goi lai API) va effect tai du lieu
   * ben duoi chay them mot lan. Dieu kien y het effect dem nguoc - chi nguoi DA thay app hoat dong
   * moi duoc dem nguoc; vao app luc dang bao tri van bi chan ngay nhu cu.
   */
  const graceStarting = maintenance.enabled && userRole !== "ADMIN" && graceLeft == null && sawAppLive.current;
  const inMaintGrace = maintenance.enabled && userRole !== "ADMIN" &&
    (graceStarting || (graceLeft != null && graceLeft > 0));
  const blockedByMaintenance = maintenance.enabled && userRole !== "ADMIN" && !inMaintGrace;

  // Bao cho lop boc fetch (api.js) biet dang bi chan -> cat cac request du lieu (khong cham
  // mang), de khong spam request + console do + goi Render suot thoi gian bao tri.
  //
  // PHAI la useLayoutEffect (F-33): React chay MOI layout effect cua mot lan commit truoc MOI
  // passive effect (useEffect) - ke ca effect mount cua component con (LiveTicker, MatchReminders...)
  // va cac hook khai bao phia tren. Dung useEffect thi khi admin vua dang nhap / bao tri vua tat,
  // cac request do chay LUC CO VAN CON BAT -> nhan 503 gia, app hien loi du da duoc phep vao.
  // F3: mo cong khoi dong SAU khi da dat co chan, de request dang cho danh gia lai dung trang thai bao tri.
  useLayoutEffect(() => {
    setMaintenanceBlocked(blockedByMaintenance);
    if (maintReady !== "unknown") releaseMaintenanceGate(maintReady);
  }, [blockedByMaintenance, maintReady]);

  // So tran sap da ma chua du doan -> huy hieu tren tab "Du doan". Dat SAU khi co blockedByMaintenance
  // (Phase 6): dang bi chan thi khong goi, het bi chan thi tu dem lai (khong doi logic bao tri).
  const { count: pendingPredictions, refresh: refreshPendingPredictions } =
    usePendingPredictions(league, userRole === "ADMIN" ? null : token, blockedByMaintenance || outsideApp);

  /*
   * Tai du lieu view (BXH / lich / ket qua / vua pha luoi / du doan).
   *
   * Phu thuoc ca blockedByMaintenance (F-33): khi bao tri vua tat (token khong doi) hoac admin
   * vua dang nhap, effect chay lai MOT lan va tai du lieu that - loadViewData() tu xoa loi cu.
   * Dang bi chan thi KHONG goi gi (khong co request nao, ke ca request gia). Loi that tu backend
   * (500, 503 that...) van hien binh thuong vi loadViewData xu ly nhu cu.
   */
  useEffect(() => {
    // Bi chan: lan tai dang cho (neu co) khong con duoc ghi vao man hinh
    if (blockedByMaintenance) { dropPendingViewData(); return; }
    // Trang gioi thieu / thong tin khong dung du lieu bong da: chi tai khi vao ung dung
    if (outsideApp) return;
    const now = Date.now();
    const rapid = now - lastSwitchRef.current < SWITCH_SETTLE_MS;
    lastSwitchRef.current = now;
    loadViewData({ delay: rapid ? SWITCH_SETTLE_MS : 0 }); // lan bam dau di ngay, bam don dap thi cho dung lai
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [league, view, token, season, blockedByMaintenance, outsideApp]);

  // Tai khoan chua xac nhan Dieu khoan / 18+ (chi hoi trong ung dung, khi da biet trang thai bao tri)
  const legal = useLegalGate({
    token,
    accountId: userId ?? userEmail,
    active: !outsideApp && maintReady !== "unknown" && !blockedByMaintenance,
  });

  // Tin nhan rieng chua doc + bao tin moi khi dang o man khac; bam vao thong bao thi mo dung cuoc chat
  const dmUnread = useDmUnread(token, !outsideApp && !blockedByMaintenance, (c) => {
    const text = c.lastHasImage && !c.lastContent ? t("social:dm.sent_image") : stripMentions(c.lastContent);
    toast.message(`${c.name}: ${text}`, {
      key: `dm-${c.userId}`,
      title: t("social:dm.with", { name: c.name }),
      onOpen: () => openMessages({ userId: c.userId, name: c.name, avatarUrl: c.avatarUrl }),
    });
  });

  // Dang ky thong bao day phai thuoc tai khoan dang dang nhap. Ghi len may chu chi khi khong con thieu xac nhan Dieu khoan
  const canWritePush = legal.status != null && !legal.needed;
  useEffect(() => {
    if (token) syncPush(token, canWritePush);
    else closeDmNotifications(); // het phien: khong de noi dung tin nhan rieng nam lai trong khay thong bao
  }, [token, canWritePush]);
  useEffect(() => {
    savePushTexts({
      image: { body: t("social:dm.sent_image") },
      locked: { title: t("social:dm.locked_title"), body: t("social:dm.locked_body") },
    });
  }, [t, lang]);

  // Banner thong bao he thong moi nhat, chay ngang dau trang (khong chan app, tat duoc).
  const [latestAnn, setLatestAnn] = useState(null);
  const [annDismissed, setAnnDismissed] = useState(
    () => Number(localStorage.getItem("ft_ann_dismissed")) || 0,
  );
  useEffect(() => {
    if (!token) { setLatestAnn(null); return undefined; }
    const load = () => fetch(`${API_BASE}/announcements`, { headers: authHeaders(token), cache: "no-store" })
      .then((r) => (r.ok ? r.json() : []))
      .then((list) => setLatestAnn(Array.isArray(list) && list.length ? list[0] : null))
      .catch(() => {});
    load();
    const id = setInterval(() => { if (!document.hidden) load(); }, 180000);
    return () => clearInterval(id);
  }, [token]);
  const showAnnBanner = latestAnn && latestAnn.id !== annDismissed;
  const dismissAnn = () => {
    if (!latestAnn) return;
    setAnnDismissed(latestAnn.id);
    try { localStorage.setItem("ft_ann_dismissed", String(latestAnn.id)); } catch { /* bo qua */ }
  };

  // Doi giai -> quay ve mua hien tai (mua "gan nhat" co the khac giua cac giai)
  const changeLeague = (code) => {
    setSeason(null);
    setAutoSeasonYear(null);
    setLeague(code);
  };

  const refreshFavorites = (currentToken) => {
    fetch(`${API_BASE}/favorites`, { headers: authHeaders(currentToken) })
      .then((res) => {
        if (!res.ok) throw new Error(`Loi ${res.status}`);
        return res.json();
      })
      .then((data) => setFavorites(data))
      .catch(() => setFavorites([]));
  };

  useEffect(() => {
    if (token) refreshFavorites(token);
    else setFavorites([]);
  }, [token]);

  /** Nhan nguyen ca AuthResponse tu backend (dang nhap thuong lan bang Google). */
  const handleAuthSuccess = (auth) => {
    const {
      token: newToken, email, role,
      hasPassword: hasPwd = true, viaGoogle: google = false,
      displayName: name = null, avatarUrl: avatar = null, userId: id = null,
    } = auth;
    localStorage.setItem("ft_token", newToken);
    localStorage.setItem("ft_email", email);
    localStorage.setItem("ft_role", role);
    localStorage.setItem("ft_has_password", String(hasPwd));
    localStorage.setItem("ft_via_google", String(google));
    if (name) localStorage.setItem("ft_display_name", name);
    if (avatar) localStorage.setItem("ft_avatar_url", avatar);
    else localStorage.removeItem("ft_avatar_url");
    if (id) localStorage.setItem("ft_user_id", String(id));
    markPushStale();
    toast.clearMessages();
    legal.resetDismissal();
    setToken(newToken);
    setUserEmail(email);
    setUserRole(role);
    setHasPassword(hasPwd);
    setViaGoogle(google);
    setDisplayName(name);
    setAvatarUrl(avatar);
    setUserId(id);
    setSessionExpired(false);
    setShowAuthForm(false);
    // Dang nhap / dang ky tu trang gioi thieu -> vao thang ung dung
    if (onLanding) enterApp();
  };

  /*
   * Doi mat khau xong, backend vo hieu MOI token cu roi cap token moi. Phai thay
   * vao localStorage ngay - khong thi request tiep theo van gui token da chet va
   * chinh nguoi vua doi mat khau bi da ra ngoai.
   * Khong dong hop thoai / doi trang: nguoi dung dang o giua trang Ho so.
   */
  const handleDisplayNameSaved = (name) => {
    localStorage.setItem("ft_display_name", name);
    setDisplayName(name);
  };

  /** url null = vua go anh, quay ve vong tron chu cai dau. */
  const handleAvatarSaved = (url) => {
    if (url) localStorage.setItem("ft_avatar_url", url);
    else localStorage.removeItem("ft_avatar_url");
    setAvatarUrl(url);
  };

  const handleTokenRenewed = (newToken, email, role, hasPwd, google) => {
    localStorage.setItem("ft_token", newToken);
    localStorage.setItem("ft_has_password", String(hasPwd));
    localStorage.setItem("ft_via_google", String(google));
    markPushStale(); // doi mat khau = may chu xoa moi dang ky thong bao; may nay con dang nhap nen gui lai
    setToken(newToken);
    setUserEmail(email);
    setUserRole(role);
    setHasPassword(hasPwd);
    setViaGoogle(google);
  };

  /**
   * Dong het cac trang phu (moi trang la 1 co rieng). Goi truoc khi mo 1 trang moi,
   * de khong phai liet ke lai tung co o moi nut dieu huong - va khong bi sot co nao
   * khi them trang moi ve sau.
   */
  const closeAllPages = () => {
    setShowForum(false);
    setFocusPostId(null);
    setPostFrom(null);
    setSelectedUserId(null);
    setSelectedTeamId(null);
    setSelectedMatchId(null);
    setShowFavorites(false);
    setShowAdmin(false);
    setShowLeaderboard(false);
    setShowMyPredictions(false);
    setShowMiniLeague(false);
    setShowProfile(false);
    setShowMessages(false);
    setShowToday(false);
    setShowUserMenu(false);
  };

  const handleLogout = () => {
    releasePush(token); // may nay thoi nhan tin nhan rieng cua tai khoan vua thoat
    endSession();
  };

  /** Xoa phien tren may nay. Het han thi CHI goi ham nay: van la may cua ho, thong bao day giu nguyen cho lan dang nhap lai. */
  const endSession = () => {
    clearSavedSession();
    toast.clearMessages();
    setToken(null);
    setUserEmail(null);
    setUserRole(null);
    // Nguoi tiep theo dang nhap tren may nay khong thay sot lai mat nguoi truoc
    // trong khoanh khac truoc khi phien moi kip nap ve
    setAvatarUrl(null);
    closeAllPages();
  };

  // Token het han GIUA CHUNG luc dang dung: tu dang xuat + bao cho nguoi dung,
  // thay vi de ho bam mai ma chi nhan loi 403 khong ro nguyen nhan.
  useEffect(() => {
    if (!token) return undefined;
    const timer = setInterval(() => {
      if (isTokenExpired(token)) {
        endSession();
        setSessionExpired(true);
      }
    }, 60000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const goToTeam = (teamId) => {
    closeAllPages();
    setSelectedTeamId(teamId);
  };

  /*
   * KHONG dong trang dang mo.
   *
   * Ho so cong khai duoc dung o dau chuoi ternary nen no phu LEN trang hien tai. Giu
   * trang do lai thi bam "Quay lai" se ve dung cho vua di - Mini League, BXH, hay Ho so.
   * Goi closeAllPages() o day thi trang nguon bi tat, quay lai roi ve thang trang chu.
   */
  const goToUser = (userId) => {
    setSelectedUserId(userId);
  };

  /** Mo dien dan o dung mot bai - dung khi bam mot dong trong chuong. */
  const goToPost = (postId) => {
    closeAllPages();
    setFocusPostId(postId);
    setShowForum(true);
  };

  const goToPostFromProfile = (postId) => {
    const from = selectedUserId ?? "me";
    goToPost(postId);
    setPostFrom(from);
  };

  const leaveForum = () => {
    setShowForum(false);
    setPostFrom(null);
    if (postFrom === "me") setShowProfile(true);
    else if (postFrom != null) setSelectedUserId(postFrom);
  };

  /** Mo hop thu (user=null) hoac mo thang hoi thoai voi mot nguoi (tu nut "Nhan tin"). */
  const openMessages = (user = null) => {
    closeAllPages();
    forgetScroll("dm-list"); // vao moi tu ngoai: danh sach bat dau tu dau, khong theo lan xem truoc
    setDmInitialUser(user);
    setShowMessages(true);
    dmUnread.refresh();
  };

  /** Trang gioi thieu -> ung dung (URL "/app"; nut lui cua trinh duyet quay lai trang gioi thieu). */
  const enterApp = () => {
    setShowAuthForm(false);
    // Lien ket chan trang bam ngay trong app: khong them muc lich su, chi ve dau trang
    if (!outsideApp) {
      window.scrollTo({ top: 0, behavior: "instant" });
      return;
    }
    setEntry("app");
    pushEntry("app");
  };

  /** Loi tat tu trang gioi thieu: goi dung cac handler co san cua app, khong them duong di moi. */
  const enterAppAt = (page) => {
    closeAllPages();
    if (page === "today") setShowToday(true);
    else if (page === "predict") setView("predict");
    else if (page === "standings") setView("standings");
    else if (page === "leaderboard") setShowLeaderboard(true);
    else if (page === "forum") {
      setShowForum(true);
      forumUnread.markSeen();
    } else if (page === "miniLeague") setShowMiniLeague(true);
    enterApp();
  };

  /** Thuong hieu o dau trang va lien ket chan trang -> trang gioi thieu; khong dung toi phien dang nhap. */
  const openLanding = () => {
    setEntry("landing");
    pushEntry("landing");
  };

  /** Trang thong tin (chan trang, trang gioi thieu, hoac tu trang thong tin khac). */
  const openInfo = (page) => {
    if (entry === "info" && page === infoPage) {
      window.scrollTo({ top: 0, behavior: "instant" });
      return;
    }
    setShowAuthForm(false);
    setInfoPage(page);
    setEntry("info");
    pushEntry("info", page);
  };

  const openLandingAuth = (mode) => {
    setAuthMode(mode);
    setShowAuthForm(true);
  };

  // Nut lui / tien cua trinh duyet giua trang gioi thieu va ung dung. Chi nghe, khong goi backend.
  useEffect(() => {
    tagHistory(start.entry);
    if (start.page) enterAppAt(start.page);
    const onPop = (e) => {
      markBack();
      setShowAuthForm(false);
      setInfoPage(infoPageFromPath());
      setEntry(entryFromHistory(e.state));
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Da vao app -> lan sau mo "/" vao thang app.
  useLayoutEffect(() => {
    if (entry === "app") rememberAppVisit();
  }, [entry]);

  /*
   * Doi man thi bat dau tu dau trang, quay lai thi ve dung cho cu (scroll.js). Khoa man theo DUNG thu tu uu tien cua khoi hien
   * noi dung ben duoi. Doi giai / tab du lieu o trang chu khong phai doi man -> giu do cuon nhu cu.
   */
  const screenKey =
    entry === "info" ? `info:${infoPage}`
      : entry !== "app" ? entry
      : selectedUserId != null ? `user:${selectedUserId}`
      : selectedTeamId != null ? `team:${selectedTeamId}`
      : selectedMatchId != null ? `match:${selectedMatchId}`
      : showFavorites ? "favorites"
      : showAdmin ? "admin"
      : showLeaderboard ? "leaderboard"
      : showMyPredictions ? "history"
      : showMessages ? "messages"
      : showForum ? `forum:${focusPostId ?? "feed"}`
      : showMiniLeague ? "mini"
      : showProfile ? "profile"
      : showToday ? "today"
      : "home";
  useScreenScroll(screenKey);
  const goBack = (close) => () => {
    markBack();
    close();
  };

  useEffect(() => {
    if (entry === "app") leaveProfilePath(selectedUserId);
  }, [entry, selectedUserId]);

  /*
   * Mo tu thong bao day: URL ?post=<id> -> mo dien dan o dung bai do, roi don query
   * khoi URL (de F5 khong mo lai). Chi chay MOT lan khi mount.
   */
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const postId = params.get("post");
    const dm = params.get("dm");
    if (postId && /^\d+$/.test(postId)) {
      goToPost(Number(postId));
      window.history.replaceState({}, "", window.location.pathname);
    } else if (dm != null) {
      // Tu thong bao tin nhan: mo dung cuoc chat do (chi biet id; ten va anh lay tu hop thu)
      openMessages(/^\d+$/.test(dm) ? { userId: Number(dm) } : null);
      window.history.replaceState({}, "", window.location.pathname);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Cham xanh cua CHINH MINH tren avatar header. Dang mo app = dang online, nen chi phu
  // thuoc tuy chon BAT/TAT (lay thang tu cai dat, va cap nhat ngay khi gat cong tac).
  const [myStatusOn, setMyStatusOn] = useState(true);
  useEffect(() => {
    if (!token) return undefined;
    fetch(`${API_BASE}/presence/settings`, { headers: authHeaders(token) })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setMyStatusOn(d ? Boolean(d.showOnlineStatus) : true))
      .catch(() => {});
    const onChange = (e) => setMyStatusOn(Boolean(e.detail));
    window.addEventListener("ft-presence-changed", onChange);
    return () => window.removeEventListener("ft-presence-changed", onChange);
  }, [token]);

  // Nhip tim "dang hoat dong": bao may chu minh online moi 30s khi mo app (bo qua khi tab an)
  useEffect(() => {
    if (!token) return undefined;
    const ping = () => {
      if (document.hidden) return;
      fetch(`${API_BASE}/presence/ping`, { method: "POST", headers: authHeaders(token) }).catch(() => {});
    };
    ping();
    // Ping lai ngay khi quay lai tab, de online cua minh "song" lai nhanh cho ben kia
    const onVisible = () => { if (!document.hidden) ping(); };
    document.addEventListener("visibilitychange", onVisible);
    const timer = setInterval(ping, 60000);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", onVisible); };
  }, [token]);

  // KHONG dong trang "Hom nay" o day: MatchDetail duoc uu tien hien truoc trong chuoi
  // ternary ben duoi, nen giu showToday=true de bam "Quay lai" se ve dung trang Hom nay.
  const goToMatch = (matchId) => {
    setShowFavorites(false);
    setShowLeaderboard(false);
    setShowMyPredictions(false);
    setShowProfile(false);
    setSelectedTeamId(null);
    setSelectedMatchId(matchId);
  };

  /*
   * Muc dang mo tren thanh dieu huong chinh. CHI SUY RA tu cac co hien trang san co, theo
   * DUNG thu tu uu tien cua khoi hien noi dung ben duoi (ho so/doi/tran/... de len truoc) -
   * khong them state moi, khong doi cach chuyen trang.
   */
  const activeNav =
    selectedUserId != null || selectedTeamId != null || selectedMatchId != null ||
    showFavorites || showAdmin
      ? null
      : showLeaderboard
        ? "leaderboard"
        : showMyPredictions || showMessages
          ? null
          : showForum
            ? "forum"
            : showMiniLeague
              ? "mini"
              : showProfile
                ? null
                : showToday
                  ? "today"
                  : null;

  // Trang chu du lieu (khong mo trang con nao) hoac trang Hom nay -> khung noi dung rong
  const onHomeViews =
    selectedUserId == null && selectedTeamId == null && selectedMatchId == null &&
    !showFavorites && !showAdmin && !showLeaderboard && !showMyPredictions &&
    !showMessages && !showForum && !showMiniLeague && !showProfile && !showToday;
  const wideLayout = onHomeViews || activeNav === "today";

  // Bon trang chinh: handler giu nguyen y het cac nut cu
  const primaryNav = [
    {
      key: "today",
      icon: "today",
      label: t("common:nav.today"),
      onClick: () => {
        closeAllPages();
        setShowToday(true);
      },
    },
    {
      key: "leaderboard",
      icon: "trophy",
      label: t("common:nav.leaderboard"),
      onClick: () => {
        closeAllPages();
        setShowLeaderboard(true);
      },
    },
    {
      key: "mini",
      icon: "shield",
      label: t("common:nav.mini_league"),
      onClick: () => {
        closeAllPages();
        setShowMiniLeague(true);
      },
    },
    {
      key: "forum",
      icon: "community",
      label: t("common:nav.forum"),
      badge: forumUnread.count,
      onClick: () => {
        closeAllPages();
        setShowForum(true);
        // Mo ra la coi nhu da xem - so tat ngay, khong doi tai xong
        forumUnread.markSeen();
      },
    },
  ];

  /* variant "bar": nam tren hang dinh (man hinh rong); "row": hang rieng ben duoi (man hinh hep).
     Hai ban khong bao gio cung hien - CSS an mot ban bang display:none. */
  const renderPrimaryNav = (variant) => (
    <ul className={`ft-pnav ft-pnav-${variant}`}>
      {primaryNav.map((item) => (
        <li key={item.key}>
          <button
            type="button"
            className={activeNav === item.key ? "ft-pnav-btn active" : "ft-pnav-btn"}
            aria-current={activeNav === item.key ? "page" : undefined}
            data-nav={item.key}
            onClick={item.onClick}
          >
            <Icon name={item.icon} size={18} />
            <span className="ft-pnav-label">{item.label}</span>
            {item.badge > 0 && <span className="ft-tab-badge">{item.badge}</span>}
          </button>
        </li>
      ))}
    </ul>
  );

  const currentLeague = LEAGUES.find((l) => l.code === league);
  // Vd 2025 -> "2025/26"
  const formatSeasonRange = (startYear) => `${startYear}/${String(startYear + 1).slice(2)}`;

  /**
   * Trang Ho so cua chinh minh. Co HAI duong vao nen tach ra mot cho:
   * - Menu tai khoan -> Quay lai la dong trang, ve trang chu
   * - Bam vao ten/anh CUA CHINH MINH o Cong dong, BXH, chat... -> Quay lai phai tra ve
   *   dung trang dang doc do, y het khi xem ho so nguoi khac
   */
  const renderMyProfile = (onBack) => (
    <Suspense fallback={<Loading />}><Profile
      token={token}
      userId={userId}
      userEmail={userEmail}
      hasPassword={hasPassword}
      viaGoogle={viaGoogle}
      displayName={displayName}
      avatarUrl={avatarUrl}
      isAdmin={userRole === "ADMIN"}
      onAvatarSaved={handleAvatarSaved}
      onDisplayNameSaved={handleDisplayNameSaved}
      onSelectUser={goToUser}
      onMessage={openMessages}
      onSelectPost={goToPostFromProfile}
      online={myStatusOn}
      onTokenRenewed={handleTokenRenewed}
      favorites={favorites}
      onBack={onBack}
      onSelectTeam={goToTeam}
      onGoToMiniLeague={() => {
        closeAllPages();
        setShowMiniLeague(true);
      }}
    /></Suspense>
  );

  // Dai bao tri (dem nguoc / canh bao admin): luon nam TRONG thanh dinh dau trang (ung dung, gioi thieu, thong tin)
  // de day hang thuong hieu xuong, khong de len no
  const maintBanners = (
    <>
      {/* Dem nguoc bao truoc khi phu kin - cho nguoi dang thao tac kip hoan tat */}
      {inMaintGrace && (
        <div className="ft-maint-grace" role="status">
          <Icon name="alert" size={17} />
          <span>{t("system:maint.grace", { s: graceLeft })}</span>
        </div>
      )}

      {/* Dai canh bao cho ADMIN khi dang bat bao tri (admin van dung app binh thuong) */}
      {maintenance.enabled && userRole === "ADMIN" && (
        <div className="ft-maint-adminbar">
          <Icon name="wrench" size={16} />
          <span>{t("system:maint.admin_active")}</span>
        </div>
      )}
    </>
  );

  const infoScreen = (
    <>
      <Suspense fallback={<BootScreen />}>
        <InfoPage
          banner={maintBanners}
          page={infoPage}
          display={{ lang, setLang, theme, setTheme }}
          onEnter={enterAppAt}
          onOpenInfo={openInfo}
          onOpenLanding={openLanding}
          onAbout={() => setShowAbout(true)}
        />
      </Suspense>
      {showAbout && (
        <Suspense fallback={null}>
          <AboutDialog onClose={() => setShowAbout(false)} />
        </Suspense>
      )}
      <Toaster />
      <ConfirmDialog />
    </>
  );

  return (
    <>
      {entry === "info" && isLegalPage(infoPage) ? (
        /* TRANG PHAP LY mo tu trong app: noi dung tinh, doc duoc ca khi bao tri. Roi trang -> lai qua cong bao tri ben duoi. */
        infoScreen
      ) : blockedByMaintenance ? (
        /* BAO TRI: thay the TOAN BO app bang man hinh bao tri (khong phai lop phu de lo app
           ben duoi, nen khong the lach vao). Loi vao kin dao cho admin: bam bieu tuong bua ->
           form dang nhap NOI LEN tren man bao tri; dang nhap xong neu la ADMIN thi vao binh thuong. */
        <>
          <MaintenanceScreen
            message={maintenance.message}
            onOpenInfo={openInfo}
            /* LUON cho mo form: ai thay man bao tri deu la non-admin (admin da tu bo qua).
               Ke ca dang dang nhap bang tai khoan thuong van phai mo duoc de dang nhap LAI
               bang tai khoan admin - khong thi se ket, khong doi duoc tai khoan. */
            onLogin={() => setShowAuthForm(true)}
          />
          {showAuthForm && (
            <Modal onClose={() => setShowAuthForm(false)} label={t("common:nav.login")} size="md">
              <AuthPanel onSuccess={handleAuthSuccess} />
            </Modal>
          )}
          <Toaster />
          <ConfirmDialog />
        </>
      ) : onLanding ? (
        /* TRANG GIOI THIEU: nam SAU cong bao tri. Chua biet trang thai bao tri -> chi co man cho, khong lo noi dung. */
        maintReady === "unknown" ? (
          <BootScreen />
        ) : (
          <>
            <Suspense fallback={<BootScreen />}>
              <Landing
                banner={maintBanners}
                scrolled={scrolled}
                signedIn={!!userEmail}
                display={{ lang, setLang, theme, setTheme }}
                onEnter={enterAppAt}
                onLogin={() => openLandingAuth("login")}
                onRegister={() => openLandingAuth("register")}
                onSelectLeague={(code) => {
                  if (code !== league) changeLeague(code);
                  setView("standings");
                  enterAppAt();
                }}
                onSelectTeam={(teamId) => {
                  goToTeam(teamId);
                  enterApp();
                }}
                onAbout={() => setShowAbout(true)}
                onOpenInfo={openInfo}
              />
            </Suspense>
            {showAuthForm && !userEmail && (
              <Modal onClose={() => setShowAuthForm(false)} label={t("common:nav.login")} size="md">
                <AuthPanel onSuccess={handleAuthSuccess} initialMode={authMode} />
              </Modal>
            )}
            {showAbout && (
              <Suspense fallback={null}>
                <AboutDialog onClose={() => setShowAbout(false)} />
              </Suspense>
            )}
            <Toaster />
            <ConfirmDialog />
          </>
        )
      ) : entry === "info" ? (
        /* TRANG THONG TIN: cung cong bao tri nhu trang gioi thieu, khong goi du lieu bong da */
        maintReady === "unknown" ? <BootScreen /> : infoScreen
      ) : (
      <>
        {/* Anh nen giai chi tai SAU khi biet trang thai bao tri (cung cong khoi dong voi request du lieu):
            dang bao tri thi app bi thay bang man bao tri -> khong tai anh nao */}
        <PitchBackdrop league={maintReady !== "unknown" ? league : null} />

        {/* Banner thong bao he thong moi nhat - noi bat, chay ngang dau trang, tat duoc */}
        {showAnnBanner && (
          <div className="ft-ann-banner">
            <Icon name="megaphone" size={18} className="ft-ann-icon" />
            <div className="ft-ann-marquee">
              <span className="ft-ann-marquee-text">
                <strong>{latestAnn.title}</strong>
                {latestAnn.body ? ` — ${latestAnn.body}` : ""}
              </span>
            </div>
            <button type="button" className="ft-ann-banner-x" onClick={dismissAnn}
              aria-label={t("notifications:ann.dismiss")} title={t("notifications:ann.dismiss")}>
              <Icon name="close" size={16} />
            </button>
          </div>
        )}

        {/* ===== Thanh dieu huong =====
            Hang DINH (sticky) chi gom thuong hieu + nut dieu khien, de tren dien thoai no con
            ~56px. Bon trang chinh nam ngay tren hang (man hinh rong) hoac tren mot hang rieng
            KHONG dinh ngay ben duoi (man hinh hep) - van thay ngay, khong phai mo menu.
            navbarRef do DUNG phan dinh -> --ft-navbar-h cho tieu de bang dinh. */}
        <nav
          ref={navbarRef}
          className={scrolled ? "ft-navbar scrolled" : "ft-navbar"}
          aria-label={t("common:nav.main_label")}
        >
          {maintBanners}
          <div className="ft-container ft-navbar-row">
            <button type="button" className="ft-navbar-brand" aria-label={t("common:nav.welcome")} onClick={openLanding}>
              <span className="ft-ball">
                <FootballMark size={30} />
              </span>
              <span className="ft-brand-text">
                <span className="ft-brand">
                  <span className="ft-brand-l1">{t("common:app.name_l1")}</span>{" "}
                  <span className="ft-brand-l2">{t("common:app.name_l2")}</span>
                </span>
              </span>
            </button>

            {renderPrimaryNav("bar")}

            <div className="ft-navbar-tools">
              <DisplayControls lang={lang} setLang={setLang} theme={theme} setTheme={setTheme} />
              <span className="ft-navbar-sep" aria-hidden="true" />
              {/* Nhac tran cua doi dang theo doi - thay cho email nhac tran */}
              <MatchReminders token={token} myUserId={userId} onSelectMatch={goToMatch}
                onSelectUser={goToUser} onSelectPost={goToPost} />
              {userEmail ? (
                <div
                  className="ft-user-menu"
                  tabIndex={-1}
                  onBlur={(e) => {
                    if (!e.currentTarget.contains(e.relatedTarget)) {
                      setShowUserMenu(false);
                    }
                  }}
                  onKeyDown={(e) =>
                    handleMenuKeys(e, {
                      open: showUserMenu,
                      close: () => setShowUserMenu(false),
                      trigger: e.currentTarget.querySelector(".ft-user-btn"),
                      panel: e.currentTarget.querySelector(".ft-user-menu-panel"),
                    })
                  }
                >
                  {/*
                   * Email dai lam phinh ca thanh nav -> chi hien avatar o day,
                   * dia chi day du nam trong dau muc cua menu khi mo ra.
                   */}
                  <button
                    type="button"
                    className="ft-user-btn"
                    onClick={() => setShowUserMenu((v) => !v)}
                    title={userEmail}
                    aria-label={`${t("account:account.menu")}: ${userEmail}${dmUnread.count > 0 ? `, ${t("social:dm.unread_count", { count: dmUnread.count })}` : ""}`}
                    aria-expanded={showUserMenu}
                    aria-controls="ft-account-menu"
                  >
                    <span className="ft-user-avatar">
                      {avatarUrl ? (
                        <span className="ft-user-avatar-clip">
                          <img src={avatarUrl} alt="" width="30" height="30" />
                        </span>
                      ) : (
                        userEmail.charAt(0).toUpperCase()
                      )}
                      {/* Cham xanh khi minh dang online (an neu tat trong cai dat) */}
                      {myStatusOn && <span className="ft-online-dot" />}
                      {/* Cham do khi co tin nhan chua doc - thay cho nut Tin nhan rieng */}
                      {dmUnread.count > 0 && <span className="ft-user-dot" />}
                    </span>
                    {userRole === "ADMIN" && (
                      <span className="ft-user-role" title={t("admin:role.admin")}>
                        {/* Man hep (< 390px): chi hien bieu tuong de "Quan tri vien" khong day ten thuong hieu; chu van doc duoc (visually hidden) */}
                        <Icon name="admin" size={12} className="ft-user-role-icon" />
                        <span className="ft-user-role-text">{t("admin:role.admin")}</span>
                      </span>
                    )}
                    <Icon name="chevron-down" size={14} className="ft-user-caret" />
                  </button>

                  {showUserMenu && (
                    <div id="ft-account-menu" className="ft-user-menu-panel ft-fade">
                      <div className="ft-user-menu-header" title={userEmail}>
                        {userEmail}
                      </div>
                      <button
                        type="button"
                        className="ft-user-menu-item"
                        onClick={() => {
                          setShowUserMenu(false);
                          openMessages();
                        }}
                      >
                        <Icon name="mail" size={17} />
                        <span>{t("social:dm.nav")}</span>
                        {dmUnread.count > 0 && (
                          <span className="ft-tab-badge ms-auto">{dmUnread.count}</span>
                        )}
                      </button>
                      <button
                        type="button"
                        className="ft-user-menu-item"
                        onClick={() => {
                          closeAllPages();
                          setShowProfile(true);
                        }}
                      >
                        <Icon name="user" size={17} />
                        <span>{t("common:nav.profile")}</span>
                      </button>
                      <button
                        type="button"
                        className="ft-user-menu-item"
                        onClick={() => {
                          closeAllPages();
                          setShowFavorites(true);
                        }}
                      >
                        <Icon name="star" size={17} />
                        <span>{t("common:nav.favorites")}</span>
                        <span className="ft-user-menu-count ms-auto">{favorites.length}</span>
                      </button>
                      {userRole !== "ADMIN" && (
                        <button
                          type="button"
                          className="ft-user-menu-item"
                          onClick={() => {
                            closeAllPages();
                            setShowMyPredictions(true);
                          }}
                        >
                          <Icon name="history" size={17} />
                          <span>{t("common:nav.history")}</span>
                        </button>
                      )}
                      {userRole === "ADMIN" && (
                        <button
                          type="button"
                          className="ft-user-menu-item"
                          onClick={() => {
                            closeAllPages();
                            setShowAdmin(true);
                          }}
                        >
                          <Icon name="admin" size={17} />
                          <span>{t("common:nav.admin")}</span>
                        </button>
                      )}
                      {legal.needed && (
                        <button
                          type="button"
                          className="ft-user-menu-item"
                          onClick={(e) => {
                            // Muc nay bien mat cung menu: dong hop thoai thi focus ve nut tai khoan
                            e.currentTarget.closest(".ft-user-menu").querySelector(".ft-user-btn").focus();
                            setShowUserMenu(false);
                            legal.review();
                          }}
                        >
                          <Icon name="shield-check" size={17} />
                          <span>{t("account:legal.menu")}</span>
                        </button>
                      )}
                      <div className="ft-user-menu-divider" />
                      <button
                        type="button"
                        className="ft-user-menu-item ft-user-menu-item-danger"
                        onClick={() => {
                          setShowUserMenu(false);
                          handleLogout();
                        }}
                      >
                        <Icon name="logout" size={17} />
                        <span>{t("common:nav.logout")}</span>
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <button
                  type="button"
                  className="ft-login-btn"
                  onClick={() => setShowAuthForm((v) => !v)}
                >
                  <Icon name="user" size={17} />
                  <span>{t("common:nav.login")}</span>
                </button>
              )}
            </div>
          </div>
        </nav>

        {/* Hang dieu huong thu hai cho man hinh hep (KHONG dinh). Man hinh rong da co ban tren hang dinh. */}
        <nav className="ft-subnav" aria-label={t("common:nav.main_label")}>
          <div className="ft-container">{renderPrimaryNav("row")}</div>
        </nav>

        {/* Nhac xac nhan Dieu khoan / 18+: nam trong dong chay cua trang, ngay duoi dau trang (dai bao tri nam trong dau trang) */}
        <LegalBanner show={legal.bannerVisible} outstanding={legal.status?.outstanding}
          onReview={legal.review} onDismiss={legal.dismiss} />

        {/* Dan ngay duoi navbar, khong co khe ho - navbar da bo mb-4 de nhuong cho.
            Trai mua giai thi LiveTicker tu tra null, luc do khoang cach van nhu cu
            nho mt-4 cua khoi noi dung ben duoi. */}
        <LiveTicker onSelectMatch={goToMatch} />

        {/* Trang du lieu (BXH, lich, ket qua, vua pha luoi, so sanh, du doan, Hom nay) duoc rong
            theo man hinh; cac trang doc/nhap lieu (dien dan, tin nhan, ho so...) giu khung 960px
            nhu cu de dong chu khong dai qua. Chi doi be rong, khong doi noi dung. */}
        <main
          id="ft-main"
          className={
            wideLayout
              ? "container ft-container ft-main mt-4 pb-4"
              : "container ft-container ft-main ft-main-narrow mt-4 pb-4"
          }
        >
          {sessionExpired && !userEmail && (
            <div className="alert alert-warning d-flex align-items-center gap-2 ft-fade">
              <Icon name="lock" size={20} />
              <span className="flex-grow-1">{t("errors:session.expired")}</span>
              <button
                className="btn btn-sm btn-primary"
                onClick={() => {
                  setSessionExpired(false);
                  setShowAuthForm(true);
                }}
              >
                {t("account:auth.login_btn")}
              </button>
            </div>
          )}

          {selectedUserId != null ? (
            /* Bam vao chinh minh -> trang Ho so day du (co cai dat, doi yeu thich...),
               khong phai ban rut gon danh cho nguoi la nhin vao */
            selectedUserId === userId ? (
              renderMyProfile(goBack(() => setSelectedUserId(null)))
            ) : (
              <Suspense fallback={<Loading />}><PublicProfile
                key={selectedUserId}
                userId={selectedUserId}
                token={token}
                onBack={goBack(() => setSelectedUserId(null))}
                onMessage={openMessages}
                onSelectPost={goToPostFromProfile}
              /></Suspense>
            )
          ) : selectedTeamId != null ? (
            <Suspense fallback={<Loading />}><TeamDetail
              teamId={selectedTeamId}
              onBack={goBack(() => setSelectedTeamId(null))}
              token={token}
              favorites={favorites}
              onFavoritesChange={() => refreshFavorites(token)}
              onSelectMatch={goToMatch}
            /></Suspense>
          ) : selectedMatchId != null ? (
            <Suspense fallback={<Loading />}><MatchDetail
              matchId={selectedMatchId}
              onBack={goBack(() => setSelectedMatchId(null))}
              token={token}
            /></Suspense>
          ) : showFavorites ? (
            <Suspense fallback={<Loading />}><FavoritesList
              favorites={favorites}
              onSelectTeam={goToTeam}
              onBack={goBack(() => setShowFavorites(false))}
            /></Suspense>
          ) : showAdmin ? (
            <Suspense fallback={<Loading />}><AdminUsers
              token={token}
              currentEmail={userEmail}
              onBack={goBack(() => setShowAdmin(false))}
            /></Suspense>
          ) : showLeaderboard ? (
            <Suspense fallback={<Loading />}><LeaderboardView
              token={token}
              myUserId={userId}
              onSelectUser={goToUser}
              onBack={goBack(() => setShowLeaderboard(false))}
            /></Suspense>
          ) : showMyPredictions ? (
            <Suspense fallback={<Loading />}><MyPredictionsHistory
              token={token}
              onBack={goBack(() => setShowMyPredictions(false))}
            /></Suspense>
          ) : showMessages ? (
            <Suspense fallback={<Loading />}><Messages
              token={token}
              myName={displayName}
              myAvatar={avatarUrl}
              initialUser={dmInitialUser}
              unread={dmUnread.count}
              onRead={dmUnread.refresh}
              onBack={goBack(() => { setShowMessages(false); dmUnread.refresh(); })}
              onSelectUser={(id, peer) => {
                // Xem ho so tu trong cuoc chat: quay lai thi mo dung cuoc chat do, khong roi ve danh sach
                setDmInitialUser(peer);
                goToUser(id);
              }}
            /></Suspense>
          ) : showForum ? (
            <Suspense fallback={<Loading />}><Forum
              token={token}
              myName={displayName}
              myAvatar={avatarUrl}
              myUserId={userId}
              isAdmin={userRole === "ADMIN"}
              focusPostId={focusPostId}
              onClearFocus={() => setFocusPostId(null)}
              onBack={goBack(leaveForum)}
              onSelectUser={goToUser}
            /></Suspense>
          ) : showMiniLeague ? (
            <Suspense fallback={<Loading />}><MiniLeague token={token} isAdmin={userRole === "ADMIN"} onBack={goBack(() => setShowMiniLeague(false))}
              onSelectUser={goToUser} myUserId={userId} /></Suspense>
          ) : showProfile ? (
            renderMyProfile(goBack(() => setShowProfile(false)))
          ) : showToday ? (
            <Suspense fallback={<Loading />}><TodayMatches
              onBack={goBack(() => setShowToday(false))}
              onSelectMatch={goToMatch}
              favorites={favorites}
            /></Suspense>
          ) : (
            <>
              {/* Chon giai: moi nut mang data-league -> mau rieng cua giai (L3), khong theo accent */}
              <TabStrip
                className="ft-league-tabs ft-comp-tabs"
                innerRef={leagueTabsRef}
                activeKey={league}
                label={t("football:league.tabs_label")}
                data-league={league}
              >
                {LEAGUES.map((l) => (
                  <button
                    type="button"
                    key={l.code}
                    data-league={l.code}
                    className={l.code === league ? "ft-comp-tab active" : "ft-comp-tab"}
                    aria-pressed={l.code === league}
                    onClick={() => changeLeague(l.code)}
                  >
                    <span className="ft-comp-badge" aria-hidden="true">{l.short}</span>
                    {l.name}
                  </button>
                ))}
              </TabStrip>

              <div className="ft-view-bar">
                <TabStrip
                  className="ft-view-tabs"
                  innerRef={viewTabsRef}
                  activeKey={view}
                  label={t("football:view.tabs_label")}
                >
                  {VIEWS.map((v) => (
                    <button
                      type="button"
                      key={v.key}
                      className={v.key === view ? "ft-vtab active" : "ft-vtab"}
                      aria-pressed={v.key === view}
                      onClick={() => setView(v.key)}
                    >
                      <Icon name={v.icon} size={17} />
                      {t(v.nameKey)}
                      {/* Chi tab Du doan moi co huy hieu, va chi khi that su con tran chua doan */}
                      {v.key === "predict" && pendingPredictions > 0 && (
                        <span
                          className="ft-tab-badge"
                          title={t("predictions:predict.pending_hint")}
                        >
                          {pendingPredictions}
                        </span>
                      )}
                    </button>
                  ))}
                </TabStrip>
                {autoSeasonYear != null &&
                  (view === "standings" || view === "scorers" || view === "compare") && (
                  <label className="ft-season-select">
                    <Icon name="calendar" size={16} />
                    <span className="visually-hidden">{t("football:season.label_prefix")}</span>
                    <select
                      className="ft-season-badge"
                      value={season ?? ""}
                      onChange={(e) =>
                        setSeason(e.target.value ? Number(e.target.value) : null)
                      }
                      title={t("football:season.label_prefix")}
                    >
                      <option value="">
                        {formatSeasonRange(autoSeasonYear)} ({t("football:season.current_suffix")})
                      </option>
                      <option value={autoSeasonYear - 1}>{formatSeasonRange(autoSeasonYear - 1)}</option>
                      <option value={autoSeasonYear - 2}>{formatSeasonRange(autoSeasonYear - 2)}</option>
                    </select>
                    <Icon name="chevron-down" size={14} className="ft-season-caret" />
                  </label>
                )}
              </div>

              {/* Chi hien trong ky nghi giua hai mua - tu an khi giai da khoi tranh */}
              <SeasonBreak
                league={league}
                seasonStart={seasonStart}
                onSelectTeam={setSelectedTeamId}
              />

              {/* showLoading chi tat trong effect (sau khi ve) -> them "&& loading" de khung xuong khong
                  cung hien MOT khung hinh voi du lieu (day noi dung xuong roi nhay len = CLS, Phase 8) */}
              {waitingQuota && <QuotaWait until={quotaWait.until} />}
              {showLoading && loading && !waitingQuota && <Loading variant={LOADING_VARIANT[view]} league={currentLeague} art={maintReady !== "unknown"} />}
              {showLoading && loading && slowLoading && !waitingQuota && (
                <div className="ft-loading-note ft-fade" role="status">
                  <span className="ft-loading-note-title">{t("common:loading.slow")}</span>
                  <span className="ft-loading-note-hint">{t("common:loading.slow_hint")}</span>
                </div>
              )}
              {error && resultKey === viewKey && (
                <ErrorState error={error} prefix={t("errors:error.prefix")} />
              )}

              {/* Doi key -> React thay the ca cay con -> hieu ung xuat hien chay lai.
                  Co ca season, neu khong thi doi mua giai se thay so lang le, khong co chuyen canh. */}
              {/* resultKey === viewKey: khong bao gio hien du lieu cua giai/mua/view khac duoi tieu de hien tai */}
              {!loading && !error && resultKey === viewKey && (
                <div className="ft-fade" key={`${league}-${view}-${season ?? "auto"}`}>
                  {stale && <StaleNote fetchedAt={fetchedAt} />}
                  {view === "standings" && (
                    <StandingsTable
                      rows={data}
                      zones={currentLeague?.zones}
                      league={currentLeague}
                      onSelectTeam={setSelectedTeamId}
                      fetchedAt={fetchedAt}
                    />
                  )}
                  {view === "scorers" && (
                    <ScorersTable
                      scorers={data}
                      onSelectTeam={setSelectedTeamId}
                    />
                  )}
                  {view === "compare" && (
                    <CompareTeams
                      rows={data}
                      onSelectTeam={setSelectedTeamId}
                    />
                  )}
                  {view === "predict" && (
                    <PredictionsView
                      matches={data}
                      token={token}
                      isAdmin={userRole === "ADMIN"}
                      onRefresh={() => {
                        // Lam moi NGAM: cap nhat diem/du doan tai cho, khong chop spinner
                        loadViewData({ silent: true });
                        // Dat xong mot du doan -> huy hieu phai giam ngay, khong doi doi giai
                        refreshPendingPredictions();
                      }}
                      onSelectMatch={goToMatch}
                    />
                  )}
                  {(view === "upcoming" || view === "results") && (
                    <MatchList
                      matches={data}
                      showScore={view === "results"}
                      onSelectMatch={goToMatch}
                    />
                  )}

                  {/* Tu an o cac view backend khong gan header (vd So sanh doi, Du doan).
                      Rieng BXH da tu hien "cap nhat luc" ngay tren hang chu thich. */}
                  {view !== "standings" && <DataFreshness fetchedAt={fetchedAt} />}
                </div>
              )}
            </>
          )}
        </main>

        {/* Chan trang chung (LP-04): giu nut tuong 3D (F-38), hop thoai ghi cong anh va loi ve trang gioi thieu */}
        <SiteFooter
          onEnter={enterAppAt}
          onOpenInfo={openInfo}
          onOpenLanding={openLanding}
          onAbout={() => setShowAbout(true)}
          onStatue={() => window.dispatchEvent(new Event("ft-open-statue"))}
        />

        {/*
          Tuong CR7 nam trong ngan keo, mac dinh DONG.
          Khong mount Statue3D thi ca goi three.js (578KB) lan file .glb (8,25MB) deu
          khong duoc tai - do la ly do chinh de cat no di, ngoai chuyen no xoay lien
          tuc gay xao nhang khi dang doc so lieu.
        */}
        {/*
          Dang nhap nam trong hop thoai chu khong chen giua trang: chen vao thi form
          day bang xep hang xuong duoi va nguoi dung mat cho dang doc.
        */}
        {showAuthForm && !userEmail && (
          <Modal
            onClose={() => setShowAuthForm(false)}
            label={t("common:nav.login")}
            size="md"
          >
            <AuthPanel onSuccess={handleAuthSuccess} />
          </Modal>
        )}

        {showAbout && (
          <Suspense fallback={null}>
            <AboutDialog onClose={() => setShowAbout(false)} />
          </Suspense>
        )}

        {legal.dialogOpen && (
          <LegalGate token={token} status={legal.status} onSaved={legal.saved} onClose={legal.closeDialog} onLogout={handleLogout} />
        )}

        <StatueDrawer />
        <Toaster />
        <ConfirmDialog />
        <ScrollTopButton />
        <PullToRefresh onRefresh={loadViewData} />
      </>
      )}
    </>
  );
}
