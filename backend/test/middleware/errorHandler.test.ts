import { expect } from 'chai';
import { Request, Response } from 'express';
import { errorHandler } from '../../src/middleware/errorHandler';
import AppError from '../../src/utils/appError';

function createMockRes() {
  const resState: { statusCode: number; body: unknown } = { statusCode: 200, body: null };
  const res = {
    status(code: number) {
      resState.statusCode = code;
      return this;
    },
    json(payload: unknown) {
      resState.body = payload;
      return this;
    },
  } as unknown as Response;
  return { res, resState };
}

describe('errorHandler middleware', () => {
  const req = { method: 'POST', originalUrl: '/api/notes' } as Request;

  it('returns 400 for Mongoose ValidationError', () => {
    const { res, resState } = createMockRes();
    errorHandler(
      {
        name: 'ValidationError',
        errors: { title: { message: 'Title too long' } },
      },
      req,
      res,
      () => {}
    );

    expect(resState.statusCode).to.equal(400);
    expect(resState.body).to.deep.equal({ success: false, error: 'Title too long' });
  });

  it('returns 400 for Mongoose CastError on ObjectId', () => {
    const { res, resState } = createMockRes();
    errorHandler({ name: 'CastError', kind: 'ObjectId' }, req, res, () => {});

    expect(resState.statusCode).to.equal(400);
    expect(resState.body).to.deep.equal({ success: false, error: 'Invalid ID format' });
  });

  it('returns 409 for Mongo duplicate key error 11000', () => {
    const { res, resState } = createMockRes();
    errorHandler({ code: 11000, keyPattern: { email: 1 } }, req, res, () => {});

    expect(resState.statusCode).to.equal(409);
    expect(resState.body).to.deep.equal({ success: false, error: 'email already exists' });
  });

  it('returns AppError status and message', () => {
    const { res, resState } = createMockRes();
    errorHandler(new AppError('Forbidden action', 403), req, res, () => {});

    expect(resState.statusCode).to.equal(403);
    expect(resState.body).to.deep.equal({ success: false, error: 'Forbidden action' });
  });

  it('returns generic 500 message for unhandled server errors', () => {
    const { res, resState } = createMockRes();
    errorHandler(new Error('Sensitive DB crash'), req, res, () => {});

    expect(resState.statusCode).to.equal(500);
    expect(resState.body).to.deep.equal({ success: false, error: 'Internal server error' });
  });
});
