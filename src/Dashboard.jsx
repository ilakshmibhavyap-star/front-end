/**
 * ============================================================
 *  HPE Aruba Networking Central — React Dashboard
 *  Author : Your Name
 *  Stack  : React 18, Recharts, Tailwind utility classes
 *
 *  ARCHITECTURE OVERVIEW
 *  ─────────────────────
 *  1. Context Layer   → NetworkContext  (global state, real‑time sim)
 *  2. Custom Hooks    → useNetworkStats, useAlerts, useTheme
 *  3. Feature Modules → Sidebar, TopBar, KPI cards, Charts,
 *                       Device Table, Alert Feed, AI Insights
 *
 *  WHY THIS STRUCTURE?
 *  • Context avoids prop‑drilling across deeply nested components.
 *  • Custom hooks keep business logic separate from render logic.
 *  • Each "section" component is self‑contained — easy to unit‑test.
 * ============================================================
 */
 
import { useState, useEffect, useContext, createContext, useCallback, useRef, useMemo } from "react";
import {
  LineChart, Line, AreaChart, Area, BarChart, Bar,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell,
} from "recharts";
 
// ─────────────────────────────────────────────────────────────
//  DESIGN TOKENS  (single source of truth for all colours)
// ─────────────────────────────────────────────────────────────
const COLORS = {
  arubaOrange : "#FF6B35",
  arubaBlue   : "#0096D6",
  hpePurple   : "#7630EA",
  success     : "#00C48C",
  warning     : "#FFB547",
  danger      : "#FF4757",
  dark        : "#0A0E1A",
  darker      : "#060910",
  card        : "#0F1627",
  cardBorder  : "#1E2D4A",
  textPrimary : "#E8F0FF",
  textMuted   : "#6B7FA3",
};
 
// ─────────────────────────────────────────────────────────────
//  MOCK DATA GENERATORS  (simulate live telemetry)
// ─────────────────────────────────────────────────────────────
 
/** Generates a time‑series array for the last N minutes */
function generateTimeSeries(points = 20, base = 50, variance = 20) {
  return Array.from({ length: points }, (_, i) => ({
    time  : `${points - i}m`,
    value : Math.max(0, base + (Math.random() - 0.5) * variance * 2),
  })).reverse();
}
 
const INITIAL_DEVICES = [
  { id: "AP-001", name: "AP-635-Lobby",     type: "Access Point", ip: "10.0.1.11", clients: 34, status: "online",  signal: 92, uptime: "14d 6h", site: "HQ-Campus"   },
  { id: "AP-002", name: "AP-635-ConfRoom",  type: "Access Point", ip: "10.0.1.12", clients: 12, status: "online",  signal: 88, uptime: "14d 6h", site: "HQ-Campus"   },
  { id: "SW-001", name: "CX-6300-Core",     type: "Switch",       ip: "10.0.2.1",  clients: 0,  status: "online",  signal: 99, uptime: "30d 2h", site: "HQ-Campus"   },
  { id: "AP-003", name: "AP-515-Warehouse", type: "Access Point", ip: "10.0.3.5",  clients: 8,  status: "warning", signal: 61, uptime: "2d 11h",  site: "Branch-East" },
  { id: "GW-001", name: "SD‑WAN-GW-01",    type: "Gateway",      ip: "10.0.0.1",  clients: 0,  status: "online",  signal: 97, uptime: "45d 0h",  site: "HQ-Campus"   },
  { id: "AP-004", name: "AP-515-Cafeteria", type: "Access Point", ip: "10.0.1.15", clients: 27, status: "online",  signal: 85, uptime: "14d 6h",  site: "HQ-Campus"   },
  { id: "SW-002", name: "CX-6200-Edge",     type: "Switch",       ip: "10.0.2.4",  clients: 0,  status: "offline", signal: 0,  uptime: "—",       site: "Branch-West" },
  { id: "AP-005", name: "AP-305-Parking",   type: "Access Point", ip: "10.0.4.2",  clients: 3,  status: "online",  signal: 74, uptime: "7d 3h",   site: "Branch-East" },
];
 
