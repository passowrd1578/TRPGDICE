"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { PRESETS_KEY, readItems, writeItems, type Preset } from "@/lib/storage";

export default function LibraryPage() {
  const [presets, setPresets] = useState<Preset[]>([]);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {setPresets(readItems<Preset>(PRESETS_KEY)); setReady(true);}, []);
  function remove(id: string) {
    if (!window.confirm("이 프리셋을 삭제할까요?")) return;
    try {
      const next = readItems<Preset>(PRESETS_KEY).filter(p => p.id !== id);
      writeItems(PRESETS_KEY, next); setPresets(next); setError("");
    } catch { setError("프리셋을 삭제하지 못했습니다."); }
  }
  return <>
    <div className="section-heading workbench-heading"><h1>프리셋 라이브러리</h1><p>이 브라우저에 저장된 판정식을 관리합니다.</p></div>
    {error && <p className="error-text" role="alert">{error}</p>}
    {!ready ? <p className="muted">불러오는 중...</p> : presets.length === 0 ? <div className="panel workbench"><p>저장된 프리셋이 없습니다.</p><Link className="cta-button primary" href="/maker">프리셋 만들기</Link></div> : <div className="grid-3">
      {presets.map(p => <article className="panel workbench" key={p.id}>
        <h3>{p.name}</h3><div className="code-strip"><code>{p.expression}</code></div>
        {Object.keys(p.values).length > 0 && <p className="muted">{Object.entries(p.values).map(([key,value]) => `${key} = ${value}`).join(" · ")}</p>}
        {p.note && <p className="preset-note">{p.note}</p>}
        <div className="stack-list"><Link className="cta-button primary" href={`/maker?preset=${encodeURIComponent(p.id)}`}>불러오기 / 수정</Link><button className="tag" onClick={() => remove(p.id)}>삭제</button></div>
      </article>)}
    </div>}
  </>;
}
