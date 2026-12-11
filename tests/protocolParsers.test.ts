import { describe, expect, it } from 'vitest';
import {
  buildShareUri,
  parseServerUri,
  parseSsUri,
  parseTrojanUri,
  parseVmessUri,
} from '../electron/core/vlessParser';
import { buildXrayLocalProxyConfig } from '../electron/core/xrayConfigBuilder';
import type { ServerSecretRecord } from '../electron/types';

const baseSettings = { socksPort: 2080, httpPort: 2081, bypassLan: true };

describe('VMess URI parsing', () => {
  it('parses a standard v2rayN vmess:// link', () => {
    const payload = {
      v: '2',
      ps: 'Test VMess 🇩🇪',
      add: 'example.com',
      port: '443',
      id: '11111111-2222-3333-4444-555555555555',
      aid: '0',
      scy: 'auto',
      net: 'ws',
      type: 'none',
      host: 'cdn.example.com',
      path: '/ws',
      tls: 'tls',
      sni: 'example.com',
    };
    const uri = `vmess://${Buffer.from(JSON.stringify(payload)).toString('base64')}`;
    const rec = parseVmessUri(uri);
    expect(rec).not.toBeNull();
    expect(rec!.protocol).toBe('vmess');
    expect(rec!.uuid).toBe('11111111-2222-3333-4444-555555555555');
    expect(rec!.alterId).toBe(0);
    expect(rec!.network).toBe('ws');
    expect(rec!.security).toBe('tls');
    expect(rec!.hostHeader).toBe('cdn.example.com');
    expect(rec!.path).toBe('/ws');
    expect(rec!.remark).toBe('Test VMess 🇩🇪');
    expect(rec!.countryCode).toBe('DE');
    expect(rec!.id).toHaveLength(16);
  });

  it('round-trips through buildShareUri', () => {
    const payload = {
      v: '2',
      ps: 'Round Trip',
      add: '1.2.3.4',
      port: '8080',
      id: 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee',
      aid: '2',
      net: 'tcp',
      tls: '',
    };
    const uri = `vmess://${Buffer.from(JSON.stringify(payload)).toString('base64')}`;
    const rec = parseVmessUri(uri)!;
    const rebuilt = buildShareUri(rec);
    const again = parseVmessUri(rebuilt)!;
    expect(again.uuid).toBe(rec.uuid);
    expect(again.address).toBe('1.2.3.4');
    expect(again.port).toBe(8080);
    expect(again.alterId).toBe(2);
  });

  it('rejects malformed vmess payloads', () => {
    expect(parseVmessUri('vmess://not-base64!!!')).toBeNull();
    expect(parseVmessUri('vmess://')).toBeNull();
    const bad = `vmess://${Buffer.from('{"add":"","id":""}').toString('base64')}`;
    expect(parseVmessUri(bad)).toBeNull();
  });
});

describe('Trojan URI parsing', () => {
  it('parses trojan:// with query params', () => {
    const rec = parseTrojanUri(
      'trojan://p%40ssw0rd@tr.example.com:443?type=ws&security=tls&sni=tr.example.com&path=/t#My%20Trojan%20🇹🇷',
    );
    expect(rec).not.toBeNull();
    expect(rec!.protocol).toBe('trojan');
    expect(rec!.password).toBe('p@ssw0rd');
    expect(rec!.address).toBe('tr.example.com');
    expect(rec!.port).toBe(443);
    expect(rec!.network).toBe('ws');
    expect(rec!.security).toBe('tls');
    expect(rec!.sni).toBe('tr.example.com');
    expect(rec!.path).toBe('/t');
    expect(rec!.remark).toBe('My Trojan 🇹🇷');
  });

  it('round-trips through buildShareUri', () => {
    const rec = parseTrojanUri('trojan://secret@host.example:8443?security=tls&sni=x.com#Tag')!;
    const again = parseTrojanUri(buildShareUri(rec))!;
    expect(again.password).toBe('secret');
    expect(again.port).toBe(8443);
    expect(again.sni).toBe('x.com');
  });

  it('rejects invalid trojan URIs', () => {
    expect(parseTrojanUri('trojan://@host:443')).toBeNull();
    expect(parseTrojanUri('trojan://pw@')).toBeNull();
  });
});

