import { useState, useMemo, useEffect } from "react";

const PEPTIDES = {
  "Retatrutide": { halfLife: 144, color: "#FF6B6B", unit: "mg" },
  "GHK-Cu": { halfLife: 0.33, color: "#4ECDC4", unit: "mg" },
  "MOTS-c": { halfLife: 4, color: "#88A2FF", unit: "mg" },
  "BPC-157": { halfLife: 4, color: "#AB9DFF", unit: "mg" },
  "TB-500": { halfLife: 72, color: "#FFB347", unit: "mg" },
  "Semaglutide": { halfLife: 168, color: "#77DD77", unit: "mg" },
  "Tirzepatide": { halfLife: 120, color: "#FFB2F7", unit: "mg" },
  "CJC-1295 DAC": { halfLife: 192, color: "#C0E0FF", unit: "mg" },
  "Epithalon": { halfLife: 0.5, color: "#E3FC87", unit: "mg" },
  "NAD+": { halfLife: 4, color: "#DEB887", unit: "mg" },
};

const DEFAULT_INJECTIONS = [
  { peptide: "GHK-Cu", dose: 1, date: "2026-04-14" },
  { peptide: "GHK-Cu", dose: 1, date: "2026-04-15" },
  ...Array.from({ length: 14 }, (_, i) => {
    const d = new Date(2026, 3, 16 + i);
    if (d.getDay() === 5 || d.getDay() === 6) return null;
    return { peptide: "GHK-Cu", dose: 2, date: d.toISOString().split("T")[0] };
  }).filter(Boolean),
  { peptide: "Retatrutide", dose: 0.5, date: "2026-04-15" },
  { peptide: "Retatrutide", dose: 0.5, date: "2026-04-20" },
  { peptide: "Retatrutide", dose: 0.5, date: "2026-04-22" },
  { peptide: "Retatrutide", dose: 0.5, date: "2026-04-27" },
  { peptide: "Retatrutide", dose: 0.5, date: "2026-04-29" },
  { peptide: "Retatrutide", dose: 1, date: "2026-05-02" },
  { peptide: "Retatrutide", dose: 1, date: "2026-05-04" },
  { peptide: "Retatrutide", dose: 1, date: "2026-05-05" },
  { peptide: "MOTS-c", dose: 0.25, date: "2026-05-04" },
  { peptide: "MOTS-c", dose: 0.5, date: "2026-05-05" },
];

function calcLevels(injections, peptideInfo, startDate, endDate, resolution = 4) {
  const points = [];
  const start = new Date(startDate).getTime();
  const end = new Date(endDate).getTime();
  const step = (60 * 60 * 1000) / resolution;

  for (let t = start; t <= end; t += step * resolution) {
    let level = 0;
    for (const inj of injections) {
      const injTime = new Date(inj.date).getTime() + 8 * 60 * 60 * 1000;
      if (t >= injTime) {
        const hoursElapsed = (t - injTime) / (60 * 60 * 1000);
        const halfLife = peptideInfo.halfLife;
        level += inj.dose * Math.pow(0.5, hoursElapsed / halfLife);
      }
    }
    points.push({ time: t, level });
  }
  return points;
}

