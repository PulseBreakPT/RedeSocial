import { config, DatabaseBackendError } from './config';
import { start } from './app';
const app=await start(config).catch((e:unknown)=>{console.error(e instanceof DatabaseBackendError?e.message:config.production?'Não foi possível iniciar o Lusorae. Verifica a configuração privada do servidor.':e instanceof Error?e.message:'Falha ao iniciar o Lusorae.');process.exit(1);});
console.log(config.production?'Serviço Lusorae iniciado em modo de produção.':`${config.site} em ${config.url} (porta ${app.port}), armazenamento ${config.database?'PostgreSQL':'SQLite'}`);
let stopping=false;
const shutdown=()=>{
  if(stopping)return;
  stopping=true;
  const deadline=setTimeout(()=>{console.error('Encerramento excedeu o prazo.');process.exit(1);},8000);
  void app.stop().then(()=>{clearTimeout(deadline);process.exit(0);},()=>{clearTimeout(deadline);console.error('Falha ao encerrar o Lusorae.');process.exit(1);});
};
process.on('SIGTERM',shutdown);process.on('SIGINT',shutdown);
