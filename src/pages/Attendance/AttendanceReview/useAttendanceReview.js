import { useEffect, useState } from "react";
import { erpGet } from "api/erpClient";
import { erpUrls } from "global/config";

/** What needs a look before the month's salary; null while loading or not asked. */
const useAttendanceReview = (month, enabled = true) => {
  const [review, setReview] = useState(null);

  useEffect(() => {
    setReview(null);
    if (!enabled || !month) return undefined;
    let alive = true;
    erpGet(`${erpUrls.attendance}/review?month=${month}`).then((response) => {
      if (alive && response?.success) setReview(response.result);
    });
    return () => {
      alive = false;
    };
  }, [month, enabled]);

  return review;
};

export default useAttendanceReview;
