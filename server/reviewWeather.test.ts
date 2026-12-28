// @vitest-environment node
import { afterEach, expect, it, vi } from 'vitest';
import { forecaster } from '../core/weather';
import { REVIEW_WEATHER_SOURCE } from '../core/weatherSource';
import { createReviewSecrets, reviewConfig } from './reviewWorkspace';
import { isolatedReviewWeather } from './reviewWeather';

const config=()=>reviewConfig('/synthetic/data','/synthetic/web',createReviewSecrets(),0);
const now=Date.UTC(2026,11,28,12,30);
afterEach(()=>vi.restoreAllMocks());
it('synthetic forecast is deterministic, labelled, full-screen ready and has no external data request',async()=>{
 const network=vi.spyOn(globalThis,'fetch').mockRejectedValue(new Error('No external network available'));
 const read=isolatedReviewWeather(config());
 const first=await read('Lisboa',now),second=await read('Lisboa',now);
 expect(first).toEqual(second);expect(first).toMatchObject({city:'Lisboa',by:REVIEW_WEATHER_SOURCE});
 expect(first && !first.lost && first.slots).toHaveLength(8);
 expect(first && !first.lost && first.days).toHaveLength(9);
 const at=now+3*3600000, event=await read('Porto',now,{at,place:'Lisboa'});
 expect(event).toMatchObject({city:'Lisboa',by:REVIEW_WEATHER_SOURCE,hour:{at:Math.floor(at/3600000)*3600000}});
 expect(await read('',now)).toBeUndefined();expect(await read('X',now)).toMatchObject({lost:true});
 expect(JSON.stringify(first)).not.toMatch(/latitude|longitude|https:\/\//i);expect(network).not.toHaveBeenCalled();
});
it('the fixture rejects actual data stores, real administrative contacts and delivery integrations',()=>{
 for(const changed of [{database:'postgresql://test.invalid/db'},{smtp:'smtp://test.invalid'},{admin:'not-review@example.invalid'},{bindHost:'0.0.0.0'},{adultBetaOnly:false},{allowFirstAdmin:true},{trustProxy:false}]) expect(()=>isolatedReviewWeather({...config(),...changed})).toThrow('isolated review configuration');
});
it('production weather provider failure does not fall back to synthetic forecast',async()=>{
 const get=vi.fn().mockRejectedValue(new Error('No provider available'));
 const response=await forecaster({get})('Lisboa',now);
 expect(get).toHaveBeenCalled();expect(response).toBeUndefined();
});
