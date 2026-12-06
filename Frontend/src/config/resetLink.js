let initialToken = null;

export function captureResetLink() {
  const { pathname, hash } = window.location;
  if (!/^\/reset-password\/?$/i.test(pathname) || !hash) return;
  const token = new URLSearchParams(hash.slice(1)).get("token");
  if (token && /^[A-Za-z0-9_-]{43}$/.test(token)) initialToken = token;
  // Scrub the inbound fragment before the router or layout observes the URL.
  window.history.replaceState(window.history.state, "", pathname);
}

export const readResetToken = () => initialToken;

export function clearResetToken() {
  initialToken = null;
}
