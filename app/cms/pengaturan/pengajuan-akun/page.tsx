import { NoAccess } from "@/components/cms/no-access";
import { RegistrationQueue } from "@/components/cms/pengguna/registration-queue";
import { can, currentActor } from "@/lib/access";
import { listGrants } from "@/lib/pengguna/grants";
import { canAssignRole } from "@/lib/permissions";
import { listAccountRequests } from "@/lib/pengguna/registration-repo";

export default async function RegistrationPage() {
  const actor = await currentActor();
  if (!actor.id || actor.demo || !can.reviewAccountRequests(actor)) return <NoAccess title="Anda tidak memiliki izin meninjau pengajuan akun" />;
  const [requests, roles] = await Promise.all([listAccountRequests(), listGrants()]);
  const assignable = roles.filter((r) => r.key !== "superadmin" && canAssignRole(actor, r.key, r.perms));
  return <RegistrationQueue requests={requests} roles={roles} assignable={assignable} />;
}
