export const ACCESS_TOKEN_COOKIE = "tb_access";
export const REFRESH_TOKEN_COOKIE = "tb_refresh";

// The refresh cookie is scoped to /api/auth so the long-lived secret is never
// sent to ordinary API/page requests — only to the endpoints that need it.
export const REFRESH_COOKIE_PATH = "/api/auth";
