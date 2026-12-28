export default function DashboardLoading() {
  return (
    <div className="space-y-6 booq-fade-in">
      <div className="space-y-2">
        <div className="booq-shimmer h-7 w-44 rounded-lg" />
        <div className="booq-shimmer h-4 w-72 rounded-md" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div
            key={i}
            className="h-28 rounded-[12px] border border-[#E3E9E1] bg-white p-5"
          >
            <div className="booq-shimmer h-3 w-24 rounded" />
            <div className="booq-shimmer mt-4 h-7 w-20 rounded" />
            <div className="booq-shimmer mt-2 h-3 w-32 rounded" />
          </div>
        ))}
      </div>
      <div className="h-72 rounded-[12px] border border-[#E3E9E1] bg-white p-5">
        <div className="booq-shimmer h-5 w-40 rounded" />
        <div className="booq-shimmer mt-4 h-52 w-full rounded-lg" />
      </div>
    </div>
  );
}
