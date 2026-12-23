import { redirect } from 'next/navigation';
import { getCurrentAdmin, isAdminRole } from '@/lib/auth/admin';
import { safeReturnPath } from '@/lib/auth/return-path';
import { toLocale } from '@/lib/seo/site';

export const dynamic = 'force-dynamic';

// Right after sign-in: back to the page the guest came from; without one the
// owner goes to the admin panel and everybody else to the catalogue.
export default async function SignedInPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const locale = toLocale((await params).locale);
  const next = safeReturnPath((await searchParams).next);
  // The sign-in pages themselves are not a place to come back to.
  if (next && !/^\/(?:[a-z]{2}\/)?auth(?:[/?]|$)/.test(next)) redirect(next);
  const admin = await getCurrentAdmin();
  redirect(`/${locale}/${isAdminRole(admin?.role) ? 'admin' : 'leads'}`);
}
