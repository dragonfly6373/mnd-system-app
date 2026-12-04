// SYS-033: static checks of the production image config (no Docker in the sandbox; the image itself is verified on the host).
// Paths are relative to the repository root (vitest cwd).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildCsp, originOf, renderConf } from '../scripts/render-nginx-conf.mjs';

const template = readFileSync('nginx/default.conf.template', 'utf8');
const dockerfile = readFileSync('Dockerfile', 'utf8');
const directive = (csp, name) => csp.split('; ').find((d) => d.startsWith(`${name} `));

describe('buildCsp', () => {
  it('allows only self for a same-origin API and no issuer', () => {
    expect(directive(buildCsp({}), 'connect-src')).toBe("connect-src 'self'");
  });

  it('adds the OIDC issuer origin (path dropped) and an absolute API origin', () => {
    const csp = buildCsp({ VITE_OIDC_ISSUER: 'https://idp.example.vn/realms/mnd/', VITE_API_BASE_URL: 'https://api.example.vn/api' });
    expect(directive(csp, 'connect-src')).toBe("connect-src 'self' https://api.example.vn https://idp.example.vn");
  });

  it('does not repeat an origin and ignores a relative API base', () => {
    const csp = buildCsp({ VITE_OIDC_ISSUER: 'https://same.example', VITE_API_BASE_URL: 'https://same.example/api' });
    expect(directive(csp, 'connect-src')).toBe("connect-src 'self' https://same.example");
    expect(directive(buildCsp({ VITE_API_BASE_URL: '/api' }), 'connect-src')).toBe("connect-src 'self'");
  });

  it('never allows inline or eval scripts and forbids framing', () => {
    const csp = buildCsp({ VITE_OIDC_ISSUER: 'https://idp.example.vn' });
    expect(directive(csp, 'script-src')).toBe("script-src 'self'");
    expect(csp).not.toMatch(/unsafe-inline|unsafe-eval|\*/);
    expect(directive(csp, 'frame-ancestors')).toBe("frame-ancestors 'none'");
    expect(directive(csp, 'default-src')).toBe("default-src 'none'");
  });

  it('fails the build on a value that is not an http(s) URL or tries to inject a directive', () => {
    expect(() => buildCsp({ VITE_OIDC_ISSUER: 'https://x.example; script-src *' })).toThrow(/absolute URL/);
    expect(originOf('https://x.example', 'X')).toBe('https://x.example');
    expect(() => buildCsp({ VITE_OIDC_ISSUER: 'idp.example.vn' })).toThrow(/absolute URL/);
    expect(() => buildCsp({ VITE_OIDC_ISSUER: 'javascript:alert(1)' })).toThrow(/http/);
    expect(() => buildCsp({ VITE_API_BASE_URL: 'ftp://files.example' })).toThrow(/http/);
  });
});

describe('nginx site config', () => {
  const conf = renderConf(template, { VITE_OIDC_ISSUER: 'https://idp.example.vn' });
  const block = (start) => {
    const i = conf.indexOf(start);
    return conf.slice(i, conf.indexOf('\n  }', i));
  };

  it('leaves no placeholder and keeps balanced braces', () => {
    expect(conf).not.toContain('@@');
    expect(conf.split('{').length).toBe(conf.split('}').length);
  });

  it('serves /healthz as 200 plain text', () => {
    const b = block('location = /healthz');
    expect(b).toContain('default_type text/plain');
    expect(b).toMatch(/return 200 "ok\\n";/);
  });

  it('falls back to index.html for client routes and never caches it', () => {
    const b = block('location / {');
    expect(b).toContain('try_files $uri /index.html;');
    expect(b).toContain('Cache-Control "no-cache"');
  });

  it('caches hashed assets for a year and 404s a missing one', () => {
    const b = block('location /assets/');
    expect(b).toContain('try_files $uri =404;');
    expect(b).toContain('Cache-Control "public, max-age=31536000, immutable"');
  });

  it.each(['location /assets/', 'location / {'])('repeats every security header in %s', (start) => {
    const b = block(start);
    for (const h of ['Content-Security-Policy', 'X-Content-Type-Options "nosniff"', 'Referrer-Policy', 'X-Frame-Options "DENY"', 'Permissions-Policy']) {
      expect(b).toContain(`add_header ${h}`);
    }
    expect(b).toContain("frame-ancestors 'none'");
  });

  it('hides the server version and has no proxy to a backend', () => {
    expect(conf).toContain('server_tokens off;');
    expect(conf).not.toMatch(/proxy_pass|upstream/);
  });
});

describe('Dockerfile', () => {
  it('uses unprivileged nginx on 8080 and passes only public VITE_* build arguments', () => {
    expect(dockerfile).toContain('nginxinc/nginx-unprivileged');
    expect(dockerfile).toContain('EXPOSE 8080');
    const args = [...dockerfile.matchAll(/^ARG (\w+)/gm)].map((m) => m[1]);
    for (const a of args.filter((n) => !n.endsWith('_IMAGE'))) {
      expect(a).toMatch(/^VITE_/);
      expect(a).not.toMatch(/SECRET|KEY|PASSWORD|TOKEN/);
    }
  });
});
