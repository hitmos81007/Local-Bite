import { redirect } from 'next/navigation';

export default function PreparingOrdersRedirect() {
  redirect('/dashboard/orders?tab=PREPARING');
}
