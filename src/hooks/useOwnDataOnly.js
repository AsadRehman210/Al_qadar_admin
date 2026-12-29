import { useSelector } from "react-redux";
import { showUserData } from "store/slices/uniqueSlice";

/** True for an employee self-service login: only its own records exist for it. */
const useOwnDataOnly = () => Boolean(useSelector(showUserData)?.ownDataOnly);

export default useOwnDataOnly;
