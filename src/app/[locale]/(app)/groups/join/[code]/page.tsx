import { JoinGroupClient } from "./join-group-client";

export default async function JoinGroupPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const inviteCode = decodeURIComponent(code);
  return <JoinGroupClient inviteCode={inviteCode} />;
}
