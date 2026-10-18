import { redirect } from 'next/navigation';

export default function NewOrdersRedirect() {
  redirect('/dashboard/orders?tab=NEW');
}
