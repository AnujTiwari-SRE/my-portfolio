#!/usr/bin/env python3
"""Repair 7 (user, 2026-12-03 20:54 IST) — /etc holds config files,
/var holds logs (and more): the Files sidebar already lists /root, /etc
and /var, but they were empty. Now they are a small realistic Linux
tree, and the terminal can cd into them and cat the files.

- /etc: hostname, hosts, resolv.conf, fstab, os-release, passwd, group,
  timezone, locale.conf, sudoers + ssh/ (sshd_config, ssh_config),
  nginx/ (nginx.conf, mime.types), systemd/ (ciago-os.service,
  system.conf).
- /var: log/ (syslog, auth.log, kern.log, boot.log, dpkg.log,
  guestbook.log, changelog.log, nginx/access.log + error.log),
  lib/ (ciago-os.json), cache/ (apt-archives.txt), tmp/ (empty).
- /root: .bashrc, .profile, notes.txt, todo.md.
- /: root, etc, var, home — so `cd ..` from a system dir lands
  somewhere real instead of being clamped back to /home/anuj.
- fileTypeLabel learns .conf/.service and the extensionless config
  names; fileContent returns realistic content for every new file.
- terminal `cat` gains an absolute-path branch (any /etc, /var, /root
  file), and `cd` accepts any VFS key.
"""
import io

def patch(path, old, new):
    s = io.open(path, encoding='utf-8').read()
    assert old in s, 'NOT FOUND in %s :: %s' % (path, old[:80])
    assert s.count(old) == 1, 'NOT UNIQUE in %s :: %s (x%d)' % (path, old[:80], s.count(old))
    io.open(path, 'w', encoding='utf-8').write(s.replace(old, new, 1))
    print('patched %s :: %s' % (path, old[:70].replace('\n', ' ')))

JS = 'js/app.js'

# --- VFS: the system tree ---------------------------------------------------
patch(JS,
      " '/home/anuj/skills': ['languages.txt','tools.txt']\n};",
      " '/home/anuj/skills': ['languages.txt','tools.txt'],\n"
      " '/': ['root','etc','var','home'],\n"
      " '/root': ['.bashrc','.profile','notes.txt','todo.md'],\n"
      " '/etc': ['hostname','hosts','resolv.conf','fstab','os-release','passwd','group','timezone','locale.conf','sudoers','ssh','nginx','systemd'],\n"
      " '/etc/ssh': ['sshd_config','ssh_config'],\n"
      " '/etc/nginx': ['nginx.conf','mime.types'],\n"
      " '/etc/systemd': ['ciago-os.service','system.conf'],\n"
      " '/var': ['log','lib','cache','tmp'],\n"
      " '/var/log': ['syslog','auth.log','kern.log','boot.log','dpkg.log','nginx','guestbook.log','changelog.log'],\n"
      " '/var/log/nginx': ['access.log','error.log'],\n"
      " '/var/lib': ['ciago-os.json'],\n"
      " '/var/cache': ['apt-archives.txt'],\n"
      " '/var/tmp': []\n};")

