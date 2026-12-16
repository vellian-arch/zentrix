import PublicJobsBrowser from "./public-jobs-browser";

export const instant = false;

export default async function JobsPage({
  searchParams,
}: {
  searchParams: Promise<{ search?: string }>;
}) {
  const { search = "" } = await searchParams;

  return <PublicJobsBrowser initialSearch={search} />;
}
