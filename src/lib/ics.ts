/** Ficheiro de calendário com uma só data, que qualquer agenda abre. */
export function ics(e: { id: string; at: number; until?: number | undefined; name: string; place?: string; about?: string; weekly?: boolean; yearly?: boolean }) {
  const z = (n: number) => new Date(n).toISOString().replace(/[-:]|\.\d{3}/g, ''), x = (k: string) => k.replace(/([\\;,])/g, '\\$1').replace(/\n/g, '\\n');
  return new Blob([['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Lusorae//PT', 'BEGIN:VEVENT', `UID:${e.id}@largo`, `DTSTAMP:${z(Date.now())}`, `DTSTART:${z(e.at)}`, `DTEND:${z(e.until ?? e.at + 2 * 36e5)}`, ...(e.weekly || e.yearly ? [`RRULE:FREQ=${e.weekly ? 'WEEKLY' : 'YEARLY'}`] : []), `SUMMARY:${x(e.name)}`, `LOCATION:${x(e.place ?? '')}`, `DESCRIPTION:${x(e.about ?? '')}`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n')], { type: 'text/calendar' });
}

export interface Found { name: string; about: string; place: string; at: number; until?: number }
/** Lê os encontros de um ficheiro de calendário. O que não se percebe fica de fora. */
export function readIcs(text: string): Found[] {
  const lines = text.replace(/\r?\n[ \t]/g, '').split(/\r?\n/), out: Found[] = []; let e: Record<string, string> | undefined;
  const plain = (v = '') => v.replace(/\\n/gi, '\n').replace(/\\([,;\\])/g, '$1').trim(), when = (v = '') => { const m = /^(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)(\d\d)?(Z)?)?$/.exec(v.trim()); if (!m) return 0; const [y, mo, d, h, mi] = [m[1], m[2], m[3], m[4] ?? '9', m[5] ?? '0'].map(Number) as [number, number, number, number, number]; return m[7] ? Date.UTC(y, mo - 1, d, h, mi) : new Date(y, mo - 1, d, h, mi).getTime(); };
  for (const l of lines) {
    if (l === 'BEGIN:VEVENT') { e = {}; continue; }
    if (l === 'END:VEVENT') { const at = when(e?.DTSTART), until = when(e?.DTEND), name = plain(e?.SUMMARY).slice(0, 80); if (at && name.length > 2) out.push({ name, about: plain(e?.DESCRIPTION).slice(0, 1500), place: plain(e?.LOCATION).slice(0, 120), at, ...(until > at && { until }) }); e = undefined; continue; }
    const cut = l.indexOf(':'); if (e && cut > 0) { const key = l.slice(0, cut).split(';')[0]!.toUpperCase(); e[key] ??= l.slice(cut + 1); }
  }
  return out.sort((a, b) => a.at - b.at);
}
