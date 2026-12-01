import { Suspense } from 'react';

async function TripPageContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <h1 className="text-2xl font-semibold">Trip: {id}</h1>;
}

export default function TripPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<p>Loading...</p>}>
      <TripPageContent params={params} />
    </Suspense>
  );
}
