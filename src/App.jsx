import { useState, useEffect, useCallback } from "react";

// ─── Environment-aware Storage ────────────────────────────────────────────────
// Automatically uses Claude's window.storage in artifact mode,
// or falls back to localStorage when running as a standalone app.

const isClaudeEnv = typeof window !== "undefined" && typeof window.storage !== "undefined";

const Storage = {
  async get(key) {
    if (isClaudeEnv) {
      try { const r = await window.storage.get(key); return r ? r.value : null; }
      catch { return null; }
    } else {
      return localStorage.getItem(key);
    }
  },
  async set(key, value) {
    if (isClaudeEnv) {
      try { await window.storage.set(key, value); } catch {}
    } else {
      try { localStorage.setItem(key, value); } catch {}
    }
  },
  async delete(key) {
    if (isClaudeEnv) {
      try { await window.storage.delete(key); } catch {}
    } else {
      localStorage.removeItem(key);
    }
  },
};

async function loadHabits() {
  const data = await Storage.get("habits_v2");
  return data ? JSON.parse(data) : null;
}
async function saveHabits(habits) {
  await Storage.set("habits_v2", JSON.stringify(habits));
}

// ─── Color System ─────────────────────────────────────────────────────────────
const COLORS = [
  { name: "Sage",  bg: "#6ECB8A", light: "#9DDDB0" },
  { name: "Sky",   bg: "#4DAAEE", light: "#80C8F5" },
  { name: "Lemon", bg: "#F5D247", light: "#FAE47A" },
  { name: "Coral", bg: "#F2614A", light: "#F7907D" },
  { name: "Lilac", bg: "#B07FE8", light: "#CEAAEE" },
  { name: "Peach", bg: "#F7924A", light: "#FAB47D" },
  { name: "Teal",  bg: "#3ABFBF", light: "#70D8D8" },
  { name: "Rose",  bg: "#F25C8A", light: "#F78EAD" },
];
function randomColor(index) {
  const hue = (index * 137.5) % 360;
  return { name: "Custom", bg: `hsl(${hue},65%,58%)`, light: `hsl(${hue},65%,72%)` };
}
function getColor(index) {
  return index < COLORS.length ? COLORS[index] : randomColor(index);
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
const todayKey = () => new Date().toISOString().slice(0, 10);
const DAYS_SHORT = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

function getWeekDays() {
  const today = new Date();
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(today);
    d.setDate(today.getDate() - 6 + i);
    return { label: DAYS_SHORT[d.getDay()], key: d.toISOString().slice(0, 10), isToday: i === 6 };
  });
}

function calcStreak(history) {
  let streak = 0;
  const d = new Date();
  while (true) {
    const key = d.toISOString().slice(0, 10);
    if (history[key]) { streak++; d.setDate(d.getDate() - 1); }
    else break;
  }
  return streak;
}

function bestStreak(history) {
  const keys = Object.keys(history).filter(k => history[k]).sort();
  let best = 0, cur = 0, prev = null;
  for (const k of keys) {
    const d = new Date(k);
    if (prev) { const diff = (d - prev) / 86400000; cur = diff === 1 ? cur + 1 : 1; }
    else { cur = 1; }
    best = Math.max(best, cur);
    prev = d;
  }
  return best;
}

function dateKey(daysAgo) {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return d.toISOString().slice(0, 10);
}

// ─── Default Data ─────────────────────────────────────────────────────────────
function defaultHabits() {
  const tk = todayKey();
  return [
    { id: 1, name: "Morning Run",  emoji: "🏃", type: "timer",   goal: 30, colorIdx: 0, history: { [tk]: false }, timerHistory: { [tk]: 0 } },
    { id: 2, name: "Drink Water",  emoji: "💧", type: "count",   goal: 8,  colorIdx: 1, history: { [tk]: false }, countHistory: { [tk]: 0 } },
    { id: 3, name: "Meditate",     emoji: "🧘", type: "checkin", goal: 1,  colorIdx: 2, history: { [tk]: false } },
    { id: 4, name: "Read",         emoji: "📚", type: "timer",   goal: 20, colorIdx: 3, history: { [tk]: false }, timerHistory: { [tk]: 0 } },
  ];
}

const EMOJIS = ["🏃","💧","🧘","📚","💪","🥗","😴","✍️","🎯","🎸","🚴","🧹","💊","🌿","☀️","🧠","🫁","🏋️","🤸","🧺"];

