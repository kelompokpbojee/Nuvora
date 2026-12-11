const fs = require("node:fs");
for (const f of [
  "src/lib/db/supabase-store.ts",
  "src/lib/db/aux-store.ts",
]) {
  let s = fs.readFileSync(f, "utf8");
  const before = s;
  s = s.replace(/newId\("[a-z]+_"\)/g, "newId()");
  fs.writeFileSync(f, s);
  console.log(f, before === s ? "no change" : "updated");
}
