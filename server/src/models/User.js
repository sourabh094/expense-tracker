import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const ALLOWED_CURRENCIES = ['INR', 'USD', 'EUR', 'GBP', 'JPY'];
const ALLOWED_THEMES = ['light', 'dark', 'system'];

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [80, 'Name cannot exceed 80 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Please enter a valid email address'],
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: [6, 'Password must be at least 6 characters'],
      select: false,
    },
    initialBalance: {
      type: Number,
      required: [true, 'Initial balance is required'],
      default: 0,
      min: [0, 'Initial balance cannot be negative'],
      set: (val) => (typeof val === 'number' ? Math.round(val * 100) / 100 : val),
    },
    currency: {
      type: String,
      enum: ALLOWED_CURRENCIES,
      default: 'INR',
    },
    theme: {
      type: String,
      enum: ALLOWED_THEMES,
      default: 'system',
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.password;
        delete ret.__v;
        return ret;
      },
    },
  }
);

userSchema.pre('save', async function hashPassword(next) {
  if (!this.isModified('password')) return next();
  try {
    const salt = await bcrypt.genSalt(12);
    this.password = await bcrypt.hash(this.password, salt);
    return next();
  } catch (err) {
    return next(err);
  }
});

userSchema.methods.comparePassword = async function comparePassword(candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

export const User = mongoose.model('User', userSchema);
export { ALLOWED_CURRENCIES, ALLOWED_THEMES };
