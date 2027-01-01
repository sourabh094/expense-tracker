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
