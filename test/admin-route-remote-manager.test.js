"use strict";

const { assert, fs, os, path, test, createSmtpTestServer, startServer, stopServer,
  createAdminSession, loadAdminConfig, getSetCookies, getCookieValue, decodeQuotedPrintable } = require("./admin-route-helpers");

test("invites an admin-only manager without contact details and opens the selected language on first sign-in", async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "shynli-remote-manager-"));
  let smtp, server;
  try {
    smtp = await createSmtpTestServer();
    const env = {
      ADMIN_MASTER_SECRET: "admin_secret_test",
      ADMIN_STAFF_STORE_PATH: path.join(dir, "staff.json"),
      ADMIN_USERS_STORE_PATH: path.join(dir, "users.json"),
      ACCOUNT_INVITE_EMAIL_FROM: "invite@example.test",
      ACCOUNT_INVITE_SMTP_HOST: smtp.host,
      ACCOUNT_INVITE_SMTP_PORT: String(smtp.port),
      ACCOUNT_INVITE_SMTP_REQUIRE_TLS: "0",
      SUPABASE_URL: "", SUPABASE_SERVICE_ROLE_KEY: "", GHL_API_KEY: "", GHL_LOCATION_ID: "",
    };
    server = await startServer({ env });
    const admin = `shynli_admin_session=${await createAdminSession(server.baseUrl, loadAdminConfig(env))}`;
    const post = (route, fields, cookie = admin) => fetch(server.baseUrl + route, {
      method: "POST", redirect: "manual",
      headers: { cookie, "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams(fields),
    });
    const email = "remote-manager@example.test";
    const manager = { action: "create_user", name: "Remote Manager", role: "manager", status: "active",
      staffStatus: "active", email, interfaceLanguage: "en", isEmployee: "0" };
    const unavailable = await post("/admin/settings", { ...manager, isEmployee: "1" });
    assert.match(unavailable.headers.get("location"), /notice=user-error/);
    assert.equal(smtp.messages.length, 0);

    const created = await post("/admin/settings", manager);
    assert.equal(created.status, 303);
    assert.match(created.headers.get("location"), /notice=user-created-email-sent/);
    const usersPage = await fetch(server.baseUrl + "/admin/settings?section=users", { headers: { cookie: admin } });
    const settings = await usersPage.text();
    assert.ok(settings.includes('name="interfaceLanguage"'), "initial language is selectable");
    const { users } = JSON.parse(await fs.readFile(env.ADMIN_USERS_STORE_PATH, "utf8"));
    const { staff } = JSON.parse(await fs.readFile(env.ADMIN_STAFF_STORE_PATH, "utf8"));
    assert.equal(users.length, 1);
    const user = users[0];
    assert.equal(user.role, "manager");
    assert.equal(user.isEmployee, false);
    assert.equal(user.phone, "");
    assert.equal(user.interfaceLanguage, "en");
    assert.equal(user.emailVerificationRequired, true);
    assert.equal(staff.find(record => record.id === user.staffId).address, "");
    assert.equal(smtp.messages.length, 1);
    const invite = decodeQuotedPrintable(smtp.messages[0].raw);
    assert.doesNotMatch(invite, /Contract|W-9|onboarding documents/i);
    const tokenUrl = new URL(invite.match(/https?:\/\/[^\s]+\/account\/verify-email\?token=[^\s=]+/)[0]);
    const verified = await fetch(server.baseUrl + tokenUrl.pathname + tokenUrl.search, { redirect: "manual" });
    assert.equal(verified.status, 303);
    const setup = getCookieValue(getSetCookies(verified), "shynli_user_password_setup");
    assert.ok(setup);
    const signedIn = await post("/account/login", {
      action: "setup-first-password", email, newPassword: "TestManager2026!", confirmPassword: "TestManager2026!",
    }, `shynli_user_password_setup=${setup}`);
    assert.equal(signedIn.status, 303);
    assert.equal(signedIn.headers.get("location"), "/admin");
    const token = getCookieValue(getSetCookies(signedIn), "shynli_user_session");
    assert.ok(token);
    const orders = await fetch(server.baseUrl + "/admin/orders", { headers: { cookie: `shynli_user_session=${token}` } });
    assert.equal(orders.status, 200);
    const ordersHtml = await orders.text();
    assert.ok(ordersHtml.includes('<html lang="en">'));
    assert.ok(ordersHtml.includes(">Orders</h1>"));
    const account = await fetch(server.baseUrl + "/account", { headers: { cookie: `shynli_user_session=${token}` }, redirect: "manual" });
    assert.equal(account.headers.get("location"), "/admin");
  } finally {
    if (server) await stopServer(server.child);
    if (smtp) await smtp.close();
    await fs.rm(dir, { recursive: true, force: true });
  }
});
