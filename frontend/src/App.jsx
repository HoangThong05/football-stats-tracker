import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  API_BASE,
  endpointFor,
  authHeaders,
  isTokenExpired,
  loadSavedSession,
  clearSavedSession,
  setMaintenanceBlocked,
} from "./api";
import { LEAGUES, VIEWS } from "./constants";
import { LanguageContext, translations } from "./i18n";
import { useSlidingIndicator } from "./useSlidingIndicator";
import { usePendingPredictions } from "./usePendingPredictions";
import { useForumUnread } from "./useForumUnread";
import Loading from "./components/Loading";
import AuthPanel from "./components/AuthPanel";
import MaintenanceScreen from "./components/MaintenanceScreen";
import { applyAccent, savedAccent } from "./theme";
import AdminUsers from "./components/AdminUsers";
import FavoritesList from "./components/FavoritesList";
import LeaderboardView from "./components/LeaderboardView";
import MyPredictionsHistory from "./components/MyPredictionsHistory";
import StandingsTable from "./components/StandingsTable";
import CompareTeams from "./components/CompareTeams";
import MatchReminders from "./components/MatchReminders";
import PublicProfile from "./components/PublicProfile";
import Messages from "./components/Messages";
import { useDmUnread } from "./useDmUnread";
import Forum from "./components/Forum";
import ScorersTable from "./components/ScorersTable";
import TeamDetail from "./components/TeamDetail";
import MatchDetail from "./components/MatchDetail";
import MatchList from "./components/MatchList";
import PredictionsView from "./components/PredictionsView";
import MiniLeague from "./components/MiniLeague";
import Profile from "./components/Profile";
import TodayMatches from "./components/TodayMatches";
import Football3D from "./components/Football3D";
import StatueDrawer from "./components/StatueDrawer";
import Modal from "./components/Modal";
import PitchBackdrop from "./components/PitchBackdrop";
import LiveTicker from "./components/LiveTicker";
import Toaster from "./components/Toaster";
import ConfirmDialog from "./components/ConfirmDialog";
import ScrollTopButton from "./components/ScrollTopButton";
import PullToRefresh from "./components/PullToRefresh";
import SeasonBreak from "./components/SeasonBreak";
import DataFreshness from "./components/DataFreshness";

