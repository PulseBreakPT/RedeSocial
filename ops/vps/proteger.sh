#!/usr/bin/env bash
# Proteção do servidor do Lusorae (Ubuntu 24.04). Sem argumentos só lê e mostra; não muda nada.
#   ver            mostra o estado (predefinição)
#   aplicar        atualizações de segurança automáticas, bloqueio de tentativas de SSH, núcleo e SSH mais fechados
#   so-chave       desliga a entrada por palavra-passe; recusa se ainda ninguém entrou com chave
#   desfazer       retira tudo o que este ficheiro criou
# Não mexe na aplicação, no Nginx, na base de dados, na firewall nem nas portas.
set -euo pipefail
APT=/etc/apt/apt.conf.d/52lusorae
JAIL=/etc/fail2ban/jail.d/lusorae.local
SYS=/etc/sysctl.d/60-lusorae.conf
SSH=/etc/ssh/sshd_config.d/10-lusorae.conf
KEY=/etc/ssh/sshd_config.d/11-lusorae-chave.conf
say() { printf '\n== %s\n' "$*"; }
ssh_reload() { # Uma configuração inválida nunca chega a entrar em vigor.
  if ! sshd -t; then rm -f "$1"; echo "Configuração de SSH recusada; ficheiro retirado." >&2; exit 1; fi
  systemctl reload ssh
}
key_used() { journalctl -u ssh --since '-14 days' --no-pager -q 2>/dev/null | grep -q 'Accepted publickey for root '; }

ver() {
  say 'Disco'; df -h / | tail -1
  du -xh --max-depth=3 /opt /var 2>/dev/null | sort -h | tail -12 || true
  say 'Versões guardadas'
  for d in /opt/lusorae/releases /var/www/lusorae-demo-releases; do [[ -d $d ]] && printf '%s: %s\n' "$d" "$(find "$d" -mindepth 1 -maxdepth 1 | wc -l)"; done || true
  say 'Entrada por SSH'; sshd -T 2>/dev/null | grep -E '^(permitrootlogin|passwordauthentication|kbdinteractiveauthentication|maxauthtries|x11forwarding) ' || true
  printf 'Chaves de root: %s\n' "$(grep -cE '^(ssh-|ecdsa-|sk-)' /root/.ssh/authorized_keys 2>/dev/null || true)"
  if key_used; then echo 'Entrou-se com chave nos últimos 14 dias: sim'; else echo 'Entrou-se com chave nos últimos 14 dias: não'; fi
  printf 'Tentativas falhadas nas últimas 24 horas: %s\n' "$(journalctl -u ssh --since '-1 day' --no-pager -q 2>/dev/null | grep -c 'Failed password' || true)"
  say 'Portas abertas ao exterior'; ss -Hltn 2>/dev/null | awk '{print $4}' | grep -vE '^(127\.|\[::1\])' | sort -u || true
  say 'Atualizações'; apt list --upgradable 2>/dev/null | grep -c -- '-security' | sed 's/$/ de segurança por instalar/' || true
  [[ -f /var/run/reboot-required ]] && echo 'Falta reiniciar para acabar uma atualização.' || true
  say 'Proteções deste ficheiro'; for f in "$APT" "$JAIL" "$SYS" "$SSH" "$KEY"; do [[ -f $f ]] && echo "ligada    $f" || echo "desligada $f"; done
}

aplicar() {
  export DEBIAN_FRONTEND=noninteractive
  apt-get update -q; apt-get install -yq --no-install-recommends unattended-upgrades fail2ban python3-systemd nftables
  # Só correções de segurança (a origem predefinida do Ubuntu). O reinício continua a ser decidido por uma pessoa.
  cat >"$APT" <<'CONF'
APT::Periodic::Update-Package-Lists "1";
APT::Periodic::Unattended-Upgrade "1";
APT::Periodic::AutocleanInterval "7";
Unattended-Upgrade::Automatic-Reboot "false";
CONF
  cat >"$JAIL" <<'CONF'
[sshd]
enabled = true
maxretry = 5
findtime = 10m
bantime = 1h
bantime.increment = true
bantime.maxtime = 1w
CONF
  cat >"$SYS" <<'CONF'
net.ipv4.tcp_syncookies = 1
net.ipv4.conf.all.rp_filter = 2
net.ipv4.conf.all.accept_redirects = 0
net.ipv4.conf.default.accept_redirects = 0
net.ipv4.conf.all.send_redirects = 0
net.ipv4.conf.all.accept_source_route = 0
net.ipv6.conf.all.accept_redirects = 0
net.ipv6.conf.default.accept_redirects = 0
kernel.kptr_restrict = 2
kernel.dmesg_restrict = 1
kernel.yama.ptrace_scope = 1
fs.protected_hardlinks = 1
fs.protected_symlinks = 1
fs.protected_fifos = 2
fs.protected_regular = 2
CONF
  cat >"$SSH" <<'CONF'
MaxAuthTries 4
LoginGraceTime 30
PermitEmptyPasswords no
X11Forwarding no
CONF
  if ! fail2ban-client -t; then rm -f "$JAIL"; echo 'Configuração do fail2ban recusada; ficheiro retirado.' >&2; exit 1; fi
  systemctl enable -q fail2ban unattended-upgrades; systemctl restart fail2ban
  sysctl -q -e -p "$SYS"; ssh_reload "$SSH"
  say 'Feito. Antes de fechares esta janela, confirma noutra que ainda consegues entrar.'
}

so_chave() {
  [[ -s /root/.ssh/authorized_keys ]] || { echo 'Não há chave instalada: ficavas trancado fora. Nada mudou.' >&2; exit 1; }
  key_used || { echo 'Ainda ninguém entrou com chave nos últimos 14 dias. Entra uma vez com ela e repete. Nada mudou.' >&2; exit 1; }
  printf 'PasswordAuthentication no\nKbdInteractiveAuthentication no\nPermitRootLogin prohibit-password\n' >"$KEY"
  ssh_reload "$KEY"
  sshd -T | grep -q '^passwordauthentication no$' || { rm -f "$KEY"; systemctl reload ssh; echo 'Outra configuração tem prioridade; alteração retirada.' >&2; exit 1; }
  say 'Só se entra com chave. Não feches esta janela sem testar noutra.'
}

desfazer() {
  rm -f "$APT" "$JAIL" "$SYS" "$SSH" "$KEY"; sshd -t; systemctl reload ssh
  systemctl is-active -q fail2ban && systemctl restart fail2ban || true
  say 'Ficheiros retirados. Os valores do núcleo voltam ao normal no próximo arranque.'
}

[[ $EUID -eq 0 ]] || { echo 'Corre com sudo.' >&2; exit 1; }
case "${1:-ver}" in ver) ver;; aplicar) aplicar;; so-chave) so_chave;; desfazer) desfazer;; *) sed -n '2,8p' "$0" >&2; exit 2;; esac
