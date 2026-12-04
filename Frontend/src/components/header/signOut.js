export function signOut() {
  localStorage.removeItem("token");
  localStorage.removeItem("user");
  window.dispatchEvent(new Event("authUpdated"));
  window.location.href = "/";
}
