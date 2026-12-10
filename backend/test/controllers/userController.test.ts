import request from 'supertest';
import { expect } from 'chai';
import app from '../../src/app';
import User from '../../src/models/User';
import Note from '../../src/models/Note';
import RefreshToken from '../../src/models/RefreshToken';
import RevokedToken from '../../src/models/RevokedToken';

describe('User Profile, Password & Account Deletion Endpoints', () => {
  let authToken: string;
  let userId: string;

  beforeEach(async () => {
    await Promise.all([
      User.deleteMany({}),
      Note.deleteMany({}),
      RefreshToken.deleteMany({}),
      RevokedToken.deleteMany({}),
    ]);

    const registerRes = await request(app)
      .post('/api/auth/register')
      .send({
        name: 'Original Name',
        email: 'original@example.com',
        password: 'OriginalPassword123',
      });
    authToken = registerRes.body.data.token;
    userId = registerRes.body.data.user.id;
  });

  it('updates name and email via PATCH /api/users/me', async () => {
    const res = await request(app)
      .patch('/api/users/me')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ name: 'Updated Name', email: 'updated@example.com' });

    expect(res.status).to.equal(200);
    expect(res.body.success).to.be.true;
    expect(res.body.data.name).to.equal('Updated Name');
    expect(res.body.data.email).to.equal('updated@example.com');
  });

  it('returns 409 when updating email to one already used by another user', async () => {
    await request(app)
      .post('/api/auth/register')
      .send({
        name: 'Other User',
        email: 'taken@example.com',
        password: 'OtherPassword123',
      });

    const res = await request(app)
      .patch('/api/users/me')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ email: 'taken@example.com' });

    expect(res.status).to.equal(409);
    expect(res.body.error).to.equal('Email is already registered');
  });

  it('changes password via PUT /api/users/me/password and revokes prior refresh tokens', async () => {
    const changeRes = await request(app)
      .put('/api/users/me/password')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        currentPassword: 'OriginalPassword123',
        newPassword: 'NewStrongPassword456',
      });

    expect(changeRes.status).to.equal(200);
    expect(changeRes.body.data.passwordChanged).to.be.true;

    const oldLoginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'original@example.com', password: 'OriginalPassword123' });
    expect(oldLoginRes.status).to.equal(401);

    const newLoginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'original@example.com', password: 'NewStrongPassword456' });
    expect(newLoginRes.status).to.equal(200);
  });

  it('deletes account and associated notes via DELETE /api/users/me when password matches', async () => {
    await request(app)
      .post('/api/notes')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ title: 'Note to delete', content: '<p>Cleanup</p>' });

    const badDeleteRes = await request(app)
      .delete('/api/users/me')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ password: 'WrongPassword' });
    expect(badDeleteRes.status).to.equal(401);

    const deleteRes = await request(app)
      .delete('/api/users/me')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ password: 'OriginalPassword123' });

    expect(deleteRes.status).to.equal(200);
    expect(deleteRes.body.data.id).to.equal(userId);
    expect(await User.findById(userId)).to.be.null;
    expect(await Note.countDocuments({ userId })).to.equal(0);
  });
});
