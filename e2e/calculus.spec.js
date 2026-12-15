import { expect, test } from "@playwright/test";

test("grades a solo calculus quiz from the home page", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Get started" }).click();
  await page.getByRole("link", { name: "Calculus" }).click();
  await expect(page.getByRole("heading", { name: "What is the derivative of 2x² at x = 3?" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Submit quiz" })).toBeDisabled();

  const selections = ["12", "2", "18", "6", "24", "8", "30", "10", "36", "12"];
  for (const [index, answer] of selections.entries()) {
    await page.getByRole("button", { name: answer, exact: true }).click();
    if (index < selections.length - 1) await page.getByRole("button", { name: "Next" }).click();
  }
  await page.getByRole("button", { name: "Submit quiz" }).click();
  await expect(page.getByRole("status")).toHaveText("Your score: 9 / 10");
  for (let index = 0; index < 8; index++) await page.getByRole("button", { name: "Previous" }).click();
  await expect(page.getByRole("button", { name: "4 (correct)" })).toBeVisible();
  await expect(page.getByRole("button", { name: "2 (your choice)" })).toBeVisible();
});

test("keeps solo arithmetic playable when its API is blocked", async ({ page }) => {
  await page.route("**/quiz/division", (route) => route.abort());
  await page.goto("/choiceScreen");
  await page.getByRole("link", { name: "Division" }).click();
  await expect(page.getByRole("status")).toHaveText("You're practicing offline. Multiplayer is unavailable.");
  await expect(page.getByRole("heading", { name: /What is \d+ ÷ \d+\?/ })).toBeVisible();
  await expect(page.getByRole("group", { name: "Answer choices" }).getByRole("button")).toHaveCount(4);
});
