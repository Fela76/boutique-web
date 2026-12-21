/**
 * En-têtes de protection de toutes les pages. Le navigateur ne parle qu'au web : ceux de l'API
 * ne le protègent pas.
 */
export function securityHeaders(dev: boolean): { key: string; value: string }[] {
  // Next écrit des scripts dans la page ; `wasm-unsafe-eval` sert au lecteur de codes-barres.
  const script = ["'self'", "'unsafe-inline'", "'wasm-unsafe-eval'"];
  if (dev) script.push("'unsafe-eval'");
  const policy = [
    "default-src 'self'",
    `script-src ${script.join(" ")}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data:",
    "connect-src 'self' data: blob:",
    "media-src 'self' blob:",
    "worker-src 'self' blob:",
    "frame-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
  return [
    { key: "Content-Security-Policy", value: policy },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=()" },
  ];
}