const INITIAL_ALERTS = [
  { id: 1, severity: "critical", msg: "SW-002 (CX-6200-Edge) offline — Branch-West unreachable",      time: "2m ago"  },
  { id: 2, severity: "warning",  msg: "AP-515-Warehouse signal degraded below 65% threshold",         time: "8m ago"  },
  { id: 3, severity: "info",     msg: "AIOps: Predicted congestion on AP-635-Lobby — 45 min window",  time: "15m ago" },
  { id: 4, severity: "info",     msg: "Zero Trust policy updated — 12 new IoT devices auto‑profiled", time: "32m ago" },
  { id: 5, severity: "warning",  msg: "WAN latency spike detected on SD‑WAN-GW-01 (>80 ms)",         time: "1h ago"  },
];
 
const AI_INSIGHTS = [
  { icon: "🧠", title: "Predictive Congestion",   body: "AP-635-Lobby likely to breach 80% capacity in ~45 min based on historical Monday 10 AM patterns. Consider load‑balancing to AP-635-ConfRoom." },
  { icon: "🔒", title: "Zero Trust Anomaly",       body: "3 unrecognised MAC addresses on VLAN 20 (IoT segment). Auto‑quarantine policy triggered. Review device profiling." },
  { icon: "📡", title: "RF Optimisation",          body: "Channel utilisation on 5 GHz band is 78% in HQ‑Campus. Recommend enabling 6 GHz (Wi‑Fi 6E) on supported APs to redistribute load." },
  { icon: "🌐", title: "SD‑WAN Path Health",       body: "MPLS path latency 82 ms, internet path 18 ms. AIOps auto‑steered 60% of Zoom traffic to internet breakout — saving $340/month." },
];
 
// ─────────────────────────────────────────────────────────────
//  CONTEXT  —  NetworkContext
//  Holds all global dashboard state so every child can read it
//  without prop‑drilling.
// ─────────────────────────────────────────────────────────────
const NetworkContext = createContext(null);
 
function NetworkProvider({ children }) {
  const [devices, setDevices]         = useState(INITIAL_DEVICES);
  const [alerts]                      = useState(INITIAL_ALERTS);
  const [activeNav, setActiveNav]     = useState("Overview");
  const [throughputData, setThroughput] = useState(() => generateTimeSeries(20, 650, 120));
  const [clientData, setClientData]   = useState(() => generateTimeSeries(20, 85, 30));
  const [selectedDevice, setSelectedDevice] = useState(null);
 
  // ── Live simulation: update charts every 3 s ──
  useEffect(() => {
    const interval = setInterval(() => {
      setThroughput(prev => {
        const next = [...prev.slice(1)];
        next.push({ time: "now", value: Math.max(0, 650 + (Math.random() - 0.5) * 240) });
        return next;
      });
      setClientData(prev => {
        const next = [...prev.slice(1)];
        next.push({ time: "now", value: Math.max(0, 85 + (Math.random() - 0.5) * 60) });
        return next;
      });
    }, 3000);
    return () => clearInterval(interval);
  }, []);
 
  // ── Derived KPIs (useMemo = recalculate only when devices changes) ──
  const kpis = useMemo(() => ({
    totalDevices  : devices.length,
    onlineDevices : devices.filter(d => d.status === "online").length,
    totalClients  : devices.reduce((s, d) => s + d.clients, 0),
    criticalAlerts: alerts.filter(a => a.severity === "critical").length,
  }), [devices, alerts]);
 
  return (
    <NetworkContext.Provider value={{
      devices, setDevices, alerts, activeNav, setActiveNav,
      throughputData, clientData, kpis, selectedDevice, setSelectedDevice,
    }}>
      {children}
    </NetworkContext.Provider>
  );
}
 
