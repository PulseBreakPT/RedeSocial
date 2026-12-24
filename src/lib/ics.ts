/** Ficheiro de calendário com uma só data, que qualquer agenda abre. */
export function ics(e: { id: string; at: number; until?: number | undefined; name: string; place?: string; about?: string; weekly?: boolean }) {
  const z = (n: number) => new Date(n).toISOString().replace(/[-:]|\.\d{3}/g, ''), x = (k: string) => k.replace(/([\\;,])/g, '\\$1').replace(/\n/g, '\\n');
  return new Blob([['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Largo//PT', 'BEGIN:VEVENT', `UID:${e.id}@largo`, `DTSTAMP:${z(Date.now())}`, `DTSTART:${z(e.at)}`, `DTEND:${z(e.until ?? e.at + 2 * 36e5)}`, ...(e.weekly ? ['RRULE:FREQ=WEEKLY'] : []), `SUMMARY:${x(e.name)}`, `LOCATION:${x(e.place ?? '')}`, `DESCRIPTION:${x(e.about ?? '')}`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n')], { type: 'text/calendar' });
}
