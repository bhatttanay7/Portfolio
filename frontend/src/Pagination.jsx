import { useEffect, useId, useState } from "react";

function Pagination({ page, pageCount, onPageChange, label }) {
  const [jumpPage, setJumpPage] = useState(String(page));
  const inputId = useId();

  useEffect(() => {
    setJumpPage(String(page));
  }, [page]);

  if (pageCount <= 1) return null;

  const pages = [...new Set([1, page - 1, page, page + 1, pageCount]
    .filter((number) => number >= 1 && number <= pageCount))]
    .sort((left, right) => left - right);

  const jumpToPage = (event) => {
    event.preventDefault();
    if (!jumpPage.trim()) return;
    const requestedPage = Number(jumpPage);
    if (!Number.isFinite(requestedPage)) return;
    onPageChange(Math.max(1, Math.min(pageCount, Math.floor(requestedPage))));
  };

  return <nav className="pagination" aria-label={`${label} pagination`}>
    <div className="pagination-controls">
      <button type="button" className="pagination-button pagination-step" onClick={() => onPageChange(page - 1)} disabled={page === 1} aria-label="Previous page">← <span>Previous</span></button>
      {pages.map((number, index) => <span className="pagination-page" key={number}>
        {index > 0 && number - pages[index - 1] > 1 && <span className="pagination-ellipsis" aria-hidden="true">…</span>}
        <button type="button" className={page === number ? "pagination-button active" : "pagination-button"} onClick={() => onPageChange(number)} aria-current={page === number ? "page" : undefined} aria-label={`Page ${number}`}>{number}</button>
      </span>)}
      <button type="button" className="pagination-button pagination-step" onClick={() => onPageChange(page + 1)} disabled={page === pageCount} aria-label="Next page"><span>Next</span> →</button>
    </div>
    <form className="pagination-jump" onSubmit={jumpToPage}>
      <label htmlFor={inputId}>Go to</label>
      <input id={inputId} type="number" inputMode="numeric" min="1" max={pageCount} value={jumpPage} onChange={(event) => setJumpPage(event.target.value)} aria-label={`Go to ${label} page`} />
      <span>of {pageCount}</span>
      <button type="submit">Go</button>
    </form>
  </nav>;
}

export default Pagination;