// ─────────────────────────────────────────────────────────────
//  CUSTOM HOOKS
// ─────────────────────────────────────────────────────────────
 
/** useNetwork — shorthand to consume NetworkContext safely */
function useNetwork() {
  const ctx = useContext(NetworkContext);
  if (!ctx) throw new Error("useNetwork must be used inside <NetworkProvider>");
  return ctx;
}
 
/** useSearch — filters device list based on a query string */
function useSearch(items, keys) {
  const [query, setQuery] = useState("");
  const results = useMemo(() => {
    if (!query.trim()) return items;
    const q = query.toLowerCase();
    return items.filter(item => keys.some(k => String(item[k]).toLowerCase().includes(q)));
  }, [items, query, keys]);
  return { query, setQuery, results };
}
 
// ─────────────────────────────────────────────────────────────
//  SMALL REUSABLE COMPONENTS
// ─────────────────────────────────────────────────────────────
 
/** Renders a coloured pill badge for device/alert status */
function StatusBadge({ status }) {
  const map = {
    online  : { bg: "rgba(0,196,140,0.15)", color: COLORS.success,  label: "Online"  },
    offline : { bg: "rgba(255,71,87,0.15)",  color: COLORS.danger,   label: "Offline" },
    warning : { bg: "rgba(255,181,71,0.15)", color: COLORS.warning,  label: "Warning" },
    critical: { bg: "rgba(255,71,87,0.15)",  color: COLORS.danger,   label: "Critical"},
    info    : { bg: "rgba(0,150,214,0.15)",  color: COLORS.arubaBlue,label: "Info"    },
  };
  const s = map[status] || map.info;
  return (
    <span style={{
      background: s.bg, color: s.color,
      padding: "2px 10px", borderRadius: 20, fontSize: 11, fontWeight: 700,
      letterSpacing: "0.5px", textTransform: "uppercase", border: `1px solid ${s.color}33`,
    }}>
      {s.label}
    </span>
  );
}
 
/** Single KPI metric card */
function KPICard({ label, value, sub, accentColor, icon }) {
  return (
    <div style={{
      background: COLORS.card, border: `1px solid ${COLORS.cardBorder}`,
      borderRadius: 16, padding: "22px 24px", flex: 1, minWidth: 160,
      borderTop: `3px solid ${accentColor}`, position: "relative", overflow: "hidden",
    }}>
      {/* decorative glow */}
      <div style={{
        position: "absolute", top: -20, right: -20, width: 80, height: 80,
        background: accentColor, borderRadius: "50%", opacity: 0.07, filter: "blur(20px)",
      }} />
      <div style={{ fontSize: 26, marginBottom: 8 }}>{icon}</div>
      <div style={{ fontSize: 34, fontWeight: 800, color: COLORS.textPrimary, lineHeight: 1 }}>
        {value}
      </div>
      <div style={{ fontSize: 12, color: COLORS.textMuted, marginTop: 6, textTransform: "uppercase", letterSpacing: "0.8px" }}>
        {label}
      </div>
      {sub && (
        <div style={{ fontSize: 11, color: accentColor, marginTop: 4, fontWeight: 600 }}>{sub}</div>
      )}
    </div>
  );
}
 
