import { useCallback, useEffect, useState } from "react";
import { erpGet } from "api/erpClient";
import { erpUrls } from "global/config";

/** The company's attendance groups; the first one is always "default". */
const useAttendanceGroups = () => {
  const [groups, setGroups] = useState([]);

  const reload = useCallback(async () => {
    const response = await erpGet(erpUrls.attendanceGroups);
    if (response?.success) setGroups(response.result || []);
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  return { groups, reload };
};

export default useAttendanceGroups;
