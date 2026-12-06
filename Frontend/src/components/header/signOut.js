export function clearStoreAccount() {
  localStorage.removeItem("token");
  localStorage.removeItem("user");
  window.dispatchEvent(new Event("authUpdated"));
}

export function signOut() {
  clearStoreAccount();
  window.location.href = "/";
}
