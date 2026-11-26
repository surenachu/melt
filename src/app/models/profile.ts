export type Role = 'owner' | 'staff';

// One row of public.profiles
export interface Profile {
  id: string;
  full_name: string | null;
  role: Role;
}
