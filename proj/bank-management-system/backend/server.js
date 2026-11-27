require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });

const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const env = require('./src/config/env');
const { notFound, errorHandler } = require('./src/middleware/error');

const app = express();
app.set('trust proxy', 1);
app.use(helmet());
app.use(cors({ origin: env.frontendOrigin, credentials: true }));
app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());

app.use('/api/v1/auth', require('./src/routes/authRoutes'));
app.use('/api/v1/customers', require('./src/routes/customerRoutes'));
app.use('/api/v1/accounts', require('./src/routes/accountRoutes'));
app.use('/api/v1/transactions', require('./src/routes/transactionRoutes'));
app.use('/api/v1/loans', require('./src/routes/loanRoutes'));
app.use('/api/v1/admin', require('./src/routes/adminRoutes'));

app.get('/api/v1/health', (req, res) => {
  res.json({ success: true, data: { status: 'ok' }, error: null });
});
app.use(notFound);
app.use(errorHandler);

if (require.main === module) {
  app.listen(env.port, () => console.log(`Bank API listening on port ${env.port}`));
}

module.exports = app;
