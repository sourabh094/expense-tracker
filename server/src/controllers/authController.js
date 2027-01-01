import { User, ALLOWED_CURRENCIES, ALLOWED_THEMES } from '../models/User.js';
import { signToken } from '../middleware/auth.js';
import { computeOverallSummary, validateBalanceChange } from '../utils/balance.js';
import { roundMoney } from '../utils/money.js';

function sanitizeUser(user, summary = null) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    initialBalance: roundMoney(user.initialBalance),
    currency: user.currency,
    theme: user.theme,
    createdAt: user.createdAt,
    ...(summary ? { balanceSummary: summary } : {}),
  };
}

export async function register(req, res, next) {
  try {
    const { name, email, password, initialBalance, currency } = req.body;

    if (!name || typeof name !== 'string' || name.trim().length < 2) {
      return res.status(400).json({
        success: false,
        message: 'Name is required and must be at least 2 characters.',
      });
    }

    if (!email || typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid email address.',
      });
    }

    if (!password || typeof password !== 'string' || password.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 6 characters long.',
      });
    }

    if (initialBalance === undefined || initialBalance === null || initialBalance === '') {
      return res.status(400).json({
        success: false,
        message: 'Please enter your initial balance (0 or greater).',
      });
    }

    const parsedBalance = Number(initialBalance);
    if (!Number.isFinite(parsedBalance) || parsedBalance < 0) {
      return res.status(400).json({
        success: false,
        message: 'Initial balance must be a valid non-negative number.',
      });
    }

    if (parsedBalance > 1e12) {
      return res.status(400).json({
        success: false,
        message: 'Initial balance exceeds the maximum allowed amount.',
      });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email already exists.',
      });
    }

    const safeCurrency = ALLOWED_CURRENCIES.includes(currency) ? currency : 'INR';

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password,
      initialBalance: roundMoney(parsedBalance),
      currency: safeCurrency,
    });

    const token = signToken(user._id);
    const summary = await computeOverallSummary(user._id, user.initialBalance);

    return res.status(201).json({
      success: true,
      message: 'Account created successfully.',
      token,
      user: sanitizeUser(user, summary),
    });
  } catch (err) {
    return next(err);
  }
}

export async function login(req, res, next) {
  try {
    const { email, password } = req.body;

    if (!email || !password || typeof email !== 'string' || typeof password !== 'string') {
      return res.status(400).json({
        success: false,
        message: 'Please provide both email and password.',
      });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail }).select('+password');

    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    const token = signToken(user._id);
    const summary = await computeOverallSummary(user._id, user.initialBalance);

    return res.status(200).json({
      success: true,
      message: 'Logged in successfully.',
      token,
      user: sanitizeUser(user, summary),
    });
  } catch (err) {
    return next(err);
  }
}

export async function getMe(req, res, next) {
  try {
    const summary = await computeOverallSummary(req.user._id, req.user.initialBalance);
    return res.status(200).json({
      success: true,
      user: sanitizeUser(req.user, summary),
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateProfile(req, res, next) {
  try {
    const { name, currency, theme } = req.body;
    const updates = {};

    if (name !== undefined) {
      if (typeof name !== 'string' || name.trim().length < 2) {
        return res.status(400).json({
          success: false,
          message: 'Name must be at least 2 characters.',
        });
      }
      updates.name = name.trim();
    }

    if (currency !== undefined) {
      if (!ALLOWED_CURRENCIES.includes(currency)) {
        return res.status(400).json({
          success: false,
          message: `Currency must be one of: ${ALLOWED_CURRENCIES.join(', ')}.`,
        });
      }
      updates.currency = currency;
    }

    if (theme !== undefined) {
      if (!ALLOWED_THEMES.includes(theme)) {
        return res.status(400).json({
          success: false,
          message: `Theme must be one of: ${ALLOWED_THEMES.join(', ')}.`,
        });
      }
      updates.theme = theme;
    }

    const user = await User.findByIdAndUpdate(
      req.user._id,
      { $set: updates },
      { new: true, runValidators: true }
    );

    const summary = await computeOverallSummary(user._id, user.initialBalance);

    return res.status(200).json({
      success: true,
      message: 'Settings updated successfully.',
      user: sanitizeUser(user, summary),
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateInitialBalance(req, res, next) {
  try {
    const { initialBalance } = req.body;
    if (initialBalance === undefined || initialBalance === null || initialBalance === '') {
      return res.status(400).json({
        success: false,
        message: 'Initial balance is required.',
      });
    }

    const parsed = Number(initialBalance);
    if (!Number.isFinite(parsed) || parsed < 0) {
      return res.status(400).json({
        success: false,
        message: 'Initial balance must be a valid non-negative number.',
      });
    }
    if (parsed > 1e12) {
      return res.status(400).json({
        success: false,
        message: 'Initial balance exceeds the maximum allowed amount.',
      });
    }

    const rounded = roundMoney(parsed);
    const check = await validateBalanceChange(
      req.user._id,
      req.user.initialBalance,
      req.user.currency,
      { mode: 'initialBalance', newInitialBalance: rounded }
    );

    if (!check.valid) {
      return res.status(check.status || 400).json({
        success: false,
        message: check.message,
      });
    }

    const user = await User.findByIdAndUpdate(
      req.user._id,
      { $set: { initialBalance: rounded } },
      { new: true, runValidators: true }
    );

    const summary = await computeOverallSummary(user._id, user.initialBalance);

    return res.status(200).json({
      success: true,
      message: 'Initial balance updated and all balances recalculated.',
      user: sanitizeUser(user, summary),
    });
  } catch (err) {
    return next(err);
  }
}
