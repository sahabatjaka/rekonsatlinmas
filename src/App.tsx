import { useCallback, useEffect, useState } from 'react';
import {
  LayoutDashboard,
  UploadCloud,
  UserCheck,
  Shield,
  LogOut,
  LogIn,
  Clock,
  Sun,
  Moon,
} from 'lucide-react';
import { api, isGasRuntime } from './services/api';
import { isValidImageDataUrl } from './utils/exportHelpers';
import { detectDefaultWilayahId } from './data/masterData';
import { TangerangShieldLogo } from './components/EmblemLogo';
import { PublicDashboard } from './components/PublicDashboard';
import { PublicUploadPortal } from './components/PublicUploadPortal';
import { LoginModal } from './components/LoginModal';
import { StaffWorkspace } from './components/StaffWorkspace';
import { AdminWorkspace } from './components/AdminWorkspace';
import { PrintReportView, type PrintDocKind } from './components/PrintReportView';
import type { AppUser, PublicAppState } from './types';

type AppRoute = 'dashboard' | 'upload_portal' | 'staff' | 'admin' | 'login';

const TOKEN_STORAGE_KEY = 'sirekon_satlinmas_token_v1';
const THEME_STORAGE_KEY = 'sirekon_satlinmas_theme_v1';
const BRANDING_STORAGE_KEY = 'sirekon_satlinmas_branding_v1';

interface BootBranding {
  app_name: string;
  app_badge: string;
  app_subtitle: string;
  app_logo_data_url: string;
}

function readInitialBranding(): BootBranding {
  const fallback: BootBranding = {
    app_name: 'SIREKON SATLINMAS 2026',
    app_badge: 'SATPOL PP KAB. TANGERANG',
    app_subtitle: 'Sistem Registrasi, Pendataan Desk, & Rekapitulasi SK Final Satlinmas',
    app_logo_data_url: '',
  };
  try {
    const meta = document.querySelector('meta[name="sirekon-boot"]')?.getAttribute('content') || '';
    if (meta && /^[A-Za-z0-9+/=]+$/.test(meta)) {
      const bin = atob(meta);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const jsonStr = new TextDecoder().decode(bytes);
      const parsed = JSON.parse(jsonStr) as Partial<BootBranding>;
      if (parsed && parsed.app_name) {
        return {
          app_name: String(parsed.app_name || fallback.app_name),
          app_badge: String(parsed.app_badge || fallback.app_badge),
          app_subtitle: String(parsed.app_subtitle || fallback.app_subtitle),
          app_logo_data_url: isValidImageDataUrl(parsed.app_logo_data_url) ? String(parsed.app_logo_data_url) : '',
        };
      }
    }
  } catch {
    // Fallback to localStorage below
  }
  try {
    const raw = localStorage.getItem(BRANDING_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<BootBranding>;
      if (parsed) {
        return {
          app_name: String(parsed.app_name || fallback.app_name),
          app_badge: String(parsed.app_badge || fallback.app_badge),
          app_subtitle: String(parsed.app_subtitle || fallback.app_subtitle),
          app_logo_data_url: isValidImageDataUrl(parsed.app_logo_data_url) ? String(parsed.app_logo_data_url) : '',
        };
      }
    }
  } catch {
    // Ignore
  }
  return fallback;
}