/** Section wrapper with title */
function Section({ title, children, action }) {
  return (
    <div style={{ marginBottom: 28 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
        <h2 style={{ color: COLORS.textPrimary, fontSize: 15, fontWeight: 700,
          letterSpacing: "0.5px", textTransform: "uppercase",
          borderLeft: `3px solid ${COLORS.arubaOrange}`, paddingLeft: 10, margin: 0 }}>
          {title}
        </h2>
        {action}
      </div>
      {children}
    </div>
  );
}
 
// ─────────────────────────────────────────────────────────────
//  SIDEBAR NAVIGATION
// ─────────────────────────────────────────────────────────────
const NAV_ITEMS = [
  { label: "Overview",     icon: "⬡" },
  { label: "Devices",      icon: "📡" },
  { label: "AI Insights",  icon: "🧠" },
  { label: "Security",     icon: "🔒" },
  { label: "Reports",      icon: "📊" },
  { label: "Settings",     icon: "⚙️" },
];
 
function Sidebar() {
  const { activeNav, setActiveNav } = useNetwork();
 
  return (
    <aside style={{
      width: 230, background: COLORS.darker, display: "flex", flexDirection: "column",
      borderRight: `1px solid ${COLORS.cardBorder}`, padding: "0 0 24px 0", flexShrink: 0,
    }}>
      {/* Logo */}
      <div style={{ padding: "28px 24px 24px", borderBottom: `1px solid ${COLORS.cardBorder}` }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{
            width: 38, height: 38, borderRadius: 10,
            background: `linear-gradient(135deg, ${COLORS.arubaOrange}, ${COLORS.arubaBlue})`,
            display: "flex", alignItems: "center", justifyContent: "center",
            fontSize: 18, fontWeight: 900, color: "#fff",
          }}>A</div>
          <div>
            <div style={{ color: COLORS.textPrimary, fontWeight: 800, fontSize: 14 }}>Aruba Central</div>
            <div style={{ color: COLORS.textMuted, fontSize: 10, letterSpacing: "0.5px" }}>AI-POWERED NETWORK</div>
          </div>
        </div>
      </div>
 
      {/* Live indicator */}
      <div style={{ padding: "12px 24px", borderBottom: `1px solid ${COLORS.cardBorder}` }}>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <div style={{
            width: 8, height: 8, borderRadius: "50%", background: COLORS.success,
            boxShadow: `0 0 8px ${COLORS.success}`,
            animation: "pulse 2s infinite",
          }} />
          <span style={{ color: COLORS.success, fontSize: 11, fontWeight: 600, letterSpacing: "0.5px" }}>
            LIVE TELEMETRY
          </span>
        </div>
      </div>
 
      {/* Nav links */}
      <nav style={{ flex: 1, padding: "16px 12px" }}>
        {NAV_ITEMS.map(item => {
          const active = activeNav === item.label;
          return (
            <button key={item.label} onClick={() => setActiveNav(item.label)}
              style={{
                display: "flex", alignItems: "center", gap: 12, width: "100%",
                padding: "11px 14px", borderRadius: 10, border: "none", cursor: "pointer",
                marginBottom: 4, textAlign: "left",
                background: active ? `linear-gradient(90deg, ${COLORS.arubaOrange}22, ${COLORS.arubaBlue}11)` : "transparent",
                color: active ? COLORS.textPrimary : COLORS.textMuted,
                borderLeft: active ? `3px solid ${COLORS.arubaOrange}` : "3px solid transparent",
                fontWeight: active ? 700 : 400, fontSize: 13,
                transition: "all 0.2s",
              }}>
              <span style={{ fontSize: 16 }}>{item.icon}</span>
              {item.label}
            </button>
          );
        })}
      </nav>
 
      {/* User profile */}
      <div style={{ padding: "16px 20px", borderTop: `1px solid ${COLORS.cardBorder}` }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{
            width: 34, height: 34, borderRadius: "50%",
            background: `linear-gradient(135deg, ${COLORS.hpePurple}, ${COLORS.arubaBlue})`,
            display: "flex", alignItems: "center", justifyContent: "center",
            color: "#fff", fontWeight: 700, fontSize: 13,
          }}>YN</div>
          <div>
            <div style={{ color: COLORS.textPrimary, fontSize: 12, fontWeight: 600 }}>Your Name</div>
            <div style={{ color: COLORS.textMuted, fontSize: 10 }}>Network Admin</div>
          </div>
        </div>
      </div>
    </aside>
  );
}
 
// ─────────────────────────────────────────────────────────────
//  TOP BAR
// ─────────────────────────────────────────────────────────────
function TopBar() {
  const { activeNav, kpis } = useNetwork();
  return (
    <header style={{
      height: 60, background: COLORS.darker, borderBottom: `1px solid ${COLORS.cardBorder}`,
      display: "flex", alignItems: "center", justifyContent: "space-between",
      padding: "0 28px", flexShrink: 0,
    }}>
      <div>
        <span style={{ color: COLORS.textPrimary, fontWeight: 700, fontSize: 16 }}>{activeNav}</span>
        <span style={{ color: COLORS.textMuted, fontSize: 13, marginLeft: 8 }}>
          / HPE Aruba Networking Central
        </span>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
        {kpis.criticalAlerts > 0 && (
          <div style={{
            background: `${COLORS.danger}22`, border: `1px solid ${COLORS.danger}44`,
            borderRadius: 20, padding: "4px 12px", fontSize: 12,
            color: COLORS.danger, fontWeight: 700,
            display: "flex", alignItems: "center", gap: 6,
          }}>
            <span>⚠</span> {kpis.criticalAlerts} Critical
          </div>
        )}
        <div style={{ color: COLORS.textMuted, fontSize: 12 }}>
          🌐 HQ-Campus · Branch-East · Branch-West
        </div>
      </div>
    </header>
  );
}
 
// ─────────────────────────────────────────────────────────────
//  KPI CARDS ROW
// ─────────────────────────────────────────────────────────────
function KPIRow() {
  const { kpis } = useNetwork();
  return (
    <div style={{ display: "flex", gap: 16, flexWrap: "wrap", marginBottom: 28 }}>
      <KPICard label="Total Devices"   value={kpis.totalDevices}   sub="3 Sites"            accentColor={COLORS.arubaBlue}   icon="📡" />
      <KPICard label="Online"          value={kpis.onlineDevices}  sub={`of ${kpis.totalDevices}`} accentColor={COLORS.success} icon="✅" />
      <KPICard label="Active Clients"  value={kpis.totalClients}   sub="Across all APs"     accentColor={COLORS.arubaOrange} icon="👤" />
      <KPICard label="Critical Alerts" value={kpis.criticalAlerts} sub="Action required"    accentColor={COLORS.danger}      icon="🚨" />
    </div>
  );
}
 
// ─────────────────────────────────────────────────────────────
//  CHARTS
// ─────────────────────────────────────────────────────────────
 
/** Custom tooltip shared by all Recharts charts */
function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div style={{
      background: COLORS.card, border: `1px solid ${COLORS.cardBorder}`,
      borderRadius: 8, padding: "8px 14px",
    }}>
      <div style={{ color: COLORS.textMuted, fontSize: 11 }}>{label}</div>
      <div style={{ color: COLORS.textPrimary, fontWeight: 700, fontSize: 15 }}>
        {Math.round(payload[0].value)} {payload[0].name === "throughput" ? "Mbps" : ""}
      </div>
    </div>
  );
}
 
