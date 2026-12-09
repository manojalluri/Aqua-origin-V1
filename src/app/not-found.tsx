import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-sm px-4 py-24 text-center">
      <h1 className="text-xl font-bold">Page not found</h1>
      <Link href="/" className="mt-3 inline-block font-semibold text-sea">Go to home</Link>
    </main>
  );
}
