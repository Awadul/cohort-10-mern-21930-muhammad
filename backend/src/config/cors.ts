const LOCAL_CLIENT_URLS = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:4173',
  'http://127.0.0.1:4173',
];

export function getAllowedOrigins(): string[] {
  const configured = (process.env.CLIENT_URL || '')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);

  if (process.env.NODE_ENV === 'production') {
    return configured.length > 0 ? configured : LOCAL_CLIENT_URLS;
  }

  return Array.from(new Set([...configured, ...LOCAL_CLIENT_URLS]));
}
