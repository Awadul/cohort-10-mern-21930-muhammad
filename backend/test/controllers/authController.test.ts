import request from 'supertest';
import { expect } from 'chai';
import app from '../../src/app';
import User from '../../src/models/User';
import RefreshToken from '../../src/models/RefreshToken';
import RevokedToken from '../../src/models/RevokedToken';

describe('Auth & User Controller Endpoints', () => {
  beforeEach(async () => {
    await Promise.all([
      User.deleteMany({}),
      RefreshToken.deleteMany({}),
      RevokedToken.deleteMany({}),
    ]);
  });

  describe('POST /api/auth/register', () => {
    it('returns 201 with token and user details on valid registration', async () => {
      const response = await request(app)
        .post('/api/auth/register')
        .send({
          name: 'Jane Doe',
          email: 'jane@example.com',
          password: 'StrongPassword123',
        });

      expect(response.status).to.equal(201);
      expect(response.body.success).to.be.true;
      expect(response.body.data).to.have.property('token');
      expect(response.body.data.user.email).to.equal('jane@example.com');
      expect(response.body.data.user).to.not.have.property('passwordHash');
    });

    it('returns 400 when name is missing', async () => {
      const response = await request(app)
        .post('/api/auth/register')
        .send({
          email: 'noname@example.com',
          password: 'StrongPassword123',
        });

      expect(response.status).to.equal(400);
      expect(response.body.success).to.be.false;
      expect(response.body.error).to.equal('Name is required');
    });

    it('returns 409 when registering with an existing email', async () => {
      await request(app)
        .post('/api/auth/register')
        .send({
          name: 'Existing User',
          email: 'existing@example.com',
          password: 'StrongPassword123',
        });

      const response = await request(app)
        .post('/api/auth/register')
        .send({
          name: 'Duplicate Attempt',
          email: 'existing@example.com',
          password: 'AnotherPassword123',
        });

      expect(response.status).to.equal(409);
      expect(response.body.success).to.be.false;
      expect(response.body.error).to.equal('Email is already registered');
    });
  });

  describe('POST /api/auth/login', () => {
    beforeEach(async () => {
      await request(app)
        .post('/api/auth/register')
        .send({
          name: 'Login User',
          email: 'loginuser@example.com',
          password: 'CorrectPassword123',
        });
    });

    it('returns 200 with token upon successful credentials', async () => {
      const response = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'loginuser@example.com',
          password: 'CorrectPassword123',
        });

      expect(response.status).to.equal(200);
      expect(response.body.success).to.be.true;
      expect(response.body.data).to.have.property('token');
      expect(response.body.data.user.email).to.equal('loginuser@example.com');
    });

    it('returns 401 when password does not match', async () => {
      const response = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'loginuser@example.com',
          password: 'IncorrectPassword999',
        });

      expect(response.status).to.equal(401);
      expect(response.body.success).to.be.false;
      expect(response.body.error).to.equal('Invalid email or password');
    });
  });

  describe('GET /api/users/me', () => {
    let authToken: string;

    beforeEach(async () => {
      const registerResponse = await request(app)
        .post('/api/auth/register')
        .send({
          name: 'Current Profile User',
          email: 'profile@example.com',
          password: 'ProfilePassword123',
        });
      authToken = registerResponse.body.data.token;
    });

    it('returns 200 with user profile when authenticated', async () => {
      const response = await request(app)
        .get('/api/users/me')
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).to.equal(200);
      expect(response.body.success).to.be.true;
      expect(response.body.data.email).to.equal('profile@example.com');
      expect(response.body.data.name).to.equal('Current Profile User');
    });

    it('returns 401 when no token is provided', async () => {
      const response = await request(app).get('/api/users/me');

      expect(response.status).to.equal(401);
      expect(response.body.success).to.be.false;
      expect(response.body.error).to.equal('No token provided');
    });
  });

  describe('POST /api/auth/refresh & POST /api/auth/logout', () => {
    it('rotates refresh cookie on /api/auth/refresh and blocks replayed refresh cookies', async () => {
      const agent = request.agent(app);
      const registerRes = await agent.post('/api/auth/register').send({
        name: 'Session User',
        email: 'session@example.com',
        password: 'SessionPassword123',
      });

      expect(registerRes.status).to.equal(201);
      const initialCookies = registerRes.headers['set-cookie'] as unknown as string[];
      expect(initialCookies).to.be.an('array');
      expect(initialCookies.some((c) => c.startsWith('pinnate_refresh_token='))).to.be.true;

      const refreshRes = await agent.post('/api/auth/refresh');
      expect(refreshRes.status).to.equal(200);
      expect(refreshRes.body.success).to.be.true;
      expect(refreshRes.body.data).to.have.property('token');

      const replayRes = await request(app)
        .post('/api/auth/refresh')
        .set('Cookie', initialCookies);
      expect(replayRes.status).to.equal(401);
      expect(replayRes.body.success).to.be.false;
    });

    it('revokes access token and clears refresh cookie on /api/auth/logout', async () => {
      const agent = request.agent(app);
      const registerRes = await agent.post('/api/auth/register').send({
        name: 'Logout Flow User',
        email: 'logoutflow@example.com',
        password: 'SessionPassword123',
      });

      const accessToken = registerRes.body.data.token as string;
      const logoutRes = await agent
        .post('/api/auth/logout')
        .set('Authorization', `Bearer ${accessToken}`);

      expect(logoutRes.status).to.equal(200);
      expect(logoutRes.body.success).to.be.true;
      expect(logoutRes.body.data.loggedOut).to.be.true;

      const meRes = await request(app)
        .get('/api/users/me')
        .set('Authorization', `Bearer ${accessToken}`);
      expect(meRes.status).to.equal(401);
      expect(meRes.body.error).to.equal('Token has been revoked');

      const refreshAfterLogout = await agent.post('/api/auth/refresh');
      expect(refreshAfterLogout.status).to.equal(401);
    });
  });
});
