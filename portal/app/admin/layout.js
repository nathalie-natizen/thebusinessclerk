import { requireAdmin } from '@/lib/auth';

export const metadata = { title: 'Staff Portal | The Business Clerk' };
// Admin pages: admins only, checked here once (pages also check).
export default async function Layout({ children }) { await requireAdmin(); return children; }
