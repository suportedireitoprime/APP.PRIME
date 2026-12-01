import { execSync, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

function resolveAdb() {
  try {
    execSync('adb version', { stdio: 'ignore' });
    return 'adb';
  } catch {
    if (process.platform === 'win32' && process.env.LOCALAPPDATA) {
      const sdkAdb = join(process.env.LOCALAPPDATA, 'Android', 'Sdk', 'platform-tools', 'adb.exe');
      if (existsSync(sdkAdb)) return sdkAdb;
    }
  }
  return null;
}

const port = process.env.VITE_PORT || '8080';
const serverUrl = `http://localhost:${port}`;
const adb = resolveAdb();

if (!adb) {
  console.error('ADB não encontrado no PATH nem em %LOCALAPPDATA%\\Android\\Sdk\\platform-tools\\adb.exe');
  process.exit(1);
}

console.log(`[android:usb] Configurando adb reverse tcp:${port} tcp:${port}...`);
const rev = spawnSync(adb, ['reverse', `tcp:${port}`, `tcp:${port}`], { stdio: 'inherit' });
if (rev.status !== 0) {
  console.error('[android:usb] Falha no adb reverse. Verifique se o celular está conectado e autorizado.');
  process.exit(rev.status ?? 1);
}

console.log(`[android:usb] Sincronizando Capacitor Android com CAPACITOR_SERVER_URL=${serverUrl}...`);
const capCmd = process.platform === 'win32' ? 'npx.cmd' : 'npx';
const sync = spawnSync(capCmd, ['cap', 'sync', 'android'], {
  stdio: 'inherit',
  env: { ...process.env, CAPACITOR_SERVER_URL: serverUrl },
});

process.exit(sync.status ?? 0);
