import { LoginLink, SignUpForm } from "../../_components";

const SignUpSlot = async ({
  searchParams,
}: {
  searchParams?: Promise<Record<string, string>>;
}) => {
  const params = await searchParams;
  const invitationId = params?.invitationId;
  // Invitation emails link to ?invited=true&invitationId=<guid>&signup=junior;
  // older links have no invited=true, so any of them opens the junior form.
  const invited =
    params?.invited === "true" ||
    params?.signup === "junior" ||
    Boolean(invitationId);

  return (
    <div className="space-y-6 w-full">
      <SignUpForm invited={invited} invitationId={invitationId} />

      <LoginLink />
    </div>
  );
};

export default SignUpSlot;
