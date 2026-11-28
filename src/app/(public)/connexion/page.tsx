import { LoginScreen } from "@/features/auth/components/LoginScreen";

export default async function ConnexionPage({
  searchParams,
}: {
  searchParams: Promise<{ expire?: string }>;
}) {
  const { expire } = await searchParams;
  return <LoginScreen expired={expire === "1"} />;
}
