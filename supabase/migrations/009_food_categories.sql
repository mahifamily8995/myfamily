-- =============================================================================
-- VALVIYAZH · 009_food_categories.sql  (update for existing databases)
-- Adds "Vegetables", "Fruits" and "Milk" expense categories, listed right
-- after "Groceries".
-- Safe to run more than once.
-- =============================================================================

insert into public.expense_categories (name, icon, color, sort_order) values
  ('Vegetables', 'carrot',     '#15803d', 12),
  ('Fruits',     'apple',      '#f97316', 14),
  ('Milk',       'milk',       '#0ea5e9', 16)
on conflict (name) do nothing;
