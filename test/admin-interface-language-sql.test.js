"use strict";

const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");

let pgBin;
try { pgBin = execFileSync("pg_config", ["--bindir"], { encoding: "utf8" }).trim(); } catch {}

test("language migration is additive and only account rows can store a preference", {
  skip: !pgBin || process.getuid?.() === 0 ? "Local PostgreSQL binaries and an unprivileged user are required" : false,
}, t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "shynli-language-pg-"));
  const db = path.join(root, "db");
  const run = (cmd, args, input) => execFileSync(path.join(pgBin, cmd), args, { encoding: "utf8", input, stdio: ["pipe", "pipe", "pipe"] });
  let started = false;
  t.after(() => {
    if (started) run("pg_ctl", ["-D", db, "-m", "immediate", "stop"]);
    fs.rmSync(root, { recursive: true, force: true });
  });
  run("initdb", ["-D", db, "-A", "trust", "-U", "language_qa", "--no-locale"]);
  run("pg_ctl", ["-D", db, "-l", path.join(root, "postgres.log"), "-o", `-k ${root} -h '' -p 55460`, "start"]);
  started = true;
  const sql = input => run("psql", ["-X", "-h", root, "-p", "55460", "-U", "language_qa", "-d", "postgres", "-v", "ON_ERROR_STOP=1", "-Atq"], input).trim();
  const migration = fs.readFileSync(path.join(__dirname, "../supabase/admin_user_interface_language.sql"), "utf8");
  sql(`create table admin_users (id text primary key, role text not null);
       create table quote_ops_entries (id text primary key, kind text not null, payload_for_retry jsonb);
       insert into admin_users values ('user', 'manager');
       insert into quote_ops_entries values ('order', 'quote_submission', '{"total":191}'),
         ('account', 'admin_user_account', '{"role":"manager"}');`);
  sql(`${migration}\n${migration}`);
  sql("update admin_users set interface_language = 'en' where id = 'user'; update quote_ops_entries set interface_language = 'en' where id = 'account';");
  assert.throws(() => sql("update quote_ops_entries set interface_language = 'en' where id = 'order';"), /check constraint/);
  assert.throws(() => sql("update admin_users set interface_language = 'fr';"), /check constraint/);
  assert.equal(sql("select role, interface_language from admin_users;"), "manager|en");
  assert.equal(sql("select id, payload_for_retry, interface_language from quote_ops_entries order by id;"),
    'account|{"role": "manager"}|en\norder|{"total": 191}|');
  sql(`create table other_users (id text); create table other_ledger (kind text not null);
       set shynli.admin_users_table = 'other_users'; set shynli.quote_ops_table = 'other_ledger';\n${migration}`);
  assert.equal(sql("select count(*) from information_schema.columns where table_name in ('other_users', 'other_ledger') and column_name = 'interface_language';"), "2");
});
