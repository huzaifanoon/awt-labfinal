import { expect, test, type Page } from "@playwright/test";

async function login(page: Page, username: string) {
  await page.getByLabel("Username").fill(username);
  await page.getByLabel("Password").fill("pass1234");
  await page.getByRole("button", { name: "Log in" }).click();
  await page.waitForURL((url) => url.pathname !== "/login");
}

test("student1 logs in, books a slot and sees it in the list", async ({ page }) => {
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login\?callbackUrl=/);
  await login(page, "student1");
  await expect(page).toHaveURL(/\/dashboard$/);

  const reason = `Sore throat ${Date.now()}`;
  await page.getByLabel("Clinic slot").selectOption("7");
  await page.getByLabel("Reason for visit").fill(reason);
  await page.getByRole("button", { name: "Book appointment" }).click();

  const item = page.getByRole("listitem").filter({ hasText: reason });
  await expect(item).toContainText("pending"); // no longer "Saving…", so the API accepted it
  await page.reload();
  await expect(item).toBeVisible();

  // The cached detail page was rebuilt after the booking.
  await page.goto("/resources/7");
  await expect(page.getByText("Taken")).toBeVisible();
});

test("a taken slot appears at once, is rolled back, and shows the API message", async ({ page }) => {
  await page.goto("/login?callbackUrl=/dashboard");
  await login(page, "student1");
  await page.getByLabel("Clinic slot").selectOption("2");
  await page.getByLabel("Reason for visit").fill("Tooth check");

  // Hold the request, so the optimistic entry can be seen before the answer arrives.
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/api/bookings", async (route) => {
    if (route.request().method() === "POST") await held;
    await route.continue();
  });
  await page.getByRole("button", { name: "Book appointment" }).click();
  const item = page.getByRole("listitem").filter({ hasText: "Tooth check" });
  await expect(item).toContainText("Saving…");

  release();
  await expect(page.locator("form").getByRole("alert")).toContainText("Slot already taken");
  await expect(item).toHaveCount(0);
});

test("only staff can open the staff desk", async ({ page }) => {
  await page.goto("/login?callbackUrl=/dashboard");
  await login(page, "student1");
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.goto("/staff");
  await expect(page).toHaveURL(/\/forbidden$/);
  await expect(page.getByRole("heading", { name: "This desk is for clinic staff." })).toBeVisible();
  const patch = await page.request.patch("/api/staff/bookings/any", { data: { status: "confirmed" } });
  expect(patch.status()).toBe(403);

  await page.context().clearCookies();
  await page.goto("/staff");
  await login(page, "staff1");
  await expect(page.getByRole("heading", { name: "Staff desk" })).toBeVisible();
  const row = page.getByRole("row").filter({ hasText: "Knee pain" });
  await row.getByRole("button", { name: "Confirm" }).click();
  await expect(row).toContainText("confirmed");
});

test("unknown slot returns the custom 404 page with the footer", async ({ page }) => {
  expect((await page.goto("/resources/does-not-exist"))?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "There is no room behind this door." })).toBeVisible();
  await expect(page.getByRole("contentinfo")).toContainText("Muhammad Huzaifa, FA23-BCS-113");
});
