import { requireStaff } from '@/lib/auth';

export const metadata = { title: 'Staff Portal | The Business Clerk' };
// Every staff page is staff-only, checked here once (pages also check).
export default async function Layout({ children }) { await requireStaff(); return children; }