function Chart({ data, color, width, height, label, currentLevel, unit, timeRange }) {
  if (!data.length) return null;
  const maxLevel = Math.max(...data.map((d) => d.level), 0.01);
  const padding = { top: 30, right: 20, bottom: 40, left: 50 };
  const w = width - padding.left - padding.right;
  const h = height - padding.top - padding.bottom;

  const now = Date.now();
  const path = data
    .map((d, i) => {
      const x = padding.left + (i / (data.length - 1)) * w;
      const y = padding.top + h - (d.level / maxLevel) * h;
      return `${i === 0 ? "M" : "L"}${x},${y}`;
    })
    .join(" ");

  const areaPath = path + ` L${padding.left + w},${padding.top + h} L${padding.left},${padding.top + h} Z`;

  const nowIndex = data.findIndex((d) => d.time >= now);
  const solidPath = nowIndex > 0
    ? data.slice(0, nowIndex + 1).map((d, i) => {
        const x = padding.left + ((data.indexOf(d)) / (data.length - 1)) * w;
        const y = padding.top + h - (d.level / maxLevel) * h;
        return `${i === 0 ? "M" : "L"}${x},${y}`;
      }).join(" ")
    : path;

  const dashedPath = nowIndex > 0
    ? data.slice(nowIndex).map((d, i) => {
        const x = padding.left + ((data.indexOf(d)) / (data.length - 1)) * w;
        const y = padding.top + h - (d.level / maxLevel) * h;
        return `${i === 0 ? "M" : "L"}${x},${y}`;
      }).join(" ")
    : "";

  const ticks = 5;
  const timeStart = data[0]?.time;
  const timeEnd = data[data.length - 1]?.time;

  return (
    <svg width={width} height={height} style={{ overflow: "visible" }}>
      <defs>
        <linearGradient id={`grad-${label}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.4" />
          <stop offset="100%" stopColor={color} stopOpacity="0.02" />
        </linearGradient>
      </defs>
      {Array.from({ length: 4 }, (_, i) => {
        const y = padding.top + (i / 3) * h;
        const val = (maxLevel * (3 - i) / 3).toFixed(2);
        return (
          <g key={i}>
            <line x1={padding.left} y1={y} x2={padding.left + w} y2={y} stroke="#e0e0e0" strokeWidth="1" />
            <text x={padding.left - 8} y={y + 4} textAnchor="end" fontSize="10" fill="#999">{val}</text>
          </g>
        );
      })}
      {Array.from({ length: ticks }, (_, i) => {
        const x = padding.left + (i / (ticks - 1)) * w;
        const t = new Date(timeStart + (i / (ticks - 1)) * (timeEnd - timeStart));
        const lbl = `${t.getMonth() + 1}/${t.getDate()}`;
        return (
          <text key={i} x={x} y={height - 8} textAnchor="middle" fontSize="10" fill="#999">{lbl}</text>
        );
      })}
      <path d={areaPath} fill={`url(#grad-${label})`} />
      <path d={solidPath} fill="none" stroke={color} strokeWidth="2.5" />
      {dashedPath && <path d={dashedPath} fill="none" stroke={color} strokeWidth="2" strokeDasharray="6,4" opacity="0.6" />}
      {nowIndex > 0 && nowIndex < data.length && (() => {
        const x = padding.left + (nowIndex / (data.length - 1)) * w;
        return (
          <g>
            <line x1={x} y1={padding.top} x2={x} y2={padding.top + h} stroke="#253A82" strokeWidth="1" strokeDasharray="4,3" />
            <text x={x} y={padding.top - 8} textAnchor="middle" fontSize="10" fontWeight="600" fill="#253A82">Now</text>
          </g>
        );
      })()}
      <text x={padding.left} y={16} fontSize="13" fontWeight="700" fill="#1a1a2e">{label}</text>
      {currentLevel !== null && (
        <text x={padding.left + w} y={16} textAnchor="end" fontSize="12" fontWeight="600" fill={color}>
          Est: {currentLevel.toFixed(2)}{unit}
        </text>
      )}
    </svg>
  );
}

export default function PeptideOSLevels() {
  const [injections, setInjections] = useState(DEFAULT_INJECTIONS);
  const [timeRange, setTimeRange] = useState("month");
  const [selectedPeptide, setSelectedPeptide] = useState("all");
  const [newInj, setNewInj] = useState({ peptide: "Retatrutide", dose: "", date: "" });

  const activePeptides = useMemo(() => {
    const peps = new Set(injections.map((i) => i.peptide));
    return [...peps];
  }, [injections]);

  const dateRange = useMemo(() => {
    const now = new Date();
    let start, end;
    if (timeRange === "week") {
      start = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      end = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000);
    } else if (timeRange === "month") {
      start = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
      end = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    } else {
      start = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
      end = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);
    }
    return { start: start.toISOString(), end: end.toISOString() };
  }, [timeRange]);

  const peptidesToShow = selectedPeptide === "all" ? activePeptides : [selectedPeptide];

  const currentLevels = useMemo(() => {
    const levels = {};
    const now = Date.now();
    for (const pep of activePeptides) {
      const pepInj = injections.filter((i) => i.peptide === pep);
      let level = 0;
      for (const inj of pepInj) {
        const injTime = new Date(inj.date).getTime() + 8 * 60 * 60 * 1000;
        if (now >= injTime) {
          const hrs = (now - injTime) / (60 * 60 * 1000);
          level += inj.dose * Math.pow(0.5, hrs / PEPTIDES[pep].halfLife);
        }
      }
      levels[pep] = level;
    }
    return levels;
  }, [injections, activePeptides]);

  const totalShots = injections.length;
  const lastDose = injections.length > 0
    ? injections.sort((a, b) => new Date(b.date) - new Date(a.date))[0]
    : null;

  const addInjection = () => {
    if (!newInj.dose || !newInj.date) return;
    setInjections([...injections, { ...newInj, dose: parseFloat(newInj.dose) }]);
    setNewInj({ ...newInj, dose: "", date: "" });
  };

  return (
    <div style={{ fontFamily: "'DM Sans', 'Segoe UI', sans-serif", background: "linear-gradient(135deg, #f8f9ff 0%, #eef1ff 100%)", minHeight: "100vh", padding: "24px" }}>
      <style>{`@import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&display=swap');`}</style>

      <div style={{ maxWidth: 900, margin: "0 auto" }}>
        <div style={{ background: "#253A82", borderRadius: 16, padding: "24px 32px", marginBottom: 24, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div>
            <h1 style={{ color: "#fff", fontSize: 28, fontWeight: 700, margin: 0 }}>⚡ PeptideOS</h1>
            <p style={{ color: "#88A2FF", fontSize: 14, margin: "4px 0 0" }}>Active Levels Monitor</p>
          </div>
          <div style={{ display: "flex", gap: 16 }}>
            {[
              { label: "Shots taken", value: totalShots, icon: "💉" },
              { label: "Last dose", value: lastDose ? `${lastDose.dose}${PEPTIDES[lastDose.peptide]?.unit || "mg"}` : "—", icon: "🕐" },
              { label: "Active peptides", value: activePeptides.length, icon: "💊" },
            ].map((s, i) => (
              <div key={i} style={{ background: "rgba(255,255,255,0.12)", borderRadius: 12, padding: "12px 20px", minWidth: 100 }}>
                <div style={{ fontSize: 11, color: "#88A2FF", marginBottom: 4 }}>{s.icon} {s.label}</div>
                <div style={{ fontSize: 22, fontWeight: 700, color: "#fff" }}>{s.value}</div>
              </div>
            ))}
          </div>
        </div>

        <div style={{ display: "flex", gap: 8, marginBottom: 16, flexWrap: "wrap" }}>
          <div style={{ display: "flex", background: "#fff", borderRadius: 10, padding: 4, boxShadow: "0 1px 4px rgba(0,0,0,0.06)" }}>
            {["week", "month", "90 days"].map((r) => (
              <button key={r} onClick={() => setTimeRange(r)} style={{
                padding: "8px 16px", border: "none", borderRadius: 8, cursor: "pointer", fontSize: 13, fontWeight: 600,
                background: timeRange === r ? "#253A82" : "transparent",
                color: timeRange === r ? "#fff" : "#666",
                transition: "all 0.2s"
              }}>{r === "90 days" ? "90 Days" : r.charAt(0).toUpperCase() + r.slice(1)}</button>
            ))}
          </div>
          <div style={{ display: "flex", background: "#fff", borderRadius: 10, padding: 4, boxShadow: "0 1px 4px rgba(0,0,0,0.06)", marginLeft: 8 }}>
            <button onClick={() => setSelectedPeptide("all")} style={{
              padding: "8px 14px", border: "none", borderRadius: 8, cursor: "pointer", fontSize: 12, fontWeight: 600,
              background: selectedPeptide === "all" ? "#253A82" : "transparent",
              color: selectedPeptide === "all" ? "#fff" : "#666"
            }}>All</button>
            {activePeptides.map((p) => (
              <button key={p} onClick={() => setSelectedPeptide(p)} style={{
                padding: "8px 12px", border: "none", borderRadius: 8, cursor: "pointer", fontSize: 12, fontWeight: 500,
                background: selectedPeptide === p ? PEPTIDES[p]?.color : "transparent",
                color: selectedPeptide === p ? "#fff" : "#666",
                transition: "all 0.2s"
              }}>{p}</button>
            ))}
          </div>
        </div>

        {peptidesToShow.map((pep) => {
          const pepInfo = PEPTIDES[pep];
          if (!pepInfo) return null;
          const pepInj = injections.filter((i) => i.peptide === pep);
          const levelData = calcLevels(pepInj, pepInfo, dateRange.start, dateRange.end);
          return (
            <div key={pep} style={{ background: "#fff", borderRadius: 14, padding: 20, marginBottom: 16, boxShadow: "0 2px 8px rgba(0,0,0,0.04)", borderLeft: `4px solid ${pepInfo.color}` }}>
              <Chart data={levelData} color={pepInfo.color} width={820} height={180} label={pep} currentLevel={currentLevels[pep]} unit={pepInfo.unit} timeRange={timeRange} />
              <div style={{ display: "flex", gap: 24, marginTop: 12, fontSize: 12, color: "#888" }}>
                <span>Half-life: <strong style={{ color: "#333" }}>{pepInfo.halfLife >= 24 ? `${(pepInfo.halfLife / 24).toFixed(1)} days` : pepInfo.halfLife >= 1 ? `${pepInfo.halfLife} hrs` : `${Math.round(pepInfo.halfLife * 60)} min`}</strong></span>
                <span>Total doses: <strong style={{ color: "#333" }}>{pepInj.length}</strong></span>
                <span>Clears after: <strong style={{ color: "#333" }}>~{pepInfo.halfLife >= 24 ? `${Math.round(pepInfo.halfLife * 5 / 24)} days` : `${Math.round(pepInfo.halfLife * 5)} hrs`}</strong></span>
                <span style={{ marginLeft: "auto", fontSize: 13 }}>
                  {currentLevels[pep] > 0.01 ? (
                    <span style={{ color: "#77DD77", fontWeight: 600 }}>🟢 Active ({currentLevels[pep].toFixed(2)}{pepInfo.unit})</span>
                  ) : (
                    <span style={{ color: "#FF6B6B", fontWeight: 600 }}>🔴 Cleared</span>
                  )}
                </span>
              </div>
            </div>
          );
        })}

        <div style={{ background: "#fff", borderRadius: 14, padding: 20, boxShadow: "0 2px 8px rgba(0,0,0,0.04)" }}>
          <h3 style={{ margin: "0 0 12px", fontSize: 15, fontWeight: 700, color: "#253A82" }}>+ Add Injection</h3>
          <div style={{ display: "flex", gap: 12, alignItems: "flex-end", flexWrap: "wrap" }}>
            <div>
              <label style={{ fontSize: 11, color: "#888", display: "block", marginBottom: 4 }}>Peptide</label>
              <select value={newInj.peptide} onChange={(e) => setNewInj({ ...newInj, peptide: e.target.value })}
                style={{ padding: "10px 14px", borderRadius: 8, border: "1px solid #ddd", fontSize: 13, minWidth: 160, background: "#f8f9ff" }}>
                {Object.keys(PEPTIDES).map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
            </div>
            <div>
              <label style={{ fontSize: 11, color: "#888", display: "block", marginBottom: 4 }}>Dose (mg)</label>
              <input type="number" step="0.01" value={newInj.dose} onChange={(e) => setNewInj({ ...newInj, dose: e.target.value })}
                placeholder="1.0" style={{ padding: "10px 14px", borderRadius: 8, border: "1px solid #ddd", fontSize: 13, width: 80, background: "#f8f9ff" }} />
            </div>
            <div>
              <label style={{ fontSize: 11, color: "#888", display: "block", marginBottom: 4 }}>Date</label>
              <input type="date" value={newInj.date} onChange={(e) => setNewInj({ ...newInj, date: e.target.value })}
                style={{ padding: "10px 14px", borderRadius: 8, border: "1px solid #ddd", fontSize: 13, background: "#f8f9ff" }} />
            </div>
            <button onClick={addInjection} style={{
              padding: "10px 24px", borderRadius: 8, border: "none", background: "#253A82", color: "#fff",
              fontSize: 13, fontWeight: 600, cursor: "pointer", transition: "all 0.2s"
            }}>Add</button>
          </div>
        </div>
      </div>
    </div>
  );
}
