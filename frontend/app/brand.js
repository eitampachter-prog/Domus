export function Brand() {
  return (
    <div className="brand">
      <svg width="32" height="32" viewBox="0 0 40 40" aria-hidden="true">
        <rect width="40" height="40" rx="13" fill="#2559be" />
        <path d="M9 20 20 10.5 31 20M12.5 18v12h15V18" fill="none" stroke="#fff" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
        <path d="m16.5 23.5 2.6 2.6 4.6-4.8" fill="none" stroke="#ffddb2" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span lang="en" dir="ltr">Domus</span>
    </div>
  );
}

export function Art({ svg, width }) {
  return <div className="art" style={{ maxWidth: width }} dangerouslySetInnerHTML={{ __html: svg }} />;
}

export function Step({ n }) {
  return (
    <div className="step">
      <span>שלב {n} מתוך 2</span><i className="on" aria-hidden="true" /><i className={n === 2 ? 'on' : undefined} aria-hidden="true" />
    </div>
  );
}
