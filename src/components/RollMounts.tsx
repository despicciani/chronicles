export function RollMounts() {
  return (
    <div className="roll-mounts" aria-hidden="true">
      {['nw','ne','se','sw'].map(corner => <svg key={corner} data-corner={corner} viewBox="0 0 90 90" fill="none">
        <path d="M2 81V2h80L61 7H15L7 16v45z" fill="#71634a" stroke="#b9ab83" strokeWidth=".8"/>
        <path d="M7 42Q9 18 27 11Q18 22 11 25L7 42Zm5-31 17-5-11 9Z" fill="#a69771"/>
        <path d="M8 60Q13 40 20 32T39 17Q29 18 24 20M22 22q2 9-5 14 2-10 5-14Zm5-4q9-7 17-6-7 6-17 6Z" stroke="#928668" strokeWidth="1.3"/>
      </svg>)}
    </div>
  );
}
