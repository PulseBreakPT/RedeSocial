// A proxy CONNECT and informational responses can precede the origin headers.
// Never accept a CONNECT acknowledgement as an origin response.
export function parseOriginHeaders(raw) {
  const blocks = raw.replace(/\r\n/g, '\n').split(/\n\n+/);
  let response;
  for (const block of blocks) {
    const [statusLine, ...lines] = block.split('\n');
    const match = /^HTTP\/[\d.]+\s+(\d{3})(?:\s+(.*))?$/i.exec(statusLine.trim());
    if (!match || /connection established/i.test(match[2] ?? '') || Number(match[1]) < 200) continue;
    const headers = new Map();
    for (const line of lines) {
      const colon = line.indexOf(':');
      if (colon < 1) continue;
      const key = line.slice(0, colon).trim().toLowerCase();
      const values = headers.get(key) ?? [];
      values.push(line.slice(colon + 1).trim());
      headers.set(key, values);
    }
    response = { status: Number(match[1]), headers };
  }
  if (!response) throw new Error('origin-response-missing');
  return response;
}
