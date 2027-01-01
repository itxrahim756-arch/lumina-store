import supertest from 'supertest';

export const adminToken = 'test-admin-token';
export const customerToken = 'test-customer-token';
export const otherToken = 'test-other-token';

const testUsers = {
  [adminToken]: {
    id: 'test-admin-id',
    email: 'admin@lumina.test',
    email_confirmed_at: '2027-01-01T00:00:00.000Z',
    app_metadata: { role: 'admin' },
    user_metadata: { name: 'Test Admin' },
  },
  [customerToken]: {
    id: 'test-customer-id',
    email: 'customer@lumina.test',
    email_confirmed_at: '2027-01-01T00:00:00.000Z',
    app_metadata: {},
    user_metadata: { name: 'Test Customer' },
  },
  [otherToken]: {
    id: 'test-other-id',
    email: 'other@lumina.test',
    email_confirmed_at: '2027-01-01T00:00:00.000Z',
    app_metadata: {},
    user_metadata: { name: 'Other Customer' },
  },
};

export const testSupabase = {
  auth: {
    async getUser(token) {
      const user = testUsers[token];
      if (!user) {
        return { data: { user: null }, error: new Error('Invalid token') };
      }
      return { data: { user }, error: null };
    },
  },
};

export function makeRequest(app, token) {
  const agent = supertest(app);
  const wrap = (method) => (...args) => {
    const req = agent[method](...args);
    return token ? req.set('Authorization', `Bearer ${token}`) : req;
  };
  return {
    get: wrap('get'),
    post: wrap('post'),
    put: wrap('put'),
    patch: wrap('patch'),
    delete: wrap('delete'),
  };
}

/** Supertest request helper that authenticates every call as the test admin. */
export function adminRequest(app) {
  return makeRequest(app, adminToken);
}
