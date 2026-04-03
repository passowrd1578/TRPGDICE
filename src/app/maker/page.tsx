const quickIdeas = [
  "표현식 입력",
  "주사위 그룹 추가",
  "보정치 적용",
  "성공 조건 저장",
];

export default function MakerPage() {
  return (
    <section className="grid-2">
      <div className="panel">
        <div className="section-heading">
          <span className="eyebrow">Builder</span>
          <h2>Dice maker skeleton</h2>
          <p>실제 주사위 조립 UI를 넣기 전, 편집 화면이 어떤 밀도로 구성될지 잡아두는 자리입니다.</p>
        </div>
      </div>

      <div className="panel soft">
        <h3>첫 작업 후보</h3>
        <ul>
          {quickIdeas.map((idea) => (
            <li key={idea}>{idea}</li>
          ))}
        </ul>
      </div>

      <div className="panel">
        <h3>Notation</h3>
        <input className="placeholder-input" placeholder="2d6 + 1d8 + STR" />
      </div>

      <div className="panel">
        <h3>Session note</h3>
        <textarea
          className="placeholder-input"
          rows={7}
          placeholder="판정 이름, 실패 조건, 성공 시 연출 등을 적는 공간"
        />
      </div>
    </section>
  );
}
