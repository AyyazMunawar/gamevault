// Collection status tabs + search/filter/sort/view-mode toolbar.
// Filter state stays in CollectionPage (category itself lives in vault context).
import { CheckSquare, LayoutGrid, List, Search, X } from "lucide-react";
import { motion } from "motion/react";
import { FavoriteHeart } from "../../components/MotionPrimitives";
import type { CustomShelf } from "../../types/gamevault";
import { STATUS_TABS, type CategoryFilter, type SortKey } from "./collectionFilters";

interface CollectionToolbarProps {
  category: CategoryFilter;
  onCategoryChange: (category: CategoryFilter) => void;
  query: string;
  onQueryChange: (value: string) => void;
  genre: string;
  onGenreChange: (value: string) => void;
  availableGenres: string[];
  shelves: CustomShelf[];
  shelfFilter: string;
  onShelfFilterChange: (value: string) => void;
  minRating: number;
  onMinRatingChange: (value: number) => void;
  availableTags: string[];
  tagFilter: string;
  onTagFilterChange: (value: string) => void;
  availablePlatforms: string[];
  platformFilter: string;
  onPlatformFilterChange: (value: string) => void;
  sort: SortKey;
  onSortChange: (value: SortKey) => void;
  viewMode: "grid" | "list";
  onViewModeChange: (value: "grid" | "list") => void;
  favoritesOnly: boolean;
  onFavoritesOnlyChange: (value: boolean) => void;
  selectMode: boolean;
  onToggleSelectMode: () => void;
}

export function CollectionToolbar({
  category,
  onCategoryChange,
  query,
  onQueryChange,
  genre,
  onGenreChange,
  availableGenres,
  shelves,
  shelfFilter,
  onShelfFilterChange,
  minRating,
  onMinRatingChange,
  availableTags,
  tagFilter,
  onTagFilterChange,
  availablePlatforms,
  platformFilter,
  onPlatformFilterChange,
  sort,
  onSortChange,
  viewMode,
  onViewModeChange,
  favoritesOnly,
  onFavoritesOnlyChange,
  selectMode,
  onToggleSelectMode,
}: CollectionToolbarProps) {
  return (
    <>
    <div className="filter-tab-bar" role="tablist" aria-label="Filter by status">
      {STATUS_TABS.map((tab) => {
        const isActive = category === tab.key;
        return (
          <button
            key={tab.key}
            type="button"
            role="tab"
            aria-selected={isActive}
            className={`filter-tab ${isActive ? "active" : ""}`}
            onClick={() => onCategoryChange(tab.key)}
          >
            {isActive && (
              <motion.span
                layoutId="collectionStatusPill"
                className="filter-tab-pill"
                transition={{ type: "spring", stiffness: 450, damping: 34 }}
              />
            )}
            <span>{tab.label}</span>
          </button>
        );
      })}
    </div>

    <div className="collection-toolbar">
      <div className="collection-search">
        <Search className="search-icon" size={16} aria-hidden="true" />
        <input
          type="search"
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
          placeholder="Search your collection..."
          aria-label="Search your collection"
        />
        {query && (
          <button
            type="button"
            className="clear-input-btn"
            onClick={() => onQueryChange("")}
            aria-label="Clear collection search"
          >
            <X size={15} />
          </button>
        )}
      </div>

      <div className="collection-filters">
        <select
          value={genre}
          onChange={(event) => onGenreChange(event.target.value)}
          aria-label="Filter by genre"
        >
          <option value="all">All genres</option>
          {availableGenres.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>

        {shelves.length > 0 && (
          <select
            value={shelfFilter}
            onChange={(event) => onShelfFilterChange(event.target.value)}
            aria-label="Filter by custom shelf"
          >
            <option value="all">All shelves</option>
            {shelves.map((shelf) => (
              <option key={shelf.id} value={shelf.id}>
                {shelf.name}
              </option>
            ))}
          </select>
        )}

        <select
          value={minRating}
          onChange={(event) => onMinRatingChange(Number(event.target.value))}
          aria-label="Filter by rating"
        >
          <option value={0}>Any rating</option>
          <option value={4}>4.0+ rating</option>
          <option value={4.5}>4.5+ rating</option>
          <option value={4.8}>4.8+ rating</option>
        </select>

        {availableTags.length > 0 && (
          <select
            value={tagFilter}
            onChange={(event) => onTagFilterChange(event.target.value)}
            aria-label="Filter by tag"
          >
            <option value="all">All tags</option>
            {availableTags.map((tag) => (
              <option key={tag} value={tag}>
                {tag}
              </option>
            ))}
          </select>
        )}

        {availablePlatforms.length > 0 && (
          <select
            value={platformFilter}
            onChange={(event) => onPlatformFilterChange(event.target.value)}
            aria-label="Filter by owned platform"
          >
            <option value="all">All platforms</option>
            {availablePlatforms.map((platform) => (
              <option key={platform} value={platform}>
                {platform}
              </option>
            ))}
          </select>
        )}

        <select
          value={sort}
          onChange={(event) => onSortChange(event.target.value as SortKey)}
          aria-label="Sort collection"
        >
          <option value="recent">Recently added</option>
          <option value="az">Alphabetical A–Z</option>
          <option value="za">Alphabetical Z–A</option>
          <option value="rating">Highest rated</option>
          <option value="release">Newest release</option>
        </select>

        <button
          type="button"
          className={`toolbar-toggle-button ${favoritesOnly ? "active" : ""}`}
          aria-pressed={favoritesOnly}
          onClick={() => onFavoritesOnlyChange(!favoritesOnly)}
        >
          <FavoriteHeart active={favoritesOnly} size={14} />
          Favorites
        </button>

        <button
          type="button"
          className={`toolbar-toggle-button ${selectMode ? "active" : ""}`}
          aria-pressed={selectMode}
          onClick={onToggleSelectMode}
        >
          <CheckSquare size={14} />
          Select
        </button>

        <div className="view-toggle" role="group" aria-label="Display mode">
          <button
            type="button"
            className={`view-button ${viewMode === "grid" ? "active" : ""}`}
            onClick={() => onViewModeChange("grid")}
            aria-label="Grid view"
          >
            {viewMode === "grid" && (
              <motion.span layoutId="collectionViewPill" className="view-pill" transition={{ type: "spring", stiffness: 450, damping: 34 }} aria-hidden="true" />
            )}
            <LayoutGrid size={15} />
          </button>
          <button
            type="button"
            className={`view-button ${viewMode === "list" ? "active" : ""}`}
            onClick={() => onViewModeChange("list")}
            aria-label="List view"
          >
            {viewMode === "list" && (
              <motion.span layoutId="collectionViewPill" className="view-pill" transition={{ type: "spring", stiffness: 450, damping: 34 }} aria-hidden="true" />
            )}
            <List size={15} />
          </button>
        </div>
      </div>
    </div>
    </>
  );
}
