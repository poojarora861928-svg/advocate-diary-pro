import { useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import {
  Home, FolderOpen, CalendarDays, Hourglass, Search, Sparkles, PlusCircle, Gavel, CircleHelp, FileSpreadsheet,
  Trash2, History, Wand2, Settings, LogOut, LayoutGrid, X, ChevronDown, Users,
} from "lucide-react";
import { useAuth } from "@/lib/auth";
import { Logo } from "@/pages/Login";

type Item = { to: string; label: string; icon: typeof Home; advocate?: boolean; pro?: boolean };

const MAIN: Item[] = [
  { to: "/", label: "Home", icon: Home },
  { to: "/cases", label: "Cases", icon: FolderOpen },
  { to: "/by-date", label: "By Date", icon: CalendarDays },
  { to: "/reserved", label: "Reserved", icon: Hourglass },
  { to: "/search", label: "Search", icon: Search },
  { to: "/ai", label: "Ask AI", icon: Sparkles, pro: true },
];
const MORE: Item[] = [
  { to: "/add", label: "Add Case", icon: PlusCircle, advocate: true },
  { to: "/import", label: "Import Excel", icon: FileSpreadsheet, advocate: true },
  { to: "/declared", label: "Decided", icon: Gavel },
  { to: "/missing", label: "Missing", icon: CircleHelp },
  { to: "/history", label: "History & Undo", icon: History, advocate: true },
  { to: "/cleanup", label: "Data Cleanup", icon: Wand2, advocate: true },
  { to: "/trash", label: "Trash", icon: Trash2, advocate: true },
  { to: "/settings", label: "Settings", icon: Settings, advocate: true },
];


function Initials({ name }: { name: string }) {
  const t = name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "A";
  return <div className="w-9 h-9 rounded-full bg-accent-soft text-accent font-bold text-sm flex items-center justify-center">{t}</div>;
}

export default function Layout() {
  const { role, profile, owner, isPro, signOut } = useAuth();
  const { pathname } = useLocation();
  const [moreOpen, setMoreOpen] = useState(false);
  const [sheet, setSheet] = useState(false);
  const moreRef = useRef<HTMLDivElement>(null);
  const isAdmin = role === "admin";
  const more = MORE.filter((i) => !i.advocate || role === "advocate");
  const mainAll = MAIN.filter((i) => !i.pro || isPro);
  const main = isAdmin ? [{ to: "/admin", label: "Advocates", icon: Users }] : mainAll;
  const MOBILE_TABS: Item[] = [MAIN[0], MAIN[1], MAIN[2], isPro ? MAIN[5] : MAIN[4]];
  const who = isAdmin ? "Administrator" : owner?.name || owner?.email || "";

  useEffect(() => { setMoreOpen(false); setSheet(false); }, [pathname]);
  useEffect(() => {
    const close = (e: MouseEvent) => { if (moreRef.current && !moreRef.current.contains(e.target as Node)) setMoreOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const pill = ({ isActive }: { isActive: boolean }) => `nav-pill ${isActive ? "nav-pill-active" : ""}`;

  return (
    <div className="min-h-screen flex flex-col">
      <header className="sticky top-0 z-40 bg-background/85 backdrop-blur-md border-b border-border/60">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center gap-4">
          <Link to={isAdmin ? "/admin" : "/"}><Logo /></Link>
          <nav className="hidden lg:flex items-center gap-1 ml-4">
            {main.map((i) => <NavLink key={i.to} to={i.to} end className={pill}><i.icon className="w-4 h-4" />{i.label}</NavLink>)}
            {!isAdmin && (
              <div className="relative" ref={moreRef}>
                <button className={`nav-pill ${more.some((m) => m.to === pathname) ? "text-ink" : ""}`} onClick={() => setMoreOpen(!moreOpen)}>
                  <LayoutGrid className="w-4 h-4" /> More <ChevronDown className="w-3.5 h-3.5" />
                </button>
                {moreOpen && (
                  <div className="absolute left-0 top-12 w-60 card shadow-lift p-2 grid gap-0.5">
                    {more.map((i) => (
                      <NavLink key={i.to} to={i.to} className={({ isActive }) => `flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium ${isActive ? "bg-primary-soft text-primary" : "hover:bg-muted"}`}>
                        <i.icon className="w-4 h-4" /> {i.label}
                      </NavLink>
                    ))}
                  </div>
                )}
              </div>
            )}
          </nav>
          <div className="ml-auto flex items-center gap-3">
            <div className="hidden sm:block text-right leading-tight">
              <p className="text-sm font-bold text-ink truncate max-w-[180px]">{who}</p>
              <p className="text-[11px] text-muted-foreground">{role === "clerk" ? "Clerk mode" : role === "admin" ? "Admin" : "Advocate"}</p>
            </div>
            <Initials name={who} />
            <button className="btn-ghost p-2" title="Log out" onClick={() => signOut()}><LogOut className="w-4 h-4" /></button>
          </div>
        </div>
        {profile?.role === "clerk" && <div className="bg-accent-soft text-accent text-xs font-semibold text-center py-1">Clerk mode — you can update dates and status only</div>}
      </header>

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 py-5 md:py-8 pb-28 lg:pb-10"><Outlet /></main>

      {/* Phone: bottom tabs */}
      {!isAdmin && (
        <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-card/95 backdrop-blur-md border-t safe-bottom">
          <div className="grid grid-cols-5 h-16">
            {MOBILE_TABS.map((i) => (
              <NavLink key={i.to} to={i.to} end className={({ isActive }) => `flex flex-col items-center justify-center gap-1 text-[11px] font-semibold ${isActive ? "text-primary" : "text-muted-foreground"}`}>
                {({ isActive }) => (<>
                  <span className={`px-4 py-1 rounded-full ${isActive ? "bg-primary-soft" : ""}`}><i.icon className="w-5 h-5" /></span>{i.label}
                </>)}
              </NavLink>
            ))}
            <button onClick={() => setSheet(true)} className="flex flex-col items-center justify-center gap-1 text-[11px] font-semibold text-muted-foreground">
              <span className="px-4 py-1"><LayoutGrid className="w-5 h-5" /></span>Menu
            </button>
          </div>
        </nav>
      )}

      {sheet && (
        <div className="lg:hidden fixed inset-0 z-50 bg-ink/40" onClick={() => setSheet(false)}>
          <div className="absolute bottom-0 inset-x-0 bg-card rounded-t-3xl p-5 safe-bottom" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <p className="font-bold text-ink">Menu</p>
              <button className="btn-ghost p-2" onClick={() => setSheet(false)}><X className="w-5 h-5" /></button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {[...mainAll.filter((i) => !MOBILE_TABS.includes(i) && i.to !== "/"), ...more].map((i) => (
                <Link key={i.to} to={i.to} className={`flex flex-col items-center gap-2 p-3 rounded-2xl text-xs font-semibold text-center ${pathname === i.to ? "bg-primary-soft text-primary" : "bg-muted text-ink"}`}>
                  <i.icon className="w-5 h-5" /> {i.label}
                </Link>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
