import { redirect } from 'next/navigation';

export default function HistoryOrdersRedirect() {
  redirect('/dashboard/orders?tab=HISTORY');
}
