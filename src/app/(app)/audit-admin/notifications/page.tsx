import { redirect } from 'next/navigation';

/** The notification centre lives at /inbox so its tab and the preferences tab can both be links. */
export default function Page() {
  redirect('/audit-admin/notifications/inbox');
}
