import { useEffect, useState } from "react";
import { LucideIcon, Menu, X } from "lucide-react";

export interface BottomNavItem {
  id: string;
  label: string;
  icon: LucideIcon;
  badge?: number;
}

interface Props {
  items: BottomNavItem[];
  active: string;
  onChange: (id: string) => void;
  variant?: "dark" | "light";
}

export function BottomNav({ items, active, onChange, variant = "dark" }: Props) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", closeOnEscape);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", closeOnEscape);
      document.body.style.overflow = "";
    };
  }, [open]);

  const selectItem = (id: string) => {
    onChange(id);
    setOpen(false);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open admin menu"
        aria-expanded={open}
        className="md:hidden fixed left-3 bottom-4 z-40 grid size-12 place-items-center rounded-full bg-primary text-primary-foreground shadow-lg shadow-slate-900/20 ring-4 ring-background"
      >
        <Menu className="size-5" />
      </button>

      {open && (
        <button
          type="button"
          aria-label="Close admin menu"
          onClick={() => setOpen(false)}
          className="md:hidden fixed inset-0 z-40 bg-black/40 backdrop-blur-[2px]"
        />
      )}

      <aside
        aria-label="Admin navigation"
        className={`md:hidden fixed inset-y-0 left-0 z-50 flex w-[min(84vw,20rem)] flex-col bg-card text-foreground shadow-2xl transition-transform duration-200 ${open ? "translate-x-0" : "-translate-x-full"}`}
      >
        <div className="flex h-20 shrink-0 items-center justify-between border-b border-border px-5">
          <div className="flex items-center gap-3">
            <img src="/f9-logo-transparent.png" alt="for9nit" className="size-9 object-contain" />
            <div>
              <div className="font-bold leading-tight">for9nit</div>
              <div className="text-[10px] uppercase tracking-widest text-cyan-600">Admin Console</div>
            </div>
          </div>
          <button type="button" onClick={() => setOpen(false)} aria-label="Close admin menu" className="rounded-lg p-2 text-muted-foreground hover:bg-muted">
            <X className="size-5" />
          </button>
        </div>
        <nav className="flex-1 overflow-y-auto p-3">
          <ul className="flex flex-col gap-1">
            {items.map((it) => {
              const Icon = it.icon;
              const isActive = it.id === active;
              return (
                <li key={it.id}>
                  <button
                    type="button"
                    onClick={() => selectItem(it.id)}
                    aria-current={isActive ? "page" : undefined}
                    className={`relative flex w-full items-center gap-3 rounded-lg px-4 py-3 text-left text-sm transition-colors ${isActive ? "bg-cyan-500 font-semibold text-white" : "text-muted-foreground hover:bg-muted"}`}
                  >
                    <Icon className="size-5" />
                    <span>{it.label}</span>
                    {it.badge && it.badge > 0 ? <span className="ml-auto rounded-full bg-red-500 px-1.5 py-0.5 text-[10px] font-bold text-white">{it.badge > 9 ? "9+" : it.badge}</span> : null}
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>
        <div className="shrink-0 border-t border-border px-5 py-4 text-xs text-muted-foreground" style={{ paddingBottom: "max(1rem, env(safe-area-inset-bottom))" }}>
          点按菜单项切换管理模块
        </div>
      </aside>
    </>
  );
}