describe('Shadowsocks URI parsing', () => {
  it('parses SIP002 format ss://base64(method:password)@host:port#tag', () => {
    const userinfo = Buffer.from('aes-256-gcm:pass:word').toString('base64');
    const rec = parseSsUri(`ss://${userinfo}@nl.example.com:8388#Dutch%20SS`);
    expect(rec).not.toBeNull();
    expect(rec!.protocol).toBe('ss');
    expect(rec!.method).toBe('aes-256-gcm');
    expect(rec!.password).toBe('pass:word');
    expect(rec!.address).toBe('nl.example.com');
    expect(rec!.port).toBe(8388);
    expect(rec!.remark).toBe('Dutch SS');
    expect(rec!.network).toBe('tcp');
  });

  it('parses legacy format ss://base64(method:password@host:port)#tag', () => {
    const legacy = Buffer.from('chacha20-ietf-poly1305:pw@10.0.0.5:12345').toString('base64');
    const rec = parseSsUri(`ss://${legacy}#Legacy`);
    expect(rec).not.toBeNull();
    expect(rec!.method).toBe('chacha20-ietf-poly1305');
    expect(rec!.password).toBe('pw');
    expect(rec!.address).toBe('10.0.0.5');
    expect(rec!.port).toBe(12345);
  });

  it('round-trips through buildShareUri (SIP002)', () => {
    const userinfo = Buffer.from('aes-128-gcm:secret').toString('base64');
    const rec = parseSsUri(`ss://${userinfo}@jp.example.com:443#JP`)!;
    const again = parseSsUri(buildShareUri(rec))!;
    expect(again.method).toBe('aes-128-gcm');
    expect(again.password).toBe('secret');
    expect(again.port).toBe(443);
    expect(again.remark).toBe('JP');
  });

  it('rejects invalid ss URIs', () => {
    expect(parseSsUri('ss://@@host:1')).toBeNull();
    expect(parseSsUri('ss://zzz')).toBeNull();
  });
});

describe('parseServerUri dispatcher', () => {
  it('routes each scheme to the right parser', () => {
    const vless = parseServerUri(
      'vless://aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee@1.1.1.1:443?security=reality&pbk=pk#V',
    );
    expect(vless!.protocol).toBe('vless');
    const ss = parseServerUri(
      `ss://${Buffer.from('aes-256-gcm:pw').toString('base64')}@h.example:8388#S`,
    );
    expect(ss!.protocol).toBe('ss');
    expect(parseServerUri('http://example.com')).toBeNull();
  });

  it('parses mixed multi-protocol subscription payloads', async () => {
    const { parseVlessPayload } = await import('../electron/core/vlessParser');
    const lines = [
      'vless://aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee@1.1.1.1:443?security=reality&pbk=pk#V',
      `ss://${Buffer.from('aes-256-gcm:pw').toString('base64')}@h.example:8388#S`,
      'trojan://pw@t.example.com:443?security=tls#T',
    ].join('\n');
    const { servers } = parseVlessPayload(lines);
    expect(servers.map((s) => s.protocol).sort()).toEqual(['ss', 'trojan', 'vless']);
  });
});

describe('multi-protocol xray config building', () => {
  const make = (over: Partial<ServerSecretRecord>): ServerSecretRecord => ({
    id: 'abcd1234abcd1234',
    protocol: 'vless',
    remark: 'Test',
    address: 'example.com',
    port: 443,
    uuid: 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee',
    encryption: 'none',
    network: 'tcp',
    security: 'none',
    countryCode: 'DE',
    countryNameFa: 'آلمان',
    countryNameEn: 'Germany',
    rawHash: 'ffff0000ffff0000',
    ...over,
  });

  it('builds vmess outbound', () => {
    const cfg = buildXrayLocalProxyConfig({
      server: make({ protocol: 'vmess', alterId: 0, encryption: 'auto', security: 'tls', sni: 'sni.test' }),
      settings: baseSettings,
      apiPort: 10085,
    });
    const out = (cfg.outbounds as Array<Record<string, unknown>>)[0];
    expect(out.protocol).toBe('vmess');
    const vnext = (out.settings as any).vnext[0];
    expect(vnext.users[0].id).toBe('aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee');
    expect(vnext.users[0].alterId).toBe(0);
    expect(vnext.users[0].security).toBe('auto');
  });

  it('builds trojan outbound', () => {
    const cfg = buildXrayLocalProxyConfig({
      server: make({ protocol: 'trojan', password: 'pw123', security: 'tls', sni: 'tro.test' }),
      settings: baseSettings,
      apiPort: 10085,
    });
    const out = (cfg.outbounds as Array<Record<string, unknown>>)[0];
    expect(out.protocol).toBe('trojan');
    const srv = (out.settings as any).servers[0];
    expect(srv.password).toBe('pw123');
    expect((out.streamSettings as any).tlsSettings.serverName).toBe('tro.test');
  });

  it('builds shadowsocks outbound', () => {
    const cfg = buildXrayLocalProxyConfig({
      server: make({ protocol: 'ss', method: 'chacha20-ietf-poly1305', password: 'sspw' }),
      settings: baseSettings,
      apiPort: 10085,
    });
    const out = (cfg.outbounds as Array<Record<string, unknown>>)[0];
    expect(out.protocol).toBe('shadowsocks');
    const srv = (out.settings as any).servers[0];
    expect(srv.method).toBe('chacha20-ietf-poly1305');
    expect(srv.password).toBe('sspw');
  });

  it('still builds vless outbound by default', () => {
    const cfg = buildXrayLocalProxyConfig({
      server: make({}),
      settings: baseSettings,
      apiPort: 10085,
    });
    const out = (cfg.outbounds as Array<Record<string, unknown>>)[0];
    expect(out.protocol).toBe('vless');
  });
});
