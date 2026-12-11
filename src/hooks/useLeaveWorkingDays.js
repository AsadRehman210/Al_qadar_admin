import { useEffect, useState } from "react";
import { erpGet } from "api/erpClient";
import { erpUrls } from "global/config";

// Leave days as the SERVER counts them: the employee's working days in the
// range (weekly offs and holidays excluded), 0.5 for a half day. The server
// ignores any day count the form sends, so the form shows this number.
// Returns null while loading / when it can't be computed (the form then
// falls back to the plain calendar-day count).
const useLeaveWorkingDays = (employeeId, fromDate, toDate, halfDay) => {
  const [days, setDays] = useState(null);
  useEffect(() => {
    setDays(null);
    if (!employeeId || !fromDate || !toDate || toDate < fromDate) return undefined;
    let cancelled = false;
    const params = new URLSearchParams({ employeeId, fromDate, toDate, halfDay: halfDay || "full" });
    erpGet(`${erpUrls.leaves}/working-days?${params.toString()}`)
      .then((res) => {
        if (!cancelled && res?.success && typeof res.result?.days === "number") setDays(res.result.days);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [employeeId, fromDate, toDate, halfDay]);
  return days;
};

export default useLeaveWorkingDays;
