"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3, Bell, BookOpen, CircleHelp, ClipboardList, CreditCard,
  LayoutDashboard, LogOut, Menu as MenuIcon, MessageSquare, Moon, Search, Settings,
  Sparkles, Sun, Table2, Users, Utensils, Warehouse, Globe2, ShieldCheck,
} from "lucide-react";
import { useTheme } from "@/components/theme-provider";
import { authClient } from "@/lib/auth-client";

const primaryNav = [
  { label: "Overview", icon: LayoutDashboard }, { label: "Orders", icon: ClipboardList, badge: "12" },
  { label: "Tables & QR", icon: Table2 }, { label: "Kitchen Display", icon: Utensils }, { label: "Menu", icon: BookOpen },
  { label: "Inventory", icon: Warehouse }, { label: "Customers", icon: Users }, { label: "Reviews", icon: MessageSquare },
  { label: "Analytics", icon: BarChart3 }, { label: "Website", icon: Globe2 },
];
const businessNav = [
  { label: "Staff & Permissions", icon: ShieldCheck }, { label: "Billing & Subscription", icon: CreditCard },
  { label: "Support", icon: CircleHelp }, { label: "Settings", icon: Settings },
];

type DashboardShellProps = {
  children: React.ReactNode;
  userName: string;
  restaurantName: string;
  role: "OWNER" | "MANAGER";
};

export function DashboardShell({ children, userName, restaurantName, role }: DashboardShellProps) {
  const [open, setOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const { theme, toggle } = useTheme();
  const router = useRouter();
  const pathname = usePathname();
  const currentPage = pathname.startsWith("/menu") ? "Menu" : "Overview";
  const initials = userName.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("") || "U";

  async function signOut() {
    setSigningOut(true);
    const result = await authClient.signOut();
    setSigningOut(false);
    if (!result.error) {
      router.replace("/login");
      router.refresh();
    }
  }

  return <div className="app-shell">
    {open && <button aria-label="Close navigation" className="mobile-scrim" onClick={() => setOpen(false)} />}
    <aside className={`sidebar ${open ? "sidebar-open" : ""}`}>
      <div className="brand"><span className="brand-mark"><Utensils size={19} /></span><span className="brand-name">mise<span>.</span></span></div>
      <div className="restaurant-select"><span className="restaurant-avatar">{restaurantName.charAt(0).toUpperCase()}</span><span className="restaurant-info"><b>{restaurantName}</b><small>{role === "OWNER" ? "Owner account" : "Manager account"}</small></span></div>
      <nav className="side-nav" aria-label="Main navigation">
        <p className="nav-label">WORKSPACE</p>
        {primaryNav.map(({ label, icon: Icon, badge }) => <Link key={label} className={`nav-item ${label === "Menu" ? pathname.startsWith("/menu") ? "active" : "" : label === "Overview" && pathname === "/" ? "active" : ""}`} href={label === "Menu" ? "/menu" : label === "Overview" ? "/" : "#"} onClick={() => setOpen(false)}><Icon size={18} /><span>{label}</span>{badge && <span className="nav-badge">{badge}</span>}</Link>)}
        <p className="nav-label nav-label-spaced">MANAGE</p>
        {businessNav.map(({ label, icon: Icon }) => <a key={label} className="nav-item" href="#" onClick={(e) => { e.preventDefault(); setOpen(false); }}><Icon size={18} /><span>{label}</span></a>)}
      </nav>
      <div className="sidebar-bottom"><div className="plan-card"><div className="plan-icon"><Sparkles size={16} /></div><b>Enjoying mise?</b><p>Get more with our Pro plan.</p><button>Explore plans <span>→</span></button></div><div className="user-profile"><div className="user-avatar">{initials}</div><div><b>{userName}</b><small>{role === "OWNER" ? "Restaurant owner" : "Restaurant manager"}</small></div><button aria-label="Sign out" title="Sign out" disabled={signingOut} onClick={signOut}><LogOut size={16} /></button></div></div>
    </aside>
    <main className="main-area"><header className="topbar"><div className="topbar-left"><button className="menu-toggle icon-button" aria-label="Open navigation" onClick={() => setOpen(true)}><MenuIcon size={21} /></button><span className="breadcrumb-muted">{restaurantName}</span><span className="breadcrumb-divider">/</span><b>{currentPage}</b></div><div className="topbar-actions"><div className="search-box"><Search size={17} /><input placeholder="Search anything..." aria-label="Search" /><kbd>⌘ K</kbd></div><button className="icon-button theme-toggle" aria-label={`Switch to ${theme === "light" ? "dark" : "light"} mode`} onClick={toggle}>{theme === "light" ? <Moon size={19} /> : <Sun size={19} />}</button><button className="icon-button notification-button" aria-label="Notifications"><Bell size={19} /><i /></button><div className="topbar-avatar">{initials}</div></div></header><div className="page-content">{children}</div></main>
  </div>;
}
