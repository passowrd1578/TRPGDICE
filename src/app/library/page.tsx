const sampleLibrary = [
  { title: "Stealth Entry", tags: "d100, stealth", description: "잠입, 은신 판정에 반복해서 쓰는 프리셋" },
  { title: "Fireball Burst", tags: "damage, aoe", description: "광역 피해 굴림을 저장해두는 프리셋" },
  { title: "Luck Save", tags: "save, core", description: "짧은 판정용 범용 구원 굴림" },
];

export default function LibraryPage() {
  return (
    <section className="grid-3">
      {sampleLibrary.map((item) => (
        <article key={item.title} className="panel">
          <h3>{item.title}</h3>
          <p className="muted">{item.description}</p>
          <div className="stack-list">
            {item.tags.split(", ").map((tag) => (
              <span key={tag} className="tag">
                {tag}
              </span>
            ))}
          </div>
        </article>
      ))}
    </section>
  );
}