# --- fileContent: realistic content for the system files --------------------
patch(JS,
      "  if(name.endsWith('.md')){ const pr=D.projects.find(x=>x.slug+'.md'===name); if(pr) return '# '+pr.name+'\\n\\n'+pr.tagline+'\\n\\n'+pr.description+'\\n\\nStack: '+pr.stack.join(', ')+'\\nVisibility: '+pr.visibility+(pr.githubUrl?'\\nGitHub: '+pr.githubUrl:'')+(pr.liveUrl?'\\nLive: '+pr.liveUrl:''); }\n"
      "  return '(empty file)';",
      "  if(name.endsWith('.md')){ const pr=D.projects.find(x=>x.slug+'.md'===name); if(pr) return '# '+pr.name+'\\n\\n'+pr.tagline+'\\n\\n'+pr.description+'\\n\\nStack: '+pr.stack.join(', ')+'\\nVisibility: '+pr.visibility+(pr.githubUrl?'\\nGitHub: '+pr.githubUrl:'')+(pr.liveUrl?'\\nLive: '+pr.liveUrl:''); }\n"
      "  if(path==='/etc'&&name==='hostname') return 'ciago-os\\n';\n"
      "  if(path==='/etc'&&name==='hosts') return '127.0.0.1 localhost\\n127.0.1.1 ciago-os\\n::1 localhost ip6-localhost ip6-loopback\\n';\n"
      "  if(path==='/etc'&&name==='resolv.conf') return 'nameserver 1.1.1.1\\nsearch ciago.local\\n';\n"
      "  if(path==='/etc'&&name==='fstab') return '# /etc/fstab — static filesystem info\\nUUID=ciago-root / ext4 defaults 0 1\\nUUID=ciago-boot /boot ext4 defaults 0 2\\n';\n"
      "  if(path==='/etc'&&name==='os-release') return 'NAME=\"Ciago OS\"\\nVERSION=\"1.0 (Aero)\"\\nID=ciago-os\\nPRETTY_NAME=\"Ciago OS 1.0 — Aero\"\\nHOME_URL=\"https://ciagotech.com\"\\n';\n"
      "  if(path==='/etc'&&name==='passwd') return 'root:x:0:0:root:/root:/bin/bash\\nanuj:x:1000:1000:Anuj Kumar Tiwari:/home/anuj:/bin/bash\\n';\n"
      "  if(path==='/etc'&&name==='group') return 'root:x:0:\\nsudo:x:27:anuj\\nanuj:x:1000:\\n';\n"
      "  if(path==='/etc'&&name==='timezone') return 'Asia/Kolkata\\n';\n"
      "  if(path==='/etc'&&name==='locale.conf') return 'LANG=en_IN.UTF-8\\n';\n"
      "  if(path==='/etc'&&name==='sudoers') return '# /etc/sudoers — anuj may run any command as root\\nanuj ALL=(ALL:ALL) ALL\\n';\n"
      "  if(path==='/etc/ssh'&&name==='sshd_config') return '# OpenSSH server — Ciago OS edge node\\nPort 22\\nPermitRootLogin no\\nPasswordAuthentication yes\\nPubkeyAuthentication yes\\n';\n"
      "  if(path==='/etc/ssh'&&name==='ssh_config') return 'Host *\\n  ServerAliveInterval 60\\n  StrictHostKeyChecking accept-new\\n';\n"
      "  if(path==='/etc/nginx'&&name==='nginx.conf') return 'user www-data;\\nworker_processes auto;\\n\\nevents { worker_connections 1024; }\\n\\nhttp {\\n  include mime.types;\\n  server {\\n    listen 80;\\n    server_name ciago-os.anuj-7af.workers.dev;\\n    location / { proxy_pass http://127.0.0.1:8787; }\\n  }\\n}\\n';\n"
      "  if(path==='/etc/nginx'&&name==='mime.types') return 'types {\\n  text/html html htm;\\n  text/css css;\\n  application/javascript js;\\n  image/png png;\\n  image/jpeg jpg jpeg;\\n}\\n';\n"
      "  if(path==='/etc/systemd'&&name==='ciago-os.service') return '[Unit]\\nDescription=Ciago OS Edge Desktop\\nAfter=network.target\\n\\n[Service]\\nExecStart=/usr/local/bin/ciago-os\\nRestart=always\\n\\n[Install]\\nWantedBy=multi-user.target\\n';\n"
      "  if(path==='/etc/systemd'&&name==='system.conf') return '# /etc/systemd/system.conf\\nDefaultTimeoutStopSec=10s\\n';\n"
      "  if(path==='/var/log'&&name==='syslog') return 'Dec 3 20:41:12 ciago-os systemd[1]: Started Ciago OS Edge Desktop.\\nDec 3 20:41:12 ciago-os ciago-os[412]: edge up — TLS 1.3, KV ciago-os-assets\\nDec 3 20:41:13 ciago-os ciago-os[412]: guestbook: entries loaded\\n';\n"
      "  if(path==='/var/log'&&name==='auth.log') return 'Dec 3 20:41:02 ciago-os sshd[388]: Accepted publickey for anuj from 127.0.0.1\\nDec 3 20:41:02 ciago-os sudo: anuj : TTY=pts/0 ; PWD=/home/anuj ; COMMAND=/usr/bin/systemctl status ciago-os\\n';\n"
      "  if(path==='/var/log'&&name==='kern.log') return '[    0.000000] Linux version 6.8.0-ciago (gcc 13.2.0)\\n[    0.000000] Command line: BOOT_IMAGE=/vmlinuz-6.8.0-ciago root=UUID=ciago-root ro quiet\\n[    0.412208] ciago-os: edge desktop initialised\\n';\n"
      "  if(path==='/var/log'&&name==='boot.log') return 'Starting Ciago OS Edge Desktop...\\n[ OK ] Reached target Multi-User System.\\n[ OK ] Started Ciago OS Edge Desktop.\\n';\n"
      "  if(path==='/var/log'&&name==='dpkg.log') return '2026-12-03 20:40:11 install ciago-os:amd64 1.0-aero\\n2026-12-03 20:40:11 status installed ciago-os:amd64 1.0-aero\\n';\n"
      "  if(path==='/var/log'&&name==='guestbook.log') return 'Live guestbook — open it to see real entries, or run: cat /var/log/guestbook.log';\n"
      "  if(path==='/var/log'&&name==='changelog.log') return 'Ciago OS edge changelog — see the full list in the Terminal: changelog\\n';\n"
      "  if(path==='/var/log/nginx'&&name==='access.log') return '127.0.0.1 - - [03/Dec/2026:20:41:12 +0530] \"GET / HTTP/1.1\" 200 48211\\n127.0.0.1 - - [03/Dec/2026:20:41:12 +0530] \"GET /js/app.js HTTP/1.1\" 200 262204\\n';\n"
      "  if(path==='/var/log/nginx'&&name==='error.log') return '2026/12/03 20:41:12 [notice] 412#412: using the \"epoll\" event method\\n';\n"
      "  if(path==='/var/lib'&&name==='ciago-os.json') return '{\\n  \"version\": \"1.0-aero\",\\n  \"edge\": \"ciago-os.anuj-7af.workers.dev\",\\n  \"kvNamespace\": \"ciago-os-assets\"\\n}\\n';\n"
      "  if(path==='/var/cache'&&name==='apt-archives.txt') return 'ciago-os_1.0-aero_amd64.deb — 4.2 MB\\nlinux-image-6.8.0-ciago_amd64.deb — 11.8 MB\\n';\n"
      "  if(path==='/root'&&name==='.bashrc') return '# ~/.bashrc — root\\nPS1=\\'root@ciago-os:\\\\w\\\\$ \\'\\nalias ll=\\'ls -la\\'\\n';\n"
      "  if(path==='/root'&&name==='.profile') return '# ~/.profile — root\\nif [ -n \"$BASH_VERSION\" ]; then\\n  . ~/.bashrc\\nfi\\n';\n"
      "  if(path==='/root'&&name==='notes.txt') return 'Ciago OS edge node — root notes\\n- KV writes are the scarce resource (1,000/day free tier).\\n- Presence heartbeat: REMOVED — it cost a write every 30s per tab.\\n- Health + GitHub stats cache: 30 min.\\n';\n"
      "  if(path==='/root'&&name==='todo.md') return '# root todo\\n\\n- [ ] Approve Phase 4\\n- [ ] Mobile + tablet layouts (Phase 5)\\n- [ ] 100 merged open-source PRs\\n';\n"
      "  return '(empty file)';")

