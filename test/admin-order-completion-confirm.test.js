"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { renderAdminLayoutMarkup } = require("../lib/admin/render-shared-layout");
const { runWithAdminLanguage } = require("../lib/admin/interface-language");

function getCompletionCheck(language) {
  const source = runWithAdminLanguage(language, () => renderAdminLayoutMarkup("Orders", "", {}, String));
  const translation = source.match(/const adminText = [^\n]+;/)[0];
  const start = source.indexOf('          const completionStatus =');
  const end = source.indexOf('          if (form.getAttribute("data-admin-save-confirm")', start);
  return new Function("form", "event", "window", `${translation}\n${source.slice(start, end)}`);
}

const checkCompletion = getCompletionCheck("ru");

for (const payment of ["unpaid", "partial", "paid"]) {
  for (const approved of [false, true]) {
    test(`completion with ${payment}, confirmation ${approved}`, () => {
      let prompts = 0;
      let prevented = false;
      const form = {
        getAttribute: (name) => name === "data-admin-completion-status" ? "scheduled" : payment,
        elements: { namedItem: (name) => name === "orderStatus" ? { value: "completed" } : null },
      };
      checkCompletion(form, {
        preventDefault() { prevented = true; },
        stopImmediatePropagation() {},
      }, {
        confirm(message) {
          prompts += 1;
          assert.equal(message, "Оплата не проставлена. Точно завершить?");
          return approved;
        },
      });
      assert.equal(prompts, payment === "paid" ? 0 : 1);
      assert.equal(prevented, payment !== "paid" && !approved);
    });
  }
}

test("saving an already completed order does not ask again", () => {
  checkCompletion({
    getAttribute: () => "completed",
    elements: { namedItem: () => ({ value: "completed" }) },
  }, {}, { confirm() { assert.fail("Unexpected confirmation"); } });
});

test("the English unpaid-order warning still prevents completion when declined", () => {
  let prevented = false;
  getCompletionCheck("en")({
    getAttribute: (name) => name === "data-admin-completion-status" ? "scheduled" : "unpaid",
    elements: { namedItem: () => ({ value: "completed" }) },
  }, { preventDefault() { prevented = true; }, stopImmediatePropagation() {} }, {
    confirm(message) {
      assert.equal(message, "This order is not marked paid. Complete it anyway?");
      return false;
    },
  });
  assert.equal(prevented, true);
});
