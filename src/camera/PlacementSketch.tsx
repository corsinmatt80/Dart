import { useT } from '../hooks/useT';

/** Von oben: Board, Wurfbahn und wo das Handy steht. */
function PlacementSketch() {
  const t = useT();
  return (
    <svg
      viewBox="0 0 300 190"
      className="mx-auto w-full max-w-sm"
      role="img"
      aria-label={t(
        'Von oben gesehen steht das Handy neben der Wurfbahn, 1 bis 1,5 Meter vor dem Board',
        'Seen from above, the phone stands beside the throwing line, 1 to 1.5 metres from the board'
      )}
    >
      <path d="M10 14H290" className="stroke-line" strokeWidth="6" strokeLinecap="round" />
      <rect x="112" y="17" width="76" height="9" rx="2" fill="#1f9a57" />
      <rect x="138" y="17" width="24" height="9" fill="#e24232" />
      <path d="M120 32V168M180 32V168" className="stroke-line" strokeWidth="2" strokeDasharray="5 6" />
      <path d="M150 150V40M143 50L150 38L157 50" className="stroke-muted" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="150" cy="168" r="11" className="fill-fg" />
      <path d="M222 92L116 30L186 28Z" className="fill-accent" opacity="0.22" />
      <rect x="208" y="90" width="30" height="8" rx="3" className="fill-accent" transform="rotate(28 223 94)" />
      <path d="M262 28V92M256 28H268M256 92H268" className="stroke-fg" strokeWidth="2" />
      <text x="256" y="64" textAnchor="end" fontSize="13" className="fill-fg font-bold">{t('1–1,5 m', '1–1.5 m')}</text>
      <text x="223" y="120" textAnchor="middle" fontSize="14" className="fill-accent font-bold">{t('Handy', 'Phone')}</text>
      <text x="172" y="173" fontSize="14" className="fill-fg font-bold">{t('Werfer', 'Thrower')}</text>
    </svg>
  );
}

export default PlacementSketch;
