import { useEffect, useState } from "react";
import { fetchEmployeeOption } from "global/dropdownLoaders";

/**
 * The line manager (employee record) of the employee picked in an
 * ApiSelectDropdown — one GET by id instead of loading every employee.
 * `managerEmployeeId` comes off the picked option's `employee` record.
 */
export const useEmployeeManager = (managerEmployeeId) => {
  const [manager, setManager] = useState(null);
  useEffect(() => {
    let alive = true;
    setManager(null);
    if (managerEmployeeId) {
      fetchEmployeeOption(managerEmployeeId).then((opt) => alive && setManager(opt?.employee || null));
    }
    return () => {
      alive = false;
    };
  }, [managerEmployeeId]);
  return manager;
};

export default useEmployeeManager;