export function App() {
  const [route, setRoute] = useState<AppRoute>('dashboard');
  const [state, setState] = useState<PublicAppState | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [dbConnected, setDbConnected] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine !== false : true
  );
  const [bootBranding, setBootBranding] = useState<BootBranding>(() => readInitialBranding());
  const [bootLogoFailed, setBootLogoFailed] = useState(false);

  const [token, setToken] = useState<string>(() => {
    try {
      return localStorage.getItem(TOKEN_STORAGE_KEY) || '';
    } catch {
      return '';
    }
  });
  const [user, setUser] = useState<AppUser | null>(null);
  const [selectedWilayah, setSelectedWilayah] = useState<string>('');
  const [projectorMode, setProjectorMode] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [printKind, setPrintKind] = useState<PrintDocKind | null>(null);
  const [logoImgFailed, setLogoImgFailed] = useState(false);
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      return localStorage.getItem(THEME_STORAGE_KEY) === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore
    }
  }, [theme]);

  useEffect(() => {
    if (state?.settings) {
      if (state.settings.app_name) {
        document.title = state.settings.app_name;
      }
      const nextBrand: BootBranding = {
        app_name: state.settings.app_name || 'SIREKON SATLINMAS 2026',
        app_badge: state.settings.app_badge || 'SATPOL PP KAB. TANGERANG',
        app_subtitle: state.settings.app_subtitle || '',
        app_logo_data_url: isValidImageDataUrl(state.settings.app_logo_data_url)
          ? state.settings.app_logo_data_url
          : '',
      };
      setBootBranding(nextBrand);
      setBootLogoFailed(false);
      try {
        localStorage.setItem(BRANDING_STORAGE_KEY, JSON.stringify(nextBrand));
      } catch {
        // Ignore storage quota error
      }
    }
    setLogoImgFailed(false);
  }, [state?.settings]);

  const fetchAppState = useCallback(
    async (activeToken?: string) => {
      setRefreshing(true);
      try {
        const useToken = activeToken !== undefined ? activeToken : token;
        const data = useToken && user ? await api.getStaffState(useToken) : await api.getPublicState();
        setState(data);
        setLoadError('');
        setDbConnected(true);
        setSelectedWilayah((prev) => {
          if (prev) return prev;
          const pref = data.settings.active_wilayah;
          if (pref && pref !== 'AUTO') return pref;
          return detectDefaultWilayahId();
        });
      } catch (err) {
        // Fallback to public state if session expired
        if (token) {
          try {
            const pub = await api.getPublicState();
            setState(pub);
            setUser(null);
            setToken('');
            setDbConnected(true);
            localStorage.removeItem(TOKEN_STORAGE_KEY);
          } catch (e2) {
            setDbConnected(false);
            if (!state) {
              setLoadError(e2 instanceof Error ? e2.message : 'Gagal memuat data.');
            }
          }
        } else {
          setDbConnected(false);
          if (!state) {
            setLoadError(err instanceof Error ? err.message : 'Gagal memuat data.');
          }
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [token, user, state]
  );

  // Check stored session once on startup
  useEffect(() => {
    const boot = async () => {
      let validUser: AppUser | null = null;
      if (token) {
        try {
          const check = await api.verifySession(token);
          if (check.ok && check.user) {
            validUser = check.user;
            setUser(check.user);
          } else {
            setToken('');
            localStorage.removeItem(TOKEN_STORAGE_KEY);
          }
        } catch {
          setToken('');
        }
      }
      setRefreshing(true);
      try {
        const data = validUser && token ? await api.getStaffState(token) : await api.getPublicState();
        setState(data);
        setDbConnected(true);
        const pref = data.settings.active_wilayah;
        setSelectedWilayah(pref && pref !== 'AUTO' ? pref : detectDefaultWilayahId());
      } catch (err) {
        setDbConnected(false);
        setLoadError(err instanceof Error ? err.message : 'Gagal memuat data aplikasi.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    };
    boot();
  }, []);

  // Track browser online / offline connection status
  useEffect(() => {
    const onOffline = () => setDbConnected(false);
    const onOnline = () => {
      fetchAppState();
    };
    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    return () => {
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
    };
  }, [fetchAppState]);

  // Auto refresh every 25 seconds on dashboard
  useEffect(() => {
    if (!autoRefresh || route !== 'dashboard' || printKind) return;
    const timer = setInterval(() => {
      fetchAppState();
    }, 25000);
    return () => clearInterval(timer);
  }, [autoRefresh, route, printKind, fetchAppState]);

  const handleLoginSuccess = async (newToken: string, newUser: AppUser) => {
    setToken(newToken);
    setUser(newUser);
    try {
      localStorage.setItem(TOKEN_STORAGE_KEY, newToken);
    } catch {
      // Ignore storage block
    }
    const staffData = await api.getStaffState(newToken);
    setState(staffData);
    setRoute(newUser.role === 'admin' ? 'admin' : 'staff');
  };

  const handleLogout = async () => {
    if (token) {
      try {
        await api.logout(token);
      } catch {
        // Ignore
      }
    }
    setToken('');
    setUser(null);
    try {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
    } catch {
      // Ignore
    }
    setRoute('dashboard');
    const pub = await api.getPublicState();
    setState(pub);
  };

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 12 }}>
        {isValidImageDataUrl(bootBranding.app_logo_data_url) && !bootLogoFailed ? (
          <img
            src={bootBranding.app_logo_data_url}
            alt="Logo Aplikasi"
            onError={() => setBootLogoFailed(true)}
            style={{ width: 60, height: 60, objectFit: 'contain', borderRadius: 12 }}
          />
        ) : (
          <TangerangShieldLogo size={56} />
        )}
        <div style={{ fontWeight: 700, fontSize: 16 }}>Memuat {bootBranding.app_name || 'SIREKON SATLINMAS'}...</div>
        <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>Menghubungkan ke Basis Data (29 Kecamatan • 274 Desa/Kelurahan)</div>
      </div>
    );
  }

  if (!state) {
    return (
      <div style={{ maxWidth: 520, margin: '60px auto', padding: 20 }} className="card">
        <h2 style={{ color: '#dc2626', marginBottom: 8 }}>Gagal Memuat Aplikasi</h2>
        <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', marginBottom: 14 }}>{loadError || 'Data tidak tersedia.'}</p>
        <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>
          Muat Ulang
        </button>
      </div>
    );
  }

  if (printKind) {
    return (
      <PrintReportView
        state={state}
        wilayahFilter={selectedWilayah || 'ALL'}
        kind={printKind}
        onClose={() => setPrintKind(null)}
      />
    );
  }

  return (
    <div className={`app-shell ${projectorMode ? 'projector-mode' : ''}`}>
      <header className="top-header no-print">
        <div className="header-inner">
          <div className="brand-group">
            {isValidImageDataUrl(state.settings.app_logo_data_url) && !logoImgFailed ? (
              <img
                src={state.settings.app_logo_data_url}
                alt="Logo Aplikasi"
                onError={() => setLogoImgFailed(true)}
                style={{ width: 42, height: 42, objectFit: 'contain', borderRadius: 8, background: 'rgba(255,255,255,0.08)', padding: 2 }}
              />
            ) : (
              <TangerangShieldLogo size={42} />
            )}
            <div>
              <div className="brand-title">
                <span>{state.settings.app_name || 'SIREKON SATLINMAS 2026'}</span>
                <span className="brand-badge">{state.settings.app_badge || 'Satpol PP Kab. Tangerang'}</span>
                <span
                  className={`status-dot ${dbConnected ? 'connected' : 'disconnected'}`}
                  title={
                    dbConnected
                      ? `Database Terhubung (${isGasRuntime() ? 'Google Sheets + Drive' : 'Lokal Preview'})`
                      : 'Database Tidak Terhubung / Gangguan Koneksi'
                  }
                  aria-label={dbConnected ? 'Database Terhubung' : 'Database Tidak Terhubung'}
                />
              </div>
              <div className="brand-sub">
                {state.settings.app_subtitle || 'Sistem Registrasi, Pendataan Desk, & Rekapitulasi SK Final Satlinmas'}
              </div>
            </div>
          </div>

          <nav className="nav-pills">
            <button
              type="button"
              className="nav-pill"
              onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
              title={theme === 'dark' ? 'Beralih ke Tema Terang' : 'Beralih ke Tema Gelap'}
            >
              {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
              {theme === 'dark' ? 'Terang' : 'Gelap'}
            </button>
            <button
              type="button"
              className={`nav-pill ${route === 'dashboard' ? 'active' : ''}`}
              onClick={() => setRoute('dashboard')}
            >
              <LayoutDashboard size={15} /> Dashboard Umum
            </button>

            <button
              type="button"
              className={`nav-pill ${route === 'upload_portal' ? 'active' : 'accent'}`}
              onClick={() => setRoute('upload_portal')}
            >
              <UploadCloud size={15} /> Kirim SK Final (PDF)
            </button>

            {user ? (
              <>
                <button
                  type="button"
                  className={`nav-pill ${route === 'staff' ? 'active' : ''}`}
                  onClick={() => setRoute('staff')}
                >
                  <UserCheck size={15} /> Panel Petugas
                </button>
                {user.role === 'admin' && (
                  <button
                    type="button"
                    className={`nav-pill ${route === 'admin' ? 'active' : ''}`}
                    onClick={() => setRoute('admin')}
                  >
                    <Shield size={15} /> Panel Admin
                  </button>
                )}
                <button type="button" className="nav-pill" onClick={handleLogout} title="Keluar akun">
                  <LogOut size={15} /> Keluar ({user.username})
                </button>
              </>
            ) : (
              <button
                type="button"
                className={`nav-pill ${route === 'login' ? 'active' : ''}`}
                onClick={() => setRoute('login')}
              >
                <LogIn size={15} /> Login Petugas / Admin
              </button>
            )}
          </nav>
        </div>
      </header>

      <main className="container">
        {route === 'dashboard' && (
          <PublicDashboard
            state={state}
            selectedWilayah={selectedWilayah || 'ALL'}
            onChangeWilayah={setSelectedWilayah}
            projectorMode={projectorMode}
            onToggleProjector={() => setProjectorMode((p) => !p)}
            autoRefresh={autoRefresh}
            onToggleAutoRefresh={() => setAutoRefresh((a) => !a)}
            onRefresh={() => fetchAppState()}
            refreshing={refreshing}
            onGoToUploadPortal={() => setRoute('upload_portal')}
            theme={theme}
          />
        )}

        {route === 'upload_portal' && (
          <PublicUploadPortal state={state} onUploaded={() => fetchAppState()} />
        )}

        {route === 'login' && (
          <LoginModal
            onSuccess={handleLoginSuccess}
            onCancel={() => setRoute('dashboard')}
            showAccountInfo={state.settings.show_login_account_info !== 'false'}
            appName={state.settings.app_name || 'Bidang Linmas Satpol PP Kab. Tangerang'}
            deskCount={Math.max(1, Number(state.settings.desk_count || 4) || 4)}
          />
        )}

        {route === 'staff' && user && (
          <StaffWorkspace
            token={token}
            user={user}
            state={state}
            selectedWilayah={selectedWilayah || 'ALL'}
            onChangeWilayah={setSelectedWilayah}
            onRefreshState={() => fetchAppState()}
          />
        )}

        {route === 'admin' && user?.role === 'admin' && (
          <AdminWorkspace
            token={token}
            state={state}
            selectedWilayah={selectedWilayah || 'ALL'}
            onChangeWilayah={setSelectedWilayah}
            onRefreshState={() => fetchAppState()}
            onOpenPrint={(kind) => setPrintKind(kind)}
          />
        )}
      </main>

      <footer className="no-print" style={{ padding: '12px 18px', borderTop: '1px solid var(--border)', background: 'var(--bg-surface)', fontSize: 12, color: 'var(--text-muted)' }}>
        <div style={{ maxWidth: 1400, margin: '0 auto', display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8 }}>
          <span>{state.settings.app_name || 'SIREKON SATLINMAS 2026'} — Satuan Polisi Pamong Praja Kabupaten Tangerang</span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <Clock size={13} /> Sinkronisasi terakhir: {state.serverTime}
          </span>
        </div>
      </footer>
    </div>
  );
}

export default App;
