export const INCOME_CATEGORIES = [
  'Salary',
  'Freelance',
  'Business',
  'Personal',
  'Gift',
  'Refund',
  'Investment',
  'Allowance',
  'Other Income',
];

export const EXPENSE_CATEGORIES = [
  'Food',
  'Groceries',
  'Transport',
  'Bills & Utilities',
  'Rent',
  'Shopping',
  'Health',
  'Entertainment',
  'Education',
  'Personal',
  'Travel',
  'Subscriptions',
  'Other Expense',
];

export const ALL_CATEGORIES = Array.from(
  new Set([...INCOME_CATEGORIES, ...EXPENSE_CATEGORIES])
);

export const CHART_COLORS = [
  '#6366f1',
  '#f43f5e',
  '#f59e0b',
  '#10b981',
  '#06b6d4',
  '#8b5cf6',
  '#ec4899',
  '#84cc16',
  '#14b8a6',
  '#64748b',
];
