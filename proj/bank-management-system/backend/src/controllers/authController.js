const authService = require('../services/authService');
const env = require('../config/env');

async function register(req, res, next) {
  try {
    const user = await authService.register(req.body);
    res.status(201).json({ success: true, data: user, error: null });
  } catch (error) {
    if (error.code === '23505') {
      error.statusCode = 409;
      error.code = 'DUPLICATE_RECORD';
      error.message = 'Username or email already exists';
    }
    next(error);
  }
}

async function login(req, res, next) {
  try {
    const { token, user } = await authService.login(req.body);
    res.cookie('token', token, {
      httpOnly: true,
      secure: env.nodeEnv === 'production',
      sameSite: env.nodeEnv === 'production' ? 'strict' : 'lax',
      maxAge: 8 * 60 * 60 * 1000
    });
    res.json({ success: true, data: { user }, error: null });
  } catch (error) { next(error); }
}

function logout(req, res) {
  res.clearCookie('token', { httpOnly: true, sameSite: env.nodeEnv === 'production' ? 'strict' : 'lax' });
  res.json({ success: true, data: { loggedOut: true }, error: null });
}

async function me(req, res) {
  res.json({ success: true, data: { user: req.user }, error: null });
}

module.exports = { register, login, logout, me };
