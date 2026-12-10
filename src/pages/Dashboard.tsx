import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, CalendarDays, FileSpreadsheet, FolderOpen, Gavel, Hourglass, CircleHelp, Sparkles } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { useCases } from "@/lib/hooks";
import { todayIST } from "@/lib/dates";
import CaseFilters, { applyFilters, emptyFilters } from "@/components/CaseFilters";
import CaseList from "@/components/CaseList";
import Loading from "@/components/Loading";

function greeting() {
  const h = Number(new Intl.DateTimeFormat("en-IN", { hour: "numeric", hour12: false, timeZone: "Asia/Kolkata" }).format(new Date()));
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

export default function Dashboard() {
  const { data: all = [], isLoading } = useCases();
  const { role, owner, ai, isPro } = useAuth();
  const [f, setF] = useState(emptyFilters);
  if (isLoading) return <Loading />;
  const today = todayIST();
  const active = all.filter((c) => c.status === "active");
  const count = (s: string) => all.filter((c) => c.status === s).length;
  const todays = active.filter((c) => c.nextDate === today).length;
  const upcoming = applyFilters(active.filter((c) => c.nextDate >= today), f, role === "advocate").sort((a, b) => a.nextDate.localeCompare(b.nextDate));
  const isAdv = role === "advocate";
  const stats = [
    { label: "Active", value: active.length, icon: FolderOpen, tone: "bg-primary-soft text-primary", to: "/cases" },
    { label: "Reserved", value: count("reserved"), icon: Hourglass, tone: "bg-amber-50 text-amber-600", to: "/reserved" },
    { label: "Decided", value: count("declared"), icon: Gavel, tone: "bg-emerald-50 text-emerald-600", to: "/declared" },
    { label: "Missing", value: count("missing"), icon: CircleHelp, tone: "bg-orange-50 text-orange-600", to: "/missing" },
  ];
  const dateLong = new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", timeZone: "Asia/Kolkata" });

  return (
    <div className="space-y-7">
      <div className="grid lg:grid-cols-[1.4fr_1fr] gap-4">
        <Link to="/by-date" className="relative overflow-hidden rounded-3xl bg-ink text-white p-6 md:p-7 shadow-lift group">
          <div className="absolute -right-10 -top-10 w-48 h-48 rounded-full bg-primary/50 blur-2xl" />
          <div className="absolute right-20 -bottom-16 w-40 h-40 rounded-full bg-accent/30 blur-2xl" />
          <div className="relative">
            <p className="text-white/60 text-sm">{greeting()}{owner?.name ? `, ${owner.name.split(" ")[0]}` : ""} · {dateLong}</p>
            <p className="mt-4 text-5xl md:text-6xl font-extrabold">{todays}</p>
            <p className="text-white/80 font-semibold">case{todays === 1 ? "" : "s"} listed today</p>
            <p className="mt-5 inline-flex items-center gap-1.5 text-sm font-bold text-accent group-hover:gap-2.5 transition-all">
              <CalendarDays className="w-4 h-4" /> Open today's list <ArrowRight className="w-4 h-4" />
            </p>
          </div>
        </Link>
        <div className="grid grid-cols-2 gap-3">
          {stats.map((s) => (
            <Link key={s.label} to={s.to} className="card p-4 hover:shadow-lift transition-shadow">
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${s.tone}`}><s.icon className="w-[18px] h-[18px]" /></div>
              <p className="text-2xl font-extrabold text-ink mt-3">{s.value}</p>
              <p className="text-xs font-semibold text-muted-foreground">{s.label}</p>
            </Link>
          ))}
        </div>
      </div>

      {isAdv && all.length === 0 && (
        <Link to="/import" className="card p-5 flex items-center gap-4 border-dashed border-2 border-primary/30 hover:bg-primary-soft/40">
          <div className="w-12 h-12 rounded-2xl bg-primary-soft text-primary flex items-center justify-center"><FileSpreadsheet className="w-6 h-6" /></div>
          <div className="flex-1">
            <p className="font-bold text-ink">Bring in your cases from Excel</p>
            <p className="text-sm text-muted-foreground">Upload your existing list in any format. AI arranges it for you, and you check it before saving.</p>
          </div>
          <ArrowRight className="w-5 h-5 text-primary" />
        </Link>
      )}
      {isAdv && !ai && all.length > 0 && (
        <Link to="/settings#ai" className="card p-4 flex items-center gap-3 bg-accent-soft/50 border-accent/20">
          <Sparkles className="w-5 h-5 text-accent" />
          <p className="text-sm flex-1"><b>Turn on AI features:</b> add your own AI key in Settings to use {isPro ? "Ask AI, smart import and AI Data Cleanup" : "smart Excel import"}.</p>
          <ArrowRight className="w-4 h-4 text-accent" />
        </Link>
      )}

      <section className="space-y-3">
        <div className="flex items-end justify-between">
          <div><h2 className="text-lg font-extrabold text-ink">Upcoming hearings</h2><p className="page-sub">{upcoming.length} case(s) from today onwards</p></div>
          <Link to="/cases" className="text-sm font-bold text-primary hover:underline">View all</Link>
        </div>
        <CaseFilters cases={active} value={f} onChange={setF} />
        {upcoming.length === 0 ? <div className="card py-14 text-center text-muted-foreground">No upcoming hearings</div> : (
          <>
            <CaseList cases={upcoming.slice(0, 10)} showMobile={false} />
            {upcoming.length > 10 && <Link to="/cases" className="block text-center text-sm font-bold text-primary hover:underline">View all {upcoming.length} upcoming cases →</Link>}
          </>
        )}
      </section>
    </div>
  );
}
