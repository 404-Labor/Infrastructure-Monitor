import { createHash } from 'node:crypto';
import { afterEach, describe, expect, it } from 'vitest';
import { createDefaultConfig, type ServerConfig } from '../config.js';
import { buildServer } from '../index.js';

describe('api routes', () => {
  const apps: Array<ReturnType<typeof buildServer>> = [];

  afterEach(async () => {
    await Promise.all(apps.map((app) => app.close()));
    apps.length = 0;
  });

  it('laesst den API-Status ohne Admin-Login zu', async () => {
    const app = buildServer({ config: testConfig(), logger: false });
    apps.push(app);

    const response = await app.inject({ method: 'GET', url: '/api/status' });

    expect(response.statusCode).toBe(200);
  });

  it('blockt Projekt-Tokens ohne Admin-Login', async () => {
    const app = buildServer({ config: testConfig(), logger: false });
    apps.push(app);

    const response = await app.inject({ method: 'GET', url: '/api/projects' });

    expect(response.statusCode).toBe(401);
    expect(response.body).not.toContain('test-token');
  });

  it('blockt Projekt-Tokens mit falschem Admin-Login', async () => {
    const app = buildServer({ config: testConfig(), logger: false });
    apps.push(app);

    const response = await app.inject({
      method: 'GET',
      url: '/api/projects',
      headers: authHeaders('admin', 'wrong')
    });

    expect(response.statusCode).toBe(401);
    expect(response.body).not.toContain('test-token');
  });

  it('liefert Projekt-Tokens mit gueltigem Admin-Login', async () => {
    const app = buildServer({ config: testConfig(), logger: false });
    apps.push(app);

    const response = await app.inject({
      method: 'GET',
      url: '/api/projects',
      headers: authHeaders('admin', 'secret')
    });

    expect(response.statusCode).toBe(200);
    expect(response.json().projects[0].token).toBe('test-token');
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
      passwordHash: hashPassword('secret')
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

function authHeaders(username: string, password: string) {
  return {
    authorization: `Basic ${Buffer.from(`${username}:${password}`).toString('base64')}`
  };
}

function hashPassword(password: string): string {
  return createHash('sha256').update(password).digest('hex');
}
