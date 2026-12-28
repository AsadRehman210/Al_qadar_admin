import EmptyResult from "./EmptyResult";
import { SkeletonCards } from "./Skeleton";

// Card-grid counterpart to TableState — shared by every card-grid list
// (Recruitment, Onboarding, Offboarding, HolidayCalendar, Announcements).
const DataState = ({ loading, data, text = "", skeletonColumns = "grid-cols-1 md:grid-cols-2 xl:grid-cols-3", emptyDescription, emptyIcon, emptyAction, filtered, onClearFilters, children }) => {
  if (loading) {
    return <SkeletonCards count={6} columns={skeletonColumns} />;
  }

  if (!data || data.length === 0) {
    return (
      <EmptyResult
        title={text || undefined}
        description={emptyDescription}
        icon={emptyIcon}
        action={emptyAction}
        filtered={filtered}
        onClearFilters={onClearFilters}
      />
    );
  }

  return <>{children}</>;
};

export default DataState;
