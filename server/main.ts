import { config } from './config';
import { start } from './app';
const app=await start(config).catch((e:unknown)=>{console.error(config.production?'Não foi possível iniciar o Lusorae. Verifica a configuração privada do servidor.':e instanceof Error?e.message:'Falha ao iniciar o Lusorae.');process.exit(1);});
console.log(config.production?'Serviço Lusorae iniciado em modo de produção.':`${config.site} em ${config.url} (porta ${app.port}), armazenamento ${config.database?'PostgreSQL':'SQLite'}`);
const off = (name: string) => { process.on(name, () => { setTimeout(() => process.exit(1), 8000).unref(); void app.stop().then(() => process.exit(0)); }); };
off('SIGTERM'); off('SIGINT');
