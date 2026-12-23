import { config } from './config';
import { start } from './app';
const app = await start(config);
console.log(`${config.site} em ${config.url} (porta ${app.port}), dados em ${config.database ? 'Postgres' : `SQLite, ${config.dir}`}`);
const off = (name: string) => { process.on(name, () => { setTimeout(() => process.exit(1), 8000).unref(); void app.stop().then(() => process.exit(0)); }); };
off('SIGTERM'); off('SIGINT');
