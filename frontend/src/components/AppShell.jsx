import React from "react";
import { NavLink, useNavigate } from "react-router-dom";
import {
  Home, PlusCircle, FolderKanban, Megaphone, LayoutTemplate, Palette,
  Image, Calendar, BarChart3, Lightbulb, Users, Settings, Sparkles, LogOut,
  Wand2, Repeat, Shield,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";

const NAV = [
  { to: "/dashboard", label: "Home", icon: Home },
  { to: "/create", label: "Create", icon: PlusCircle },
  { to: "/campaign-studio", label: "Campaigns", icon: Megaphone },
  { to: "/image-studio", label: "AI Images", icon: Wand2 },
  { to: "/repurpose", label: "Repurpose", icon: Repeat },
  { to: "/projects", label: "Projects", icon: FolderKanban },
  { to: "/brand-kits", label: "Brand Kits", icon: Palette },
  { to: "/templates", label: "Templates", icon: LayoutTemplate },
  { to: "/assets", label: "Assets", icon: Image },
  { to: "/calendar", label: "Calendar", icon: Calendar },
  { to: "/analytics", label: "Analytics", icon: BarChart3 },
  { to: "/ideas", label: "Inspirations", icon: Lightbulb },
  { to: "/settings", label: "Settings", icon: Settings },
];

export default function AppShell({ children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const nav = user?.is_admin ? [...NAV, { to: "/admin/templates", label: "Admin", icon: Shield }] : NAV;

  return (
    <div className="min-h-screen bg-[#F7F8FF] flex">
      {/* Sidebar */}
      <aside className="hidden lg:flex w-64 flex-col fixed inset-y-0 bg-[#0B1657] text-white">
        <div className="h-16 flex items-center gap-2 px-6 border-b border-white/10">
          <div className="h-8 w-8 rounded-lg bg-white/10 flex items-center justify-center">
            <Sparkles className="h-4.5 w-4.5 text-[#2962FF]" />
          </div>
          <div className="leading-none">
            <span className="font-display font-bold">CreateEQ</span>
            <span className="block text-[9px] text-white/40 tracking-wide">Innoira Agentic Suite</span>
          </div>
        </div>
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto ceq-scroll">
          {nav.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === "/dashboard"}
                data-testid={`nav-${item.label.toLowerCase()}`}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all ${
                    isActive ? "bg-gradient-to-r from-[#1D63FF] to-[#6A48FF] text-white shadow-lg shadow-[#2962FF]/25" : "text-white/60 hover:bg-white/10 hover:text-white"
                  }`
                }
              >
                <Icon className="h-4.5 w-4.5" /> {item.label}
              </NavLink>
            );
          })}
        </nav>
      </aside>

      {/* Main */}
      <div className="flex-1 lg:ml-64 flex flex-col min-h-screen">
        <header className="h-16 sticky top-0 z-40 backdrop-blur-md bg-white/80 border-b border-slate-200 flex items-center justify-between px-6">
          <button data-testid="topbar-create-btn" onClick={() => navigate("/create")} className="inline-flex items-center gap-2 cta-primary px-4 py-2 text-sm font-semibold">
            <PlusCircle className="h-4 w-4" /> Create
          </button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button data-testid="user-menu-btn" className="flex items-center gap-2 rounded-full pl-1 pr-3 py-1 hover:bg-slate-100 transition-colors">
                {user?.picture ? (
                  <img src={user.picture} alt="" className="h-8 w-8 rounded-full" />
                ) : (
                  <div className="h-8 w-8 rounded-full bg-[#0B1657] text-white flex items-center justify-center text-sm font-semibold">
                    {user?.name?.[0] || "U"}
                  </div>
                )}
                <span className="text-sm font-medium text-slate-700 hidden sm:block">{user?.name}</span>
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <div className="px-2 py-1.5">
                <p className="text-sm font-semibold text-slate-900">{user?.name}</p>
                <p className="text-xs text-slate-500 truncate">{user?.email}</p>
              </div>
              <DropdownMenuSeparator />
              <DropdownMenuItem data-testid="menu-settings" onClick={() => navigate("/settings")}>
                <Settings className="h-4 w-4 mr-2" /> Settings
              </DropdownMenuItem>
              <DropdownMenuItem data-testid="menu-logout" onClick={logout}>
                <LogOut className="h-4 w-4 mr-2" /> Log out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </header>
        <main className="flex-1">{children}</main>
      </div>
    </div>
  );
}
