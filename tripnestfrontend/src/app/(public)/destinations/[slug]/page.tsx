import { Suspense } from 'react';

async function DestinationPageContent({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <h1 className="text-2xl font-semibold">Destination: {slug}</h1>;
}

export default function DestinationPage({ params }: { params: Promise<{ slug: string }> }) {
  return (
    <Suspense fallback={<p>Loading...</p>}>
      <DestinationPageContent params={params} />
    </Suspense>
  );
}
