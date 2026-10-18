import { redirect } from 'next/navigation';

export default function ReadyOrdersRedirect() {
  redirect('/dashboard/orders?tab=READY');
}
