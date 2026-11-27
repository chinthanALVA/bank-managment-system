jest.mock('../src/config/database', () => ({
  query: jest.fn()
}));

const db = require('../src/config/database');
const authService = require('../src/services/authService');

describe('customer registration', () => {
  test('always assigns the customer role', async () => {
    db.query.mockResolvedValue({
      rows: [{ id: 'user-1', username: 'newuser', role: 'CUSTOMER' }]
    });

    await authService.register({
      username: 'newuser',
      email: 'newuser@example.com',
      password: 'StrongPass123!',
      role: 'ADMIN'
    });

    expect(db.query.mock.calls[0][1][3]).toBe('CUSTOMER');
  });
});
