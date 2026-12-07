// Decides which part of a long list of numbers the pager shows.
//   total       = how many saved cities there are
//   activeIndex = the position of the shown city (-1 when it is not saved)
//   maxVisible  = how many numbers fit in the row
// Returns the part to show: from "start" up to, but not including, "end".
export function pagerWindow(
  total: number,
  activeIndex: number,
  maxVisible: number
): { start: number; end: number } {
  const wanted = (activeIndex < 0 ? 0 : activeIndex) - 2              // put the active city a little right of the left edge
  const start = Math.max(0, Math.min(wanted, total - maxVisible))     // never before the first city, never past the last page
  return { start, end: Math.min(total, start + maxVisible) }          // and never past the last city
}