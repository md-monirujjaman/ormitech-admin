/** "Chrome on macOS" from a user-agent string, for a table. It is a label, not a security signal: the string is whatever the client sent. */
export function describeBrowser(userAgent: string | null): string {
  if (!userAgent) return 'Unknown';
  const browser = /Edg\//.test(userAgent) ? 'Edge' : /OPR\/|Opera/.test(userAgent) ? 'Opera' : /Firefox\//.test(userAgent) ? 'Firefox' : /Chrome\//.test(userAgent) ? 'Chrome' : /Safari\//.test(userAgent) ? 'Safari' : /curl|python|node|axios|okhttp|Go-http/i.test(userAgent) ? 'A script' : 'Another browser';
  const system = /Windows/.test(userAgent) ? 'Windows' : /iPhone|iPad|iOS/.test(userAgent) ? 'iOS' : /Android/.test(userAgent) ? 'Android' : /Mac OS X|Macintosh/.test(userAgent) ? 'macOS' : /Linux/.test(userAgent) ? 'Linux' : null;
  return system ? `${browser} on ${system}` : browser;
}
