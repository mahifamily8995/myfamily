-- =============================================================================
-- VALVIYAZH · 005_seed.sql
-- Module list, default expense categories, app settings. Run FIFTH.
-- Safe to re-run: existing rows are updated, not duplicated.
-- =============================================================================

insert into public.modules (key, name, description, icon, route, sort_order) values
  ('finance',    'Personal Finance',          'Income, savings, bank & investment overview',     'wallet',          '/finance',    20),
  ('expenses',   'Expense Tracking',          'Daily expenses, monthly totals and charts',       'receipt',         '/expenses',   10),
  ('emi',        'EMI & Reminders',           'Loans, EMIs, due dates and task reminders',       'calendar-clock',  '/emi',        30),
  ('goals',      'Future Planning',           'Financial goals and progress',                    'target',          '/goals',      40),
  ('children',   'Children & Education',      'School, fees, education goals and documents',     'graduation-cap',  '/children',   50),
  ('activities', 'Classes & Activities',      'Tuition, sports, music and schedules',            'music',           '/activities', 60),
  ('calendar',   'Family Calendar',           'Events, birthdays, EMIs, classes and trips',      'calendar-days',   '/calendar',   70),
  ('trips',      'Tour Planning',             'Trips, itinerary, budget and packing',            'plane',           '/trips',      80),
  ('reminders',  'Email & Reminders',         'Reminders for any family member',                 'bell',            '/reminders',  90)
on conflict (key) do update
  set name = excluded.name,
      description = excluded.description,
      icon = excluded.icon,
      route = excluded.route,
      sort_order = excluded.sort_order;

insert into public.expense_categories (name, icon, color, sort_order) values
  ('Groceries',           'shopping-cart',  '#16a34a',  10),
  ('Vegetables',          'carrot',         '#15803d',  12),
  ('Fruits',              'apple',          '#f97316',  14),
  ('Milk',                'milk',           '#0ea5e9',  16),
  ('Dining Out',          'utensils',       '#ea580c',  20),
  ('Housing & Rent',      'home',           '#1d4ed8',  30),
  ('Utilities',           'zap',            '#ca8a04',  40),
  ('Phone & Internet',    'wifi',           '#0891b2',  50),
  ('Transport',           'bus',            '#7c3aed',  60),
  ('Car & Fuel',          'car',            '#4f46e5',  70),
  ('Healthcare',          'heart-pulse',    '#dc2626',  80),
  ('Insurance',           'shield',         '#0f766e',  90),
  ('Education & School',  'graduation-cap', '#2563eb', 100),
  ('Classes & Activities','music',          '#9333ea', 110),
  ('Childcare',           'baby',           '#db2777', 120),
  ('Shopping',            'shopping-bag',   '#e11d48', 130),
  ('Clothing',            'shirt',          '#be185d', 140),
  ('Entertainment',       'film',           '#f59e0b', 150),
  ('Travel',              'plane',          '#0284c7', 160),
  ('Gifts & Donations',   'gift',           '#c026d3', 170),
  ('Personal Care',       'sparkles',       '#d946ef', 180),
  ('Subscriptions',       'repeat',         '#64748b', 190),
  ('Household',           'sofa',           '#78716c', 200),
  ('Remittance to India', 'send',           '#b91c1c', 210),
  ('Taxes & Fees',        'landmark',       '#475569', 220),
  ('Other',               'tag',            '#6b7280', 999)
on conflict (name) do nothing;

insert into public.app_settings (key, value, description) values
  ('timezone',                   '"Asia/Singapore"', 'Timezone for dates, calendar and reminders'),
  ('default_currency',           '"SGD"',            'Default currency for new records'),
  ('reminder_hour_local',        '8',                'Hour of day (0-23, local time) when daily EMI/event reminders are sent'),
  ('emi_reminder_days_before',   '3',                'Days before an EMI due date to send a reminder'),
  ('event_reminder_days_before', '1',                'Days before an event / child date to send a reminder')
on conflict (key) do nothing;
