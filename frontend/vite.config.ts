import { execFile, spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const backendDir = path.resolve(currentDir, '..', 'backend');

function isPortOpen(port: number, host = '127.0.0.1'): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = net.createConnection({ port, host });
    const done = (open: boolean) => {
      socket.destroy();
      resolve(open);
    };
    socket.setTimeout(400);
    socket.once('connect', () => done(true));
    socket.once('timeout', () => done(false));
    socket.once('error', () => done(false));
  });
}

function killProcessTree(child: ChildProcess | null): void {
  if (!child || child.pid === undefined || child.killed) {
    return;
  }
  if (process.platform === 'win32') {
    execFile('taskkill', ['/pid', String(child.pid), '/T', '/F'], () => { });
  } else {
    child.kill('SIGTERM');
  }
}

function autoStartBackendPlugin(): Plugin {
  let backendProc: ChildProcess | null = null;

  return {
    name: 'auto-start-backend',
    apply: 'serve',
    async configureServer(server) {
      if (process.env.VITEST || process.env.DISABLE_BACKEND_AUTOSTART === 'true') {
        return;
      }

      if (!fs.existsSync(path.join(backendDir, 'package.json'))) {
        return;
      }

      const alreadyRunning = await isPortOpen(4000);
      if (alreadyRunning) {
        return;
      }

      server.config.logger.info('[backend] Starting backend API on http://localhost:4000...');

      const command = process.platform === 'win32' ? 'cmd.exe' : 'npm';
      const args = process.platform === 'win32' ? ['/c', 'npm run dev'] : ['run', 'dev'];

      backendProc = spawn(command, args, {
        cwd: backendDir,
        stdio: 'inherit',
        env: process.env,
      });

      backendProc.on('exit', (code) => {
        if (code !== null && code !== 0) {
          server.config.logger.warn(`[backend] Exited with code ${code}`);
        }
        backendProc = null;
      });

      // Wait briefly for backend to bind port 4000 before first browser requests
      for (let i = 0; i < 20; i += 1) {
        if (await isPortOpen(4000)) {
          break;
        }
        await new Promise((r) => setTimeout(r, 250));
      }

      const cleanup = () => {
        killProcessTree(backendProc);
        backendProc = null;
      };

      server.httpServer?.once('close', cleanup);
      process.once('SIGINT', cleanup);
      process.once('SIGTERM', cleanup);
      process.once('exit', cleanup);
    },
  };
}

export default defineConfig({
  plugins: [react(), autoStartBackendPlugin()],
  server: {
    port: 5174,
    strictPort: true,
    proxy: {
      '/api': {
        target: 'http://localhost:4000',
        changeOrigin: true,
      },
      '/health': {
        target: 'http://localhost:4000',
        changeOrigin: true,
      },
    },
  },
});
