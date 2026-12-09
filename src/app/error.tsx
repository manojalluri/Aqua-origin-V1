"use client";
export default function Error({ reset }: { reset: () => void }) {
  return (
    <main className="mx-auto max-w-sm px-4 py-24 text-center">
      <h1 className="text-xl font-bold">Something went wrong</h1>
      <button onClick={reset} className="mt-3 font-semibold text-sea">Try again</button>
    </main>
  );
}
