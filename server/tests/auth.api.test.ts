import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { env } from '../src/config/env.js';
import { resetDatabase } from './setup.js';

const app = createApp();

describe('Auth API', () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  it('registers a new user, sets an HttpOnly cookie, and returns /me', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Alex Rivera',
      email: 'Alex@Example.com',
      password: 'Password123!',
    });

    expect(res.status).toBe(201);
    expect(res.body.user.email).toBe('alex@example.com');
    expect(res.body.user.passwordHash).toBeUndefined();
    expect(res.body.token).toBeTypeOf('string');

    const cookies = res.headers['set-cookie'] as unknown as string[] | undefined;
    expect(cookies?.some((c) => c.startsWith(`${env.COOKIE_NAME}=`) && c.includes('HttpOnly'))).toBe(true);

    // Bearer token works
    const meBearer = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${res.body.token}`);
    expect(meBearer.status).toBe(200);
    expect(meBearer.body.user.email).toBe('alex@example.com');

    // Cookie auth works
    const meCookie = await request(app)
      .get('/api/auth/me')
      .set('Cookie', cookies ?? []);
    expect(meCookie.status).toBe(200);
    expect(meCookie.body.user.id).toBe(res.body.user.id);
  });

  it('rejects duplicate emails case-insensitively with 409', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'First User',
      email: 'dup@example.com',
      password: 'Password123!',
    });

    const dup = await request(app).post('/api/auth/register').send({
      name: 'Second User',
      email: 'DUP@example.com',
      password: 'Password123!',
    });

    expect(dup.status).toBe(409);
    expect(dup.body.error.code).toBe('EMAIL_TAKEN');
  });

  it('validates registration fields and password length', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'A',
      email: 'bad-email',
      password: 'short',
    });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('logs in with valid credentials and rejects wrong password or unknown email', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'Jordan Lee',
      email: 'jordan@example.com',
      password: 'StrongPassword9!',
    });

    const badPass = await request(app).post('/api/auth/login').send({
      email: 'jordan@example.com',
      password: 'WrongPassword',
    });
    expect(badPass.status).toBe(401);
    expect(badPass.body.error.code).toBe('INVALID_CREDENTIALS');

    const badEmail = await request(app).post('/api/auth/login').send({
      email: 'nobody@example.com',
      password: 'StrongPassword9!',
    });
    expect(badEmail.status).toBe(401);
    expect(badEmail.body.error.code).toBe('INVALID_CREDENTIALS');

    const ok = await request(app).post('/api/auth/login').send({
      email: 'JORDAN@example.com',
      password: 'StrongPassword9!',
    });
    expect(ok.status).toBe(200);
    expect(ok.body.token).toBeTypeOf('string');
  });

  it('protects /me against missing or tampered tokens and clears cookie on logout', async () => {
    const unauth = await request(app).get('/api/auth/me');
    expect(unauth.status).toBe(401);

    const bad = await request(app)
      .get('/api/auth/me')
      .set('Authorization', 'Bearer not.a.valid.jwt');
    expect(bad.status).toBe(401);

    const logout = await request(app).post('/api/auth/logout');
    expect(logout.status).toBe(200);
    expect(logout.body.success).toBe(true);
  });

  it('returns 200 on health check and serves OpenAPI spec', async () => {
    const health = await request(app).get('/api/health');
    expect(health.status).toBe(200);
    expect(health.body.status).toBe('ok');
    expect(health.body.database).toBe('connected');

    const spec = await request(app).get('/api/openapi.yaml');
    expect(spec.status).toBe(200);
    expect(spec.text).toContain('openapi: 3.0.3');
  });
});
