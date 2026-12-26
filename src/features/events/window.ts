/**
 * How long a link works. One with a date closes at midnight when that day ends in India, whether or not
 * it was locked beforehand. `revoked_at` replaces that closing time: 24 hours from being marked ready when there is
 * no day left to wait for, 24 hours from being reopened, or 'infinity' when the owner turned expiry off.
 *
 * These are SQL so that every query uses the same rule. They expect the table to be called `c`.
 */
const DAY_ENDS = `((c.occurs_on + 1)::timestamp at time zone 'Asia/Kolkata')`;

/** The last fallback covers undated pages marked ready before links expired. */
export const CLOSES = `coalesce(c.revoked_at, ${DAY_ENDS}, coalesce(c.forwarded_at, c.created_at) + interval '24 hours')`;

/** The closing time in milliseconds, or null for never. */
export const CLOSES_AT = `(case when ${CLOSES} = 'infinity' then null else extract(epoch from ${CLOSES}) * 1000 end)::float8`;

/** What `revoked_at` becomes when a link starts working. `now` is a parameter such as "$2". */
export const startWindow = (now: string) =>
  `case when ${DAY_ENDS} > ${now}::timestamptz then null else ${now}::timestamptz + interval '24 hours' end`;
