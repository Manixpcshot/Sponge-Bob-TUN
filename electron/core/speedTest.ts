import http from 'node:http';
import tls from 'node:tls';

/**
 * Measures download throughput through the local HTTP proxy (the active Xray
 * tunnel) using a manual CONNECT tunnel to Cloudflare's speed endpoint.
 * No external dependencies — mirrors the Rust `speed_test` command.
 */
export function runSpeedTest(
  httpPort: number,
  timeoutMs = 25000,
): Promise<{ ok: true; mbps: number } | { ok: false; error: string }> {
  return new Promise((resolve) => {
    let settled = false;
    const startedAt = Date.now();
    const done = (r: { ok: true; mbps: number } | { ok: false; error: string }): void => {
      if (!settled) {
        settled = true;
        resolve(r);
      }
    };

    const connectReq = http.request({
      host: '127.0.0.1',
      port: httpPort,
      method: 'CONNECT',
      path: 'speed.cloudflare.com:443',
      headers: { Host: 'speed.cloudflare.com:443' },
      timeout: timeoutMs,
    });

    connectReq.on('connect', (res, socket) => {
      if (res.statusCode !== 200) {
        socket.destroy();
        done({ ok: false, error: 'PROXY_CONNECT_FAILED' });
        return;
      }
      const tlsSocket = tls.connect({ socket, servername: 'speed.cloudflare.com' }, () => {
        tlsSocket.write(
          'GET /__down?bytes=25000000 HTTP/1.1\r\nHost: speed.cloudflare.com\r\nConnection: close\r\n\r\n',
        );
      });
      tlsSocket.setTimeout(timeoutMs);

      let rawBytes = 0;
      let headerLen = -1;
      let prevRaw = 0;
      let headerAcc = '';
      tlsSocket.on('data', (chunk: Buffer) => {
        if (headerLen < 0) {
          headerAcc += chunk.toString('latin1');
          const idx = headerAcc.indexOf('\r\n\r\n');
          if (idx >= 0) {
            headerLen = prevRaw + idx + 4;
          } else {
            prevRaw += chunk.length;
          }
        }
        rawBytes += chunk.length;
      });
      const finish = () => {
        const elapsedSec = Math.max((Date.now() - startedAt) / 1000, 0.001);
        const bodyBytes = Math.max(rawBytes - Math.max(headerLen, 0), 0);
        if (bodyBytes <= 0) {
          done({ ok: false, error: 'SPEEDTEST_NO_DATA' });
          return;
        }
        const mbps = (bodyBytes * 8) / elapsedSec / 1_000_000;
        done({ ok: true, mbps: Math.round(mbps * 100) / 100 });
      };
      tlsSocket.on('end', finish);
      tlsSocket.on('close', finish);
      tlsSocket.on('timeout', () => {
        tlsSocket.destroy();
        finish();
      });
      tlsSocket.on('error', () => done({ ok: false, error: 'SPEEDTEST_NETWORK_ERROR' }));
    });

    connectReq.on('timeout', () => {
      connectReq.destroy();
      done({ ok: false, error: 'SPEEDTEST_TIMEOUT' });
    });
    connectReq.on('error', () => done({ ok: false, error: 'SPEEDTEST_NETWORK_ERROR' }));
    connectReq.end();
  });
}
