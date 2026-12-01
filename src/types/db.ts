export type AppRole = "admin" | "member" | "viewer";
export type Relationship =
  | "self"
  | "husband"
  | "wife"
  | "son"
  | "daughter"
  | "father"
  | "mother"
  | "other";
export type Currency = "SGD" | "INR";
export type Visibility = "private" | "family" | "selected";

export type ModuleKey =
  | "finance"
  | "expenses"
  | "emi"
  | "goals"
  | "children"
  | "activities"
  | "calendar"
  | "trips"
  | "reminders";

export interface Profile {
  id: string;
  full_name: string;
  email: string;
  relationship: Relationship;
  role: AppRole;
  is_active: boolean;
  phone: string | null;
  created_at: string;
  updated_at: string;
}

export interface ModuleRow {
  key: ModuleKey;
  name: string;
  description: string | null;
  icon: string;
  route: string;
  sort_order: number;
  is_enabled: boolean;
}

export interface ModulePermission {
  user_id: string;
  module_key: ModuleKey;
  can_view: boolean;
  can_edit: boolean;
}

/** Columns shared by every owned record. */
export interface Shareable {
  id: string;
  owner_id: string;
  visibility: Visibility;
  shared_with: string[];
  created_at: string;
  updated_at: string;
}

export interface CalendarItem {
  id: string;
  title: string;
  start_value: string;
  end_value: string | null;
  all_day: boolean;
  item_type: string;
  link: string | null;
}

export interface NotificationRow {
  id: string;
  user_id: string;
  title: string;
  body: string | null;
  link: string | null;
  source_type: string | null;
  is_read: boolean;
  created_at: string;
}