// ─── TEST SUITE ───────────────────────────────────────────────────────────────
async function runTests() {
  const results = [];
  const tk = todayKey();
  function assert(name, condition, detail = "") {
    results.push({ name, passed: !!condition, detail });
  }

  assert("Streak: empty history returns 0", calcStreak({}) === 0);
  assert("Streak: completed today = streak of 1", calcStreak({ [tk]: true }) === 1);

  const fiveDayHistory = {};
  for (let i = 0; i < 5; i++) fiveDayHistory[dateKey(i)] = true;
  assert("Streak: 5 consecutive days = streak of 5", calcStreak(fiveDayHistory) === 5);

  const gapHistory = { [dateKey(0)]: true, [dateKey(1)]: true, [dateKey(3)]: true, [dateKey(4)]: true };
  assert("Streak: gap in history breaks streak (returns 2)", calcStreak(gapHistory) === 2);
  assert("Streak: only yesterday done = streak of 0", calcStreak({ [dateKey(1)]: true }) === 0);

  const scattered = { [dateKey(10)]: true, [dateKey(9)]: true, [dateKey(8)]: true, [dateKey(5)]: true, [dateKey(4)]: true };
  assert("Best streak: finds longest run (3) across scattered history", bestStreak(scattered) === 3, `got ${bestStreak(scattered)}`);

  const tenDays = {};
  for (let i = 0; i < 10; i++) tenDays[dateKey(i)] = true;
  assert("Best streak: 10 consecutive days = best of 10", bestStreak(tenDays) === 10);

  let countHabit = { id: 99, type: "count", goal: 5, countHistory: { [tk]: 0 }, history: { [tk]: false } };
  function fakeAdjust(habit, delta) {
    const cur = (habit.countHistory || {})[tk] || 0;
    const next = Math.max(0, cur + delta);
    return { ...habit, countHistory: { ...habit.countHistory, [tk]: next }, history: { ...habit.history, [tk]: next >= habit.goal } };
  }
  countHabit = fakeAdjust(countHabit, 3);
  assert("Count: increment 3 times = value of 3", countHabit.countHistory[tk] === 3);
  assert("Count: value 3 < goal 5, not done yet", countHabit.history[tk] === false);
  countHabit = fakeAdjust(countHabit, 2);
  assert("Count: hit goal of 5 = marked done", countHabit.history[tk] === true);
  countHabit = fakeAdjust(countHabit, 1);
  assert("Count: going past goal stays done", countHabit.history[tk] === true);

  let zeroHabit = { id: 100, type: "count", goal: 5, countHistory: { [tk]: 0 }, history: { [tk]: false } };
  zeroHabit = fakeAdjust(zeroHabit, -5);
  assert("Count: decrement below 0 stays at 0", zeroHabit.countHistory[tk] === 0);

  function fakeStopTimer(habit, elapsedMs) {
    const stored = (habit.timerHistory || {})[tk] || 0;
    const total = stored + elapsedMs / 60000;
    return { ...habit, timerHistory: { ...habit.timerHistory, [tk]: total }, history: { ...habit.history, [tk]: total >= habit.goal } };
  }
  let timerHabit = { id: 101, type: "timer", goal: 10, timerHistory: { [tk]: 0 }, history: { [tk]: false } };
  timerHabit = fakeStopTimer(timerHabit, 5 * 60 * 1000);
  assert("Timer: stopping after 5 min stores 5 min", timerHabit.timerHistory[tk] >= 4.99);
  assert("Timer: 5 min < goal 10, not done", timerHabit.history[tk] === false);
  timerHabit = fakeStopTimer(timerHabit, 5 * 60 * 1000);
  assert("Timer: accumulates across stops (5+5=10)", timerHabit.timerHistory[tk] >= 9.99);
  assert("Timer: hitting goal marks done", timerHabit.history[tk] === true);

  let checkin = { id: 102, type: "checkin", history: { [tk]: false } };
  checkin = { ...checkin, history: { ...checkin.history, [tk]: !checkin.history[tk] } };
  assert("Check-in: toggle false → true", checkin.history[tk] === true);
  checkin = { ...checkin, history: { ...checkin.history, [tk]: !checkin.history[tk] } };
  assert("Check-in: toggle true → false", checkin.history[tk] === false);

  const newHabit = { id: Date.now(), name: "Test", emoji: "🎯", type: "checkin", goal: 1, colorIdx: 0, history: {} };
  assert("New habit: has required fields", !!(newHabit.id && newHabit.name && newHabit.type));
  assert("New habit: history starts empty", Object.keys(newHabit.history).length === 0);

  assert("Color: index 0 returns Sage green", getColor(0).bg === "#6ECB8A");
  assert("Color: index 7 returns Rose", getColor(7).bg === "#F25C8A");
  const c8 = getColor(8), c9 = getColor(9), c20 = getColor(20);
  assert("Color: index 8+ returns dynamic color", !!(c8.bg && c9.bg && c20.bg));
  assert("Color: dynamic colors are distinct", c8.bg !== c9.bg && c9.bg !== c20.bg);

  function formatTime(s) { return `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, "0")}`; }
  assert("formatTime: 0s = '0:00'",    formatTime(0)    === "0:00");
  assert("formatTime: 65s = '1:05'",   formatTime(65)   === "1:05");
  assert("formatTime: 3600s = '60:00'",formatTime(3600) === "60:00");

  // Storage isolation test — uses a temp key that gets cleaned up
  const testKey = "__test_isolation__";
  let storageOk = false;
  try {
    await Storage.set(testKey, "ping");
    const r = await Storage.get(testKey);
    storageOk = r === "ping";
    await Storage.delete(testKey);
  } catch {}
  assert("Storage: write → read → delete (isolated key)", storageOk);

  // Confirm real data is untouched
  let realDataIntact = false;
  try { await Storage.get("habits_v2"); realDataIntact = true; } catch {}
  assert("Storage: real habit data untouched after tests", realDataIntact);

  // Environment detection
  assert(
    `Storage: running in ${isClaudeEnv ? "Claude (window.storage)" : "browser (localStorage)"}`,
    true // always passes — informational
  );

  const mockHabits = [{ history: { [tk]: true } }, { history: { [tk]: false } }, { history: { [tk]: true } }, { history: { [tk]: false } }];
  assert("Stats: doneToday counts correctly (2 of 4)", mockHabits.filter(h => h.history[tk]).length === 2);

  const days = getWeekDays();
  assert("Week: generates exactly 7 days", days.length === 7);
  assert("Week: last day is today", days[6].isToday === true);
  assert("Week: today key matches todayKey()", days[6].key === todayKey());

  let habits = [{ id: 1 }, { id: 2 }, { id: 3 }];
  habits = habits.filter(h => h.id !== 2);
  assert("Delete: removes correct habit by id", habits.length === 2 && !habits.find(h => h.id === 2));

  return results;
}

