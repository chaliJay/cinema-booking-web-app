export function minAge(rating) {
  const m = String(rating || "").match(/\d+/);
  return m ? Number(m[0]) : 0;
}

// 15+ and 18+ movies need the warning
export const needsAgeWarning = (movie) => minAge(movie?.age_rating) >= 15;

// children under 12 cannot be admitted to 15+ / 18+ movies
export const childrenAllowed = (movie) => minAge(movie?.age_rating) < 15;
