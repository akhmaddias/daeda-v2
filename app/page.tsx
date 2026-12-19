import Link from 'next/link';

export default function Home() {
  return (
    <main className="page-width py-10">
      <h1 className="mb-4 text-4xl font-bold tracking-tight text-primary">Да! Еда</h1>
      <Link href="/menu" className="font-semibold text-primary underline">Открыть меню</Link>
    </main>
  );
}
