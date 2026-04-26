import { useState, useEffect } from "react";
import type { ReactNode } from "react";
import type { Tab } from "../types/payment";

/* ── Icons (inline SVG to avoid bundle bloat) ─────────────────────────────── */
const icons: Record<string, ReactNode> = {
  dashboard: (
    <svg
      width="15"
      height="15"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      viewBox="0 0 24 24"
    >
      <rect x="3" y="3" width="7" height="7" rx="1" />
      <rect x="14" y="3" width="7" height="7" rx="1" />
      <rect x="3" y="14" width="7" height="7" rx="1" />
      <rect x="14" y="14" width="7" height="7" rx="1" />
    </svg>
  ),
  add: (
    <svg
      width="15"
      height="15"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      viewBox="0 0 24 24"
    >
      <line x1="12" y1="5" x2="12" y2="19" />
      <line x1="5" y1="12" x2="19" y2="12" />
    </svg>
  ),
  monthly: (
    <svg
      width="15"
      height="15"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      viewBox="0 0 24 24"
    >
      <path d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
    </svg>
  ),
  clients: (
    <svg
      width="15"
      height="15"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      viewBox="0 0 24 24"
    >
      <path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M23 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75" />
    </svg>
  ),
  vouchers: (
    <svg
      width="15"
      height="15"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      viewBox="0 0 24 24"
    >
      <path d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
    </svg>
  ),
  settings: (
    <svg
      width="15"
      height="15"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      viewBox="0 0 24 24"
    >
      <circle cx="12" cy="12" r="3" />
      <path d="M19.07 4.93a10 10 0 010 14.14M4.93 4.93a10 10 0 000 14.14" />
    </svg>
  ),
  calendar: (
    <svg
      width="13"
      height="13"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      viewBox="0 0 24 24"
    >
      <rect x="3" y="4" width="18" height="18" rx="2" />
      <line x1="16" y1="2" x2="16" y2="6" />
      <line x1="8" y1="2" x2="8" y2="6" />
      <line x1="3" y1="10" x2="21" y2="10" />
    </svg>
  ),
  chevronDown: (
    <svg
      width="11"
      height="11"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      viewBox="0 0 24 24"
    >
      <polyline points="6 9 12 15 18 9" />
    </svg>
  ),
  plus: (
    <svg
      width="14"
      height="14"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      viewBox="0 0 24 24"
    >
      <line x1="12" y1="5" x2="12" y2="19" />
      <line x1="5" y1="12" x2="19" y2="12" />
    </svg>
  ),
  renta: (
    <svg
      width="15"
      height="15"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      viewBox="0 0 24 24"
    >
      <path d="M12 2v20m-5-17l5-3 5 3m-10 14l5 3 5-3m-10-8h10" />
    </svg>
  ),
  control: (
    <svg
      width="15"
      height="15"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      viewBox="0 0 24 24"
    >
      <path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
    </svg>
  ),
  archive: (
    <svg
      width="15"
      height="15"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      viewBox="0 0 24 24"
    >
      <path d="M21 8v13H3V8m18-5H3v5h18V3zM10 12h4" />
    </svg>
  ),
  reportes: (
    <svg
      width="15"
      height="15"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      viewBox="0 0 24 24"
    >
      <path d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
    </svg>
  ),
};

const navItems: { id: Tab; label: string; icon: string }[] = [
  { id: "dashboard", label: "Dashboard", icon: "dashboard" },
  { id: "clients", label: "Clientes", icon: "clients" },
  { id: "paymentControl", label: "Reportes", icon: "reportes" },
  { id: "renta", label: "Op. Renta", icon: "renta" },
];

const navItemsSecondary: { id: Tab; label: string; icon: string }[] = [
  { id: "honorarios", label: "Honorarios", icon: "monthly" },
  { id: "retired", label: "Retirados", icon: "archive" },
  { id: "vouchers", label: "Facturas", icon: "vouchers" },
  { id: "settings", label: "Ajustes", icon: "settings" },
];

/* ── Month helpers ─────────────────────────────────────────────────────────── */
const MONTH_NAMES = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];

function formatMonth(ym: string) {
  const [y, m] = ym.split("-");
  return `${y} - ${MONTH_NAMES[parseInt(m) - 1]}`;
}

