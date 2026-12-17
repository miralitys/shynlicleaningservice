"use strict";

const {
  assert, fs, os, path, test, startServer, stopServer, getSetCookies, getCookieValue,
} = require("./admin-route-helpers");
const { hashPassword } = require("../lib/admin-auth");
const { Script } = require("node:vm");

test("My Settings persists language for the signed-in account only", async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "shynli-language-"));
  const usersPath = path.join(dir, "users.json");
  const password = "TestLanguage123!";
  const users = [
    { id: "manager-en", staffId: "staff-en", email: "en@example.test", role: "manager" },
    { id: "manager-ru", staffId: "staff-ru", email: "ru@example.test", role: "manager" },
    { id: "viewer", staffId: "staff-viewer", email: "viewer@example.test", role: "viewer" },
  ].map(user => ({ ...user, passwordHash: hashPassword(password), status: "active" }));
  await fs.writeFile(usersPath, JSON.stringify({ users }));
  let server;
  try {
    server = await startServer({ env: {
      ADMIN_MASTER_SECRET: "admin_secret_test",
      ADMIN_LOGIN_RATE_LIMIT_MAX_REQUESTS: "20",
      ADMIN_USERS_STORE_PATH: usersPath,
      SUPABASE_URL: "", SUPABASE_SERVICE_ROLE_KEY: "", GHL_API_KEY: "", GHL_LOCATION_ID: "",
    } });
    const post = (route, body, cookie = "", headers = {}) => fetch(server.baseUrl + route, {
      method: "POST", redirect: "manual",
      headers: { "content-type": "application/x-www-form-urlencoded", cookie, ...headers },
      body: new URLSearchParams(body),
    });
    const login = async (email) => {
      const res = await post("/admin/login", { email, password });
      assert.equal(res.status, 303);
      assert.equal(res.headers.get("location"), "/admin");
      const token = getCookieValue(getSetCookies(res), "shynli_user_session");
      assert.ok(token);
      return `shynli_user_session=${token}`;
    };
    const page = async (route, cookie) => {
      const res = await fetch(server.baseUrl + route, { headers: { cookie }, redirect: "manual" });
      assert.equal(res.status, 200, route);
      return res.text();
    };

    const first = await login(users[0].email);
    const second = await login(users[1].email);
    assert.match(await page("/admin", first), /href="\/admin\/my-settings"[^>]*>Мои настройки/);
    assert.match(await page("/admin/my-settings", first), /<option value="ru" selected>Русский/);

    const save = await post("/admin/my-settings", {
      language: "en", userId: users[1].id, role: "admin",
    }, first, { origin: server.baseUrl });
    assert.equal(save.status, 303);
    assert.equal(save.headers.get("location"), "/admin/my-settings?saved=1");
    assert.match(await page("/admin/my-settings?saved=1", first), /<option value="en" selected>English/);

    const relogin = await login(users[0].email);
    const [english, russian] = await Promise.all([page("/admin", relogin), page("/admin", second)]);
    assert.match(english, /<html lang="en">/);
    assert.match(english, /<h1[^>]*>Dashboard<\/h1>/);
    assert.match(russian, /<html lang="ru">/);
    assert.match(russian, /<h1[^>]*>Дашборд<\/h1>/);
    for (const [route, heading] of [
      ["/admin/orders", "Orders"], ["/admin/clients", "Clients"],
      ["/admin/quote-ops?section=tasks", "Tasks"], ["/admin/quote-ops?section=archive", "Request archive"],
      ["/admin/staff?section=calendar", "Staff"], ["/admin/staff?section=assignments", "Staff"],
      ["/admin/payroll", "Payroll"], ["/admin/messages", "Messages"],
    ]) {
      const html = await page(route, relogin);
      assert.ok(html.includes(`>${heading}</h1>`), `${route}: English heading`);
      assert.ok(html.includes('<html lang="en">'), `${route}: English layout`);
      for (const [, script] of html.matchAll(/<script(?: [^>]*)?>([\s\S]*?)<\/script>/gi)) {
        if (script.trim()) new Script(script, { filename: route });
      }
    }
    const taskForm = await page("/admin/quote-ops?section=tasks&fragment=create-task-dialog", relogin);
    assert.ok(taskForm.includes("Create task"), "asynchronously loaded task form uses the same language");

    assert.equal((await post("/admin/my-settings", { language: "fr" }, first)).status, 400);
    assert.equal((await post("/admin/my-settings", { language: "ru" }, first,
      { origin: "https://unrelated.example" })).status, 403);
    assert.equal((await post("/admin/my-settings", { language: "ru" })).headers.get("location"), "/admin/login");

    const viewer = await login(users[2].email);
    assert.equal((await post("/admin/my-settings", { language: "en" }, viewer)).status, 303);
    assert.match(await page("/admin/my-settings", viewer), /<html lang="en">/);
    const blocked = await fetch(server.baseUrl + "/admin/settings", { headers: { cookie: viewer }, redirect: "manual" });
    assert.equal(blocked.headers.get("location"), "/admin");

    const { users: saved } = JSON.parse(await fs.readFile(usersPath, "utf8"));
    assert.deepEqual(saved.map(({ id, role, interfaceLanguage }) => [id, role, interfaceLanguage]),
      [["manager-en", "manager", "en"], ["manager-ru", "manager", "ru"], ["viewer", "viewer", "en"]]);
    for (const user of users) assert.equal(saved.find(item => item.id === user.id).passwordHash, user.passwordHash);
    assert.equal((await post("/admin/my-settings", { language: "ru" }, first,
      { origin: server.baseUrl.replace(/^http:/, "https:"), "x-forwarded-proto": "https" })).status, 303);
    assert.match(await page("/admin", relogin), /<html lang="ru">/);
  } finally {
    if (server) await stopServer(server.child);
    await fs.rm(dir, { recursive: true, force: true });
  }
});