# --- fileTypeLabel: config / service / extensionless config names -----------
patch(JS,
      "function fileTypeLabel(name){\n  if(name==='projects') return 'Folder';",
      "function fileTypeLabel(name){\n  if(name==='projects') return 'Folder';\n"
      "  const CONF_NAMES={hostname:'Configuration File',hosts:'Configuration File','resolv.conf':'Configuration File',fstab:'Configuration File',passwd:'Configuration File',group:'Configuration File',timezone:'Configuration File','locale.conf':'Configuration File',sudoers:'Configuration File','os-release':'OS Release Info','mime.types':'MIME Types File'};\n"
      "  if(CONF_NAMES[name]) return CONF_NAMES[name];")
patch(JS,
      "return {cpp:'C++ Source File',h:'C++ Header',c:'C Source File',py:'Python Source File',js:'JavaScript Source File',json:'JSON Document',md:'Markdown Document',txt:'Text Document',log:'Log File',pdf:'PDF Document',html:'HTML Document',css:'CSS Stylesheet',sh:'Shell Script'}[ext]||'Document';",
      "return {cpp:'C++ Source File',h:'C++ Header',c:'C Source File',py:'Python Source File',js:'JavaScript Source File',json:'JSON Document',md:'Markdown Document',txt:'Text Document',log:'Log File',pdf:'PDF Document',html:'HTML Document',css:'CSS Stylesheet',sh:'Shell Script',conf:'Configuration File',service:'Systemd Service File'}[ext]||'Document';")

# --- terminal: cd accepts any VFS path; `cd ..` lands on a real parent ------
patch(JS,
      "      else if(dest.indexOf('/home/anuj/Desktop/')===0 && DESK.dirs[dest]){ cwd=dest; }\n"
      "      else if(arg==='..'){ cwd=cwd.split('/').slice(0,-1).join('/')||'/home/anuj'; if(!cwd.startsWith('/home/anuj')) cwd='/home/anuj'; }",
      "      else if(dest.indexOf('/home/anuj/Desktop/')===0 && DESK.dirs[dest]){ cwd=dest; }\n"
      "      else if(Object.prototype.hasOwnProperty.call(VFS, dest)){ cwd=dest; }\n"
      "      else if(arg==='..'){ if(cwd==='/home/anuj'){ cwd='/home/anuj'; } else { const par=cwd.split('/').slice(0,-1).join('/')||'/'; cwd=(par==='/'||Object.prototype.hasOwnProperty.call(VFS,par)||par.indexOf('/home/anuj')===0)?par:'/home/anuj'; } }")

# --- terminal: cat reads absolute system paths ------------------------------
patch(JS,
      "      if(f.startsWith('/home/anuj/')&&f.slice(11).includes('/')){ const parts=f.slice(11).split('/'); const nm=parts.pop(); const dir='/home/anuj/'+parts.join('/'); if(fileList(dir).includes(nm)){ print(out, esc(fileContent(nm,dir))+'\\n'); break; } }",
      "      if(f.startsWith('/home/anuj/')&&f.slice(11).includes('/')){ const parts=f.slice(11).split('/'); const nm=parts.pop(); const dir='/home/anuj/'+parts.join('/'); if(fileList(dir).includes(nm)){ print(out, esc(fileContent(nm,dir))+'\\n'); break; } }\n"
      "      if(f.startsWith('/')&&f.slice(1).includes('/')){ const parts=f.slice(1).split('/'); const nm=parts.pop(); const dir='/'+parts.join('/'); if(fileList(dir).includes(nm)){ print(out, esc(fileContent(nm,dir))+'\\n'); break; } }")

print('repair 7 vfs done')
