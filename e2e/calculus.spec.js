import { expect, test } from "@playwright/test";

async function expectReadableReviewAnswer(answer) {
  await expect(answer).toBeDisabled();
  const contrast = await answer.evaluate((element) => {
    const { color, backgroundColor } = getComputedStyle(element);
    const luminance = (rgb) => {
      const [r, g, b] = rgb.match(/\d+/g).map((component) => {
        const value = Number(component) / 255;
        return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const [dark, light] = [luminance(color), luminance(backgroundColor)].sort((a, b) => a - b);
    return (light + 0.05) / (dark + 0.05);
  });
  expect(contrast).toBeGreaterThanOrEqual(4.5);
}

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
  await expectReadableReviewAnswer(page.getByRole("button", { name: "4 (correct)" }));
  await expectReadableReviewAnswer(page.getByRole("button", { name: "2 (your choice)" }));

  for (let index = 0; index < 5; index++) await page.getByRole("button", { name: "Next" }).click();
  await expectReadableReviewAnswer(page.getByRole("button", { name: "30 (correct) (your choice)" }));
});

test("keeps solo arithmetic playable when its API is blocked", async ({ page }) => {
  await page.route("**/quiz/division", (route) => route.abort());
  await page.goto("/choiceScreen");
  await page.getByRole("link", { name: "Division" }).click();
  await expect(page.getByRole("status")).toHaveText("You're practicing offline. Multiplayer is unavailable.");
  await expect(page.getByRole("heading", { name: /What is \d+ ÷ \d+\?/ })).toBeVisible();
  await expect(page.getByRole("group", { name: "Answer choices" }).getByRole("button")).toHaveCount(4);
});
