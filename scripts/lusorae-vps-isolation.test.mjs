import test from "node:test";
import assert from "node:assert/strict";
import {verifyIsolation} from "./lusorae-vps-isolation.mjs";
const properties="CapabilityBoundingSet=\nUser=lusorae\nGroup=lusorae\nPrivateTmp=yes\nProtectKernelTunables=yes\nProtectControlGroups=yes\nProtectHome=yes\nProtectSystem=strict\nNoNewPrivileges=yes\nLockPersonality=yes\nRestrictSUIDSGID=yes\nActiveState=active\nLoadState=loaded\nSubState=running\nNeedDaemonReload=no\n";
const listeners=["127.0.0.53%lo:53","127.0.0.54:53","127.0.0.1:8787","0.0.0.0:22","0.0.0.0:80","127.0.0.1:5432","0.0.0.0:443","127.0.0.1:8080","[::1]:5432","[::]:22","[::]:80","[::]:443"].map(a=>"LISTEN 0 511 "+a+" 0.0.0.0:*").join("\n");
test("baseline observed service isolation and local sockets",()=>assert.deepEqual(verifyIsolation(properties,listeners),[]));
test("missing and relaxed protections fail",()=>{
  assert.ok(verifyIsolation(properties.replace("ProtectHome=yes\n",""),listeners).includes("Desvio de serviço: ProtectHome"));
  assert.ok(verifyIsolation(properties.replace("CapabilityBoundingSet=","CapabilityBoundingSet=cap_sys_admin"),listeners).includes("Desvio de serviço: CapabilityBoundingSet"));
  assert.ok(verifyIsolation(properties.replace("User=lusorae","User=root"),listeners).includes("Desvio de serviço: User"));
  assert.ok(verifyIsolation(properties.replace("NeedDaemonReload=no","NeedDaemonReload=yes"),listeners).includes("Desvio de serviço: NeedDaemonReload"));
});
test("private app and database cannot listen on non-loopback",()=>{
  for(const endpoint of ["0.0.0.0:5432","[::]:8787","192.0.2.1:8080","*:6379"]){
    assert.ok(verifyIsolation(properties,listeners+"\nLISTEN 0 100 "+endpoint+" 0.0.0.0:*").some(s=>s.includes("fora da lista pública")));
  }
});
test("unavailable/malformed outputs do not pass",()=>{
  for(const l of ["","LISTEN 0 511 corrupt 0.0.0.0:*",listeners.replace("127.0.0.1:8787","127.0.0.1:8788")])assert.notEqual(verifyIsolation(properties,l).length,0);
  assert.notEqual(verifyIsolation("",listeners).length,0);
});

test("missing public port and malformed addresses fail closed",()=>{
  assert.ok(verifyIsolation(properties,listeners.split("\n").filter(l=>!l.includes(":443 ")).join("\n")).includes("Porta TCP pública esperada ausente: 443"));
  assert.ok(verifyIsolation(properties,listeners+"\nLISTEN 0 100 127.999.0.1:1234 0.0.0.0:*").includes("Endereço TCP não reconhecido"));
});
