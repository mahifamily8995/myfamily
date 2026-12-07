-- =============================================================================
-- VALVIYAZH · 008_payment_methods.sql
-- Adds "Credit card" and "Debit card" payment methods for expenses, and the
-- "Cosmetic" expense category. Safe to run more than once.
-- Existing expenses marked "card" stay valid (shown as "Card").
-- =============================================================================

alter table public.expenses drop constraint if exists expenses_payment_method_check;
alter table public.expenses
  add constraint expenses_payment_method_check
  check (payment_method in ('credit_card','debit_card','card','cash','bank_transfer','upi','paynow','other'));

insert into public.expense_categories (name, icon, color, sort_order)
values ('Cosmetic', 'sparkles', '#e11d74', 185)
on conflict (name) do nothing;

-- Optional: if all your earlier "Card" expenses were credit card payments,
-- remove the two dashes on the next line and run it once.
-- update public.expenses set payment_method = 'credit_card' where payment_method = 'card';