function ChartsRow() {
  const { throughputData, clientData } = useNetwork();
 
  const chartCardStyle = {
    background: COLORS.card, border: `1px solid ${COLORS.cardBorder}`,
    borderRadius: 16, padding: "20px 24px", flex: 1, minWidth: 280,
  };
  const chartTitle = { color: COLORS.textPrimary, fontSize: 13, fontWeight: 700, marginBottom: 16 };
 
  // Donut data for device type breakdown
  const donutData = [
    { name: "Access Points", value: 5 },
    { name: "Switches",      value: 2 },
    { name: "Gateways",      value: 1 },
  ];
  const PIE_COLORS = [COLORS.arubaBlue, COLORS.arubaOrange, COLORS.hpePurple];
 
  return (
    <div style={{ display: "flex", gap: 16, flexWrap: "wrap", marginBottom: 28 }}>
 
      {/* Throughput area chart */}
      <div style={{ ...chartCardStyle, flex: 2 }}>
        <div style={chartTitle}>📶 Network Throughput (Mbps) — Live</div>
        <ResponsiveContainer width="100%" height={160}>
          <AreaChart data={throughputData}>
            <defs>
              <linearGradient id="tg" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%"  stopColor={COLORS.arubaBlue} stopOpacity={0.3} />
                <stop offset="95%" stopColor={COLORS.arubaBlue} stopOpacity={0}   />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke={COLORS.cardBorder} />
            <XAxis dataKey="time" tick={{ fill: COLORS.textMuted, fontSize: 10 }} />
            <YAxis tick={{ fill: COLORS.textMuted, fontSize: 10 }} />
            <Tooltip content={<ChartTooltip />} />
            <Area type="monotone" dataKey="value" name="throughput"
              stroke={COLORS.arubaBlue} fill="url(#tg)" strokeWidth={2} dot={false} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
 
      {/* Connected clients bar chart */}
      <div style={{ ...chartCardStyle, flex: 2 }}>
        <div style={chartTitle}>👥 Connected Clients — Live</div>
        <ResponsiveContainer width="100%" height={160}>
          <BarChart data={clientData.slice(-12)}>
            <CartesianGrid strokeDasharray="3 3" stroke={COLORS.cardBorder} />
            <XAxis dataKey="time" tick={{ fill: COLORS.textMuted, fontSize: 10 }} />
            <YAxis tick={{ fill: COLORS.textMuted, fontSize: 10 }} />
            <Tooltip content={<ChartTooltip />} />
            <Bar dataKey="value" name="clients" fill={COLORS.arubaOrange}
              radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
 
      {/* Device type donut */}
      <div style={{ ...chartCardStyle, flex: 1, minWidth: 200 }}>
        <div style={chartTitle}>🖧 Device Types</div>
        <ResponsiveContainer width="100%" height={160}>
          <PieChart>
            <Pie data={donutData} cx="50%" cy="50%" innerRadius={45} outerRadius={68}
              dataKey="value" paddingAngle={3}>
              {donutData.map((_, i) => (
                <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
              ))}
            </Pie>
            <Tooltip formatter={(v, n) => [v, n]} />
          </PieChart>
        </ResponsiveContainer>
        <div style={{ display: "flex", flexDirection: "column", gap: 4, marginTop: 4 }}>
          {donutData.map((d, i) => (
            <div key={d.name} style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11 }}>
              <div style={{ width: 10, height: 10, borderRadius: 2, background: PIE_COLORS[i] }} />
              <span style={{ color: COLORS.textMuted }}>{d.name}: </span>
              <span style={{ color: COLORS.textPrimary, fontWeight: 700 }}>{d.value}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
 
// ─────────────────────────────────────────────────────────────
//  DEVICE TABLE
// ─────────────────────────────────────────────────────────────
 
/** Signal strength bar */
function SignalBar({ value }) {
  const color = value >= 80 ? COLORS.success : value >= 60 ? COLORS.warning : COLORS.danger;
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
      <div style={{ width: 60, height: 6, background: COLORS.cardBorder, borderRadius: 3, overflow: "hidden" }}>
        <div style={{ width: `${value}%`, height: "100%", background: color, borderRadius: 3,
          transition: "width 0.5s ease" }} />
      </div>
      <span style={{ color: COLORS.textMuted, fontSize: 11 }}>{value}%</span>
    </div>
  );
}
 
function DeviceTable() {
  const { devices } = useNetwork();
  const { query, setQuery, results } = useSearch(devices, ["name", "ip", "type", "site"]);
 
  const TH = ({ children }) => (
    <th style={{ color: COLORS.textMuted, fontSize: 11, fontWeight: 600, letterSpacing: "0.5px",
      textTransform: "uppercase", padding: "12px 16px", textAlign: "left",
      borderBottom: `1px solid ${COLORS.cardBorder}` }}>
      {children}
    </th>
  );
 
  const TD = ({ children, style = {} }) => (
    <td style={{ padding: "13px 16px", borderBottom: `1px solid ${COLORS.cardBorder}22`,
      fontSize: 13, color: COLORS.textPrimary, ...style }}>
      {children}
    </td>
  );
 
  return (
    <Section title="Device Inventory"
      action={
        <input value={query} onChange={e => setQuery(e.target.value)}
          placeholder="Search devices…"
          style={{
            background: COLORS.card, border: `1px solid ${COLORS.cardBorder}`,
            borderRadius: 8, padding: "6px 14px", color: COLORS.textPrimary,
            fontSize: 12, outline: "none", width: 180,
          }} />
      }>
      <div style={{ background: COLORS.card, borderRadius: 16, border: `1px solid ${COLORS.cardBorder}`, overflow: "hidden" }}>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr>
              <TH>Device</TH><TH>Type</TH><TH>IP Address</TH>
              <TH>Clients</TH><TH>Signal</TH><TH>Site</TH><TH>Status</TH>
            </tr>
          </thead>
          <tbody>
            {results.map((d, i) => (
              <tr key={d.id}
                style={{ background: i % 2 === 0 ? "transparent" : `${COLORS.cardBorder}22`,
                  transition: "background 0.15s" }}
                onMouseEnter={e => e.currentTarget.style.background = `${COLORS.arubaBlue}11`}
                onMouseLeave={e => e.currentTarget.style.background = i % 2 === 0 ? "transparent" : `${COLORS.cardBorder}22`}>
                <TD>
                  <div style={{ fontWeight: 600 }}>{d.name}</div>
                  <div style={{ color: COLORS.textMuted, fontSize: 11 }}>Up: {d.uptime}</div>
                </TD>
                <TD style={{ color: COLORS.textMuted }}>{d.type}</TD>
                <TD style={{ fontFamily: "monospace", color: COLORS.arubaBlue }}>{d.ip}</TD>
                <TD>{d.clients > 0 ? d.clients : "—"}</TD>
                <TD><SignalBar value={d.signal} /></TD>
                <TD style={{ color: COLORS.textMuted, fontSize: 12 }}>{d.site}</TD>
                <TD><StatusBadge status={d.status} /></TD>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Section>
  );
}
 
// ─────────────────────────────────────────────────────────────
//  ALERT FEED
// ─────────────────────────────────────────────────────────────
function AlertFeed() {
  const { alerts } = useNetwork();
  const icons = { critical: "🔴", warning: "🟡", info: "🔵" };
 
  return (
    <Section title="Alert Feed">
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {alerts.map(a => (
          <div key={a.id} style={{
            background: COLORS.card, border: `1px solid ${COLORS.cardBorder}`,
            borderRadius: 12, padding: "14px 18px", display: "flex",
            alignItems: "flex-start", gap: 14,
            borderLeft: `3px solid ${a.severity === "critical" ? COLORS.danger : a.severity === "warning" ? COLORS.warning : COLORS.arubaBlue}`,
          }}>
            <span style={{ fontSize: 16, marginTop: 1 }}>{icons[a.severity]}</span>
            <div style={{ flex: 1 }}>
              <div style={{ color: COLORS.textPrimary, fontSize: 13 }}>{a.msg}</div>
            </div>
            <div style={{ color: COLORS.textMuted, fontSize: 11, whiteSpace: "nowrap" }}>{a.time}</div>
          </div>
        ))}
      </div>
    </Section>
  );
}
 
// ─────────────────────────────────────────────────────────────
//  AI INSIGHTS PANEL
// ─────────────────────────────────────────────────────────────
function AIInsightsPanel() {
  return (
    <Section title="🧠 AIOps — Automated Insights">
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: 16 }}>
        {AI_INSIGHTS.map((ins, i) => (
          <div key={i} style={{
            background: COLORS.card, border: `1px solid ${COLORS.cardBorder}`,
            borderRadius: 16, padding: "20px", position: "relative", overflow: "hidden",
          }}>
            <div style={{
              position: "absolute", top: -10, right: -10, fontSize: 60, opacity: 0.05,
            }}>{ins.icon}</div>
            <div style={{ fontSize: 24, marginBottom: 10 }}>{ins.icon}</div>
            <div style={{ color: COLORS.textPrimary, fontWeight: 700, fontSize: 14, marginBottom: 8 }}>
              {ins.title}
            </div>
            <div style={{ color: COLORS.textMuted, fontSize: 12, lineHeight: 1.6 }}>
              {ins.body}
            </div>
          </div>
        ))}
      </div>
    </Section>
  );
}
 
// ─────────────────────────────────────────────────────────────
//  MAIN CONTENT  — routes by activeNav
// ─────────────────────────────────────────────────────────────
function MainContent() {
  const { activeNav } = useNetwork();
 
  // Overview page
  if (activeNav === "Overview") {
    return (
      <>
        <KPIRow />
        <ChartsRow />
        <div style={{ display: "grid", gridTemplateColumns: "1fr 360px", gap: 20 }}>
          <DeviceTable />
          <AlertFeed />
        </div>
      </>
    );
  }
 
  // Devices page
  if (activeNav === "Devices") {
    return (
      <>
        <KPIRow />
        <DeviceTable />
      </>
    );
  }
 
  // AI Insights page
  if (activeNav === "AI Insights") {
    return (
      <>
        <AIInsightsPanel />
        <ChartsRow />
      </>
    );
  }
 
  // Placeholder for other pages
  const placeholders = {
    Security : { icon: "🔒", desc: "Zero Trust & SASE policies, device profiling, and threat intelligence feed." },
    Reports  : { icon: "📊", desc: "Scheduled and on‑demand reports for capacity, SLA compliance, and audit trails." },
    Settings : { icon: "⚙️", desc: "Global network settings, user management, and deployment configuration." },
  };
  const ph = placeholders[activeNav];
  return (
    <div style={{
      flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
      color: COLORS.textMuted, gap: 16, paddingTop: 80,
    }}>
      <div style={{ fontSize: 56 }}>{ph?.icon}</div>
      <div style={{ fontSize: 20, color: COLORS.textPrimary, fontWeight: 700 }}>{activeNav}</div>
      <div style={{ fontSize: 13, maxWidth: 340, textAlign: "center", lineHeight: 1.7 }}>{ph?.desc}</div>
      <div style={{
        background: COLORS.card, border: `1px solid ${COLORS.cardBorder}`, borderRadius: 12,
        padding: "10px 20px", fontSize: 12, marginTop: 8,
      }}>
        🚀 Add your <code style={{ color: COLORS.arubaOrange }}>src/pages/{activeNav}.jsx</code> to complete this route
      </div>
    </div>
  );
}
 
// ─────────────────────────────────────────────────────────────
//  ROOT APP
// ─────────────────────────────────────────────────────────────
export default function App() {
  return (
    <NetworkProvider>
      {/* Inject global styles (pulse animation, scrollbar, font) */}
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;600;700;800&family=DM+Mono&display=swap');
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body { font-family: 'DM Sans', sans-serif; }
        code { font-family: 'DM Mono', monospace; font-size: 0.9em; }
        ::-webkit-scrollbar { width: 6px; }
        ::-webkit-scrollbar-track { background: ${COLORS.darker}; }
        ::-webkit-scrollbar-thumb { background: ${COLORS.cardBorder}; border-radius: 4px; }
        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50%       { opacity: 0.4; }
        }
      `}</style>
 
      <div style={{
        display: "flex", height: "100vh", background: COLORS.dark,
        fontFamily: "'DM Sans', sans-serif", overflow: "hidden",
      }}>
        <Sidebar />
 
        <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
          <TopBar />
 
          {/* Scrollable main area */}
          <main style={{
            flex: 1, overflowY: "auto", padding: "28px 28px 48px",
          }}>
            <MainContent />
          </main>
        </div>
      </div>
    </NetworkProvider>
  );
}