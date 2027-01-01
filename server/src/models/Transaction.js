import mongoose from 'mongoose';

const transactionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User ID is required'],
      index: true,
    },
    type: {
      type: String,
      enum: {
        values: ['income', 'expense'],
        message: 'Transaction type must be either income or expense',
      },
      required: [true, 'Transaction type is required'],
    },
    amount: {
      type: Number,
      required: [true, 'Amount is required'],
      validate: {
        validator: (v) => typeof v === 'number' && Number.isFinite(v) && v > 0,
        message: 'Amount must be greater than zero',
      },
      set: (val) => (typeof val === 'number' ? Math.round(val * 100) / 100 : val),
    },
    reason: {
      type: String,
      required: [true, 'Reason / description is required'],
      trim: true,
      minlength: [1, 'Reason / description is required'],
      maxlength: [200, 'Reason cannot exceed 200 characters'],
    },
    category: {
      type: String,
      required: [true, 'Category is required'],
      trim: true,
      minlength: [1, 'Category is required'],
      maxlength: [50, 'Category cannot exceed 50 characters'],
      default: 'Other',
    },
    transactionDate: {
      type: Date,
      required: [true, 'Transaction date and time are required'],
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

// Compound indexes for fast per-user chronological, filtered, and report queries
transactionSchema.index({ userId: 1, transactionDate: -1, createdAt: -1 });
transactionSchema.index({ userId: 1, type: 1, transactionDate: -1 });
transactionSchema.index({ userId: 1, category: 1, transactionDate: -1 });

export const Transaction = mongoose.model('Transaction', transactionSchema);
