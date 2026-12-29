import {expect,it,vi} from 'vitest';
import {recoveryDeliveryMetrics} from './recoveryDeliveryMetrics';
it('agrega contadores fixos por minuto sem dados de destinatário e sem emitir linhas vazias',()=>{
 const write=vi.fn(),m=recoveryDeliveryMetrics(write,0);
 m.record('email','accepted');m.record('email','accepted');m.record('email','timeout');m.record('sms','rejected');
 m.record('fixture@example.invalid' as never,'accepted');m.record('email','123456' as never);
 m.flush(59_999);expect(write).not.toHaveBeenCalled();m.flush(60_000);expect(write).toHaveBeenCalledOnce();
 const line=write.mock.calls[0]![0];expect(line).toMatch(/^recovery-delivery /);expect(line).not.toMatch(/fixture|123456/);
 expect(JSON.parse(line.slice('recovery-delivery '.length))).toEqual({email:{accepted:2,rejected:0,unconfirmed:0,auth:0,timeout:1,connection:0,configuration:0,other:0},sms:{accepted:0,rejected:1,unconfirmed:0,auth:0,timeout:0,connection:0,configuration:0,other:0}});
 m.flush(120_000);expect(write).toHaveBeenCalledOnce();m.record('email','auth');m.flush(180_000);
 expect(JSON.parse(write.mock.calls[1]![0].slice('recovery-delivery '.length)).email).toMatchObject({accepted:0,timeout:0,auth:1});
});
it('um erro de escrita de métricas não interrompe o relógio e os contadores podem ser publicados no próximo intervalo',()=>{
 const write=vi.fn().mockImplementationOnce(()=>{throw new Error('indisponível')});const m=recoveryDeliveryMetrics(write,0);
 m.record('email','other');expect(()=>m.flush(60_000)).not.toThrow();m.flush(120_000);expect(write).toHaveBeenCalledTimes(2);
 expect(JSON.parse(write.mock.calls[1]![0].slice('recovery-delivery '.length)).email.other).toBe(1);
});
