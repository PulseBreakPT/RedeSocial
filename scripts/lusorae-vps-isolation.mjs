import {spawnSync} from "node:child_process";
import {fileURLToPath} from "node:url";
import {resolve} from "node:path";
import {isIP} from "node:net";

// Read-only drift check for the current single-VPS deployment. Does not prove
// external reachability, firewall rules, UDP exposure, or overall security.
const EXPECTED = {
  User:"lusorae", Group:"lusorae", LoadState:"loaded", ActiveState:"active", SubState:"running", NeedDaemonReload:"no",
  NoNewPrivileges:"yes", PrivateTmp:"yes", ProtectHome:"yes",
  ProtectSystem:"strict", ProtectKernelTunables:"yes", ProtectControlGroups:"yes",
  RestrictSUIDSGID:"yes", LockPersonality:"yes", CapabilityBoundingSet:"",
};
const PUBLIC_TCP=new Set([22,80,443]);
const REQUIRED_PRIVATE_PORTS=[5432,8787];
const ipOf=address=>address.replace(/^\[|\]$/g,"").split("%")[0];
const safeLocal=address=>{const ip=ipOf(address);return ip==="::1"||(isIP(ip)===4&&ip.startsWith("127."));};
export function verifyIsolation(properties,listeners){
  const found=new Map(), failures=[];
  for(const line of properties.trim().split("\n")){
    const i=line.indexOf("=");
    if(i<1||found.has(line.slice(0,i))) { failures.push("Saída systemd inválida");continue; }
    found.set(line.slice(0,i),line.slice(i+1));
  }
  for(const [key,value] of Object.entries(EXPECTED)){
    if(found.get(key)!==value)failures.push("Desvio de serviço: "+key);
  }
  const privatePorts=new Set(),publicPorts=new Set();
  for(const line of listeners.trim().split("\n")){
    const fields=line.trim().split(/\s+/);
    const match=fields[3]?.match(/^(.*):(\d+)$/);
    if(fields[0]!=="LISTEN"||fields.length!==5||!match) {
      failures.push("Formato de lista TCP inválido");continue;
    }
    const port=Number(match[2]);
    if(port<1||port>65535){failures.push("Porta TCP inválida");continue;}
    if(match[1]!=="*"&&!isIP(ipOf(match[1]))){failures.push("Endereço TCP não reconhecido");continue;}
    if(safeLocal(match[1]))privatePorts.add(port);
    else if(!PUBLIC_TCP.has(port))failures.push("Porta TCP fora da lista pública: "+port);
    else publicPorts.add(port);
  }
  for(const port of PUBLIC_TCP)if(!publicPorts.has(port))failures.push("Porta TCP pública esperada ausente: "+port);
  for(const port of REQUIRED_PRIVATE_PORTS)if(!privatePorts.has(port))failures.push("Serviço TCP local ausente: "+port);
  return failures;
}
function read(cmd,args){
  const r=spawnSync(cmd,args,{encoding:"utf8",timeout:5000,maxBuffer:128*1024,env:{PATH:"/usr/sbin:/usr/bin:/sbin:/bin",LC_ALL:"C"}});
  if(r.error||r.status!==0)throw Error("Não foi possível verificar "+cmd);
  return r.stdout;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  try{
    const properties=read("/usr/bin/systemctl",["--all","show","lusorae.service",...Object.keys(EXPECTED).flatMap(x=>["-p",x])]);
    const listeners=read("/usr/bin/ss",["-H","-ltn"]);
    const failures=verifyIsolation(properties,listeners);
    if(failures.length){console.error(failures.join("\n"));process.exitCode=2;}
    else console.log("OK: configuração do serviço e listeners TCP locais conforme baseline. Firewall e acesso externo requerem testes independentes.");
  }catch(e){console.error(e.message);process.exitCode=3;}
}
