function Paddle({ transform }) {
  return (
    <g transform={transform} fill="none" stroke="currentColor" strokeWidth="2.5"
      strokeLinecap="round" strokeLinejoin="round">
      <rect x="17" y="4" width="30" height="38" rx="10" />
      <path d="M27 42V57Q32 61 37 57V42 M27 48H37 M27 53H37" />
    </g>
  );
}

export default function Illustration() {
  return (
    <svg viewBox="0 0 320 220" aria-hidden="true" focusable="false" className="finder-promo__illustration">
      <ellipse cx="160" cy="199" rx="106" ry="10" fill="var(--primary-dark)" opacity=".65" />
      <circle cx="62" cy="89" r="40" fill="var(--primary-light)" opacity=".12" />
      <circle cx="258" cy="89" r="40" fill="var(--primary-light)" opacity=".12" />
      <Paddle transform="translate(28 55) rotate(-28 32 32)" />
      <g color="var(--accent-gold)">
        <Paddle transform="translate(226 55) rotate(28 32 32)" />
        <path d="M189 38c0-8 7-12 14-11 8 1 12 10 7 16-4 4-9 6-9 13" fill="none"
          stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
        <circle cx="201" cy="65" r="2.2" fill="currentColor" />
      </g>
      <g stroke="var(--primary-dark)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M146 123h27l6 15c14 5 29 9 38 21 8 11 10 24 12 39H91c3-18 7-34 18-44 8-7 21-12 32-15z"
          fill="var(--primary-light)" />
        <path d="M143 112v19c4 10 10 15 19 15 9 0 16-6 18-13l-9-6v-16z" fill="var(--surface-color)" />
        <path d="M131 81c0-16 12-29 29-29 20 0 31 14 31 33l-2 14-8 14c-6 9-17 14-26 11-11-3-17-11-21-23-6 1-10-4-9-9 0-5 2-8 6-8z"
          fill="var(--surface-color)" />
        <path d="M133 88c-7-3-10-14-7-22 3-8 10-12 17-13 6-5 16-8 25-6 18 2 30 17 24 36-7-8-12-13-21-16-7 9-21 13-33 12l-1 11z"
          fill="var(--primary-color)" />
        <path d="M147 89l8-2m12 0 8 2m-3 4v2m-22-2v2m11-1-1 7m-5 9 7-1" fill="none" />
        <path d="M109 172l7 12c3 7 10 11 18 11h54c8 0 13-4 13-9 0-6-5-9-10-9l-53-6-8-11"
          fill="var(--surface-color)" />
        <path d="M186 178l-9-42-8-16c-3-6-9-9-13-5-2 2-2 4 0 8l4 9-8-3c-4-2-8 0-8 4 0 3 3 5 7 8l12 7 5 35"
          fill="var(--surface-color)" />
        <path d="M109 156l-6 13 20 12 13-19m55-18 13 18" fill="none" />
      </g>
    </svg>
  );
}
