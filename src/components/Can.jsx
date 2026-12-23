import { checkRoleAuth } from "global/helper";
import { alqadar_role_ids } from "global/alqadarRoles";

// Renders its children only when the signed-in user's role grants `perm`
// (a key of alqadar_role_ids). The account owner always passes.
export default function Can({ perm, children }) {
  return checkRoleAuth(alqadar_role_ids[perm]) ? children : null;
}
