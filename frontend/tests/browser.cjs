const { chromium } = require("playwright-core"),
  fs = require("fs");
(async () => {
  const browser = await chromium.launch({
    channel: "chrome",
    executablePath:
      "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
    headless: true,
  });
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message.slice(0, 130)));
  page.on("console", (e) => {
    if (e.type() === "error") errors.push(e.text().slice(0, 110));
  });
  page.setDefaultTimeout(12000);
  const label = (x) => page.getByLabel(x, { exact: true });
  const click = (x) =>
    page.getByRole("button", { name: x, exact: true }).click();
  const fill = (x, v) => label(x).fill(v);
  const choose = (x, v) => label(x).selectOption({ label: v });
  const base = "http://127.0.0.1:5174";
  async function shot(name, width) {
    await page.setViewportSize({ width, height: 900 });
    await page.waitForTimeout(450);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - innerWidth,
    );
    console.log(name, overflow);
    if (overflow > 1) errors.push(name + " overflow");
    await page.screenshot({ path: process.env.SHOTS + "/" + name + ".png" });
  }
  const final = process.env.CGT_BROWSER_FINAL;
  const check = (name) => final === "all" || final?.split(",").includes(name);
  try {
    const icon = page.waitForResponse(
      (r) => r.url().endsWith("/ascent-v3.svg"),
      { timeout: 12000 },
    );
    await page.goto(base);
    if (
      !(await icon).ok() ||
      !(await page.title()).includes("Career Growth Tracker AI")
    )
      throw Error("Brand metadata failed");
    await page.reload();
    await page
      .locator('link[rel=icon][href="/ascent-v3.svg"]')
      .waitFor({ state: "attached" });
    await page.getByText("API connected", { exact: false }).waitFor();
    for (const w of process.env.CGT_BROWSER_PLATFORM === "assistant"
      ? []
      : [1440, 768, 375])
      await shot("home" + w, w);
    await click("Next example");
    await page.locator(".float").getByText("Data Scientist").waitFor();
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.locator("#product").scrollIntoViewIfNeeded();
    await shot("workflow", 1440);
    await page.locator("#preview").scrollIntoViewIfNeeded();
    await shot("preview", 1440);
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    await page.setViewportSize({ width: 375, height: 900 });
    await click("Menu");
    await page.getByText("Get started", { exact: true }).click();
    await label("Email").waitFor();
    await shot("register", 375);
    const login = async (name) => {
      await fill("Email", process.env.EMAIL);
      await fill("Password", process.env.PASS);
      await click(name);
    };
    await login("Create account");
    await fill("Display name *", "Alex Demo");
    await choose("Professional status *", "Student");
    await choose("Experience level *", "Junior");
    await click("Next");
    await label("Highest qualification *").waitFor();
    await page.reload();
    await fill("Highest qualification *", "Degree");
    await click("Next");
    await fill("Skill name", "Design");
    await click("+ Add skill");
    await click("Next");
    await fill("Target role *", "Product designer");
    await choose("Work arrangement *", "Hybrid");
    await click("Next");
    await fill("Hours per week *", "6");
    await choose("Learning format *", "Projects");
    await fill("Target timeline *", "6 months");
    await click("Next");
    await shot("review", 375);
    await click("Complete onboarding");
    await page.getByText("Welcome, Alex Demo").waitFor();
    for (const w of [375, 768, 1440]) await shot("overview" + w, w);
    const link = async (name) =>
      page.getByRole("link", { name, exact: true }).click();
    if (final) {
      await page.keyboard.press("Control+k");
      await label("Jump to page").waitFor();
      await page.keyboard.press("Escape");
      if (check("career")) {
        await link("Resume Intelligence");
        await label("Choose file").waitFor({ state: "attached" });
        await shot("upload", 1440);
        await label("Choose file").setInputFiles({
          name: "demo.docx",
          mimeType: "application/octet-stream",
          buffer: Buffer.from(process.env.FIXTURE, "base64"),
        });
        await page.getByText("ANALYSIS COMPLETE").waitFor({ timeout: 55000 });
        await page.getByText("JavaScript", { exact: true }).click();
        await shot("analysis", 1440);
        await shot("analysis-mobile", 375);
        await click("Confirm & import");
        await page.getByText("confirmed", { exact: true }).waitFor();
        await page.setViewportSize({ width: 1440, height: 900 });
        await link("Open skill inventory");
        await label("Edit JavaScript").waitFor();
        await shot("skills", 1440);
        await click("Edit JavaScript");
        await page.locator('select[name="level"]').selectOption("Intermediate");
        await click("Save skill");
        await page
          .locator(".skillrow")
          .getByText("Intermediate", { exact: true })
          .waitFor();
        await shot("rated", 1440);
        await link("Overview");
        await page.getByText("Welcome, Alex Demo").waitFor();

        await link("Career Recommendations");
        await page.locator("article.role").first().waitFor();
        await page.locator(".role summary").first().click();
        await shot("roles", 1440);
        await link("Job Discovery");
        const listing = page
          .locator("article")
          .filter({ hasText: "Compare with my profile" })
          .first();
        await listing.locator("summary").click();
        await listing.getByRole("button", { name: "Calculate match" }).click();
        await listing.getByText(/Exact skill matches/).waitFor();
        await shot("remotive", 1440);
        await link("Career Simulator");
        await label("Alternative role").waitFor();
        await label("Alternative role").selectOption({ index: 2 });
        await click("Save career plan");
        await link("Learning Roadmap");
        await page
          .getByRole("heading", { name: "Adaptive study plan" })
          .waitFor();
      }
      if (check("education")) {
        await link("Learning Studio");
        await click("Save study note");
        await shot("learning", 1440);
        await shot("learning-mobile", 375);
        await page.setViewportSize({ width: 1440, height: 900 });
        await link("Exam Center");
        await click("Start session");
        await page.locator(".choice").first().click();
        await click("Mark for review");
        await shot("timed", 1440);
        page.once("dialog", (d) => d.accept());
        await click("Submit answers");
        await page.getByText("Attempt history").waitFor();
        await shot("results", 1440);

        await link("Progress Analytics");
        await page
          .getByRole("heading", { name: "Progress Analytics" })
          .waitFor();
        await shot("analytics", 1440);
      }
    }
    if (process.env.CGT_BROWSER_PLATFORM === "assistant") {
      await link("AI Career Assistant");
      await click("Learn React");
      await click("Search locally");
      await page.locator(".turn summary").first().click();
      await shot("assistant", 1440);
      await shot("assistant-mobile", 375);
      return;
    }
    if (process.env.CGT_BROWSER_PLATFORM === "1") {
      await page.route("**/studio/openings", (r) => r.fulfill({ json: [] }));
      await page.keyboard.press("Control+k");
      await label("Jump to page").waitFor();
      await page.keyboard.press("Escape");
      await link("Resume Intelligence");
      await label("Choose file").waitFor({ state: "attached" });
      await shot("upload", 1440);
      await label("Choose file").setInputFiles({
        name: "demo.docx",
        mimeType: "application/octet-stream",
        buffer: Buffer.from(process.env.FIXTURE, "base64"),
      });
      await page.getByText("ANALYSIS COMPLETE").waitFor({ timeout: 55000 });
      await page.getByText("JavaScript", { exact: true }).click();
      await link("Learning Studio");
      await click("Save study note");
      await shot("study", 768);
      await page.setViewportSize({ width: 1440, height: 900 });
      await link("Exam Center");
      await click("Start session");
      await page.locator(".choice").first().click();
      await click("Mark for review");
      await shot("timed", 1440);
      page.once("dialog", (d) => d.accept());
      await click("Submit answers");
      await page.getByText("Attempt history").waitFor();
      await link("AI Career Assistant");
      await click("Learn React");
      await click("Search locally");
      await page.locator(".turn summary").first().click();
      await shot("assistant", 1440);
      await shot("assistant-mobile", 375);
      await page.setViewportSize({ width: 1440, height: 900 });
      await link("Document Studio");
      await click("Save document");
      await page.getByText("Last saved").waitFor();
      await shot("document", 1440);
      await link("Interview Studio");
      await click("Start practice");
      await fill(
        "Your response",
        "I built a fictional React component and checked the result with keyboard tests.",
      );
      await click("Submit response");
      await page
        .getByRole("heading", { name: "Question 2" })
        .waitFor({ timeout: 40000 });
      await link("Overview");
      await click("Switch theme");
      await page.locator(".portal.dark").waitFor();
      await shot("dark", 1440);
      await shot("mobile", 375);
      await click("Toggle navigation");
      await link("Settings");
      await page.getByRole("heading", { name: "Settings" }).waitFor();
      await shot("settings", 375);
      await page.setViewportSize({ width: 1440, height: 900 });
      await click("Account menu");
      await page.getByRole("menuitem", { name: "Log out" }).click();
      await page.waitForURL("**/login");
      await shot("login", 1440);
      for (const path of [
        "features",
        "how-it-works",
        "technology",
        "explore",
        "resources",
        "about",
        "faq",
        "privacy",
        "contact",
      ]) {
        await page.goto(base + "/" + path);
        await page.locator(".journal").waitFor();
        await shot(path, ["technology", "explore"].includes(path) ? 1440 : 375);
      }
      return;
    }
    if (process.env.CGT_BROWSER_AUTOMATION === "1" || check("automation")) {
      if (!final || final === "all") {
        await link("Agent Command Center");
        await fill(
          "Task objective",
          "Prepare fictional React learning priorities",
        );
        await click("Run workflow");
        await page
          .getByText(
            "Prepare fictional React learning priorities · Completed",
            {
              exact: true,
            },
          )
          .waitFor();
        await shot("command45", 1440);
        await shot("command45-mobile", 375);
        await page.setViewportSize({ width: 1440, height: 900 });
        await link("Applications");
        await fill("Title", "Fictional frontend role");
        await fill("Company", "Example Studio");
        await click("Save application");
        await choose("Application", "Fictional frontend role");
        await fill("Exact recipient", "careers@example.com");
        await fill("Subject", "Fictional application");
        await fill("Complete message", "Fictional draft for verification.");
        await fill("Reason", "Inspect approval before local handoff");
        await click("Prepare for approval");
        await page
          .getByText("Fictional application · Pending", { exact: true })
          .click();
        page.once("dialog", (d) => d.accept());
        await click("Approve");
        await click("Prepare approved handoff");
        const destination = page.getByRole("link", {
          name: "Open approved destination ↗",
        });
        await destination.waitFor();
        if (
          !(await destination.getAttribute("href")).startsWith(
            "mailto:careers@example.com?",
          )
        )
          throw Error("Wrong draft destination");
        await shot("approval45", 1440);
      }
      await link("Task Center");
      await label("Allowed tool").waitFor();
      await fill("Title", "Fictional weekly report");
      await choose("Allowed tool", "Weekly report");
      if (final) await choose("Schedule timezone", "America/New_York");
      await fill("Start at scheduled local time", "2027-02-12T10:00");
      await page.getByLabel(/Permit this tool to read/).check();
      if (await page.locator("form:invalid").count()) {
        throw Error(
          "Invalid task fields: " +
            (await page
              .locator("form :invalid")
              .evaluateAll((nodes) =>
                nodes
                  .map((n) => n.getAttribute("aria-label") || n.type)
                  .join(", "),
              )),
        );
      }
      await click("Save task");
      await click("Run now");
      await page
        .getByText(/Completed ·/)
        .first()
        .waitFor();
      await shot("tasks45", 1440);
      await link("Career Digital Twin");
      await page
        .getByRole("heading", { name: "Confirmed and self-reported evidence" })
        .waitFor();
      await click("Generate weekly report");
      await page.getByText("Weekly report saved", { exact: true }).waitFor();
      await shot("twin45", 1440);
      console.log("Automation checkpoint verified");
      if (!final) return;
    }
    if (process.env.CGT_BROWSER_PERSONAL === "1" || check("personal")) {
      await link("Personal Library");
      await fill("Library title", "Fictional Quokka runbook");
      await fill(
        "Text to index",
        "A fictional Quokka rollout uses Redis for sessions. Compare counts during cutover and validate reconnect behavior.",
      );
      await click("Index document");
      await page
        .getByRole("button", { name: /Fictional Quokka runbook/ })
        .click();
      await page
        .getByRole("heading", { name: "Fictional Quokka runbook" })
        .waitFor();
      await shot("library44", 1440);
      await shot("library44-mobile", 375);
      await page.setViewportSize({ width: 1440, height: 900 });
      await link("Ask about this document ↗");
      await fill(
        "Career question",
        "What does the Quokka rollout do with Redis sessions?",
      );
      await click("Search locally");
      await page
        .locator(".turn")
        .getByText("Library excerpt")
        .first()
        .waitFor();
      await page
        .locator(".turn summary")
        .filter({ hasText: "Fictional Quokka runbook" })
        .first()
        .click();
      await shot("sources44", 1440);
      if (["1", "cancel"].includes(process.env.CGT_BROWSER_LIVE44)) {
        const enableAI = async () => {
          await page
            .getByLabel(/Send this question and selected context/)
            .check();
          await page
            .getByLabel(/Allow selected excerpts and personal context/)
            .check();
        };
        if (process.env.CGT_BROWSER_LIVE44 === "1") {
          await fill(
            "Career question",
            "Using the fictional Quokka runbook, write three short Markdown sections on Redis, reconnect and cutover checks.",
          );
          await enableAI();
          await click("Generate answer");
          await page
            .locator(".turn")
            .getByText("AI-selected excerpts", { exact: true })
            .first()
            .waitFor({ timeout: 45000 });
          await shot("live44", 1440);
        }
        await fill(
          "Career question",
          "Explain fictional cutover checks in three short Markdown sections using public notes.",
        );
        await label("Knowledge scope").selectOption("public");
        await page
          .getByLabel(/Send this question and selected context/)
          .check();
        await click("Generate answer");
        const draftVisible = await page
          .getByText("Draft · awaiting validation", { exact: true })
          .waitFor({ timeout: 6000 })
          .then(
            () => true,
            () => false,
          );
        console.log("Provider preview visible", draftVisible);
        if (
          await page
            .getByRole("button", { name: "Cancel response", exact: true })
            .isVisible()
        ) {
          await click("Cancel response");
          await page
            .getByText("Response cancelled.", { exact: false })
            .waitFor();
          await shot("cancel44", 1440);
        } else console.log("Provider completed before cancellation");
      }
      await link("Knowledge Graph");
      await click("Personal graph");
      await label("Relationship filter").waitFor();
      await shot("personalgraph44", 1440);
      await link("Interview Studio");
      await click("Start practice");
      if (final) {
        await page.getByText("Optional voice practice").click();
        const mic = page.getByRole("button", { name: "Start microphone" });
        console.log(
          "Voice controls",
          await mic.isVisible(),
          await page.getByRole("button", { name: "Read question" }).isVisible(),
        );
        if (await mic.isVisible()) {
          page.once("dialog", (d) => d.dismiss());
          await mic.click();
          await mic.waitFor();
        }
      }
      await label("Your response").fill(
        "I built a fictional React component and checked the result with keyboard tests.",
      );
      if (["1", "cancel"].includes(process.env.CGT_BROWSER_LIVE44))
        await page
          .getByLabel(/Send this response, question and selected excerpts/)
          .check();
      await click("Submit response");
      await page
        .getByRole("heading", { name: "Question 2" })
        .waitFor({ timeout: 40000 });
      if (["1", "cancel"].includes(process.env.CGT_BROWSER_LIVE44))
        await page
          .getByText("AI advisory · Question 1", { exact: true })
          .waitFor();
      await shot("interview44", 1440);
      await click("Finish session");
      console.log("Personal checkpoint verified");
      if (!final) return;
    }
    if (process.env.CGT_BROWSER_DOCUMENTS === "1" || check("documents")) {
      await link("Document Studio");
      const sample =
        "Fictional project notes\n\nമലയാളം പഠിക്കുന്നു. വിദ്യാർത്ഥികൾ സോഫ്റ്റ്‌വെയർ നിർമ്മിക്കുന്നു.\n\n";
      await fill("Document title", "Fictional bilingual résumé");
      await page
        .getByLabel("Section text", { exact: true })
        .first()
        .fill(sample.repeat(70));
      await click("Executive Prominent heading and section accents");
      if (!final) await click("Save document");
      await page.getByText(/Last saved/).waitFor();
      await shot("document43", 1440);
      await shot("document43-mobile", 375);
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.evaluate(() => {
        const open = window.open.bind(window);
        window.open = (...args) => {
          const w = open(...args);
          if (w) w.print = () => {};
          return w;
        };
      });
      const popupReady = page.waitForEvent("popup");
      await click("Save PDF via print");
      const pdf = await popupReady;
      await pdf.pdf({
        path: process.env.SHOTS + "/bilingual43.pdf",
        preferCSSPageSize: true,
        printBackground: true,
      });
      await pdf.close();
      const fileReady = page.waitForEvent("download");
      await click("Download saved DOCX");
      await (await fileReady).saveAs(process.env.SHOTS + "/bilingual43.docx");
      await fill("Document title", "Renamed");
      if (final) {
        await page.getByText(/Last saved · revision 2/).waitFor();
        await page.reload();
        await click("Renamed");
        await page.getByText(/Last saved · revision 2/).waitFor();
      }
      if (!final) await click("Save document");
      await page.getByText("Version history · 1", { exact: true }).click();
      page.once("dialog", (d) => d.accept());
      await click("Restore into editor");
      if (
        (await label("Document title").inputValue()) !==
        "Fictional bilingual résumé"
      )
        throw Error("Restore did not load the earlier title");
      if (final) {
        await page.getByText(/Restoration pending/).waitFor();
        await click("Save document");
        await page.getByText(/Last saved · revision 3/).waitFor();
      } else {
        await link("Career Simulator");
        await label("Alternative role").waitFor();
        await label("Alternative role").selectOption({ index: 2 });
        await shot("simulation43", 1440);
        await click("Save career plan");
        await link("Learning Roadmap");
        await page
          .getByRole("heading", { name: "Adaptive study plan" })
          .waitFor();
        await shot("adaptive43", 1440);
        console.log("Document checkpoint verified");
        return;
      }
    }
    if (final && final !== "all") return;
    if (final) {
      await link("Overview");
      await click("Switch theme");
      await page.locator(".portal.dark").waitFor();
      await shot("dark", 1440);
      await shot("mobile", 375);
      await click("Toggle navigation");
      await link("Settings");
      await page.getByRole("heading", { name: "Settings" }).waitFor();
      await page.setViewportSize({ width: 1440, height: 900 });
      await click("Account menu");
      await page.getByRole("menuitem", { name: "Log out" }).click();
      await page.waitForURL("**/login");
      await login("Log in");
      await page.getByText("Welcome, Alex Demo").waitFor();
      await click("Account menu");
      await page.getByRole("menuitem", { name: "Log out" }).click();
      await page.waitForURL("**/login");
      for (const path of [
        "features",
        "how-it-works",
        "technology",
        "explore",
        "resources",
        "about",
        "faq",
        "privacy",
        "contact",
      ]) {
        await page.goto(base + "/" + path);
        await page.locator(".journal").waitFor();
        await shot(path, path === "technology" ? 1440 : 375);
      }
      return;
    }
    if (process.env.CGT_BROWSER_LEARNING === "1") {
      await link("Learning Studio");
      await click("Save study note");
      await page
        .getByText("Configure exam for this lesson")
        .waitFor({ state: "attached" });
      await shot("learning42", 1440);
      await shot("learning42-mobile", 375);
      await page.setViewportSize({ width: 1440, height: 900 });
      await page
        .locator("details")
        .filter({ has: page.getByText("Configure exam for this lesson") })
        .last()
        .locator("summary")
        .first()
        .click();
      const popupPromise = page.waitForEvent("popup");
      await page.evaluate(() => {
        const original = window.open.bind(window);
        window.open = (...args) => {
          const child = original(...args);
          if (child) child.print = () => {};
          return child;
        };
      });
      await click("Print / PDF");
      const popup = await popupPromise;
      await popup.pdf({
        path: process.env.SHOTS + "/lesson42.pdf",
        format: "A4",
      });
      await popup.close();
      await link("Configure exam for this lesson ↗");
      await click("Start session");
      await page.locator(".choice").first().click();
      await shot("exam42", 1440);
      page.once("dialog", (d) => d.accept());
      await click("Submit answers");
      await page.getByRole("heading", { name: "Attempt history" }).waitFor();
      await link("AI Career Assistant");
      await click("Learn React");
      await click("Search locally");
      await page
        .locator(".turn")
        .getByText("Library excerpt")
        .first()
        .waitFor();
      await shot("assistant42", 1440);
      console.log("Learning checkpoint verified");
      return;
    }
    await link("Resume Intelligence");
    await label("Choose file").waitFor({ state: "attached" });
    await shot("upload", 1440);
    await label("Choose file").setInputFiles({
      name: "demo.docx",
      mimeType: "application/octet-stream",
      buffer: Buffer.from(process.env.FIXTURE, "base64"),
    });
    await page.getByText("ANALYSIS COMPLETE").waitFor({ timeout: 55000 });
    await page.getByText("JavaScript", { exact: true }).click();
    await shot("analysis", 1440);
    await shot("analysis-mobile", 375);
    await click("Confirm & import");
    await page.getByText("confirmed", { exact: true }).waitFor();
    await page.setViewportSize({ width: 1440, height: 900 });
    await link("Open skill inventory");
    await label("Edit JavaScript").waitFor();
    await shot("skills", 1440);
    await click("Edit JavaScript");
    await page.locator('select[name="level"]').selectOption("Intermediate");
    await click("Save skill");
    await page
      .locator(".skillrow")
      .getByText("Intermediate", { exact: true })
      .waitFor();
    await shot("rated", 1440);
    await link("Overview");
    await page.getByText("Welcome, Alex Demo").waitFor();
    await shot("dashboard", 1440);
    await page.keyboard.press("Control+k");
    await label("Jump to page").waitFor();
    await page.keyboard.press("Escape");
    await link("Learning Studio");
    await click("Save study note");
    await shot("learning", 1440);
    await shot("learning-mobile", 375);
    await page.setViewportSize({ width: 1440, height: 900 });
    await link("Exam Center");
    await click("Start session");
    await page.locator(".choice").first().click();
    await click("Mark for review");
    await shot("timed", 1440);
    page.once("dialog", (d) => d.accept());
    await click("Submit answers");
    await page.getByText("Attempt history").waitFor();
    await shot("results", 1440);
    await link("Interview Studio");
    await click("Start session");
    await fill(
      "Your response",
      "For example I built a component using React because the result needed to update.",
    );
    await shot("interview", 768);
    await page.setViewportSize({ width: 1440, height: 900 });
    page.once("dialog", (d) => d.accept());
    await click("Submit answers");
    await page.getByText("Attempt history").waitFor();
    await link("Document Studio");
    await click("Save document");
    await page.getByText("Last saved").waitFor();
    await shot("document", 1440);
    await page.pdf({
      path: process.env.SHOTS + "/fictional.pdf",
      format: "A4",
    });
    await link("Career Simulator");
    await page.locator(".compare").first().waitFor();
    await shot("simulate", 1440);
    await link("Task Center");
    await fill("Title", "Revision");
    await fill("Start in device time", "2027-12-24T10:00");
    await fill("Research query or objective", "React");
    await click("Save task");
    await click("Run now");
    await page
      .getByText(/Completed ·/)
      .first()
      .waitFor();
    await shot("tasks", 1440);
    await link("Applications");
    await fill("Company", "Example studio");
    await fill("Title", "Test role");
    await click("Save application");
    page.once("dialog", (d) => d.accept());
    await choose("Move application", "Applied");
    await shot("tracker", 1440);
    await link("Approval Center");
    await page.getByRole("heading", { name: "Approval Center" }).waitFor();
    await fill("Title", "Test draft");
    await fill("Recipient", "fictional@example.com");
    await fill("Exact message and document text", "Draft for local review");
    await click("Save approval");
    page.once("dialog", (d) => d.accept());
    await click("Approve draft");
    await page
      .getByText(/Approved draft/)
      .first()
      .waitFor();
    await link("Progress Analytics");
    await shot("activity", 1440);
    await link("AI Career Assistant");
    await shot("composer", 1440);
    await click("Learn React");
    await click("Search locally");
    await page.locator(".turn summary").first().click();
    await shot("assistant", 1440);
    await shot("assistant-mobile", 375);
    await page.setViewportSize({ width: 1440, height: 900 });
    await link("AI Agent Workspace");
    await page.locator(".turn .trace").waitFor();
    await shot("agents", 1440);
    await link("Knowledge Graph");
    await click("Zoom in");
    await choose("Explore node", "React");
    await shot("graph", 1440);
    await page
      .locator(".vertex text")
      .filter({ hasText: "JavaScript" })
      .first()
      .click();
    if ((await label("Explore node").inputValue()) !== "JavaScript")
      throw Error("Graph selection failed");
    await choose("Explore node", "React");
    await shot("graph-tablet", 768);
    await shot("graph-mobile", 375);
    await page.setViewportSize({ width: 1440, height: 900 });
    await link("Overview");
    await link("Career Recommendations");
    await page.locator("article.role").first().waitFor();
    await page.locator(".role summary").first().click();
    await shot("roles", 1440);
    await shot("roles-mobile", 375);
    await page.setViewportSize({ width: 1440, height: 900 });
    await link("Job Intelligence");
    await click("Frontend developer ↗");
    await page
      .locator(".career select option")
      .nth(1)
      .waitFor({ state: "attached" });
    await label("Evidence").selectOption({ index: 1 });
    await click("Analyze & save");
    await page.getByText("SAVED SNAPSHOT").waitFor();
    await page.reload();
    await page.getByText("SAVED SNAPSHOT").waitFor();
    await shot("jobs", 1440);
    await shot("jobs-mobile", 375);
    await page.getByText("SAVED SNAPSHOT").scrollIntoViewIfNeeded();
    await shot("job-evidence", 375);
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    await page.setViewportSize({ width: 1440, height: 900 });
    await link("Skill Gap Analysis");
    await page.getByText("Priority 1", { exact: false }).first().waitFor();
    await shot("gaps", 1440);
    await label("Compare with").selectOption({ label: "Web Developer" });
    await shot("gaps-mobile", 375);
    await page.setViewportSize({ width: 1440, height: 900 });
    await link("AI Transparency");
    await page.getByText("Held-out performance").waitFor();
    await shot("transparency", 1440);
    await page.getByText("Global importance").scrollIntoViewIfNeeded();
    await shot("importance", 1440);
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    await link("Overview");
    await page.getByRole("link", { name: "Edit my profile" }).click();
    await label("Display name *").waitFor();
    await shot("editor", 1440);
    await fill("Display name *", "Alex Example");
    await click("Save changes");
    await page.getByText("Changes saved").waitFor();
    await page.getByRole("link", { name: "Overview", exact: true }).click();
    await page.getByText("Welcome, Alex Example").waitFor();
    await click("Switch theme");
    await page.locator(".portal.dark").waitFor();
    await page.reload();
    await page.getByText("Welcome, Alex Example").waitFor();
    await page.locator(".portal.dark").waitFor();
    await shot("dark", 1440);
    await click("Account menu");
    await page.getByRole("menuitem", { name: "Log out" }).click();
    await page.waitForURL("**/login");
    await shot("login", 1440);
    await page.goto(base + "/app");
    await page.waitForURL("**/login");
    await login("Log in");
    await page.getByText("Welcome, Alex Example").waitFor();
    await shot("restored", 375);
    await click("Toggle navigation");
    await page.getByRole("link", { name: "Settings" }).click();
    await page.getByRole("heading", { name: "Settings" }).waitFor();
    await shot("settings", 1440);
    await click("Log out");
    await page.waitForURL("**/login");
    for (const path of [
      "features",
      "how-it-works",
      "technology",
      "explore",
      "resources",
      "about",
      "faq",
      "privacy",
      "contact",
    ]) {
      await page.goto(base + "/" + path);
      await page.locator(".journal").waitFor();
      await shot(path, path === "explore" ? 1440 : 375);
    }
    console.log("Verified flows");
  } catch (e) {
    await shot("check-failed", 1440);
    console.log(
      page.url(),
      e.name,
      e.message.split("\n")[0].slice(0, 120),
      e.stack
        .split("\n")
        .filter((x) => x.includes("browser.cjs"))
        .slice(-2),
    );
    process.exitCode = 1;
  } finally {
    console.log("browser errors", errors.length, errors.slice(0, 3));
    if (errors.length) process.exitCode = 1;
    await browser.close();
  }
})();
