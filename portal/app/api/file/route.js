import { NextResponse } from 'next/server';
import { supabaseServer } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase/admin';

// Download a scan or document. Access is checked with the user's own session (row level security),
// then a short-lived signed link (60 seconds) is created.
export async function GET(req) {
  const url = new URL(req.url); const type = url.searchParams.get('type'); const id = url.searchParams.get('id');
  // Compliance files (IDs, signed Form 1583): ?type=compliance&id=<entity id>&part=id1|id2|form
  if (type === 'compliance') {
    const part = { id1: 'id1_path', id1_back: 'id1_back_path', id2: 'id2_path', selfie: 'selfie_path', form: 'form_path' }[url.searchParams.get('part')];
    const sb = supabaseServer();
    const { data: { user } } = await sb.auth.getUser();
    if (!user) return NextResponse.redirect(new URL('/login', req.url));
    const { data: row } = part ? await sb.from('cmra_applications').select(part).eq('entity_id', id).maybeSingle() : { data: null }; // RLS: members/staff only
    if (!row?.[part]) return new NextResponse('Not found', { status: 404 });
    const { data, error } = await supabaseAdmin().storage.from('compliance').createSignedUrl(row[part], 300, url.searchParams.get('view') ? undefined : { download: true });
    if (error) return new NextResponse('File unavailable', { status: 404 });
    return NextResponse.redirect(data.signedUrl);
  }
  // Files clients attached to an order: ?type=upload&id=<order id>&key=<question field>|reply<N>
  if (type === 'upload') {
    const sb = supabaseServer();
    const { data: { user } } = await sb.auth.getUser();
    if (!user) return NextResponse.redirect(new URL('/login', req.url));
    const { data: o } = await sb.from('orders').select('entity_id, details').eq('id', id).maybeSingle(); // RLS
    const key = url.searchParams.get('key') || '';
    const path = key.startsWith('reply') ? o?.details?.replies?.[parseInt(key.slice(5))]?.file : o?.details?.q?.[key];
    if (!path || typeof path !== 'string' || !path.startsWith(o.entity_id + '/')) return new NextResponse('Not found', { status: 404 }); // only files in this company's folder
    const { data, error } = await supabaseAdmin().storage.from('uploads').createSignedUrl(path, 300, url.searchParams.get('view') ? undefined : { download: true });
    if (error) return new NextResponse('File unavailable', { status: 404 });
    return NextResponse.redirect(data.signedUrl);
  }
  const table = type === 'mail' ? 'mail_items' : type === 'document' ? 'documents' : null;
  if (!table || !id) return new NextResponse('Bad request', { status: 400 });
  const sb = supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return NextResponse.redirect(new URL('/login', req.url));
  const part = type === 'mail' && url.searchParams.get('part') === 'content' ? 'content_path' : type === 'mail' && url.searchParams.get('part') === 'label' ? 'label_path' : 'file_path';
  const { data: row } = await sb.from(table).select(`id, ${part}`).eq('id', id).single();
  const path = row?.[part];
  if (!path) return new NextResponse('Not found', { status: 404 });
  const admin = supabaseAdmin();
  const { data, error } = await admin.storage.from(type === 'mail' ? 'mail' : 'documents').createSignedUrl(path, 300, url.searchParams.get('view') ? undefined : { download: true });
  if (error) return new NextResponse('File unavailable', { status: 404 });
  if (type === 'mail') {
    const { data: p } = await sb.from('profiles').select('role').eq('id', user.id).single();
    if (p?.role === 'client' && part === 'content_path') await admin.from('mail_items').update({ viewed_at: new Date().toISOString() }).eq('id', id).is('viewed_at', null);
  }
  return NextResponse.redirect(data.signedUrl);
}
