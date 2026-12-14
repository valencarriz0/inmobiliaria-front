export function paginationFor(total: number, page = 1, limit = 20) {
  return { page, limit, total, totalPages: Math.ceil(total / limit) };
}
