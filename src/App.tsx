import React from 'react';
import {
  BrowserRouter,
  Link,
  Navigate,
  Route,
  Routes,
  useNavigate,
} from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  GraduationCap,
  Loader2,
  LogIn,
  LogOut,
  QrCode,
  ShieldCheck,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { StudentPortal } from './pages/StudentPortal';
import { FacultyDashboard } from './pages/FacultyDashboard';
import { AdminDashboard } from './pages/AdminDashboard';
import type { UserRole } from './types/attendance';

function AuthErrorBanner() {
  const { authError, clearAuthError } = useAuth();
  if (!authError) return null;
  return (
    <div className="mb-6 p-4 rounded-xl bg-rose-500/10 border border-rose-500/35 text-xs sm:text-sm text-rose-200 flex items-start justify-between gap-3">
      <div className="flex items-start gap-2.5">
        <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
        <span>{authError}</span>
      </div>
      <button
        type="button"
        onClick={clearAuthError}
        aria-label="Dismiss authentication message"
        className="text-rose-300 hover:text-white shrink-0"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}

function DashboardShell({
  role,
  title,
  subtitle,
  accentClass,
  badgeClass,
  icon,
  children,
}: {
  role: UserRole;
  title: string;
  subtitle: string;
  accentClass: string;
  badgeClass: string;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-[#070D1A] text-slate-100 flex flex-col">
      <header className={`sticky top-0 z-30 bg-[#070D1A]/95 backdrop-blur-md border-b ${accentClass}`}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              to="/"
              className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${badgeClass}`}
              title="Back to Portal Selector"
            >
              {icon}
            </Link>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-base sm:text-lg font-bold tracking-tight text-white whitespace-nowrap">
                  {title}
                </span>
                <span
                  className={`hidden sm:inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider border ${badgeClass}`}
                >
                  {role}
                </span>
              </div>
              <p className="text-[11px] text-slate-400 truncate hidden sm:block">
                {subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              to="/"
              className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-800 bg-[#0F192E] hover:bg-slate-800 text-slate-300 hover:text-white text-xs font-medium flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Switch Portal</span>
            </Link>
            {user && (
              <button
                type="button"
                onClick={() => {
                  void logout().then(() => navigate('/'));
                }}
                className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-slate-700 hover:bg-slate-800 text-slate-200 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">
        <AuthErrorBanner />
        {children}
      </main>
    </div>
  );
}

function PortalSelector() {
  const {
    user,
    authReady,
    loadingRole,
    isAdmin,
    adminBootstrapClaimed,
    signingIn,
    claimInitialAdmin,
    loginWithGoogle,
    logout,
  } = useAuth();
  const navigate = useNavigate();

  const handleOpenPortal = async (
    portal: UserRole,
    mode?: 'signin' | 'signup',
  ) => {
    if (user) {
      navigate(`/${portal}`);
      return;
    }
    await loginWithGoogle(portal, mode);
    navigate(`/${portal}`);
  };

  return (
    <div className="min-h-screen bg-[#070D1A] text-slate-100 flex flex-col">
      <header className="sticky top-0 z-30 bg-[#070D1A]/90 backdrop-blur-md border-b border-slate-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-600/20 border border-blue-500/40 flex items-center justify-center">
              <QrCode className="w-5 h-5 text-blue-400" />
            </div>
            <div>
              <span className="text-lg font-bold tracking-tight text-white block leading-none">
                VeriCampus
              </span>
              <span className="text-[10px] text-slate-400">
                Smart QR Attendance Platform
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {user ? (
              <>
                <span className="hidden sm:inline text-xs text-slate-400 font-mono truncate max-w-[200px]">
                  {user.email}
                </span>
                <button
                  type="button"
                  onClick={() => void logout()}
                  className="min-h-[38px] px-4 py-1.5 rounded-xl border border-slate-700 hover:bg-slate-800 text-slate-200 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sign Out
                </button>
              </>
            ) : (
              <span className="text-xs text-slate-400 hidden sm:inline">
                Choose your dashboard below
              </span>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-10 sm:py-16 space-y-10">
        <AuthErrorBanner />

        {!authReady || loadingRole ? (
          <div className="py-24 flex flex-col items-center justify-center gap-3 text-sm text-slate-300">
            <Loader2 className="w-6 h-6 animate-spin text-blue-400" />
            <span>Initializing session...</span>
          </div>
        ) : (
          <>
            <div className="text-center max-w-2xl mx-auto space-y-3">
              <p className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/10 border border-blue-500/30 text-xs font-medium text-blue-300">
                <QrCode className="w-3.5 h-3.5" />
                15-Second Dynamic QR Attendance · Asia/Kolkata Time
              </p>
              <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-white">
                Select Your Dashboard
              </h1>
              <p className="text-sm sm:text-base text-slate-400 leading-relaxed">
                Student, Faculty, and Administrator portals are now separated into dedicated dashboards. Faculty generate a QR code valid for <strong>15 seconds</strong> — students who scan in time are marked <strong>PRESENT</strong>, and all others are automatically marked <strong>ABSENT</strong>.
              </p>
            </div>

            {user && !isAdmin && !adminBootstrapClaimed && user.emailVerified && (
              <div className="rounded-2xl bg-[#111C33] border border-violet-500/40 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-white">
                    Initial System Setup — Administrator Provisioning Available
                  </p>
                  <p className="text-xs text-slate-300">
                    No administrator has claimed ownership yet. If you are the campus administrator (<span className="font-mono">{user.email}</span>), you can claim the one-time initial admin role.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void claimInitialAdmin()}
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold whitespace-nowrap shrink-0"
                >
                  Claim Admin Role
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Student Dashboard Card */}
              <div className="rounded-2xl bg-[#111C33] border border-cyan-500/30 hover:border-cyan-400/60 p-6 flex flex-col justify-between gap-6 transition-colors">
                <div className="space-y-4">
                  <div className="w-12 h-12 rounded-2xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center">
                    <GraduationCap className="w-6 h-6 text-cyan-400" />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-white">Student Dashboard</h2>
                    <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                      Scan your teacher&apos;s live 15-second QR code (or enter the 6-digit code) to mark attendance, view timetable, and track history.
                    </p>
                  </div>
                </div>

                {user ? (
                  <button
                    type="button"
                    onClick={() => navigate('/student')}
                    className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
                  >
                    Open Student Dashboard
                  </button>
                ) : (
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      disabled={signingIn}
                      onClick={() => void handleOpenPortal('student', 'signin')}
                      className="min-h-[42px] px-3 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                    >
                      <LogIn className="w-3.5 h-3.5" />
                      Sign In
                    </button>
                    <button
                      type="button"
                      disabled={signingIn}
                      onClick={() => void handleOpenPortal('student', 'signup')}
                      className="min-h-[42px] px-3 py-2 rounded-xl border border-slate-700 hover:bg-slate-800 text-slate-100 text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      Sign Up
                    </button>
                  </div>
                )}
              </div>

              {/* Faculty Dashboard Card */}
              <div className="rounded-2xl bg-[#111C33] border border-emerald-500/30 hover:border-emerald-400/60 p-6 flex flex-col justify-between gap-6 transition-colors">
                <div className="space-y-4">
                  <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center">
                    <UserCheck className="w-6 h-6 text-emerald-400" />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-white">Faculty Dashboard</h2>
                    <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                      Create class sessions, generate 15-second QR codes, auto-mark absent students when time expires, audit classes, and export CSVs.
                    </p>
                  </div>
                </div>

                {user ? (
                  <button
                    type="button"
                    onClick={() => navigate('/faculty')}
                    className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
                  >
                    Open Faculty Dashboard
                  </button>
                ) : (
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      disabled={signingIn}
                      onClick={() => void handleOpenPortal('faculty', 'signin')}
                      className="min-h-[42px] px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                    >
                      <LogIn className="w-3.5 h-3.5" />
                      Sign In
                    </button>
                    <button
                      type="button"
                      disabled={signingIn}
                      onClick={() => void handleOpenPortal('faculty', 'signup')}
                      className="min-h-[42px] px-3 py-2 rounded-xl border border-slate-700 hover:bg-slate-800 text-slate-100 text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      Sign Up
                    </button>
                  </div>
                )}
              </div>

              {/* Admin Dashboard Card */}
              <div className="rounded-2xl bg-[#111C33] border border-violet-500/30 hover:border-violet-400/60 p-6 flex flex-col justify-between gap-6 transition-colors">
                <div className="space-y-4">
                  <div className="w-12 h-12 rounded-2xl bg-violet-500/15 border border-violet-500/30 flex items-center justify-center">
                    <ShieldCheck className="w-6 h-6 text-violet-400" />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-white">Admin Dashboard</h2>
                    <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                      Manage departments, classes, classrooms, faculty &amp; student rosters, timetable assignments, security configs, and audit logs.
                    </p>
                  </div>
                </div>

                {user ? (
                  <button
                    type="button"
                    onClick={() => navigate('/admin')}
                    className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
                  >
                    Open Admin Dashboard
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={signingIn}
                    onClick={() => void handleOpenPortal('admin')}
                    className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center justify-center gap-2"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    Administrator Sign In
                  </button>
                )}
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
}

function RequireSignedIn({
  role,
  children,
}: {
  role: UserRole;
  children: React.ReactNode;
}) {
  const { user, authReady, loadingRole, signingIn, loginWithGoogle } = useAuth();

  if (!authReady || loadingRole) {
    return (
      <div className="py-24 flex flex-col items-center justify-center gap-3 text-sm text-slate-300">
        <Loader2 className="w-6 h-6 animate-spin text-blue-400" />
        <span>Initializing secure session...</span>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-md mx-auto py-16 text-center space-y-5">
        <h2 className="text-2xl font-bold text-white capitalize">
          Sign in to {role} Dashboard
        </h2>
        <p className="text-xs text-slate-400">
          Authenticate with your institutional Google account to continue to the dedicated {role} dashboard.
        </p>
        <button
          type="button"
          disabled={signingIn}
          onClick={() => void loginWithGoogle(role, 'signin')}
          className="min-h-[44px] px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2"
        >
          {signingIn ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogIn className="w-4 h-4" />}
          Continue with Google
        </button>
      </div>
    );
  }

  return <>{children}</>;
}

function AdminRouteGuard({ children }: { children: React.ReactNode }) {
  const { isAdmin } = useAuth();
  if (!isAdmin) {
    return (
      <div className="max-w-lg mx-auto py-16 text-center space-y-4 rounded-2xl bg-[#111C33] border border-rose-500/30 p-8">
        <AlertTriangle className="w-10 h-10 text-rose-400 mx-auto" />
        <h2 className="text-xl font-bold text-white">Administrator Access Required</h2>
        <p className="text-xs text-slate-300 leading-relaxed">
          Your signed-in account does not have Administrator privileges. Switch back to the Student or Faculty dashboard from the portal selector.
        </p>
        <Link
          to="/"
          className="inline-flex items-center gap-2 min-h-[42px] px-5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Portal Selector
        </Link>
      </div>
    );
  }
  return <>{children}</>;
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<PortalSelector />} />
      <Route
        path="/student"
        element={
          <DashboardShell
            role="student"
            title="Student Dashboard"
            subtitle="15s QR attendance scanner, timetable, attendance history & profile"
            accentClass="border-cyan-500/25"
            badgeClass="bg-cyan-500/15 border-cyan-500/35 text-cyan-300"
            icon={<GraduationCap className="w-5 h-5" />}
          >
            <RequireSignedIn role="student">
              <StudentPortal />
            </RequireSignedIn>
          </DashboardShell>
        }
      />
      <Route
        path="/faculty"
        element={
          <DashboardShell
            role="faculty"
            title="Faculty Dashboard"
            subtitle="15-second QR generator, live roll call, auto-absent & CSV export"
            accentClass="border-emerald-500/25"
            badgeClass="bg-emerald-500/15 border-emerald-500/35 text-emerald-300"
            icon={<UserCheck className="w-5 h-5" />}
          >
            <RequireSignedIn role="faculty">
              <FacultyDashboard />
            </RequireSignedIn>
          </DashboardShell>
        }
      />
      <Route
        path="/admin"
        element={
          <DashboardShell
            role="admin"
            title="Admin Dashboard"
            subtitle="Campus governance, infrastructure, user accounts & audit logs"
            accentClass="border-violet-500/25"
            badgeClass="bg-violet-500/15 border-violet-500/35 text-violet-300"
            icon={<ShieldCheck className="w-5 h-5" />}
          >
            <RequireSignedIn role="admin">
              <AdminRouteGuard>
                <AdminDashboard />
              </AdminRouteGuard>
            </RequireSignedIn>
          </DashboardShell>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </AuthProvider>
    </ErrorBoundary>
  );
}
