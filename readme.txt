to run the database
npx drizzle-kit studio

to run the website
npx wrangler dev

to view live database
npx wrangler d1 execute strongtrack-db --remote --command="SELECT id, email, first_name FROM users"

to find total data used (run this is drizzle sql script section)
SELECT
  page_count * page_size AS total_size_bytes
FROM
  pragma_page_count (),
  pragma_page_size ();

  used data as of 02-05-2026 
  28672 bytes

for backing up data 
npx wrangler d1 export strongtrack-db --remote --output=backup-may2.sql
for restoring it
npx wrangler d1 execute strongtrack-db --remote --file=backup-may2.sql
with timestamp
npx wrangler d1 time-travel restore strongtrack-db --timestamp="2026-05-02T21:55:00Z"