import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import type { Weather } from '../../core/weather';
import { REVIEW_WEATHER_SOURCE } from '../../core/weatherSource';
import { WeatherForecast } from './WeatherMore';

const at=Date.UTC(2026,11,28,12);
const forecast:Weather={city:'Lisboa',place:'Lisboa',at,by:REVIEW_WEATHER_SOURCE,temp:21,feels:20,sky:'poucas',night:false,wind:12,humidity:60,low:12,high:22,slots:[{at,temp:21,sky:'poucas',night:false,rain:0}],days:[]};
afterEach(cleanup);
it('marks a synthetic review forecast as not real and never attributes it to a weather provider',()=>{
 render(<WeatherForecast w={forecast}/>);
 expect(screen.getByRole('note').textContent).toContain('Não são uma previsão meteorológica real.');
 expect(screen.getByText('Lisboa')).toBeTruthy();
 expect(screen.getByRole('list',{name:'Próximas horas'})).toBeTruthy();
 expect(screen.queryByRole('link',{name:'MET Norway'})).toBeNull();
 expect(screen.queryByRole('link',{name:'Open-Meteo'})).toBeNull();
});
it('preserves production weather attribution and privacy explanation',()=>{
 render(<WeatherForecast w={{...forecast,by:'MET Norway'}}/>);
 expect(screen.queryByRole('note')).toBeNull();
 expect(screen.getByRole('link',{name:'MET Norway'}).getAttribute('href')).toBe('https://www.met.no/en');
 expect(screen.getByText(/Usamos a terra que escreveste no perfil, nunca o sítio onde estás/)).toBeTruthy();
});
