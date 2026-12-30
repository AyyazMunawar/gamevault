// Journal entries search + filter/sort controls. Filter state stays in JournalPage.
import { Search, X } from "lucide-react";
import type { Game } from "../../types/gamevault";

interface JournalToolbarProps {
  query: string;
  onQueryChange: (value: string) => void;
  gameFilter: string;
  onGameFilterChange: (value: string) => void;
  selectableGames: Game[];
  minRating: number;
  onMinRatingChange: (value: number) => void;
  dateRange: string;
  onDateRangeChange: (value: string) => void;
  sortOrder: "newest" | "oldest";
  onSortOrderChange: (value: "newest" | "oldest") => void;
}

export function JournalToolbar({
  query,
  onQueryChange,
  gameFilter,
  onGameFilterChange,
  selectableGames,
  minRating,
  onMinRatingChange,
  dateRange,
  onDateRangeChange,
  sortOrder,
  onSortOrderChange,
}: JournalToolbarProps) {
  return (
    <div className="journal-toolbar">
      <div className="journal-search">
        <Search className="search-icon" size={16} aria-hidden="true" />
        <input
          type="search"
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
          placeholder="Search entries, games, or tags..."
          aria-label="Search your journal"
        />
        {query && (
          <button
            type="button"
            className="clear-input-btn"
            onClick={() => onQueryChange("")}
            aria-label="Clear journal search"
          >
            <X size={15} />
          </button>
        )}
      </div>

      <select
        value={gameFilter}
        onChange={(event) => onGameFilterChange(event.target.value)}
        aria-label="Filter by game"
      >
        <option value="all">All games</option>
        {selectableGames.map((game) => (
          <option key={game.id} value={game.id}>
            {game.title}
          </option>
        ))}
      </select>

      <select
        value={minRating}
        onChange={(event) => onMinRatingChange(Number(event.target.value))}
        aria-label="Filter by rating"
      >
        <option value={0}>Any rating</option>
        <option value={8}>8+ rating</option>
        <option value={9}>9+ rating</option>
        <option value={10}>10 rating</option>
      </select>

      <select
        value={dateRange}
        onChange={(event) => onDateRangeChange(event.target.value)}
        aria-label="Filter by date"
      >
        <option value="all">Any date</option>
        <option value="7">Last 7 days</option>
        <option value="30">Last 30 days</option>
        <option value="365">Last year</option>
      </select>

      <select
        value={sortOrder}
        onChange={(event) => onSortOrderChange(event.target.value as "newest" | "oldest")}
        aria-label="Sort entries"
      >
        <option value="newest">Newest first</option>
        <option value="oldest">Oldest first</option>
      </select>
    </div>
  );
}
