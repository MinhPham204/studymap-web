import "./LearningAssistantMascot.css";

type LearningAssistantMascotProps = {
  onClick?: () => void;
  variant?: "launcher" | "welcome";
};

export default function LearningAssistantMascot({ onClick, variant = "launcher" }: LearningAssistantMascotProps) {
  const artwork = (
    <svg
      className="learning-mascot__art"
      viewBox="0 0 128 144"
      role="img"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id="mascot-shell" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--surface-elevated)" />
          <stop offset="1" stopColor="var(--surface-muted)" />
        </linearGradient>
        <linearGradient id="mascot-accent" x1="0" y1="0" x2="0.9" y2="1">
          <stop offset="0" stopColor="var(--primary-hover)" />
          <stop offset="1" stopColor="var(--accent)" />
        </linearGradient>
        <linearGradient id="mascot-screen" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#102e49" />
          <stop offset="1" stopColor="#173f5d" />
        </linearGradient>
        <filter id="mascot-shadow" x="-30%" y="-30%" width="160%" height="180%">
          <feDropShadow dx="0" dy="3" stdDeviation="3" floodColor="var(--foreground-muted)" floodOpacity="0.22" />
        </filter>
      </defs>

      <ellipse cx="64" cy="136" rx="29" ry="4" fill="var(--foreground)" opacity=".12" />
      <g className="learning-mascot__float" filter="url(#mascot-shadow)">
        <g className="learning-mascot__head">
          <path d="M64 19v-6" stroke="var(--primary)" strokeWidth="3" strokeLinecap="round" />
          <circle cx="64" cy="10" r="4" fill="#f59e0b" stroke="var(--surface)" strokeWidth="2" />
          <path d="M59 19h10" stroke="var(--border-strong)" strokeWidth="2" strokeLinecap="round" />
          <rect x="31" y="19" width="66" height="49" rx="20" fill="url(#mascot-shell)" stroke="var(--border-strong)" strokeWidth="2" />
          <path d="M41 23c5-4 11-5 18-5" stroke="white" strokeWidth="2" strokeLinecap="round" opacity=".76" />
          <rect x="38" y="26" width="52" height="34" rx="14" fill="url(#mascot-screen)" />
          <path d="M43 31c7-4 13-4 20-3" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" opacity=".12" />
          <g className="learning-mascot__eyes">
            <ellipse cx="53" cy="42" rx="3.8" ry="5" fill="#9ce9ff" />
            <ellipse cx="75" cy="42" rx="3.8" ry="5" fill="#9ce9ff" />
            <circle cx="54" cy="40.5" r="1.2" fill="white" />
            <circle cx="76" cy="40.5" r="1.2" fill="white" />
          </g>
          <path d="M58 51c3.5 3.2 8.5 3.2 12 0" fill="none" stroke="#9ce9ff" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="45" cy="50" r="2" fill="#f28bb7" opacity=".75" />
          <circle cx="83" cy="50" r="2" fill="#f28bb7" opacity=".75" />
          <circle cx="24" cy="43" r="3" fill="url(#mascot-accent)" />
          <circle cx="104" cy="43" r="3" fill="url(#mascot-accent)" />
        </g>

        <path d="M40 75 31 84 34 98" fill="none" stroke="var(--border-strong)" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M40 75 31 84 34 98" fill="none" stroke="url(#mascot-shell)" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M28 100c-1 3 1 6 4 6s5-2 5-5l-2-5" fill="url(#mascot-accent)" stroke="var(--border-strong)" strokeWidth="1.5" strokeLinejoin="round" />
        <path d="M88 75 98 83" fill="none" stroke="var(--border-strong)" strokeWidth="10" strokeLinecap="round" />
        <path d="M88 75 98 83" fill="none" stroke="url(#mascot-shell)" strokeWidth="7" strokeLinecap="round" />
        <g className="learning-mascot__wave-arm">
          <path d="M98 83 108 72" fill="none" stroke="var(--border-strong)" strokeWidth="10" strokeLinecap="round" />
          <path d="M98 83 108 72" fill="none" stroke="url(#mascot-shell)" strokeWidth="7" strokeLinecap="round" />
          <path d="M106 69c-1-3 1-5 3-5s4 2 3 5l-1 3 4-2c2-1 4 1 3 3l-2 3c-2 3-5 4-8 3l-5-3" fill="url(#mascot-accent)" stroke="var(--border-strong)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          <path d="m113 67 2-3m2 6 3-1" stroke="var(--primary)" strokeWidth="1.5" strokeLinecap="round" />
        </g>

        <rect x="42" y="66" width="44" height="42" rx="15" fill="url(#mascot-shell)" stroke="var(--border-strong)" strokeWidth="2" />
        <path d="M49 71h30" stroke="white" strokeWidth="2" strokeLinecap="round" opacity=".72" />
        <rect x="52" y="75" width="24" height="20" rx="8" fill="var(--surface)" stroke="var(--border)" />
        <path d="m64 79 2.2 4.4 4.8.7-3.5 3.4.8 4.8-4.3-2.3-4.3 2.3.8-4.8-3.5-3.4 4.8-.7z" fill="url(#mascot-accent)" />
        <circle cx="49" cy="101" r="2" fill="var(--primary)" />
        <circle cx="79" cy="101" r="2" fill="var(--accent)" />
        <path d="M54 108v8m20-8v8" stroke="var(--border-strong)" strokeWidth="8" strokeLinecap="round" />
        <path d="M54 108v8m20-8v8" stroke="url(#mascot-shell)" strokeWidth="5" strokeLinecap="round" />
        <path d="M54 116h-6c-3 0-5 2-5 5v1h18v-1c0-3-3-5-7-5zm20 0h6c3 0 5 2 5 5v1H67v-1c0-3 3-5 7-5z" fill="url(#mascot-accent)" stroke="var(--border-strong)" strokeWidth="1.5" strokeLinejoin="round" />
        <path d="M47 120h9m15 0h9" stroke="white" strokeWidth="1.5" strokeLinecap="round" opacity=".7" />
      </g>
    </svg>
  );
  return (
    <div className={`learning-mascot ${variant === "welcome" ? "learning-mascot--welcome" : ""}`} data-testid={variant === "launcher" ? "learning-mascot" : "learning-mascot-welcome"}>
      {variant === "welcome" ? <div aria-hidden="true" className="learning-mascot__display">{artwork}</div> : <>
      <button
        type="button"
        className="learning-mascot__button"
        onClick={onClick}
        aria-label="Ask me for help! Open AI chat"
        title="Ask me for help!"
      >
        {artwork}
      </button>
      </>}
      <span className="learning-mascot__bubble" aria-hidden="true">Ask me for help!</span>
    </div>
  );
}
