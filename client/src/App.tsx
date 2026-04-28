import { Switch, Route, Router, useLocation, Link } from "wouter";
import { useHashLocation } from "wouter/use-hash-location";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "./lib/queryClient";
import { Toaster } from "@/components/ui/toaster";
import { useState, useEffect } from "react";
import {
  SmilePlus,
  CalendarDays,
  ListChecks,
  BarChart3,
  Sun,
  Moon,
} from "lucide-react";
import HomePage from "./pages/home";
import CalendarPage from "./pages/calendar";
import TasksPage from "./pages/tasks";
import StatsPage from "./pages/stats";
import NotFound from "./pages/not-found";
import Logo from "./components/logo";

function ThemeToggle() {
  // Dark by default. Users can toggle, but we don't auto-follow OS preference.
  const [dark, setDark] = useState(true);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);

  return (
    <button
      data-testid="button-theme-toggle"
      onClick={() => setDark(!dark)}
      className="w-9 h-9 rounded-full flex items-center justify-center bg-card border border-border text-muted-foreground hover:text-foreground hover:border-foreground/20 transition-colors"
      aria-label={`Switch to ${dark ? "light" : "dark"} mode`}
    >
      {dark ? <Sun className="w-4 h-4" strokeWidth={2.2} /> : <Moon className="w-4 h-4" strokeWidth={2.2} />}
    </button>
  );
}

function BottomNav() {
  const [location] = useLocation();

  const tabs = [
    { path: "/", icon: SmilePlus, label: "Today" },
    { path: "/calendar", icon: CalendarDays, label: "Calendar" },
    { path: "/tasks", icon: ListChecks, label: "Tasks" },
    { path: "/stats", icon: BarChart3, label: "Stats" },
  ];

  return (
    <nav
      data-testid="nav-bottom"
      className="fixed bottom-0 left-0 right-0 z-50"
    >
      {/* fade-out gradient above the nav */}
      <div className="absolute -top-6 left-0 right-0 h-6 bg-gradient-to-t from-background to-transparent pointer-events-none" />

      <div className="bg-card/85 backdrop-blur-xl border-t border-border">
        <div className="flex items-center justify-around max-w-lg mx-auto h-[64px] px-2">
          {tabs.map((tab) => {
            const isActive =
              tab.path === "/"
                ? location === "/" || location === ""
                : location.startsWith(tab.path);
            return (
              <Link key={tab.path} href={tab.path}>
                <button
                  data-testid={`nav-${tab.label.toLowerCase()}`}
                  className={`relative flex flex-col items-center gap-0.5 px-4 py-2 rounded-2xl transition-colors ${
                    isActive
                      ? "text-primary"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <tab.icon
                    className="w-[22px] h-[22px]"
                    strokeWidth={isActive ? 2.5 : 2}
                  />
                  <span className="font-mono text-[9px] font-medium uppercase tracking-[0.14em]">{tab.label}</span>
                  {isActive && (
                    <span className="absolute -bottom-0.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-primary" />
                  )}
                </button>
              </Link>
            );
          })}
        </div>
      </div>
    </nav>
  );
}

function AppShell() {
  return (
    <div className="min-h-screen bg-background pb-28">
      <header className="sticky top-0 z-40 bg-background/85 backdrop-blur-xl border-b border-border/60">
        <div className="max-w-lg mx-auto flex items-center justify-between h-14 px-5">
          <Link href="/">
            <button className="flex items-center gap-2 group" data-testid="link-home-logo">
              <span className="text-primary">
                <Logo size={22} />
              </span>
              <span className="font-display text-[17px] font-bold uppercase tracking-[0.08em]">Inside Weather</span>
            </button>
          </Link>
          <ThemeToggle />
        </div>
      </header>
      <main className="max-w-lg mx-auto px-5">
        <Switch>
          <Route path="/" component={HomePage} />
          <Route path="/calendar" component={CalendarPage} />
          <Route path="/tasks" component={TasksPage} />
          <Route path="/stats" component={StatsPage} />
          <Route component={NotFound} />
        </Switch>
      </main>
      <BottomNav />
    </div>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <Router hook={useHashLocation}>
        <AppShell />
      </Router>
      <Toaster />
    </QueryClientProvider>
  );
}

export default App;
