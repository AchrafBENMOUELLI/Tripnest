import { Suspense } from 'react';

async function ListingPageContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <h1 className="text-2xl font-semibold">Listing: {id}</h1>;
}

export default function ListingPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<p>Loading...</p>}>
      <ListingPageContent params={params} />
    </Suspense>
  );
}
