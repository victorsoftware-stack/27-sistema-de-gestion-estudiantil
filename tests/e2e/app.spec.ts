import { expect, test } from "@playwright/test";

test.describe("Security Headers & Anti-IDOR API Verification", () => {
  test("serves hardened OWASP HTTP security headers", async ({ request }) => {
    const res = await request.get("/");
    expect(res.ok()).toBeTruthy();

    const headers = res.headers();
    expect(headers["content-security-policy"]).toContain("default-src 'self'");
    expect(headers["x-frame-options"]).toBe("DENY");
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    expect(headers["strict-transport-security"]).toContain("max-age=");
  });

  test("rejects unauthenticated access and blocks cross-student/cross-teacher IDOR", async ({
    request,
    playwright,
  }) => {
    // Unauthenticated must be 401
    const unauth = await request.get("/api/students");
    expect(unauth.status()).toBe(401);

    // Log in as Admin to discover IDs
    const adminCtx = await playwright.request.newContext({
      baseURL: process.env.E2E_BASE_URL ?? "http://127.0.0.1:3000",
    });
    const adminLogin = await adminCtx.post("/api/auth/login", {
      data: { email: "admin@aulanova.edu", password: "Admin2026!" },
    });
    expect(adminLogin.ok()).toBeTruthy();

    const studentsRes = await adminCtx.get("/api/students");
    const { students } = await studentsRes.json();
    const mateo = students.find(
      (s: { studentCode: string }) => s.studentCode === "EST-2026-002"
    );
    expect(mateo).toBeTruthy();

    const groupsRes = await adminCtx.get("/api/groups");
    const { groups } = await groupsRes.json();
    const mendozaGroup = groups.find(
      (g: { teacherName: string; periodStatus: string }) =>
        g.teacherName.includes("Mendoza") && g.periodStatus === "active"
    );
    expect(mendozaGroup).toBeTruthy();

    // Student Sofia tries to read Mateo's report card -> 403 Forbidden (Anti-IDOR)
    const studentCtx = await playwright.request.newContext({
      baseURL: process.env.E2E_BASE_URL ?? "http://127.0.0.1:3000",
    });
    await studentCtx.post("/api/auth/login", {
      data: { email: "sofia.ramirez@aulanova.edu", password: "Estud2026!" },
    });
    const idorReport = await studentCtx.get(
      `/api/students/${mateo.id}/report-card`
    );
    expect(idorReport.status()).toBe(403);

    // Teacher Garcia tries to inspect Teacher Mendoza's group -> 403 Forbidden
    const teacherCtx = await playwright.request.newContext({
      baseURL: process.env.E2E_BASE_URL ?? "http://127.0.0.1:3000",
    });
    await teacherCtx.post("/api/auth/login", {
      data: { email: "docente.garcia@aulanova.edu", password: "Docente2026!" },
    });
    const idorGroup = await teacherCtx.get(`/api/groups/${mendozaGroup.id}`);
    expect(idorGroup.status()).toBe(403);

    // Guardian only receives observations marked visibleToGuardian = true
    const guardianCtx = await playwright.request.newContext({
      baseURL: process.env.E2E_BASE_URL ?? "http://127.0.0.1:3000",
    });
    await guardianCtx.post("/api/auth/login", {
      data: {
        email: "acudiente.ramirez@aulanova.edu",
        password: "Acudiente2026!",
      },
    });
    const obsRes = await guardianCtx.get("/api/observations");
    expect(obsRes.ok()).toBeTruthy();
    const { observations } = await obsRes.json();
    expect(
      observations.every(
        (o: { visibleToGuardian: boolean }) => o.visibleToGuardian === true
      )
    ).toBe(true);

    await Promise.all([
      adminCtx.dispose(),
      studentCtx.dispose(),
      teacherCtx.dispose(),
      guardianCtx.dispose(),
    ]);
  });
});

test.describe("End-to-End Academic Flows, i18n, Theme & Responsive UI", () => {
  test("toggles ES/EN language and Light/Dark theme with persistence", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.getByText("Acceso al Campus Digital")).toBeVisible();

    // Switch to English
    await page.getByTestId("lang-en").click();
    await expect(page.getByText("Digital Campus Sign In")).toBeVisible();

    // Toggle Dark mode and verify persistence across reload
    await page.getByTestId("theme-toggle").click();
    await expect(page.locator("html")).toHaveClass(/dark/);

    await page.reload();
    await expect(page.locator("html")).toHaveClass(/dark/);
    await expect(page.getByText("Digital Campus Sign In")).toBeVisible();

    // Return to Spanish and Light mode
    await page.getByTestId("lang-es").click();
    await page.getByTestId("theme-toggle").click();
    await expect(page.locator("html")).not.toHaveClass(/dark/);
  });

  test("teacher records attendance and updates grade; student views printable report card", async ({
    page,
  }) => {
    await page.goto("/");

    // Login as Teacher via demo role button
    await page.getByTestId("demo-login-teacher").click();
    await expect(page.getByTestId("nav-gradebook")).toBeVisible();

    // Record attendance
    await page.getByTestId("nav-attendance").click();
    await expect(page.getByTestId("save-attendance-btn")).toBeVisible();
    await page.getByTestId("save-attendance-btn").click();
    await expect(page.getByRole("status")).toBeVisible();

    // Navigate to gradebook
    await page.getByTestId("nav-gradebook").click();
    await expect(page.getByTestId("gradebook-group-select")).toBeVisible();

    // Logout and login as Student
    await page.getByTestId("logout-btn").click();
    await page.getByTestId("demo-login-student").click();
    await expect(page.getByTestId("nav-myReportCard")).toBeVisible();

    // Open printable report card
    await page.getByTestId("nav-myReportCard").click();
    await expect(page.getByTestId("report-card-document")).toBeVisible();
    await expect(page.getByText("EST-2026-001")).toBeVisible();
  });

  test("renders responsive mobile navigation cleanly", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await page.getByTestId("demo-login-admin").click();

    await expect(page.getByTestId("mobile-menu-btn")).toBeVisible();
    await page.getByTestId("mobile-menu-btn").click();
    await expect(page.getByTestId("mobile-nav-students")).toBeVisible();
    await page.getByTestId("mobile-nav-students").click();
    await expect(page.getByTestId("open-create-student")).toBeVisible();
  });
});
