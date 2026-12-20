"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import DiceTray, { type TrayRoll } from "./DiceTray";
import { parseDice, rollDice, type RollResult } from "@/lib/dice";
import { HISTORY_KEY, PRESETS_KEY, readItems, writeItems, type HistoryItem, type Preset } from "@/lib/storage";

const examples = [
  { label: "복합 피해", expression: "2d6 + 1d4 + STR", values: { STR: "3" } },
  { label: "이니셔티브", expression: "1d20 + DEX", values: { DEX: "2" } },
  { label: "이성 판정", expression: "1d100 <= SAN", values: { SAN: "50" } },
  { label: "성공 판정", expression: "1d20 + 3 >= 15", values: {} },
];
const format = (n: number) => Number.isInteger(n) ? String(n) : String(Number(n.toPrecision(10)));

export default function DiceWorkbench() {
  const [expression, setExpression] = useState("2d6 + 3");
  const [values, setValues] = useState<Record<string, string>>({});
  const [name, setName] = useState("");
  const [note, setNote] = useState("");
  const [presetId, setPresetId] = useState("");
  const [presets, setPresets] = useState<Preset[]>([]);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [result, setResult] = useState<RollResult | null>(null);
  const [lastExpression, setLastExpression] = useState("");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);
  const [trayRoll, setTrayRoll] = useState<TrayRoll | null>(null);
  const [rolling, setRolling] = useState(false);
  const pending = useRef<HistoryItem | null>(null);

  function loadPreset(p: Preset) {
    setPresetId(p.id); setName(p.name); setExpression(p.expression); setNote(p.note);
    setValues(Object.fromEntries(Object.entries(p.values).map(([key, value]) => [key, String(value)])));
    setError(""); setStatus("프리셋을 불러왔습니다."); setResult(null);
  }
  useEffect(() => {
    const stored = readItems<Preset>(PRESETS_KEY);
    setPresets(stored); setHistory(readItems<HistoryItem>(HISTORY_KEY)); setReady(true);
    const id = new URLSearchParams(window.location.search).get("preset");
    const selected = stored.find(p => p.id === id);
    if (selected) loadPreset(selected);
  }, []);

  const parsed = useMemo(() => {
    try { return { variables: parseDice(expression).variables, error: "" }; }
    catch (err) { return { variables: [] as string[], error: (err as Error).message }; }
  }, [expression]);
  function numericValues() {
    if (parsed.error) throw new Error(parsed.error);
    const entries = parsed.variables.map(key => {
      const raw = values[key]?.trim();
      const value = Number(raw);
      if (!raw || !Number.isFinite(value)) throw new Error(`${key} 값을 입력하세요.`);
      return [key, value] as const;
    });
    return Object.fromEntries(entries);
  }
  const finishRoll = useCallback(() => {
    const item = pending.current;
    if (!item) return;
    pending.current = null;
    setResult(item.result); setLastExpression(item.expression); setRolling(false);
    const next = [item, ...readItems<HistoryItem>(HISTORY_KEY)].slice(0, 50);
    setHistory(next);
    try { writeItems(HISTORY_KEY, next); } catch { setStatus("결과는 계산되었지만 기록을 저장하지 못했습니다."); }
  }, []);
  function run() {
    if (pending.current) return;
    setError(""); setStatus("");
    try {
      const input = numericValues();
      const rolled = rollDice(expression, input);
      const item = { id: crypto.randomUUID(), expression, values: input, result: rolled, time: new Date().toISOString() };
      pending.current = item;
      setResult(null); setRolling(true); setTrayRoll({id:item.id,result:rolled});
    } catch (err) { setError((err as Error).message); }
  }
  function save() {
    setError(""); setStatus("");
    try {
      if (!name.trim()) throw new Error("프리셋 이름을 입력하세요.");
      const input = numericValues();
      const newPreset: Preset = { id: presetId || crypto.randomUUID(), name: name.trim(), note, expression, values: input, updatedAt: new Date().toISOString() };
      const next = [newPreset, ...readItems<Preset>(PRESETS_KEY).filter(p => p.id !== newPreset.id)];
      writeItems(PRESETS_KEY, next); setPresets(next); setPresetId(newPreset.id);
      setStatus("프리셋을 저장했습니다.");
    } catch (err) { setError((err as Error).message); }
  }
  function clearHistory() {
    try { writeItems(HISTORY_KEY, []); setHistory([]); setStatus("기록을 지웠습니다."); }
    catch { setError("기록을 삭제하지 못했습니다."); }
  }
  return (
    <>
      <div className="section-heading workbench-heading"><h1>Dice Maker</h1><p>주사위를 조합하고, 판정 결과를 확인하세요.</p></div>
      <div className="grid-2 workbench-grid">
        <section className="panel workbench roll-editor">
          <h2>판정식</h2>
          <div className="stack-list">
            {examples.map(e => <button className="tag" type="button" key={e.label} onClick={() => {setExpression(e.expression); setValues(e.values as Record<string, string>); setPresetId(""); setName(""); setNote(""); setError(""); setStatus(""); setResult(null);}}>{e.label}</button>)}
          </div>
          <form onSubmit={e => {e.preventDefault(); run();}} className="workbench">
            <label htmlFor="expression">주사위 표현식</label>
            <input id="expression" className="placeholder-input expression" value={expression} maxLength={500} onChange={e => {setExpression(e.target.value); setError("");}} spellCheck={false} autoComplete="off" placeholder="2d6 + STR >= 10" />
            <div className="stack-list">
              {[4,6,8,10,12,20,100].map(sides => <button className="tag" type="button" key={sides} onClick={() => setExpression(s => s.trim() ? s + " + 1d" + sides : "1d" + sides)}>+ d{sides}</button>)}
            </div>
            {parsed.error && <p className="error-text">{parsed.error}</p>}
            {parsed.variables.length > 0 && <div className="variables">
              {parsed.variables.map(key => <label key={key}>{key}<input aria-label={key} className="placeholder-input" type="number" step="any" value={values[key] ?? ""} onChange={e => setValues(v => ({...v, [key]:e.target.value}))} placeholder="값" /></label>)}
            </div>}
            <button className="cta-button primary roll-button" type="submit" disabled={!!parsed.error || rolling}>{rolling ? "주사위 굴리는 중…" : "주사위 굴리기"}</button>
          </form>
          <p className="muted hint">NdM · + - * / · 괄호 · 변수 · &lt; &lt;= &gt; &gt;= = !=</p>
          {error && <p role="alert" className="error-text">{error}</p>}
        </section>
        <section className="panel workbench preset-editor">
          <h2>프리셋</h2>
          <label htmlFor="preset">저장된 프리셋</label>
          <select id="preset" className="placeholder-input" value={presetId} disabled={!ready} onChange={e => {
            if (!e.target.value) {setPresetId(""); setName(""); setNote(""); setStatus(""); return;}
            const selected = presets.find(p => p.id === e.target.value); if (selected) loadPreset(selected);
          }}><option value="">새 프리셋</option>{presets.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
          <label htmlFor="preset-name">이름</label>
          <input id="preset-name" className="placeholder-input" maxLength={100} value={name} onChange={e => setName(e.target.value)} placeholder="예: 은신 판정" />
          <label htmlFor="preset-note">메모 (선택)</label>
          <textarea id="preset-note" className="placeholder-input" rows={2} maxLength={1000} value={note} onChange={e => setNote(e.target.value)} />
          <div className="stack-list">
            <button className="cta-button secondary" type="button" disabled={!ready || !!parsed.error} onClick={save}>{presetId ? "프리셋 수정 저장" : "프리셋 저장"}</button>
            {presetId && <button className="tag" onClick={() => { setPresetId(""); setStatus("새 프리셋으로 저장할 수 있습니다."); }}>복사본 만들기</button>}
          </div>
          {status && <p role="status" className="status-text">{status}</p>}
          {error && <p className="error-text">{error}</p>}
        </section>
        <div className="workbench visual-results">
          <DiceTray roll={trayRoll} onComplete={finishRoll} />
          <section className="panel result-panel" aria-live="polite">
            <h2>굴림 결과</h2>
            {result ? <>
              <div className="muted result-expression">{lastExpression}</div>
              <div className="result-number">{format(result.total)}</div>
              {result.success !== undefined && <div className={`verdict ${result.success ? "pass" : "fail"}`}>{format(result.total)} {result.comparison} {format(result.target!)} · {result.success ? "성공" : "실패"}</div>}
              <div className="dice-groups">{result.groups.length ? result.groups.map((g, i) => <div className="dice-group" key={i}><div className="history-top"><strong>{g.notation}</strong><strong>합계 {g.total}</strong></div><div className="die-values">{g.rolls.map((n,j) => <span className="die" key={j}>{n}</span>)}</div></div>) : <p className="muted">주사위 없는 계산식</p>}</div>
            </> : <p className="muted result-empty">{rolling ? "주사위가 멈추면 결과가 표시됩니다." : "아직 굴림 결과가 없습니다."}</p>}
          </section>
        </div>
          <section className="panel workbench history-editor">
            <div className="history-top"><h2>최근 기록</h2><button className="tag" onClick={clearHistory} disabled={!history.length}>지우기</button></div>
            {history.length ? <div className="history-list">{history.map(h => <div className="history-item" key={h.id}>
              <div className="history-top"><code>{h.expression}</code><strong>{format(h.result.total)}</strong></div>
              <div className="history-top muted"><span>{new Date(h.time).toLocaleTimeString("ko-KR", {hour:"2-digit",minute:"2-digit",second:"2-digit"})} {Object.entries(h.values).map(([key,value]) => `${key}=${value}`).join(" · ")}</span><span>{h.result.success === undefined ? "" : h.result.success ? "성공" : "실패"}</span></div>
            </div>)}</div> : <p className="muted">최근 50개의 굴림이 이 브라우저에 저장됩니다.</p>}
          </section>
      </div>
    </>
  );
}
