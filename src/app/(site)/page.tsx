import { HomePage } from '@/site';

/** "/" for visitors who are not signed in (signed-in users are sent to their dashboard by the proxy). */
export default function Page() {
  return <HomePage />;
}
