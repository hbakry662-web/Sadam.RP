import { redirect } from 'next/navigation';
import { currentUser } from '@/lib/auth';

export default async function Home() {
  const user = await currentUser();
  if (!user) redirect('/login');
  if (user.role === 'teacher') redirect('/teacher');
  if (user.role === 'student') redirect('/student');
  if (user.role === 'parent') redirect('/parent');
  redirect('/staff');
}
