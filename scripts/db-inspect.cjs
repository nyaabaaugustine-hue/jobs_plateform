// Inspect recent users (proof of register/sync mapping).
const { readFileSync } = require('fs');
const env = readFileSync('.env', 'utf8');
const m = env.match(/DATABASE_URL\s*=\s*"?([^"\n]+)"?/);
if (!m) {
  console.error('DATABASE_URL not found in .env');
  process.exit(1);
}
const pg = require('postgres');
const postgres = typeof pg === 'function' ? pg : pg.default;
const sql = postgres(m[1], { max: 1 });
sql`select id, email, name, role, auth_id, created_at, updated_at from users where email like 'smoke%' or created_at > now() - interval '3 hours' order by created_at desc limit 12`
  .then((rows) => {
    console.log(JSON.stringify(rows, null, 1));
    return sql.end();
  })
  .catch((e) => {
    console.error('ERR', e.message);
    process.exit(1);
  });
