import { redirect } from 'next/navigation';

export default function ActiveOrdersRedirect() {
  redirect('/dashboard/orders?tab=ACCEPTED');
}
