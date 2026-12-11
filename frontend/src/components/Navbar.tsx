import { CalendarDays, LogOut, Menu, ShieldCheck, Ticket, X } from 'lucide-react';
import { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export function Navbar() {
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = () => {
    logout();
    setMobileOpen(false);
    navigate('/login');
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
      isActive
        ? 'bg-indigo-50 text-indigo-700'
        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
    }`;

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-6">
          <NavLink
            to="/"
            className="flex items-center gap-2.5 text-lg font-bold tracking-tight text-slate-900"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
              <Ticket className="h-5 w-5" />
            </span>
            <span>StagePass</span>
          </NavLink>

          {isAuthenticated && (
            <nav className="hidden items-center gap-1 md:flex" aria-label="Primary navigation">
              <NavLink to="/" end className={navLinkClass}>
                <CalendarDays className="h-4 w-4" />
                Upcoming Events
              </NavLink>
              <NavLink to="/bookings" className={navLinkClass}>
                <Ticket className="h-4 w-4" />
                My Bookings
              </NavLink>
              {isAdmin && (
                <NavLink to="/admin" className={navLinkClass}>
                  <ShieldCheck className="h-4 w-4" />
                  Admin Console
                </NavLink>
              )}
            </nav>
          )}
        </div>

        {isAuthenticated && user ? (
          <div className="hidden items-center gap-3 md:flex">
            <div className="flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5">
              <span className="text-sm font-medium text-slate-800">{user.name}</span>
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${
                  isAdmin
                    ? 'bg-indigo-100 text-indigo-700'
                    : 'bg-slate-200 text-slate-700'
                }`}
              >
                {user.role}
              </span>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-50 hover:text-slate-900"
            >
              <LogOut className="h-4 w-4" />
              Logout
            </button>
          </div>
        ) : (
          <div className="hidden items-center gap-2 md:flex">
            <NavLink to="/login" className={navLinkClass}>
              Sign In
            </NavLink>
            <NavLink
              to="/register"
              className="rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
            >
              Create Account
            </NavLink>
          </div>
        )}

        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label="Toggle navigation menu"
          className="inline-flex items-center justify-center rounded-lg p-2 text-slate-600 hover:bg-slate-100 md:hidden"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="border-t border-slate-200 bg-white px-4 py-3 md:hidden">
          {isAuthenticated && user ? (
            <div className="flex flex-col gap-1.5">
              <div className="mb-2 flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2">
                <span className="text-sm font-medium text-slate-800">{user.name}</span>
                <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-xs font-semibold text-indigo-700">
                  {user.role}
                </span>
              </div>
              <NavLink to="/" end onClick={() => setMobileOpen(false)} className={navLinkClass}>
                <CalendarDays className="h-4 w-4" />
                Upcoming Events
              </NavLink>
              <NavLink to="/bookings" onClick={() => setMobileOpen(false)} className={navLinkClass}>
                <Ticket className="h-4 w-4" />
                My Bookings
              </NavLink>
              {isAdmin && (
                <NavLink to="/admin" onClick={() => setMobileOpen(false)} className={navLinkClass}>
                  <ShieldCheck className="h-4 w-4" />
                  Admin Console
                </NavLink>
              )}
              <button
                type="button"
                onClick={handleLogout}
                className="mt-1 inline-flex items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-medium text-rose-600 hover:bg-rose-50"
              >
                <LogOut className="h-4 w-4" />
                Logout
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              <NavLink to="/login" onClick={() => setMobileOpen(false)} className={navLinkClass}>
                Sign In
              </NavLink>
              <NavLink to="/register" onClick={() => setMobileOpen(false)} className={navLinkClass}>
                Create Account
              </NavLink>
            </div>
          )}
        </div>
      )}
    </header>
  );
}