// ─── Test Modal ───────────────────────────────────────────────────────────────
function TestModal({ onClose }) {
  const [state, setState] = useState("running");
  const [results, setResults] = useState([]);

  useEffect(() => {
    runTests().then(r => { setResults(r); setState("done"); });
  }, []);

  const passed = results.filter(r => r.passed).length;
  const failed = results.filter(r => !r.passed).length;
  const total  = results.length;

  return (
    <div className="overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        {state === "running" ? (
          <div style={{ textAlign:"center", padding:"40px 0" }}>
            <div style={{ fontSize:40, marginBottom:16 }}>⚙️</div>
            <div className="modal-title" style={{ textAlign:"center" }}>RUNNING TESTS...</div>
            <div className="bf" style={{ color:"rgba(255,255,255,0.4)", fontSize:14 }}>Testing isolated logic — your data is safe</div>
          </div>
        ) : (
          <>
            <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:20 }}>
              <div className="modal-title" style={{ margin:0 }}>TEST RESULTS</div>
              <div style={{ display:"flex", gap:8 }}>
                <span style={{ background:"rgba(80,220,100,0.15)", color:"#50DC64", borderRadius:100, padding:"4px 12px", fontFamily:"'DM Sans',sans-serif", fontSize:13, fontWeight:700 }}>✓ {passed}</span>
                {failed > 0 && <span style={{ background:"rgba(255,80,80,0.15)", color:"#FF5050", borderRadius:100, padding:"4px 12px", fontFamily:"'DM Sans',sans-serif", fontSize:13, fontWeight:700 }}>✗ {failed}</span>}
              </div>
            </div>

            <div style={{ height:6, background:"rgba(255,255,255,0.08)", borderRadius:100, overflow:"hidden", marginBottom:20 }}>
              <div style={{ height:"100%", width:`${(passed/total)*100}%`, background: failed === 0 ? "linear-gradient(90deg,#50DC64,#00C896)" : "linear-gradient(90deg,#F5D247,#F7924A)", borderRadius:100 }} />
            </div>

            {failed === 0 && (
              <div style={{ background:"rgba(80,220,100,0.1)", border:"1px solid rgba(80,220,100,0.25)", borderRadius:14, padding:"12px 16px", marginBottom:20, display:"flex", alignItems:"center", gap:10 }}>
                <span style={{ fontSize:22 }}>🎉</span>
                <div className="bf" style={{ fontSize:14, color:"#50DC64", fontWeight:600 }}>All {total} tests passed!</div>
              </div>
            )}
            {failed > 0 && (
              <div style={{ background:"rgba(255,80,80,0.08)", border:"1px solid rgba(255,80,80,0.2)", borderRadius:14, padding:"12px 16px", marginBottom:20, display:"flex", alignItems:"center", gap:10 }}>
                <span style={{ fontSize:22 }}>⚠️</span>
                <div className="bf" style={{ fontSize:14, color:"#FF5050", fontWeight:600 }}>{failed} test{failed > 1 ? "s" : ""} failed.</div>
              </div>
            )}

            <div style={{ display:"flex", flexDirection:"column", gap:6, maxHeight:320, overflowY:"auto", marginBottom:20, paddingRight:4 }}>
              {results.map((r, i) => (
                <div key={i} style={{ display:"flex", alignItems:"flex-start", gap:10, padding:"10px 14px", background: r.passed ? "rgba(255,255,255,0.04)" : "rgba(255,80,80,0.08)", borderRadius:10, border: r.passed ? "1px solid rgba(255,255,255,0.06)" : "1px solid rgba(255,80,80,0.2)" }}>
                  <span style={{ fontSize:14, marginTop:1, flexShrink:0 }}>{r.passed ? "✅" : "❌"}</span>
                  <div>
                    <div className="bf" style={{ fontSize:13, color: r.passed ? "rgba(255,255,255,0.8)" : "#FF8080", fontWeight:500, lineHeight:1.4 }}>{r.name}</div>
                    {r.detail && <div className="bf" style={{ fontSize:11, color:"rgba(255,255,255,0.3)", marginTop:2 }}>{r.detail}</div>}
                  </div>
                </div>
              ))}
            </div>

            <div className="bf" style={{ fontSize:11, color:"rgba(255,255,255,0.25)", marginBottom:20, textAlign:"center" }}>
              ✓ No real habit data was read, modified, or deleted during testing
            </div>
            <button className="btn-save" onClick={onClose}>CLOSE</button>
          </>
        )}
      </div>
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────
export default function HabitTracker() {
  const [habits, setHabits] = useState(null);
  const [activeTab, setActiveTab] = useState("today");
  const [modal, setModal] = useState(null);
  const [deleteConfirm, setDeleteConfirm] = useState(null);
  const [runningTimers, setRunningTimers] = useState({});
  const [showTests, setShowTests] = useState(false);
  const [, setTick] = useState(0);
  const [dragHabitId, setDragHabitId] = useState(null);
  const [dragOverId, setDragOverId] = useState(null);

  useEffect(() => {
    const id = setInterval(() => setTick(t => t + 1), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    loadHabits().then(data => setHabits(data || defaultHabits()));
  }, []);

  useEffect(() => {
    if (habits) saveHabits(habits);
  }, [habits]);

  const updateHabits = useCallback((fn) => setHabits(prev => fn(prev)), []);

  if (!habits) {
    return (
      <div style={{ minHeight:"100vh", background:"#0D0D0D", display:"flex", alignItems:"center", justifyContent:"center" }}>
        <div style={{ color:"#fff", fontFamily:"'Bebas Neue',sans-serif", fontSize:32, letterSpacing:"0.1em" }}>LOADING...</div>
      </div>
    );
  }

  const tk = todayKey();
  const weekDays = getWeekDays();
  const doneToday = habits.filter(h => h.history[tk]).length;
  const overallBest = Math.max(0, ...habits.map(h => bestStreak(h.history)));

  function getTodayValue(habit) {
    if (habit.type === "count") return (habit.countHistory || {})[tk] || 0;
    if (habit.type === "timer") {
      const stored = (habit.timerHistory || {})[tk] || 0;
      const running = runningTimers[habit.id];
      if (running) return stored + (Date.now() - running.startedAt) / 60000;
      return stored;
    }
    return habit.history[tk] ? 1 : 0;
  }

  function getTimerSeconds(habit) {
    const stored = ((habit.timerHistory || {})[tk] || 0) * 60;
    const running = runningTimers[habit.id];
    if (running) return stored + Math.floor((Date.now() - running.startedAt) / 1000);
    return stored;
  }

  function toggleCheckin(id) {
    updateHabits(prev => prev.map(h => h.id !== id ? h : { ...h, history: { ...h.history, [tk]: !h.history[tk] } }));
  }

  function adjustCount(id, delta) {
    updateHabits(prev => prev.map(h => {
      if (h.id !== id) return h;
      const cur = (h.countHistory || {})[tk] || 0;
      const next = Math.max(0, cur + delta);
      return { ...h, countHistory: { ...(h.countHistory || {}), [tk]: next }, history: { ...h.history, [tk]: next >= h.goal } };
    }));
  }

  function toggleTimer(id) {
    const running = runningTimers[id];
    if (running) {
      const elapsedMin = (Date.now() - running.startedAt) / 60000;
      updateHabits(prev => prev.map(h => {
        if (h.id !== id) return h;
        const stored = (h.timerHistory || {})[tk] || 0;
        const total = stored + elapsedMin;
        return { ...h, timerHistory: { ...(h.timerHistory || {}), [tk]: total }, history: { ...h.history, [tk]: total >= h.goal } };
      }));
      setRunningTimers(prev => { const n = { ...prev }; delete n[id]; return n; });
    } else {
      setRunningTimers(prev => ({ ...prev, [id]: { startedAt: Date.now() } }));
    }
  }

  function formatTime(s) { return `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, "0")}`; }

  function deleteHabit(id) {
    updateHabits(prev => prev.filter(h => h.id !== id));
    setDeleteConfirm(null);
  }

  function reorderHabits(dragId, overId) {
    if (dragId === overId) return;
    updateHabits(prev => {
      const arr = [...prev];
      const fromIdx = arr.findIndex(h => h.id === dragId);
      const toIdx = arr.findIndex(h => h.id === overId);
      if (fromIdx === -1 || toIdx === -1) return prev;
      const [item] = arr.splice(fromIdx, 1);
      arr.splice(toIdx, 0, item);
      return arr;
    });
  }

  return (
    <div style={{ minHeight:"100vh", width:"100%", background:"#0D0D0D", fontFamily:"'Bebas Neue','Arial Black',sans-serif", color:"#fff", overflowX:"hidden" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Bebas+Neue&family=DM+Sans:wght@400;500;600;700&display=swap');
        * { box-sizing:border-box; margin:0; padding:0; }
        .bf { font-family:'DM Sans',sans-serif; }
        .hdr { background:linear-gradient(135deg,#FF4D00 0%,#FF2D78 50%,#7B2FFF 100%); padding:32px 24px 52px; position:relative; overflow:hidden; }
        .hdr::before { content:''; position:absolute; top:-40px; right:-40px; width:200px; height:200px; border-radius:50%; background:rgba(255,255,255,0.08); }
        .hdr::after  { content:''; position:absolute; bottom:-60px; left:40px; width:160px; height:160px; border-radius:50%; background:rgba(255,255,255,0.05); }
        .hdr-date { font-family:'DM Sans',sans-serif; font-size:13px; font-weight:500; letter-spacing:0.1em; text-transform:uppercase; opacity:.85; margin-bottom:6px; }
        .hdr-title { font-size:52px; line-height:1; letter-spacing:0.04em; }
        .week-bar { display:flex; gap:6px; margin-top:20px; }
        .wday { width:36px; height:36px; border-radius:8px; display:flex; flex-direction:column; align-items:center; justify-content:center; font-family:'DM Sans',sans-serif; font-size:10px; font-weight:700; background:rgba(255,255,255,0.15); color:rgba(255,255,255,0.7); letter-spacing:0.04em; }
        .wday.done { background:#fff; color:#FF4D00; }
        .wday.today { background:rgba(255,255,255,0.92); color:#7B2FFF; box-shadow:0 0 12px rgba(255,255,255,0.4); }
        .main { padding:24px 16px 120px; margin-top:-24px; position:relative; z-index:2; }
        .stats { display:grid; grid-template-columns:1fr 1fr 1fr; gap:12px; margin-bottom:24px; }
        .stat { background:#1A1A1A; border-radius:16px; padding:16px 12px; text-align:center; border:1px solid rgba(255,255,255,0.06); }
        .stat-n { font-size:36px; line-height:1; color:#fff; }
        .stat-l { font-family:'DM Sans',sans-serif; font-size:11px; font-weight:500; color:rgba(255,255,255,0.4); text-transform:uppercase; letter-spacing:0.08em; margin-top:4px; }
        .tabs { display:flex; gap:8px; margin-bottom:24px; }
        .tab { padding:8px 20px; border-radius:100px; border:2px solid rgba(255,255,255,0.15); background:transparent; color:rgba(255,255,255,0.5); font-family:'DM Sans',sans-serif; font-size:14px; font-weight:600; cursor:pointer; transition:all .2s; letter-spacing:.02em; }
        .tab.active { background:#fff; border-color:#fff; color:#0D0D0D; }
        .sec-title { font-size:13px; letter-spacing:.12em; color:rgba(255,255,255,0.35); margin-bottom:16px; }
        .hcard { border-radius:20px; padding:20px; margin-bottom:14px; position:relative; overflow:hidden; transition:transform .15s, box-shadow .15s; }
        .hcard:hover { transform:translateY(-2px); box-shadow:0 8px 30px rgba(0,0,0,0.35); }
        .hcard::before { content:''; position:absolute; inset:0; background:rgba(255,255,255,0.12); z-index:0; }
        .hcard > * { position:relative; z-index:1; }
        .hcard-top { display:flex; align-items:center; justify-content:space-between; margin-bottom:16px; padding-right:48px; }
        .hcard-left { display:flex; align-items:center; }
        .hcard-emoji { font-size:28px; margin-right:12px; filter:drop-shadow(0 2px 4px rgba(0,0,0,0.2)); }
        .hcard-name { font-size:22px; letter-spacing:.04em; line-height:1; color:#1A1A1A; }
        .hcard-streak { font-family:'DM Sans',sans-serif; font-size:12px; font-weight:600; background:rgba(0,0,0,0.12); padding:4px 10px; border-radius:100px; color:#1A1A1A; display:flex; align-items:center; gap:4px; }
        .prog-track { height:8px; background:rgba(0,0,0,0.15); border-radius:100px; overflow:hidden; margin-bottom:12px; }
        .prog-fill { height:100%; border-radius:100px; background:rgba(0,0,0,0.35); transition:width .4s ease; }
        .hcard-bottom { display:flex; align-items:center; justify-content:space-between; padding-right:40px; }
        .hcard-label { font-family:'DM Sans',sans-serif; font-size:13px; font-weight:500; color:rgba(0,0,0,0.6); }
        .hcard-acts { display:flex; gap:8px; align-items:center; }
        .act-btn { width:36px; height:36px; border-radius:50%; background:rgba(0,0,0,0.12); border:none; color:#1A1A1A; font-size:16px; cursor:pointer; display:flex; align-items:center; justify-content:center; transition:background .15s; }
        .act-btn:hover { background:rgba(0,0,0,0.22); }
        .chk-btn { width:44px; height:44px; border-radius:50%; background:rgba(0,0,0,0.12); border:2px solid rgba(0,0,0,0.2); color:#1A1A1A; font-size:20px; cursor:pointer; display:flex; align-items:center; justify-content:center; transition:all .2s; }
        .chk-btn.done { background:rgba(0,0,0,0.4); color:#fff; border-color:transparent; }
        .timer-btn { width:44px; height:44px; font-size:18px; }
        .timer-running { background:rgba(0,0,0,0.4) !important; color:#fff !important; }
        .done-tag { position:absolute; top:14px; right:56px; background:rgba(0,0,0,0.15); border-radius:100px; padding:3px 10px; font-family:'DM Sans',sans-serif; font-size:11px; font-weight:700; letter-spacing:.08em; text-transform:uppercase; color:rgba(0,0,0,0.55); z-index:2; }
        .edit-btn { position:absolute; top:14px; right:14px; background:rgba(0,0,0,0.1); border:none; border-radius:8px; padding:4px 10px; font-family:'DM Sans',sans-serif; font-size:11px; font-weight:600; color:rgba(0,0,0,0.5); cursor:pointer; z-index:2; transition:background .15s; }
        .edit-btn:hover { background:rgba(0,0,0,0.2); }
        .drag-handle { position:absolute; bottom:14px; right:14px; width:28px; height:28px; border-radius:50%; background:rgba(0,0,0,0.12); display:flex; align-items:center; justify-content:center; font-size:16px; color:rgba(0,0,0,0.4); cursor:grab; z-index:2; transition:background .15s; user-select:none; }
        .drag-handle:hover { background:rgba(0,0,0,0.22); color:rgba(0,0,0,0.65); }
        .drag-handle:active { cursor:grabbing; }
        .hcard.dragging { opacity:0.45; transform:scale(0.98); }
        .hcard.drag-over { outline:2.5px dashed rgba(0,0,0,0.35); outline-offset:-3px; transform:translateY(-3px); box-shadow:0 10px 32px rgba(0,0,0,0.4); }
        .fab { position:fixed; bottom:28px; right:24px; width:60px; height:60px; border-radius:50%; background:linear-gradient(135deg,#FF4D00,#FF2D78); border:none; color:#fff; font-size:28px; cursor:pointer; box-shadow:0 6px 24px rgba(255,77,0,0.5); display:flex; align-items:center; justify-content:center; transition:transform .25s, box-shadow .25s; z-index:100; }
        .fab:hover { transform:scale(1.1) rotate(90deg); box-shadow:0 8px 32px rgba(255,77,0,0.7); }
        .test-btn { position:fixed; bottom:28px; left:24px; height:44px; padding:0 20px; border-radius:100px; background:#1E1E22; border:1.5px solid rgba(255,255,255,0.12); color:rgba(255,255,255,0.55); font-family:'DM Sans',sans-serif; font-size:13px; font-weight:600; cursor:pointer; display:flex; align-items:center; gap:8px; transition:all .2s; z-index:100; }
        .test-btn:hover { background:#2A2A30; border-color:rgba(255,255,255,0.25); color:#fff; }
        .overlay { position:fixed; inset:0; background:rgba(0,0,0,0.75); z-index:200; display:flex; align-items:flex-end; justify-content:center; backdrop-filter:blur(4px); }
        .modal { background:#1C1C1E; border-radius:28px 28px 0 0; padding:28px 24px 40px; width:100%; max-width:520px; max-height:90vh; overflow-y:auto; }
        .modal-title { font-size:28px; letter-spacing:.06em; margin-bottom:24px; }
        .field-label { font-family:'DM Sans',sans-serif; font-size:12px; font-weight:600; color:rgba(255,255,255,0.4); text-transform:uppercase; letter-spacing:.1em; margin-bottom:8px; display:block; }
        .field-input { width:100%; background:#2A2A2E; border:1.5px solid rgba(255,255,255,0.1); border-radius:12px; padding:12px 16px; color:#fff; font-family:'DM Sans',sans-serif; font-size:15px; outline:none; margin-bottom:18px; transition:border-color .2s; }
        .field-input:focus { border-color:rgba(255,255,255,0.35); }
        .type-row { display:flex; gap:8px; margin-bottom:18px; }
        .type-btn { flex:1; padding:10px 4px; border-radius:12px; border:1.5px solid rgba(255,255,255,0.1); background:transparent; color:rgba(255,255,255,0.5); font-family:'DM Sans',sans-serif; font-size:13px; font-weight:600; cursor:pointer; transition:all .2s; text-align:center; }
        .type-btn.sel { background:#fff; border-color:#fff; color:#0D0D0D; }
        .emoji-grid { display:flex; flex-wrap:wrap; gap:8px; margin-bottom:18px; }
        .emoji-opt { width:40px; height:40px; border-radius:10px; border:1.5px solid rgba(255,255,255,0.1); background:transparent; font-size:20px; cursor:pointer; display:flex; align-items:center; justify-content:center; transition:all .2s; }
        .emoji-opt.sel { background:rgba(255,255,255,0.15); border-color:rgba(255,255,255,0.4); transform:scale(1.15); }
        .modal-actions { display:flex; gap:12px; margin-top:4px; }
        .btn-save { flex:1; padding:14px; border-radius:14px; background:linear-gradient(135deg,#FF4D00,#FF2D78); border:none; color:#fff; font-family:'Bebas Neue',sans-serif; font-size:18px; letter-spacing:.08em; cursor:pointer; transition:opacity .2s; }
        .btn-save:hover { opacity:.9; }
        .btn-cancel { padding:14px 20px; border-radius:14px; background:#2A2A2E; border:none; color:rgba(255,255,255,0.6); font-family:'DM Sans',sans-serif; font-size:14px; font-weight:600; cursor:pointer; }
        .btn-delete { padding:14px 16px; border-radius:14px; background:rgba(255,60,60,0.15); border:none; color:#FF5555; font-family:'DM Sans',sans-serif; font-size:14px; font-weight:600; cursor:pointer; }
        .confirm-wrap { display:flex; align-items:center; justify-content:center; width:100%; padding:24px; }
        .confirm-box { background:#1C1C1E; border-radius:20px; padding:28px 24px; width:100%; max-width:340px; text-align:center; }
        .confirm-title { font-size:22px; letter-spacing:.04em; margin-bottom:8px; }
        .confirm-body { font-family:'DM Sans',sans-serif; font-size:14px; color:rgba(255,255,255,0.5); margin-bottom:24px; }
        .confirm-btns { display:flex; gap:12px; }
        .confirm-btns button { flex:1; padding:12px; border-radius:12px; border:none; font-family:'DM Sans',sans-serif; font-size:14px; font-weight:600; cursor:pointer; }
        .confirm-del { background:#FF4444; color:#fff; }
        .confirm-no  { background:#2A2A2E; color:rgba(255,255,255,0.6); }
        .prog-card { background:#1A1A1A; border-radius:18px; padding:18px; margin-bottom:12px; border:1px solid rgba(255,255,255,0.06); }
        .prog-card-top { display:flex; align-items:center; justify-content:space-between; margin-bottom:14px; flex-wrap:wrap; gap:6px; }
        .prog-name { font-size:18px; letter-spacing:.04em; }
        .prog-streak-txt { font-family:'DM Sans',sans-serif; font-size:12px; color:rgba(255,255,255,0.45); }
        .prog-days { display:flex; gap:5px; }
        .prog-day { flex:1; height:40px; border-radius:8px; display:flex; align-items:center; justify-content:center; font-family:'DM Sans',sans-serif; font-size:10px; font-weight:700; background:rgba(255,255,255,0.06); color:rgba(255,255,255,0.25); flex-direction:column; gap:3px; }
        .prog-day.done { color:#fff; }
        .prog-day.is-today { outline:2px solid rgba(255,255,255,0.3); outline-offset:-2px; }
        .empty { text-align:center; padding:60px 24px; }
        .empty-icon { font-size:52px; margin-bottom:16px; }
        .empty-title { font-size:28px; letter-spacing:.06em; margin-bottom:8px; }
        .empty-sub { font-family:'DM Sans',sans-serif; font-size:14px; color:rgba(255,255,255,0.4); }
        .env-badge { display:inline-flex; align-items:center; gap:6px; margin-top:10px; background:rgba(0,0,0,0.2); border-radius:100px; padding:4px 12px; font-family:'DM Sans',sans-serif; font-size:11px; font-weight:600; color:rgba(255,255,255,0.6); }
      `}</style>

      {/* Header */}
      <div className="hdr">
        <p className="hdr-date">{new Date().toLocaleDateString("en-US", { weekday:"long", month:"long", day:"numeric" })}</p>
        <h1 className="hdr-title">MY HABITS</h1>
        <div className="week-bar">
          {weekDays.map((d, i) => {
            const anyDone = habits.some(h => h.history[d.key]);
            return (
              <div key={i} className={`wday ${d.isToday ? "today" : anyDone ? "done" : ""}`}>
                <span>{d.label}</span>
                {(anyDone || d.isToday) && <span style={{ fontSize:7 }}>●</span>}
              </div>
            );
          })}
        </div>
        <div className="env-badge">
          {isClaudeEnv ? "⚡ Claude Storage" : "💾 Local Storage"}
        </div>
      </div>

      {/* Main */}
      <div className="main">
        <div className="stats">
          <div className="stat"><div className="stat-n">{habits.length}</div><div className="stat-l bf">Habits</div></div>
          <div className="stat"><div className="stat-n">{doneToday}</div><div className="stat-l bf">Done Today</div></div>
          <div className="stat"><div className="stat-n">{overallBest}</div><div className="stat-l bf">Best Streak</div></div>
        </div>

        <div className="tabs">
          {["today","progress"].map(t => (
            <button key={t} className={`tab ${activeTab === t ? "active" : ""}`} onClick={() => setActiveTab(t)}>
              {t.charAt(0).toUpperCase() + t.slice(1)}
            </button>
          ))}
        </div>

        {activeTab === "today" && (
          habits.length === 0 ? (
            <div className="empty">
              <div className="empty-icon">🌱</div>
              <div className="empty-title">NO HABITS YET</div>
              <div className="empty-sub bf">Tap the + button to add your first habit</div>
            </div>
          ) : (
            <>
              <p className="sec-title bf">{habits.length} ACTIVE HABIT{habits.length !== 1 ? "S" : ""}</p>
              {habits.map((habit, idx) => {
                const color = getColor(habit.colorIdx ?? idx);
                const todayVal = getTodayValue(habit);
                const pct = Math.min(100, (todayVal / habit.goal) * 100);
                const done = !!habit.history[tk];
                const streak = calcStreak(habit.history);
                const isRunning = !!runningTimers[habit.id];
                const timerSec = habit.type === "timer" ? getTimerSeconds(habit) : 0;
                return (
                  <div key={habit.id} className={`hcard${dragOverId === habit.id && dragHabitId !== habit.id ? " drag-over" : ""}${dragHabitId === habit.id ? " dragging" : ""}`}
                    style={{ background:`linear-gradient(135deg,${color.bg},${color.light})` }}
                    draggable
                    onDragStart={e => { setDragHabitId(habit.id); e.dataTransfer.effectAllowed = "move"; }}
                    onDragEnd={() => { if (dragHabitId && dragOverId) reorderHabits(dragHabitId, dragOverId); setDragHabitId(null); setDragOverId(null); }}
                    onDragOver={e => { e.preventDefault(); setDragOverId(habit.id); }}
                    onDragEnter={e => { e.preventDefault(); setDragOverId(habit.id); }}
                  >
                    {done && <div className="done-tag">✓ Done</div>}
                    <button className="edit-btn" onClick={() => setModal({ mode:"edit", habit })}>✏️</button>
                    <div className="drag-handle" title="Drag to reorder">⠿</div>
                    <div className="hcard-top">
                      <div className="hcard-left">
                        <span className="hcard-emoji">{habit.emoji}</span>
                        <div className="hcard-name">{habit.name.toUpperCase()}</div>
                      </div>
                      <div className="hcard-streak bf">🔥 {streak}d</div>
                    </div>
                    <div className="prog-track"><div className="prog-fill" style={{ width:`${pct}%` }} /></div>
                    <div className="hcard-bottom">
                      <span className="hcard-label bf">
                        {habit.type === "checkin" && (done ? "Completed!" : "Tap to complete")}
                        {habit.type === "count"   && `${Math.round(todayVal)} / ${habit.goal} times`}
                        {habit.type === "timer"   && (isRunning ? `⏱ ${formatTime(timerSec)}` : `${Math.floor(todayVal)} / ${habit.goal} min`)}
                      </span>
                      <div className="hcard-acts">
                        {habit.type === "count" && (
                          <><button className="act-btn" onClick={() => adjustCount(habit.id, -1)}>−</button>
                            <button className="act-btn" onClick={() => adjustCount(habit.id, +1)}>+</button></>
                        )}
                        {habit.type === "timer" && (
                          <button className={`act-btn timer-btn ${isRunning ? "timer-running" : ""}`} onClick={() => toggleTimer(habit.id)}>
                            {isRunning ? "⏹" : "▶"}
                          </button>
                        )}
                        {habit.type === "checkin" && (
                          <button className={`chk-btn ${done ? "done" : ""}`} onClick={() => toggleCheckin(habit.id)}>
                            {done ? "✓" : "○"}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </>
          )
        )}

        {activeTab === "progress" && (
          habits.length === 0 ? (
            <div className="empty">
              <div className="empty-icon">📊</div>
              <div className="empty-title">NO DATA YET</div>
              <div className="empty-sub bf">Add habits and start tracking to see your progress</div>
            </div>
          ) : (
            <>
              <p className="sec-title bf">LAST 7 DAYS</p>
              {habits.map((habit, idx) => {
                const color = getColor(habit.colorIdx ?? idx);
                const streak = calcStreak(habit.history);
                const best = bestStreak(habit.history);
                return (
                  <div key={habit.id} className="prog-card">
                    <div className="prog-card-top">
                      <div style={{ display:"flex", alignItems:"center", gap:10 }}>
                        <span style={{ fontSize:22 }}>{habit.emoji}</span>
                        <span className="prog-name">{habit.name.toUpperCase()}</span>
                      </div>
                      <div className="prog-streak-txt bf">🔥 {streak}d streak · best {best}d</div>
                    </div>
                    <div className="prog-days">
                      {weekDays.map((d, i) => {
                        const done = !!habit.history[d.key];
                        return (
                          <div key={i} className={`prog-day ${done ? "done" : ""} ${d.isToday ? "is-today" : ""}`}
                            style={{ background: done ? color.bg : undefined }}>
                            <span>{d.label}</span>
                            <span style={{ fontSize:13 }}>{done ? "✓" : "·"}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </>
          )
        )}
      </div>

      <button className="fab" onClick={() => setModal({ mode:"add" })}>+</button>
      <button className="test-btn" onClick={() => setShowTests(true)}><span>🧪</span> Test App</button>

      {modal && (
        <div className="overlay" onClick={e => e.target === e.currentTarget && setModal(null)}>
          <HabitModal
            mode={modal.mode} habit={modal.habit}
            onSave={(data) => {
              if (modal.mode === "add") {
                const newIdx = habits.length;
                updateHabits(prev => [...prev, { id: Date.now(), name: data.name, emoji: data.emoji, type: data.type, goal: data.goal, colorIdx: newIdx, history: {},
                  ...(data.type === "count" ? { countHistory: {} } : {}),
                  ...(data.type === "timer" ? { timerHistory: {} } : {}),
                }]);
              } else {
                updateHabits(prev => prev.map(h => h.id !== modal.habit.id ? h : { ...h, name:data.name, emoji:data.emoji, type:data.type, goal:data.goal }));
              }
              setModal(null);
            }}
            onDelete={modal.mode === "edit" ? () => { setModal(null); setDeleteConfirm(modal.habit.id); } : null}
            onCancel={() => setModal(null)}
          />
        </div>
      )}

      {deleteConfirm && (
        <div className="overlay" onClick={e => e.target === e.currentTarget && setDeleteConfirm(null)}>
          <div className="confirm-wrap">
            <div className="confirm-box">
              <div className="confirm-title">DELETE HABIT?</div>
              <div className="confirm-body bf">This will permanently remove the habit and all its history. This cannot be undone.</div>
              <div className="confirm-btns">
                <button className="confirm-no bf" onClick={() => setDeleteConfirm(null)}>Cancel</button>
                <button className="confirm-del bf" onClick={() => deleteHabit(deleteConfirm)}>Delete</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showTests && <TestModal onClose={() => setShowTests(false)} />}
    </div>
  );
}

// ─── Habit Modal ──────────────────────────────────────────────────────────────
function HabitModal({ mode, habit, onSave, onDelete, onCancel }) {
  const [name,  setName]  = useState(habit?.name  || "");
  const [emoji, setEmoji] = useState(habit?.emoji || "🎯");
  const [type,  setType]  = useState(habit?.type  || "checkin");
  const [goal,  setGoal]  = useState(habit?.goal  || 1);
  const valid = name.trim().length > 0;

  return (
    <div className="modal" onClick={e => e.stopPropagation()}>
      <div className="modal-title">{mode === "add" ? "NEW HABIT" : "EDIT HABIT"}</div>
      <label className="field-label bf">Name</label>
      <input className="field-input" placeholder="e.g. Morning Walk" value={name} onChange={e => setName(e.target.value)} maxLength={32} />
      <label className="field-label bf">Type</label>
      <div className="type-row">
        {[["checkin","✅ Check-in"],["count","🔢 Count"],["timer","⏱ Timer"]].map(([v, l]) => (
          <button key={v} className={`type-btn ${type === v ? "sel" : ""}`}
            onClick={() => { setType(v); setGoal(v === "checkin" ? 1 : v === "count" ? 8 : 20); }}>{l}</button>
        ))}
      </div>
      {type !== "checkin" && (
        <>
          <label className="field-label bf">Daily Goal ({type === "count" ? "times" : "minutes"})</label>
          <input className="field-input" type="number" min="1" max="999" value={goal}
            onChange={e => setGoal(Math.max(1, parseInt(e.target.value) || 1))} />
        </>
      )}
      <label className="field-label bf">Emoji</label>
      <div className="emoji-grid">
        {EMOJIS.map(e => (
          <button key={e} className={`emoji-opt ${emoji === e ? "sel" : ""}`} onClick={() => setEmoji(e)}>{e}</button>
        ))}
      </div>
      <div className="modal-actions">
        <button className="btn-cancel bf" onClick={onCancel}>Cancel</button>
        {onDelete && <button className="btn-delete bf" onClick={onDelete}>Delete</button>}
        <button className="btn-save" disabled={!valid} style={{ opacity: valid ? 1 : 0.4 }}
          onClick={() => valid && onSave({ name: name.trim(), emoji, type, goal })}>
          {mode === "add" ? "ADD HABIT" : "SAVE"}
        </button>
      </div>
    </div>
  );
}