import { LoginScreen } from "@/features/auth/components/LoginScreen";

export default async function ConnexionPage({
  searchParams,
}: {
  searchParams: Promise<{ expire?: string; desactive?: string }>;
}) {
  const { expire, desactive } = await searchParams;
  return <LoginScreen expired={expire === "1"} disabled={desactive === "1"} />;
}
