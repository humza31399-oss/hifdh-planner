import { useState, useEffect, useCallback, useRef } from "react";
import { auth, googleProvider, db } from "./firebase.js";
import { signInWithPopup, onAuthStateChanged, signOut } from "firebase/auth";
import { doc, getDoc, setDoc, onSnapshot } from "firebase/firestore";

/* ─── constants ─── */
const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];
const DAYS = ["Mon","Tue","Wed","Thu","Fri","Sat","Sun"];
const DAY_NAMES = ["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];

function getMonthDays(year, month) {
  const firstDay = new Date(year, month, 1).getDay();
  const adjusted = firstDay === 0 ? 6 : firstDay - 1;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  return { firstDay: adjusted, daysInMonth };
}

function dateKey(y, m, d) {
  return `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

const emptyEntry = () => ({
  mem_surah: "", mem_ayat: "", mem_page: "", mem_time: "", mem_notes: "", mem_bedRead: false,
  rev_surah: "", rev_ayat: "", rev_pages: "", rev_time: "", rev_notes: "", rev_recapped: false,
  reflections: "",
  improve: "", doneWell: "",
  tomorrow: "", tomorrow_time: "", passage_times: "",
  duaa: false, intentions: false, salawat: false,
});

/* ─── tiny debounce ─── */
function useDebounce(fn, ms) {
  const timer = useRef(null);
  return useCallback((...args) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => fn(...args), ms);
  }, [fn, ms]);
}

/* ─── reusable components ─── */
function Checkbox({ checked, onChange, label }) {
  return (
    <label style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer", fontSize: 13 }}>
      <span onClick={onChange} style={{
        width: 20, height: 20, borderRadius: "50%", border: `2px solid ${checked ? "#5d6b4e" : "#c4c4b8"}`,
        background: checked ? "#5d6b4e" : "transparent", display: "flex", alignItems: "center", justifyContent: "center",
        transition: "all 0.2s", flexShrink: 0,
      }}>
        {checked && <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round"><polyline points="20 6 9 17 4 12" /></svg>}
      </span>
      <span style={{ color: "#4a4a3e" }}>{label}</span>
    </label>
  );
}

function Field({ label, value, onChange, placeholder, small }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
      <span style={{ fontSize: 11, fontWeight: 600, textTransform: "uppercase", letterSpacing: 1.5, color: "#7a7a6e", minWidth: small ? 40 : 60, fontFamily: "'DM Sans', sans-serif" }}>{label}</span>
      <input value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder || ""} style={{
        flex: 1, border: "none", borderBottom: "1px dashed #d4d4c8", background: "transparent",
        padding: "4px 2px", fontSize: 14, color: "#2d2d28", outline: "none", fontFamily: "'Crimson Pro', serif",
      }} />
    </div>
  );
}

function TextArea({ value, onChange, placeholder, rows }) {
  return (
    <textarea value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} rows={rows || 3} style={{
      width: "100%", border: "1px dashed #d4d4c8", borderRadius: 6, background: "rgba(255,255,250,0.5)",
      padding: 10, fontSize: 14, color: "#2d2d28", outline: "none", resize: "vertical",
      fontFamily: "'Crimson Pro', serif", lineHeight: 1.7, boxSizing: "border-box",
    }} />
  );
}

function TimeBox({ value, onChange }) {
  return (
    <div style={{ background: "#f5f5ee", borderRadius: 8, padding: "8px 12px", textAlign: "center", minWidth: 80 }}>
      <div style={{ fontSize: 9, fontWeight: 700, textTransform: "uppercase", letterSpacing: 2, color: "#999", marginBottom: 4, fontFamily: "'DM Sans', sans-serif" }}>Time Spent</div>
      <input value={value} onChange={e => onChange(e.target.value)} placeholder="0 min" style={{
        border: "none", background: "transparent", textAlign: "center", fontSize: 16, fontWeight: 600,
        color: "#5d6b4e", width: 70, outline: "none", fontFamily: "'Crimson Pro', serif",
      }} />
    </div>
  );
}

function Section({ title, children, accent }) {
  return (
    <div style={{
      border: "1px solid #e4e4da", borderRadius: 12, padding: 20, marginBottom: 16,
      background: "#fff", position: "relative", overflow: "hidden",
    }}>
      <div style={{ position: "absolute", top: 0, left: 0, width: 4, height: "100%", background: accent || "#5d6b4e", borderRadius: "12px 0 0 12px" }} />
      <h3 style={{ fontSize: 12, fontWeight: 700, textTransform: "uppercase", letterSpacing: 3, color: accent || "#5d6b4e", margin: "0 0 14px 0", fontFamily: "'DM Sans', sans-serif" }}>{title}</h3>
      {children}
    </div>
  );
}

/* ─── login screen ─── */
function LoginScreen({ onLogin, loading }) {
  return (
    <div style={{
      minHeight: "100vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
      background: "linear-gradient(180deg, #fafaf5 0%, #f5f5ee 100%)", padding: 24,
    }}>
      <div style={{ textAlign: "center", marginBottom: 48 }}>
        <div style={{ fontSize: 10, fontWeight: 700, textTransform: "uppercase", letterSpacing: 4, color: "#5d6b4e", marginBottom: 8, fontFamily: "'DM Sans', sans-serif" }}>Hifdh Daily Planner</div>
        <div style={{ fontSize: 48, color: "#5d6b4e", marginBottom: 8, opacity: 0.3 }}>حفظ</div>
        <h1 style={{ fontSize: 32, fontWeight: 300, color: "#2d2d28", fontFamily: "'Crimson Pro', serif", marginBottom: 8 }}>Your Quran Journey</h1>
        <p style={{ fontSize: 15, color: "#999", fontFamily: "'DM Sans', sans-serif", maxWidth: 340 }}>Track memorisation, revision, and reflections — synced across all your devices.</p>
      </div>
      <button onClick={onLogin} disabled={loading} style={{
        display: "flex", alignItems: "center", gap: 12, padding: "14px 32px", borderRadius: 12,
        border: "1px solid #e4e4da", background: "#fff", cursor: loading ? "wait" : "pointer",
        fontSize: 15, fontWeight: 600, color: "#2d2d28", fontFamily: "'DM Sans', sans-serif",
        boxShadow: "0 2px 8px rgba(0,0,0,0.06)", transition: "all 0.15s",
      }}>
        <svg width="20" height="20" viewBox="0 0 48 48"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>
        {loading ? "Signing in..." : "Sign in with Google"}
      </button>
    </div>
  );
}

/* ─── journal view ─── */
function JournalView({ dk, entry, setEntry, onBack }) {
  const parts = dk.split("-");
  const d = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]));
  const dayName = DAY_NAMES[d.getDay()];
  const formatted = `${parseInt(parts[2])} ${MONTHS[parseInt(parts[1]) - 1]} ${parts[0]}`;
  const u = (field) => (val) => setEntry({ ...entry, [field]: val });
  const t = (field) => () => setEntry({ ...entry, [field]: !entry[field] });

  return (
    <div style={{ maxWidth: 680, margin: "0 auto", padding: "20px 16px 40px" }}>
      <button onClick={onBack} style={{
        background: "none", border: "none", cursor: "pointer", display: "flex", alignItems: "center", gap: 6,
        color: "#5d6b4e", fontSize: 14, fontWeight: 600, padding: 0, marginBottom: 20, fontFamily: "'DM Sans', sans-serif",
      }}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M19 12H5M12 19l-7-7 7-7" /></svg>
        Back to Calendar
      </button>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 28, flexWrap: "wrap", gap: 8 }}>
        <h1 style={{ fontSize: 28, fontWeight: 300, color: "#2d2d28", margin: 0, fontFamily: "'Crimson Pro', serif" }}>{formatted}</h1>
        <span style={{ fontSize: 12, fontWeight: 700, textTransform: "uppercase", letterSpacing: 2, background: "#5d6b4e", color: "#fff", padding: "4px 14px", borderRadius: 20, fontFamily: "'DM Sans', sans-serif" }}>{dayName}</span>
      </div>

      {/* Memorisation */}
      <Section title="Memorisation" accent="#5d6b4e">
        <div style={{ display: "flex", gap: 16, flexWrap: "wrap" }}>
          <div style={{ flex: "1 1 220px" }}>
            <Field label="Surah" value={entry.mem_surah} onChange={u("mem_surah")} />
            <Field label="Ayat" value={entry.mem_ayat} onChange={u("mem_ayat")} />
            <Field label="Page" value={entry.mem_page} onChange={u("mem_page")} />
            <div style={{ marginTop: 10 }}>
              <Checkbox checked={entry.mem_bedRead} onChange={t("mem_bedRead")} label="Passage read before bed?" />
            </div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8, flex: "1 1 180px" }}>
            <TimeBox value={entry.mem_time} onChange={u("mem_time")} />
            <div style={{ fontSize: 11, fontWeight: 600, textTransform: "uppercase", letterSpacing: 1.5, color: "#7a7a6e", marginTop: 4, fontFamily: "'DM Sans', sans-serif" }}>Notes</div>
            <TextArea value={entry.mem_notes} onChange={u("mem_notes")} placeholder="Any notes on today's memorisation..." rows={3} />
          </div>
        </div>
      </Section>

      {/* Revision */}
      <Section title="Revision" accent="#8b7355">
        <div style={{ display: "flex", gap: 16, flexWrap: "wrap" }}>
          <div style={{ flex: "1 1 220px" }}>
            <Field label="Surah" value={entry.rev_surah} onChange={u("rev_surah")} />
            <Field label="Ayat" value={entry.rev_ayat} onChange={u("rev_ayat")} />
            <Field label="Pages" value={entry.rev_pages} onChange={u("rev_pages")} />
            <div style={{ marginTop: 10 }}>
              <Checkbox checked={entry.rev_recapped} onChange={t("rev_recapped")} label="Last 2-3 pages recapped" />
            </div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8, flex: "1 1 180px" }}>
            <TimeBox value={entry.rev_time} onChange={u("rev_time")} />
            <div style={{ fontSize: 11, fontWeight: 600, textTransform: "uppercase", letterSpacing: 1.5, color: "#7a7a6e", marginTop: 4, fontFamily: "'DM Sans', sans-serif" }}>Notes</div>
            <TextArea value={entry.rev_notes} onChange={u("rev_notes")} placeholder="Any notes on today's revision..." rows={3} />
          </div>
        </div>
      </Section>

      {/* Reflections */}
      <Section title="Reflections" accent="#6b7b8d">
        <TextArea value={entry.reflections} onChange={u("reflections")} placeholder="What stood out to you today? Any spiritual insights..." rows={4} />
      </Section>

      {/* Improve / Done Well */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))", gap: 16 }}>
        <Section title="Things to Improve" accent="#a0785a">
          <TextArea value={entry.improve} onChange={u("improve")} placeholder="Areas for growth..." rows={3} />
        </Section>
        <Section title="Things Done Well" accent="#5d6b4e">
          <TextArea value={entry.doneWell} onChange={u("doneWell")} placeholder="Celebrate your wins..." rows={3} />
        </Section>
      </div>

      {/* Tomorrow's Plan */}
      <Section title="Tomorrow's Plan" accent="#6b5d7b">
        <div style={{ display: "flex", gap: 16, flexWrap: "wrap" }}>
          <div style={{ flex: 1, minWidth: 200 }}>
            <TextArea value={entry.tomorrow} onChange={u("tomorrow")} placeholder="What will you work on tomorrow?" rows={3} />
            <div style={{ marginTop: 8 }}>
              <Field label="Read" value={entry.passage_times} onChange={u("passage_times")} placeholder="times" small />
            </div>
          </div>
          <TimeBox value={entry.tomorrow_time} onChange={u("tomorrow_time")} />
        </div>
      </Section>

      {/* Bottom checkboxes */}
      <div style={{ display: "flex", justifyContent: "space-around", padding: "16px 0", borderTop: "1px solid #e4e4da", marginTop: 8, flexWrap: "wrap", gap: 12 }}>
        <Checkbox checked={entry.duaa} onChange={t("duaa")} label="Dua'a" />
        <Checkbox checked={entry.intentions} onChange={t("intentions")} label="Intentions Renewed" />
        <Checkbox checked={entry.salawat} onChange={t("salawat")} label="Read in Salawat" />
      </div>

      <div style={{ textAlign: "center", padding: "12px 0", fontSize: 12, color: "#bbb", fontFamily: "'DM Sans', sans-serif" }}>
        Auto-saved ✓
      </div>
    </div>
  );
}

/* ─── calendar view ─── */
function CalendarView({ year, month, setYear, setMonth, entries, onSelect, user, onSignOut }) {
  const { firstDay, daysInMonth } = getMonthDays(year, month);
  const today = new Date();
  const todayKey = dateKey(today.getFullYear(), today.getMonth(), today.getDate());
  const cells = [];
  for (let i = 0; i < firstDay; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);

  const prev = () => { if (month === 0) { setMonth(11); setYear(year - 1); } else setMonth(month - 1); };
  const next = () => { if (month === 11) { setMonth(0); setYear(year + 1); } else setMonth(month + 1); };

  const filledCount = Object.keys(entries).filter(k => {
    const prefix = `${year}-${String(month + 1).padStart(2, "0")}`;
    return k.startsWith(prefix) && entries[k] && Object.values(entries[k]).some(v => v && v !== false);
  }).length;

  return (
    <div style={{ maxWidth: 680, margin: "0 auto", padding: "20px 16px" }}>
      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
        <div>
          <div style={{ fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: 4, color: "#5d6b4e", fontFamily: "'DM Sans', sans-serif" }}>Hifdh Daily Planner</div>
          <div style={{ fontSize: 10, letterSpacing: 2, color: "#aaa", fontFamily: "'DM Sans', sans-serif" }}>حفظ</div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          {user?.photoURL && <img src={user.photoURL} alt="" style={{ width: 28, height: 28, borderRadius: "50%" }} referrerPolicy="no-referrer" />}
          <button onClick={onSignOut} style={{
            background: "none", border: "1px solid #e4e4da", borderRadius: 6, padding: "4px 12px",
            fontSize: 11, color: "#999", cursor: "pointer", fontFamily: "'DM Sans', sans-serif",
          }}>Sign out</button>
        </div>
      </div>

      {/* Month nav */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
        <button onClick={prev} style={{ background: "none", border: "1px solid #e4e4da", borderRadius: 8, width: 36, height: 36, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", color: "#5d6b4e" }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M15 18l-6-6 6-6" /></svg>
        </button>
        <div>
          <span style={{ fontSize: 24, fontWeight: 300, color: "#2d2d28", fontFamily: "'Crimson Pro', serif" }}>{MONTHS[month]}</span>
          <span style={{ fontSize: 24, fontWeight: 300, color: "#aaa", marginLeft: 8, fontFamily: "'Crimson Pro', serif" }}>{year}</span>
        </div>
        <button onClick={next} style={{ background: "none", border: "1px solid #e4e4da", borderRadius: 8, width: 36, height: 36, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", color: "#5d6b4e" }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 18l6-6-6-6" /></svg>
        </button>
      </div>

      {/* Day headers */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 2, marginBottom: 8 }}>
        {DAYS.map(d => (
          <div key={d} style={{ textAlign: "center", fontSize: 10, fontWeight: 700, textTransform: "uppercase", letterSpacing: 1.5, color: "#aaa", padding: "8px 0", fontFamily: "'DM Sans', sans-serif" }}>{d}</div>
        ))}
      </div>

      {/* Calendar grid */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 3 }}>
        {cells.map((day, i) => {
          if (!day) return <div key={`e${i}`} />;
          const dk = dateKey(year, month, day);
          const isToday = dk === todayKey;
          const isFilled = entries[dk] && Object.values(entries[dk]).some(v => v && v !== false);
          return (
            <button key={dk} onClick={() => onSelect(dk)} style={{
              background: isToday ? "#5d6b4e" : isFilled ? "#f0efe8" : "#fff",
              border: isToday ? "none" : "1px solid #ececdf",
              borderRadius: 10, padding: "10px 4px", cursor: "pointer",
              display: "flex", flexDirection: "column", alignItems: "center", gap: 4,
              transition: "all 0.15s", minHeight: 56,
            }}
              onMouseOver={e => { if (!isToday) e.currentTarget.style.background = "#f5f5ee"; e.currentTarget.style.transform = "scale(1.04)"; }}
              onMouseOut={e => { if (!isToday) e.currentTarget.style.background = isFilled ? "#f0efe8" : "#fff"; e.currentTarget.style.transform = "scale(1)"; }}
            >
              <span style={{ fontSize: 16, fontWeight: isToday ? 700 : 400, color: isToday ? "#fff" : "#2d2d28", fontFamily: "'Crimson Pro', serif" }}>{day}</span>
              {isFilled && !isToday && <span style={{ width: 5, height: 5, borderRadius: "50%", background: "#5d6b4e" }} />}
              {isFilled && isToday && <span style={{ width: 5, height: 5, borderRadius: "50%", background: "#a8c896" }} />}
            </button>
          );
        })}
      </div>

      <div style={{ marginTop: 24, textAlign: "center", fontSize: 13, color: "#999", fontFamily: "'DM Sans', sans-serif" }}>
        {filledCount} {filledCount === 1 ? "entry" : "entries"} this month · Click any day to journal
      </div>
    </div>
  );
}

/* ─── main app ─── */
export default function App() {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [signingIn, setSigningIn] = useState(false);
  const [view, setView] = useState("calendar");
  const [selectedKey, setSelectedKey] = useState(null);
  const [entries, setEntries] = useState({});
  const [year, setYear] = useState(new Date().getFullYear());
  const [month, setMonth] = useState(new Date().getMonth());

  /* listen for auth state */
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthLoading(false);
    });
    return unsub;
  }, []);

  /* listen for Firestore data */
  useEffect(() => {
    if (!user) return;
    const docRef = doc(db, "planners", user.uid);
    const unsub = onSnapshot(docRef, (snap) => {
      if (snap.exists()) {
        setEntries(snap.data().entries || {});
      }
    });
    return unsub;
  }, [user]);

  /* save to Firestore (debounced) */
  const saveToFirestore = useCallback(async (newEntries) => {
    if (!user) return;
    try {
      await setDoc(doc(db, "planners", user.uid), { entries: newEntries }, { merge: true });
    } catch (err) {
      console.error("Save failed:", err);
    }
  }, [user]);

  const debouncedSave = useDebounce(saveToFirestore, 800);

  const handleLogin = async () => {
    setSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      console.error("Login failed:", err);
    }
    setSigningIn(false);
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setEntries({});
    setView("calendar");
  };

  const openDay = (dk) => {
    setSelectedKey(dk);
    if (!entries[dk]) {
      const ne = { ...entries, [dk]: emptyEntry() };
      setEntries(ne);
      debouncedSave(ne);
    }
    setView("journal");
  };

  const setEntry = (e) => {
    const ne = { ...entries, [selectedKey]: e };
    setEntries(ne);
    debouncedSave(ne);
  };

  if (authLoading) {
    return (
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "100vh", fontFamily: "'Crimson Pro', serif", color: "#aaa" }}>
        Loading...
      </div>
    );
  }

  if (!user) {
    return <LoginScreen onLogin={handleLogin} loading={signingIn} />;
  }

  return (
    <div style={{ minHeight: "100vh", background: "linear-gradient(180deg, #fafaf5 0%, #f5f5ee 100%)" }}>
      {view === "calendar" ? (
        <CalendarView
          year={year} month={month} setYear={setYear} setMonth={setMonth}
          entries={entries} onSelect={openDay} user={user} onSignOut={handleSignOut}
        />
      ) : (
        <JournalView
          dk={selectedKey} entry={entries[selectedKey] || emptyEntry()}
          setEntry={setEntry} onBack={() => setView("calendar")}
        />
      )}
    </div>
  );
}
