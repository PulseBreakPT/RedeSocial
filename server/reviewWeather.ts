// Only the explicitly installed reviewWorkspace imports this adapter. No network, geolocation, or real forecast.
import { canonicalWeatherCity, weatherCityName, townIn, type Day, type Sky, type Slot, type Weather } from '../core/weather';
import { REVIEW_WEATHER_SOURCE } from '../core/weatherSource';
import type { Env } from '../core/ctx';
import type { Config } from './config';
import { HOUR, DAY } from '../core/text';

/** Fail closed even if a future operator attempts to reuse the adapter with a production configuration. */
export function isolatedReviewWeather(cfg: Config): NonNullable<Env['weather']> {
  if (!cfg.production || !cfg.adultBetaOnly || !cfg.trustProxy || cfg.bindHost !== '127.0.0.1' || cfg.database || cfg.smtp || cfg.twilio || cfg.google || cfg.apple || cfg.ai || cfg.turn || cfg.allowFirstAdmin || cfg.admin !== 'ensaio.equipa@example.invalid') {
    throw Error('Synthetic forecast requires the isolated review configuration.');
  }
  return async (home, now, on) => {
    const city = ((on && townIn(on.place)) ?? home).trim();
    if (!city || !Number.isFinite(now)) return;
    let name:string;
    try { name=(await canonicalWeatherCity(city))?.name ?? weatherCityName(city); } catch { return; }
    if (name.length<2) return { city:name, lost:true };
    // Fixed demonstration values, never a forecast of the actual place. All times are UTC,
    // and all values depend only on the supplied clock, never a device location or user ID.
    const first=Math.floor(now/HOUR)*HOUR, day=Math.floor(now/DAY)*DAY;
    const skyFor=(n:number):Sky=>['poucas','limpo','nublado','chuviscos'][((n%4)+4)%4] as Sky;
    const slot=(at:number):Slot=>{
      const h=new Date(at).getUTCHours(), night=h<6||h>=20, sky=skyFor(Math.floor(h/3));
      return {at,temp:night?13:18+(h%5),sky,night,rain:sky==='chuviscos'?0.4:0};
    };
    const current=slot(first), slots=Array.from({length:8},(_,i)=>slot(first+i*3*HOUR));
    const days:Day[]=Array.from({length:9},(_,i)=>({at:day+i*DAY+12*HOUR,low:12+i%3,high:20+i%3,sky:skyFor(i),rain:i%4===3?1.2:0,good:i%4!==3}));
    const eventHour=on&&Number.isFinite(on.at)&&on.at>=now&&on.at<=now+9*DAY?slot(Math.floor(on.at/HOUR)*HOUR):undefined;
    const out:Weather={city:name,place:name,at:first,by:REVIEW_WEATHER_SOURCE,temp:current.temp,feels:current.temp-1,sky:current.sky,night:current.night,wind:12,humidity:60,low:Math.min(...slots.map(s=>s.temp)),high:Math.max(...slots.map(s=>s.temp)),slots,days,...(eventHour&&{hour:eventHour})};
    return out;
  };
}
