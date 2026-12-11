import { useSelector } from "react-redux";
import { showUserData } from "store/slices/uniqueSlice";

// The Employee record linked to the logged-in SUB-USER (Users > Edit >
// Employee). null for the account owner (it acts as HR / top approver) and
// for sub-users with no linked employee.
//
// Self-service pages (Apply Leave / Request / Expense / Loan) lock the
// employee picker to this id — the backend already forces a self request
// through the manager -> HR chain, this keeps the UI honest about it.
// My Approvals uses it to show a manager only their own team.
const useSelfEmployeeId = () => {
  const userData = useSelector(showUserData);
  if (userData?.is_default_user) return null;
  return userData?.employeeId ? String(userData.employeeId) : null;
};

export default useSelfEmployeeId;
