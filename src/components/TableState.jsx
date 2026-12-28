import EmptyResult from "./EmptyResult";

const SKELETON_ROWS = 6;

// Shared by every module's list table (Sales, Employees, Stock, Departments,
// ...) — one fix here covers the "pending -> skeleton, empty -> no data
// found" requirement everywhere at once instead of touching each table.
// Empty state: every prop of EmptyResult can be passed as emptyTitle,
// emptyDescription, emptyIcon, emptyAction, filtered, onClearFilters.
const TableState = ({ loading, data, colSpan, children, emptyTitle, emptyDescription, emptyIcon, emptyAction, filtered, onClearFilters }) => {

  if (loading) {
    return Array.from({ length: SKELETON_ROWS }).map((_, rowIdx) => (
      <tr key={rowIdx} className="border-b border-slate-50 dark:border-white/5">
        {Array.from({ length: colSpan }).map((_, colIdx) => (
          <td key={colIdx} className="px-4 py-3">
            <div className="h-4 w-full max-w-[140px] rounded-md bg-slate-200 dark:bg-white/10 animate-pulse" />
          </td>
        ))}
      </tr>
    ));
  }

  if (!data || data.length === 0) {
    return (
      <tr>
        <td colSpan={colSpan}>
          <EmptyResult
            title={emptyTitle}
            description={emptyDescription}
            icon={emptyIcon}
            action={emptyAction}
            filtered={filtered}
            onClearFilters={onClearFilters}
          />
        </td>
      </tr>
    );
  }

  return <>{children}</>;
};

export default TableState;