/* ── Props ─────────────────────────────────────────────────────────────────── */
interface LayoutProps {
  children: ReactNode;
  activeTab: Tab;
  onTabChange: (tab: Tab) => void;
  onNewPayment: () => void;
  selectedMonth: string;
  onMonthChange: (month: string) => void;
}

export default function Layout({
  children,
  activeTab,
  onTabChange,
  onNewPayment,
  selectedMonth,
  onMonthChange,
}: LayoutProps) {
  const [online, setOnline] = useState(navigator.onLine);

  useEffect(() => {
    const up = () => setOnline(true);
    const down = () => setOnline(false);
    window.addEventListener("online", up);
    window.addEventListener("offline", down);
    return () => {
      window.removeEventListener("online", up);
      window.removeEventListener("offline", down);
    };
  }, []);

  const handleTabClick = (tab: Tab) => {
    onTabChange(tab);
  };

  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "220px 1fr",
        minHeight: "100vh",
      }}
    >
      {/* ── SIDEBAR ─────────────────────────────────────────────────────── */}
      <aside
        style={{
          background: "rgba(10,15,26,0.9)",
          backdropFilter: "blur(24px)",
          WebkitBackdropFilter: "blur(24px)",
          borderRight: "0.5px solid var(--border)",
          display: "flex",
          flexDirection: "column",
          padding: "28px 0 20px",
          position: "sticky",
          top: 0,
          height: "100vh",
        }}
      >
        {/* Logo */}
        <div
          style={{
            padding: "0 24px 24px",
            borderBottom: "0.5px solid var(--border)",
            marginBottom: 16,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: 10,
                background: "linear-gradient(135deg, #00C896, #00a87e)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontFamily: "var(--font-display)",
                fontSize: 15,
                fontWeight: 700,
                color: "var(--bg-base)",
                boxShadow: "0 0 20px var(--emerald-glow)",
              }}
            >
              CP
            </div>
            <span
              style={{
                fontFamily: "var(--font-display)",
                fontSize: 17,
                fontWeight: 700,
                letterSpacing: "-0.3px",
              }}
            >
              Contador<span style={{ color: "var(--emerald)" }}>Pay</span>
            </span>
          </div>
        </div>

        {/* Primary nav */}
        <nav
          style={{
            flex: 1,
            padding: "0 12px",
            display: "flex",
            flexDirection: "column",
            gap: 2,
          }}
        >
          {navItems.map((item) => (
            <NavItem
              key={item.id}
              label={item.label}
              icon={icons[item.icon]}
              active={activeTab === item.id}
              onClick={() => handleTabClick(item.id)}
            />
          ))}

          <div
            style={{
              height: "0.5px",
              background: "var(--border)",
              margin: "8px 0",
            }}
          />

          {navItemsSecondary.map((item) => (
            <NavItem
              key={item.id}
              label={item.label}
              icon={icons[item.icon]}
              active={activeTab === item.id}
              onClick={() => handleTabClick(item.id)}
            />
          ))}
        </nav>

        {/* User footer */}
        <div
          style={{
            padding: "16px 20px 0",
            borderTop: "0.5px solid var(--border)",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              padding: "10px 12px",
              borderRadius: "var(--radius-sm)",
              background: "var(--bg-surface)",
              cursor: "pointer",
              transition: "background var(--transition-base)",
            }}
            onMouseEnter={(e) =>
              (e.currentTarget.style.background = "var(--bg-surface-hover)")
            }
            onMouseLeave={(e) =>
              (e.currentTarget.style.background = "var(--bg-surface)")
            }
          >
            <div
              style={{
                width: 32,
                height: 32,
                borderRadius: "50%",
                background: "linear-gradient(135deg, #4D9EFF, #9B5CF6)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 12,
                fontWeight: 600,
                color: "#fff",
                flexShrink: 0,
              }}
            >
              JM
            </div>
            <div>
              <p style={{ fontSize: 12.5, fontWeight: 500, lineHeight: 1.3 }}>
                Jorge Méndez
              </p>
              <p style={{ fontSize: 11, color: "var(--text-secondary)" }}>
                Contador Público
              </p>
            </div>
          </div>
        </div>
      </aside>

      {/* ── MAIN ────────────────────────────────────────────────────────── */}
      <div
        style={{ display: "flex", flexDirection: "column", overflow: "hidden" }}
      >
        {/* Topbar */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "22px 32px 0",
          }}
        >
          <div>
            <h1
              style={{
                fontFamily: "var(--font-display)",
                fontSize: 22,
                fontWeight: 700,
                letterSpacing: "-0.4px",
              }}
            >
              {activeTab === "dashboard"
                ? "Dashboard"
                : activeTab === "clients"
                  ? "Listado de Clientes"
                  : activeTab === "paymentControl"
                    ? "Control de Pagos"
                    : activeTab === "renta"
                      ? "Operación Renta"
                      : activeTab === "honorarios"
                        ? "Resumen de Honorarios"
                        : activeTab === "retired"
                          ? "Clientes Retirados"
                          : activeTab === "vouchers"
                            ? "Facturación"
                            : activeTab === "settings"
                              ? "Configuración"
                              : "Dashboard"}
            </h1>
            <p
              style={{
                fontSize: 13,
                color: "var(--text-secondary)",
                marginTop: 2,
              }}
            >
              Seguimiento de honorarios · {formatMonth(selectedMonth)}
            </p>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            {/* Online status */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 6,
                padding: "5px 12px",
                borderRadius: "var(--radius-full)",
                border: `0.5px solid ${online ? "rgba(0,200,150,0.2)" : "rgba(255,92,122,0.2)"}`,
                background: online
                  ? "rgba(0,200,150,0.06)"
                  : "rgba(255,92,122,0.06)",
                fontSize: 11.5,
                fontWeight: 500,
                color: online ? "var(--emerald)" : "var(--color-overdue)",
              }}
            >
              <div
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: "50%",
                  background: online
                    ? "var(--emerald)"
                    : "var(--color-overdue)",
                  animation: "pulse 2s ease-in-out infinite",
                }}
              />
              {online ? "En línea · Sincronizado" : "Sin conexión · Offline"}
            </div>

            {/* Month selector (Full History) */}
            <div style={{ position: "relative" }}>
              <button
                className="btn-secondary"
                onClick={() => {
                  const input = document.getElementById("global-month-picker");
                  if (input)
                    (input as any).showPicker
                      ? (input as any).showPicker()
                      : input.click();
                }}
                style={{ gap: 8, position: "relative" }}
              >
                {icons.calendar}
                {formatMonth(selectedMonth)}
                {icons.chevronDown}
                <input
                  id="global-month-picker"
                  type="month"
                  value={selectedMonth}
                  onChange={(e) => onMonthChange(e.target.value)}
                  style={{
                    position: "absolute",
                    top: 0,
                    left: 0,
                    width: "100%",
                    height: "100%",
                    opacity: 0,
                    cursor: "pointer",
                  }}
                />
              </button>
            </div>

            <button className="btn-primary" onClick={onNewPayment}>
              {icons.plus}
              Agregar pago
            </button>
          </div>
        </div>

        {/* Page content */}
        <div style={{ flex: 1, overflow: "auto", padding: "20px 32px 40px" }}>
          {children}
        </div>
      </div>
    </div>
  );
}

/* ── NavItem ── */
interface NavItemProps {
  label: string;
  icon: ReactNode;
  active: boolean;
  onClick: () => void;
  accent?: boolean;
}

function NavItem({ label, icon, active, onClick, accent }: NavItemProps) {
  const [hovered, setHovered] = useState(false);

  return (
    <div
      onClick={onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        display: "flex",
        alignItems: "center",
        gap: 11,
        padding: "10px 14px",
        borderRadius: "var(--radius-sm)",
        fontSize: 13.5,
        fontWeight: 500,
        cursor: "pointer",
        transition: "all var(--transition-base)",
        color: active
          ? "var(--emerald)"
          : hovered
            ? "var(--text-primary)"
            : "var(--text-secondary)",
        background: active
          ? "var(--emerald-light)"
          : hovered
            ? "var(--bg-surface-hover)"
            : "transparent",
        border: `0.5px solid ${active ? "var(--emerald-border)" : "transparent"}`,
      }}
    >
      <span style={{ opacity: accent && !active ? 0.7 : 1 }}>{icon}</span>
      {label}
    </div>
  );
}
