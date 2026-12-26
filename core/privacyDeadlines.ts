// Conservative internal alert target, not a legal adjudication. Calendar dates follow mainland Portugal.
const dateParts = new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Lisbon',year:'numeric',month:'numeric',day:'numeric'});
export function privacyResponseTarget(at:number):number {
  const p=Object.fromEntries(dateParts.formatToParts(new Date(at)).map(x=>[x.type,x.value]));
  const y=Number(p.year),m=Number(p.month),d=Number(p.day);
  const last=new Date(Date.UTC(y,m+1,0)).getUTCDate();
  // Alert at 00:00 UTC on the last permissible calendar date, before its end in Lisbon.
  // A 30-day earlier target remains useful; extensions and holidays require human evaluation.
  return Math.min(at+30*86400000,Date.UTC(y,m,Math.min(d,last)));
}
