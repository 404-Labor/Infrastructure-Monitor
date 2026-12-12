import { createHash } from 'node:crypto';
import { afterEach, describe, expect, it } from 'vitest';
import { createDefaultConfig, type ServerConfig } from '../config.js';
import { buildServer } from '../index.js';

describe('admin api routes', () => {
  const apps: Array<ReturnType<typeof buildServer>> = [];

  afterEach(async () => {
    await Promise.all(apps.map((app) => app.close()));
    apps.length = 0;
  });

  it('laesst /health ohne Admin-Authentifizierung offen', async () => {
    const app = buildServer({ config: testConfig(), logger: false });
    apps.push(app);

    const response = await app.inject({ method: 'GET', url: '/health' });

    expect(response.statusCode).toBe(200);
  });

  it('weist Admin-API-Zugriff ohne Basic Auth ab', async () => {
    const app = buildServer({ config: testConfig(), logger: false });
    apps.push(app);

    const response = await app.inject({ method: 'GET', url: '/api/projects' });

    expect(response.statusCode).toBe(401);
    expect(response.headers['www-authenticate']).toContain('WatchDog Admin');
  });

  it('weist Admin-API-Zugriff mit falschem Passwort ab', async () => {
    const app = buildServer({ config: testConfig(), logger: false });
    apps.push(app);

    const response = await app.inject({
      method: 'GET',
      url: '/api/projects',
      headers: adminHeaders('wrong-password')
    });

    expect(response.statusCode).toBe(401);
  });

  it('verweigert Admin-API-Zugriff, wenn kein Admin-Passwort konfiguriert ist', async () => {
    const config = testConfig();
    config.admin.passwordHash = '';
    const app = buildServer({ config, logger: false });
    apps.push(app);

    const response = await app.inject({
      method: 'GET',
      url: '/api/projects',
      headers: adminHeaders()
    });

    expect(response.statusCode).toBe(503);
    expect(response.json()).toEqual({ error: 'admin_auth_not_configured' });
  });

  it('liefert Projekt-Tokens nur mit gueltiger Admin-Authentifizierung aus', async () => {
    const app = buildServer({ config: testConfig(), logger: false });
    apps.push(app);

    const response = await app.inject({
      method: 'GET',
      url: '/api/projects',
      headers: adminHeaders()
    });

    expect(response.statusCode).toBe(200);
    expect(response.json().projects[0]).toMatchObject({
      id: 'project-1',
      token: 'test-token'
    });
  });
});

function testConfig(overrides: Partial<ServerConfig> = {}): ServerConfig {
  return {
    ...createDefaultConfig(),
    ...overrides,
    database: {
      type: 'sqlite',
      path: ':memory:'
    },
    admin: {
      username: 'admin',
      passwordHash: hashPassword('admin-pass')
    },
    projects: [
      {
        id: 'project-1',
        token: 'test-token',
        name: 'Test'
      }
    ]
  };
}

function adminHeaders(password = 'admin-pass') {
  return {
    authorization: `Basic ${Buffer.from(`admin:${password}`).toString('base64')}`
  };
}

function hashPassword(password: string): string {
  return createHash('sha256').update(password).digest('hex');
}
