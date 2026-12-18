/** Brand mark: a still point with three soft ripples, sound spreading over calm water. */
export function LogoMark({ size = 30 }: { size?: number }) {
  return (
    <svg className="logo-mark" width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id="lm-core" cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="#e9fbf6" />
          <stop offset="1" stopColor="#83c7be" />
        </radialGradient>
        <linearGradient id="lm-ring" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#a5dad3" />
          <stop offset="1" stopColor="#5f9c95" />
        </linearGradient>
      </defs>
      <circle cx="32" cy="32" r="6" fill="url(#lm-core)" />
      <circle cx="32" cy="32" r="13" fill="none" stroke="url(#lm-ring)" strokeWidth="2.4" opacity=".9" />
      <circle cx="32" cy="32" r="20.5" fill="none" stroke="url(#lm-ring)" strokeWidth="2" opacity=".55" />
      <circle cx="32" cy="32" r="28" fill="none" stroke="url(#lm-ring)" strokeWidth="1.6" opacity=".28" />
    </svg>
  );
}
