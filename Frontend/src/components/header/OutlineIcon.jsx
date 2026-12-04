const paths = {
  menu: "M4 6h16M4 12h16M4 18h16",
  close: "m6 6 12 12M18 6 6 18",
  search: "M20 20l-4-4m2-5a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z",
  account: "M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2m12-14a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z",
  package: "m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Zm-8 4.5 8 4.5 8-4.5M12 12v9M8 5.25l8 4.5",
  dashboard: "M4 4h7v10H4zM15 4h5v6h-5zM4 18h7v2H4zM15 14h5v6h-5z",
  logout: "M10 17l5-5-5-5m-6 5h11m-4-8h6a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-6",
  heart: "M20.8 8.5c0 4.2-8.8 9.6-8.8 9.6S3.2 12.7 3.2 8.5a4.5 4.5 0 0 1 8.8-1 4.5 4.5 0 0 1 8.8 1Z",
  cart: "M2.5 4H5l2.1 11.5h11.5L21 7H5.7m3.1 12a1 1 0 1 0 0 .1m8.9-.1a1 1 0 1 0 0 .1",
  chevron: "m6 9 6 6 6-6",
  history: "M3 5v5h5m-5 0a9 9 0 1 1 1 8m8-11v5l3 2",
  bookmark: "M6 4h12v16l-6-4-6 4V4Z",
  arrow: "M4 12h15m-6-6 6 6-6 6",
  external: "M14 4h6v6m0-6-9 9m7-1v7a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h7",
  receipt: "M6 3l2 2 2-2 2 2 2-2 2 2 2-2v18l-2-2-2 2-2-2-2 2-2-2-2 2V3Zm3 6h6m-6 4h6",
  chart: "M4 4v16h16M8 15v-4m5 4V7m5 8v-5",
  panelOpen: "M4 5h16v14H4zM9 5v14m4-9 2 2-2 2",
  panelClose: "M4 5h16v14H4zM9 5v14m6-9-2 2 2 2",
  shoe: "M3 12l4-1 3-5 4 5 4 2c2 .5 3 1.5 3 4H3v-5Zm0 5v2h18v-2m-9-7 2-1m.5 3 2-1",
  shirt: "m8 4-5 3 2 5 3-1v9h8v-9l3 1 2-5-5-3a4 4 0 0 1-8 0Z",
  shorts: "M5 4h14l2 15h-7l-2-7-2 7H3L5 4Zm0 4h14",
  bag: "M5 7h14l1 13H4L5 7Zm4 0V5a3 3 0 0 1 6 0v2m-7 5h8",
  category: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z",
  quality: "m12 3 7 3v5c0 4-3 7-7 9-4-2-7-5-7-9V6l7-3Zm-3 8 2 2 4-4",
  delivery: "M3 6h12v11H3V6Zm12 4h3l3 3v4h-6M7 19a1 1 0 1 0 0-2 1 1 0 0 0 0 2Zm10 0a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z",
  returns: "M3 9h12a5 5 0 0 1 0 10H8M3 9l4-4M3 9l4 4",
  support: "M4 12a8 8 0 0 1 16 0v4a3 3 0 0 1-3 3h-4M4 12h3v5H4v-5Zm13 0h3v5h-3v-5Z",
};

export default function OutlineIcon({ name }) {
  if (name === "paddle") {
    return (
      <svg
        width="44"
        height="44"
        viewBox="0 0 64 64"
        fill="none"
        stroke="currentColor"
        strokeWidth={2.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <g transform="rotate(30 32 32)">
          <rect x="17" y="4" width="30" height="38" rx="10" />
          <path d="M27 42V57Q32 61 37 57V42 M27 48H37 M27 53H37" />
        </g>
      </svg>
    );
  }

  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.55"
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <path d={paths[name]} />
  </svg>;
}
