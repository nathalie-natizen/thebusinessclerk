import { NextResponse } from 'next/server';
import { supabaseServer } from '@/lib/supabase/server';

// Links in account emails (e.g. reset password) land here: verify the one-time token, start the session,
// then go to `next` (a path inside the portal only).
export async function GET(req) {
  const url = new URL(req.url);
  const token_hash = url.searchParams.get('token_hash');
  const type = url.searchParams.get('type');
  const nextParam = url.searchParams.get('next') || '/';
  const next = nextParam.startsWith('/') && !nextParam.startsWith('//') ? nextParam : '/';
  if (token_hash && ['recovery', 'email', 'signup', 'magiclink', 'invite', 'email_change'].includes(type)) {
    const { error } = await supabaseServer().auth.verifyOtp({ type, token_hash });
    if (!error) return NextResponse.redirect(new URL(next, req.url));
  }
  return NextResponse.redirect(new URL('/login?link=expired', req.url));
}