export default function App() {
  const [league, setLeague] = useState("PL");
  const [view, setView] = useState("standings");
  const [data, setData] = useState([]);
  // season = null -> "mua hien tai" (tu dong). autoSeasonYear = nam bat dau mua hien tai
  // (suy tu seasonLabel cua lan fetch tu dong gan nhat), dung de dung danh sach 2 mua truoc do.
  const [season, setSeason] = useState(null);
  const [autoSeasonYear, setAutoSeasonYear] = useState(null);
  const [seasonStart, setSeasonStart] = useState(null);
  const [fetchedAt, setFetchedAt] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [selectedTeamId, setSelectedTeamId] = useState(null);
  const [selectedMatchId, setSelectedMatchId] = useState(null);
  // Ho so cong khai cua nguoi choi khac
  const [selectedUserId, setSelectedUserId] = useState(null);
  const [showFavorites, setShowFavorites] = useState(false);
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [showMyPredictions, setShowMyPredictions] = useState(false);
  const [showMiniLeague, setShowMiniLeague] = useState(false);
  const [showForum, setShowForum] = useState(false);
  // Bam mot dong trong chuong -> mo dien dan o dung bai do thay vi ca bang tin
  const [focusPostId, setFocusPostId] = useState(null);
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
  const forumUnread = useForumUnread(token);
  const dmUnread = useDmUnread(token);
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
      return p.has("token") || p.has("admin");
    },
  );
  const [showAdmin, setShowAdmin] = useState(false);
  const [favorites, setFavorites] = useState([]);
  const [theme, setTheme] = useState(
    () => localStorage.getItem("ft_theme") || "light",
  );
  const [scrolled, setScrolled] = useState(false);
  const navbarRef = useRef(null);
  const [lang, setLang] = useState(
    () => localStorage.getItem("ft_lang") || "vi",
  );

  // Tra tu dien theo ngon ngu hien tai; rot ve tieng Viet neu thieu key, roi rot ve chinh key
  const t = (key) => translations[lang]?.[key] ?? translations.vi[key] ?? key;

  // Vien truot trong thanh chon che do xem. Do lai khi doi tab HOAC doi ngon ngu
  // (nhan tieng Anh dai ngan khac tieng Viet -> nut rong khac -> vien phai chinh theo).
  const viewTabsRef = useSlidingIndicator(`${view}-${lang}`);

  // So tran sap da ma chua du doan -> huy hieu tren tab "Du doan"
  const { count: pendingPredictions, refresh: refreshPendingPredictions } =
    usePendingPredictions(league, token);

  // Bootstrap 5.3 doi giao dien toi khi <html data-bs-theme="dark">
  useEffect(() => {
    document.documentElement.setAttribute("data-bs-theme", theme);
    localStorage.setItem("ft_theme", theme);
    // Ap lai mau accent tuy chon MOI khi doi theme (doi theme ghi de lai cac bien accent goc)
    applyAccent(savedAccent());
  }, [theme]);

  useEffect(() => {
    localStorage.setItem("ft_lang", lang);
  }, [lang]);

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
  }, []);

  /**
   * Vet sang den pha di theo con tro tren navbar.
   * Chi ghi 2 bien CSS (--ft-glow-x/y), phan ve de CSS lo -> khong gay reflow.
   * Bo qua o may khong co chuot that hoac khi nguoi dung bat "giam chuyen dong".
   */
  useEffect(() => {
    const nav = navbarRef.current;
    if (!nav) return undefined;

    const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!finePointer || reduceMotion) return undefined;

    let frame = 0;

    // Gop nhieu su kien chuot vao 1 khung hinh -> khong tinh toan thua
    const onMove = (e) => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const r = nav.getBoundingClientRect();
        nav.style.setProperty("--ft-glow-x", `${e.clientX - r.left}px`);
        nav.style.setProperty("--ft-glow-y", `${e.clientY - r.top}px`);
      });
    };

    nav.addEventListener("pointermove", onMove);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      nav.removeEventListener("pointermove", onMove);
    };
  }, []);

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

  // silent=true: lam moi ngam (vd sau khi dat du doan) - KHONG chop spinner, giu nguyen
  // noi dung dang hien de khong bi khung + chay lai hieu ung.
  const loadViewData = (opts = {}) => {
    const silent = opts === true || opts?.silent;
    if (!silent) setLoading(true);
    setError(null);

    // Gan them token (neu co) cho moi request: cac endpoint cong khai bo qua header nay,
    // rieng "predict" dung no de biet du doan hien tai cua nguoi dung.
    fetch(endpointFor(view, league, season), { headers: authHeaders(token) })
      .then((res) => {
        if (!res.ok) throw new Error(`Loi ${res.status}`);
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
        return res.json();
      })
      .then((data) => setData(data))
      .catch((err) => setError(err.message))
      .finally(() => { if (!silent) setLoading(false); });
  };

  // (Effect tai du lieu view nam BEN DUOI, sau khi tinh blockedByMaintenance - xem F-33.)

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
  const applyMaintenance = (d) => {
    if (!d) return;
    if (!d.enabled) sawAppLive.current = true; // xac nhan KHONG bao tri (khong phai mac dinh)
    setMaintenance({ enabled: !!d.enabled, message: d.message || "" });
  };
  useEffect(() => {
    // cache:no-store BAT BUOC: khong thi trinh duyet tra ban cu -> bat bao tri phai F5 moi thay
    const load = () => fetch(`${API_BASE}/maintenance`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then(applyMaintenance)
      .catch(() => {});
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
  useLayoutEffect(() => { setMaintenanceBlocked(blockedByMaintenance); }, [blockedByMaintenance]);

  /*
   * Tai du lieu view (BXH / lich / ket qua / vua pha luoi / du doan).
   *
   * Phu thuoc ca blockedByMaintenance (F-33): khi bao tri vua tat (token khong doi) hoac admin
   * vua dang nhap, effect chay lai MOT lan va tai du lieu that - loadViewData() tu xoa loi cu.
   * Dang bi chan thi KHONG goi gi (khong co request nao, ke ca request gia). Loi that tu backend
   * (500, 503 that...) van hien binh thuong vi loadViewData xu ly nhu cu.
   */
  useEffect(() => {
    if (blockedByMaintenance) return;
    loadViewData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [league, view, token, season, blockedByMaintenance]);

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
    clearSavedSession();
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
        handleLogout();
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

  /** Mo hop thu (user=null) hoac mo thang hoi thoai voi mot nguoi (tu nut "Nhan tin"). */
  const openMessages = (user = null) => {
    closeAllPages();
    setDmInitialUser(user);
    setShowMessages(true);
    dmUnread.refresh();
  };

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
      // Tu thong bao tin nhan: mo hop thu (hoi thoai co tin moi se nam trong danh sach)
      openMessages();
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
    <Profile
      token={token}
      userEmail={userEmail}
      hasPassword={hasPassword}
      viaGoogle={viaGoogle}
      displayName={displayName}
      avatarUrl={avatarUrl}
      isAdmin={userRole === "ADMIN"}
      onAvatarSaved={handleAvatarSaved}
      onDisplayNameSaved={handleDisplayNameSaved}
      onSelectUser={goToUser}
      onTokenRenewed={handleTokenRenewed}
      favorites={favorites}
      onBack={onBack}
      onSelectTeam={goToTeam}
      onGoToMiniLeague={() => {
        closeAllPages();
        setShowMiniLeague(true);
      }}
    />
  );

  return (
    <LanguageContext.Provider value={{ lang, t, setLang }}>
      {blockedByMaintenance ? (
        /* BAO TRI: thay the TOAN BO app bang man hinh bao tri (khong phai lop phu de lo app
           ben duoi, nen khong the lach vao). Loi vao kin dao cho admin: bam bieu tuong bua ->
           form dang nhap NOI LEN tren man bao tri; dang nhap xong neu la ADMIN thi vao binh thuong. */
        <>
          <MaintenanceScreen
            message={maintenance.message}
            /* LUON cho mo form: ai thay man bao tri deu la non-admin (admin da tu bo qua).
               Ke ca dang dang nhap bang tai khoan thuong van phai mo duoc de dang nhap LAI
               bang tai khoan admin - khong thi se ket, khong doi duoc tai khoan. */
            onLogin={() => setShowAuthForm(true)}
          />
          {showAuthForm && (
            <Modal onClose={() => setShowAuthForm(false)} label={t("nav_login")} size="md">
              <AuthPanel onSuccess={handleAuthSuccess} />
            </Modal>
          )}
          <Toaster />
          <ConfirmDialog />
        </>
      ) : (
      <>
        <PitchBackdrop />

        {/* Dem nguoc bao truoc khi phu kin - cho nguoi dang thao tac kip hoan tat */}
        {inMaintGrace && (
          <div className="ft-maint-grace">⚠️ {t("maint_grace").replace("{s}", graceLeft)}</div>
        )}

        {/* Dai canh bao cho ADMIN khi dang bat bao tri (admin van dung app binh thuong) */}
        {maintenance.enabled && userRole === "ADMIN" && (
          <div className="ft-maint-adminbar">🛠️ {t("maint_admin_active")}</div>
        )}

        {/* Banner thong bao he thong moi nhat - noi bat, chay ngang dau trang, tat duoc */}
        {showAnnBanner && (
          <div className="ft-ann-banner">
            <div className="ft-ann-marquee">
              <span className="ft-ann-marquee-text">
                📢 <strong>{latestAnn.title}</strong>
                {latestAnn.body ? ` — ${latestAnn.body}` : ""}
              </span>
            </div>
            <button type="button" className="ft-ann-banner-x" onClick={dismissAnn} aria-label="X">
              ✕
            </button>
          </div>
        )}

        {/* ===== Thanh dieu huong ===== */}
        <nav
          ref={navbarRef}
          className={
            scrolled ? "ft-navbar py-2 scrolled" : "ft-navbar py-2"
          }
        >
          <div className="container" style={{ maxWidth: 960 }}>
            {/*
             * Hai ben ro rang: BEN TRAI la moi thu thuoc ve trang web (thuong hieu,
             * cac trang con, tuy chon hien thi), BEN PHAI chi danh cho tai khoan.
             * Nut cung nhom duoc gop thanh mot cum lien mach de bot vien vun vat.
             */}
            <div className="ft-navbar-row">
              <div className="ft-navbar-left">
                <div className="ft-navbar-brand d-flex align-items-center gap-2">
                  <span className="ft-ball">
                    <Football3D size={26} />
                  </span>
                  <div className="ft-brand-text">
                    <div className="ft-brand">Football Stats Tracker</div>
                    <div className="ft-brand-sub">{t("app_subtitle")}</div>
                  </div>
                </div>

                {/* Cum 1: cac trang con */}
                <div className="ft-nav-group ft-nav-tabs">
                  <button
                    className="ft-nav-btn"
                    onClick={() => {
                      closeAllPages();
                      setShowToday(true);
                    }}
                  >
                    {t("nav_today")}
                  </button>
                  <button
                    className="ft-nav-btn"
                    onClick={() => {
                      closeAllPages();
                      setShowLeaderboard(true);
                    }}
                  >
                    {t("nav_leaderboard")}
                  </button>
                  <button
                    className="ft-nav-btn"
                    onClick={() => {
                      closeAllPages();
                      setShowMiniLeague(true);
                    }}
                  >
                    {t("nav_mini_league")}
                  </button>
                  <button
                    className="ft-nav-btn"
                    onClick={() => {
                      closeAllPages();
                      setShowForum(true);
                      // Mo ra la coi nhu da xem - so tat ngay, khong doi tai xong
                      forumUnread.markSeen();
                    }}
                  >
                    {t("nav_forum")}
                    {forumUnread.count > 0 && (
                      <span className="ft-tab-badge">{forumUnread.count}</span>
                    )}
                  </button>
                </div>

                {/* Cum 2: tuy chon hien thi (ngon ngu + sang/toi) */}
                <div className="ft-nav-group">
                  <button
                    className="ft-nav-btn"
                    onClick={() => setLang((l) => (l === "vi" ? "en" : "vi"))}
                    title={t("lang_toggle_title")}
                  >
                    {lang === "vi" ? "🇻🇳 VI" : "🇬🇧 EN"}
                  </button>
                  <button
                    className="ft-nav-btn ft-nav-btn-icon"
                    onClick={() =>
                      setTheme((th) => (th === "dark" ? "light" : "dark"))
                    }
                    title={t("theme_toggle_title")}
                  >
                    {theme === "dark" ? "☀️" : "🌙"}
                  </button>
                </div>
              </div>

              <div className="ft-navbar-right">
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
                  >
                    {/*
                     * Email dai lam phinh ca thanh nav -> chi hien avatar o day,
                     * dia chi day du nam trong dau muc cua menu khi mo ra.
                     */}
                    <button
                      className="ft-user-btn"
                      style={{ position: "relative" }}
                      onClick={() => setShowUserMenu((v) => !v)}
                      title={userEmail}
                    >
                      <span className="ft-user-avatar" style={{ position: "relative" }}>
                        {avatarUrl ? (
                          <img src={avatarUrl} alt="" width="26" height="26" />
                        ) : (
                          userEmail.charAt(0).toUpperCase()
                        )}
                        {/* Cham xanh khi minh dang online (an neu tat trong cai dat) */}
                        {myStatusOn && <span className="ft-online-dot ft-user-online" />}
                      </span>
                      {/* Cham do khi co tin nhan chua doc - thay cho nut Tin nhan rieng */}
                      {dmUnread.count > 0 && <span className="ft-user-dot" />}
                      {userRole === "ADMIN" && (
                        <span className="ft-user-role">ADMIN</span>
                      )}
                      <span className="ft-user-caret">▾</span>
                    </button>

                    {showUserMenu && (
                      <div className="ft-user-menu-panel ft-fade">
                        <div className="ft-user-menu-header" title={userEmail}>
                          {userEmail}
                        </div>
                        <button
                          className="ft-user-menu-item"
                          onClick={() => {
                            setShowUserMenu(false);
                            openMessages();
                          }}
                        >
                          ✉️ {t("dm_nav")}
                          {dmUnread.count > 0 && (
                            <span className="ft-tab-badge ms-2">{dmUnread.count}</span>
                          )}
                        </button>
                        <button
                          className="ft-user-menu-item"
                          onClick={() => {
                            closeAllPages();
                            setShowProfile(true);
                          }}
                        >
                          {t("nav_profile")}
                        </button>
                        <button
                          className="ft-user-menu-item"
                          onClick={() => {
                            closeAllPages();
                            setShowFavorites(true);
                          }}
                        >
                          {t("nav_favorites")} ({favorites.length})
                        </button>
                        <button
                          className="ft-user-menu-item"
                          onClick={() => {
                            closeAllPages();
                            setShowMyPredictions(true);
                          }}
                        >
                          {t("nav_history")}
                        </button>
                        {userRole === "ADMIN" && (
                          <button
                            className="ft-user-menu-item"
                            onClick={() => {
                              closeAllPages();
                              setShowAdmin(true);
                            }}
                          >
                            {t("nav_admin")}
                          </button>
                        )}
                        <div className="ft-user-menu-divider" />
                        <button
                          className="ft-user-menu-item ft-user-menu-item-danger"
                          onClick={() => {
                            setShowUserMenu(false);
                            handleLogout();
                          }}
                        >
                          {t("nav_logout")}
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  <button
                    className="btn btn-nav-solid btn-sm"
                    onClick={() => setShowAuthForm((v) => !v)}
                  >
                    {t("nav_login")}
                  </button>
                )}
              </div>
            </div>
          </div>
        </nav>

        {/* Dan ngay duoi navbar, khong co khe ho - navbar da bo mb-4 de nhuong cho.
            Trai mua giai thi LiveTicker tu tra null, luc do khoang cach van nhu cu
            nho mt-4 cua khoi noi dung ben duoi. */}
        <LiveTicker onSelectMatch={goToMatch} />

        <div className="container mt-4 pb-4" style={{ maxWidth: 960 }}>
          {sessionExpired && !userEmail && (
            <div className="alert alert-warning d-flex align-items-center gap-2 ft-fade">
              <span style={{ fontSize: "1.2rem" }}>🔒</span>
              <span className="flex-grow-1">{t("session_expired")}</span>
              <button
                className="btn btn-sm btn-primary"
                onClick={() => {
                  setSessionExpired(false);
                  setShowAuthForm(true);
                }}
              >
                {t("auth_login_btn")}
              </button>
            </div>
          )}

          {selectedUserId != null ? (
            /* Bam vao chinh minh -> trang Ho so day du (co cai dat, doi yeu thich...),
               khong phai ban rut gon danh cho nguoi la nhin vao */
            selectedUserId === userId ? (
              renderMyProfile(() => setSelectedUserId(null))
            ) : (
              <PublicProfile
                userId={selectedUserId}
                token={token}
                onBack={() => setSelectedUserId(null)}
                onMessage={openMessages}
              />
            )
          ) : selectedTeamId != null ? (
            <TeamDetail
              teamId={selectedTeamId}
              onBack={() => setSelectedTeamId(null)}
              token={token}
              favorites={favorites}
              onFavoritesChange={() => refreshFavorites(token)}
              onSelectMatch={goToMatch}
            />
          ) : selectedMatchId != null ? (
            <MatchDetail
              matchId={selectedMatchId}
              onBack={() => setSelectedMatchId(null)}
              token={token}
            />
          ) : showFavorites ? (
            <FavoritesList
              favorites={favorites}
              onSelectTeam={goToTeam}
              onBack={() => setShowFavorites(false)}
            />
          ) : showAdmin ? (
            <AdminUsers
              token={token}
              currentEmail={userEmail}
              onBack={() => setShowAdmin(false)}
            />
          ) : showLeaderboard ? (
            <LeaderboardView
              token={token}
              myName={displayName}
              onSelectUser={goToUser}
              onBack={() => setShowLeaderboard(false)}
            />
          ) : showMyPredictions ? (
            <MyPredictionsHistory
              token={token}
              onBack={() => setShowMyPredictions(false)}
            />
          ) : showMessages ? (
            <Messages
              token={token}
              myName={displayName}
              myAvatar={avatarUrl}
              initialUser={dmInitialUser}
              onBack={() => { setShowMessages(false); dmUnread.refresh(); }}
              onSelectUser={goToUser}
            />
          ) : showForum ? (
            <Forum
              token={token}
              myName={displayName}
              myAvatar={avatarUrl}
              myUserId={userId}
              isAdmin={userRole === "ADMIN"}
              focusPostId={focusPostId}
              onClearFocus={() => setFocusPostId(null)}
              onBack={() => setShowForum(false)}
              onSelectUser={goToUser}
            />
          ) : showMiniLeague ? (
            <MiniLeague token={token} onBack={() => setShowMiniLeague(false)}
              onSelectUser={goToUser} myUserId={userId} />
          ) : showProfile ? (
            renderMyProfile(() => setShowProfile(false))
          ) : showToday ? (
            <TodayMatches
              onBack={() => setShowToday(false)}
              onSelectMatch={goToMatch}
              favorites={favorites}
            />
          ) : (
            <>
              <div className="ft-league-tabs mb-3">
                {LEAGUES.map((l) => (
                  <button
                    key={l.code}
                    data-league={l.code}
                    className={
                      l.code === league ? "btn btn-sm active" : "btn btn-sm"
                    }
                    onClick={() => changeLeague(l.code)}
                  >
                    {l.name}
                  </button>
                ))}
              </div>

              <div className="d-flex align-items-center flex-wrap gap-2 mb-4">
                <div className="ft-view-tabs" ref={viewTabsRef}>
                  {VIEWS.map((v) => (
                    <button
                      key={v.key}
                      className={
                        v.key === view ? "btn btn-sm active" : "btn btn-sm"
                      }
                      onClick={() => setView(v.key)}
                    >
                      {t(v.nameKey)}
                      {/* Chi tab Du doan moi co huy hieu, va chi khi that su con tran chua doan */}
                      {v.key === "predict" && pendingPredictions > 0 && (
                        <span
                          className="ft-tab-badge"
                          title={t("predict_pending_hint")}
                        >
                          {pendingPredictions}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
                {autoSeasonYear != null &&
                  (view === "standings" || view === "scorers" || view === "compare") && (
                  <select
                    className="ft-season-badge"
                    value={season ?? ""}
                    onChange={(e) =>
                      setSeason(e.target.value ? Number(e.target.value) : null)
                    }
                    title={t("season_label_prefix")}
                  >
                    <option value="">
                      🗓 {formatSeasonRange(autoSeasonYear)} ({t("season_current_suffix")})
                    </option>
                    <option value={autoSeasonYear - 1}>{formatSeasonRange(autoSeasonYear - 1)}</option>
                    <option value={autoSeasonYear - 2}>{formatSeasonRange(autoSeasonYear - 2)}</option>
                  </select>
                )}
              </div>

              {/* Chi hien trong ky nghi giua hai mua - tu an khi giai da khoi tranh */}
              <SeasonBreak
                league={league}
                seasonStart={seasonStart}
                onSelectTeam={setSelectedTeamId}
              />

              {showLoading && <Loading />}
              {showLoading && slowLoading && (
                <div className="text-center text-secondary small mt-2 ft-fade">
                  Đang tải… chờ xíu nhé ⚽
                  <div className="mt-1" style={{ opacity: 0.75 }}>
                    Lần đầu máy chủ khởi động có thể hơi lâu một chút.
                  </div>
                </div>
              )}
              {error && (
                <div className="alert alert-danger">
                  {t("error_prefix")} {error}
                </div>
              )}

              {/* Doi key -> React thay the ca cay con -> hieu ung xuat hien chay lai.
                  Co ca season, neu khong thi doi mua giai se thay so lang le, khong co chuyen canh. */}
              {!loading && !error && (
                <div className="ft-fade" key={`${league}-${view}-${season ?? "auto"}`}>
                  {view === "standings" && (
                    <StandingsTable
                      rows={data}
                      zones={currentLeague?.zones}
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

          <footer className="ft-footer mt-5 pt-4 border-top">
            © {new Date().getFullYear()} Football Stats Tracker
          </footer>
        </div>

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
            label={t("nav_login")}
            size="md"
          >
            <AuthPanel onSuccess={handleAuthSuccess} />
          </Modal>
        )}

        <StatueDrawer />
        <Toaster />
        <ConfirmDialog />
        <ScrollTopButton />
        <PullToRefresh onRefresh={loadViewData} />
      </>
      )}
    </LanguageContext.Provider>
  );
}
