import Link from "next/link";

const starterPresets = [
  { name: "Initiative Burst", notation: "1d20 + DEX", note: "전투 시작용 기본 이니셔티브" },
  { name: "Sanity Check", notation: "1d100 <= SAN", note: "공포, 충격 이벤트 대응용 판정" },
  { name: "Damage Chain", notation: "2d6 + 1d4 + STR", note: "복합 피해식 실험용 프리셋" },
];

const flowSteps = [
  "주사위 표현식을 조합한다",
  "자주 쓰는 조합을 프리셋으로 저장한다",
  "세션 중 바로 불러와 반복적으로 사용한다",
];

export default function HomePage() {
  return (
    <>
      <section className="hero">
        <div className="hero-grid">
          <div className="section-heading">
            <span className="eyebrow">Campaign Ready</span>
            <h1>Roll design, not just roll buttons.</h1>
            <p>
              TRPG Dice Maker는 세션에서 반복되는 판정식을 빠르게 조립하고, 보기 좋게 저장하고,
              다시 꺼내 쓰는 주사위 워크벤치를 목표로 한 기본 사이트 뼈대입니다.
            </p>

            <div className="hero-actions">
              <Link href="/maker" className="cta-button primary">
                메이커 열기
              </Link>
              <Link href="/library" className="cta-button secondary">
                프리셋 살펴보기
              </Link>
            </div>

            <div className="metric-row">
              <div className="metric">
                <strong>3</strong>
                <span>Starter sections</span>
              </div>
              <div className="metric">
                <strong>2</strong>
                <span>Prepared routes</span>
              </div>
              <div className="metric">
                <strong>1</strong>
                <span>SQLite schema</span>
              </div>
            </div>
          </div>

          <div className="hero-card-stack">
            <div className="panel">
              <h3>세션 흐름 기본선</h3>
              <ul>
                {flowSteps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ul>
            </div>
            <div className="panel soft">
              <h3>추천 첫 구현</h3>
              <p>
                `NdM`, 상수 보정치, 조건부 성공 판정을 먼저 붙이면 메이커의 감이 빠르게 살아납니다.
              </p>
            </div>
          </div>
        </div>

        <div className="code-strip">
          <span className="muted">Sample notation</span>
          <code>2d10 + 1d4 + AGI / success on 15+</code>
        </div>
      </section>

      <section className="section-block grid-3">
        {starterPresets.map((preset) => (
          <article key={preset.name} className="panel">
            <h3>{preset.name}</h3>
            <p className="muted">{preset.note}</p>
            <div className="code-strip">
              <code>{preset.notation}</code>
            </div>
          </article>
        ))}
      </section>

      <section className="section-block grid-2">
        <div className="panel">
          <div className="section-heading">
            <h2>Maker base</h2>
            <p>실제 빌더를 붙이기 전, 입력 패널과 결과 영역을 어디에 둘지 감을 잡는 섹션입니다.</p>
          </div>
          <div className="grid-2">
            <input className="placeholder-input" placeholder="예: 1d20 + INT + 2" />
            <input className="placeholder-input" placeholder="예: 집중 판정 / 함정 해제" />
          </div>
        </div>

        <div className="panel">
          <div className="section-heading">
            <h2>Tech baseline</h2>
            <p>현재 뼈대는 Next.js App Router, TypeScript, Prisma, SQLite 기준으로 잡혀 있습니다.</p>
          </div>
          <div className="stack-list">
            <span className="tag">Next.js</span>
            <span className="tag">TypeScript</span>
            <span className="tag">Prisma</span>
            <span className="tag">SQLite</span>
            <span className="tag">API Route</span>
          </div>
        </div>
      </section>
    </>
  );
}
