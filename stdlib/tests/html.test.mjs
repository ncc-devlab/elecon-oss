import assert from "node:assert/strict";
import test from "node:test";
import {
  existsOne,
  findAll,
  findOne,
  findOneChild,
  getText,
  htmlToText,
  innerText,
  isTag,
  loadHtml,
  makeUrlAbsolute,
  normalizeDate,
  parseDocument,
  selectAll,
  selectOne,
  textContent,
  wrapHtmlNode,
} from "../../../client/assets/stdlib/html.bundle.js";

test("loadHtml CSS selectors, attribute/class helpers, and baseUrl resolution", () => {
  const html = `<!doctype html>
  <html><body>
    <div id="main" class="card featured">
      <a class="item" href="/info/1001/42.htm?a=1&amp;b=2" data-role="primary">  通知 <b>公告</b> </a>
      <img id="qr" src="../img/qr.png" alt="QR">
      <a class="empty" href="   ">empty</a>
      <!-- <form id="commentedOut"><input type="hidden" name="fake" value="1"></form> -->
    </div>
  </body></html>`;

  const doc = loadHtml(html, { baseUrl: "https://jwc.xidian.edu.cn/sub/index.htm" });
  assert.equal(doc.isDocument, true);
  assert.equal(doc.tag, "");
  assert.equal(doc.has("#main"), true);
  assert.equal(doc.has("#commentedOut"), false);

  const main = doc.one("#main");
  assert.ok(main);
  assert.equal(main.isDocument, false);
  assert.equal(main.tag, "div");
  assert.equal(main.id, "main");
  assert.deepEqual(main.classes, ["card", "featured"]);
  assert.equal(main.hasClass("featured"), true);
  assert.equal(main.hasClass("missing"), false);
  assert.equal(main.is("div.card"), true);
  assert.equal(main.one("#main"), null); // descendant-only, never self

  const link = main.one("a.item");
  assert.ok(link);
  assert.equal(link.text(), "通知 公告");
  assert.equal(link.attr("DATA-ROLE"), "primary");
  assert.equal(link.hasAttr("data-role"), true);
  assert.equal(link.href(), "https://jwc.xidian.edu.cn/info/1001/42.htm?a=1&b=2");
  assert.equal(link.href("https://other.example/x/"), "https://other.example/info/1001/42.htm?a=1&b=2");
  assert.equal(main.one("a.empty")?.href(), null);
  assert.equal(main.one("#qr")?.src(), "https://jwc.xidian.edu.cn/img/qr.png");
});

test("JSSoup-style find/findAll filters and element tree navigation", () => {
  const doc = loadHtml(`
    <section id="root">
      <div class="tit">学术动态</div>
      <ul><li>A</li></ul>
      <div class="tit active">通知公告</div>
      <ul id="notice-list">
        <li data-id="1"><a href="/1.htm">第一条</a><div class="time"><span>2026-12</span><p>21</p></div></li>
        <li data-id="2"><a href="/2.htm">第二条</a></li>
      </ul>
    </section>
  `);

  const heading = doc.find({ tag: "div", className: "tit", text: /通知公告/ });
  assert.ok(heading);
  assert.equal(heading.hasClass("active"), true);
  const list = heading.next();
  assert.equal(list?.id, "notice-list");
  assert.equal(list?.prev()?.text(), "通知公告");
  assert.equal(list?.prev({ className: "tit", text: "学术动态" })?.text(), "学术动态");
  assert.equal(list?.parent()?.id, "root");
  assert.equal(list?.siblings("div.tit").length, 2);

  const items = list.children("li");
  assert.equal(items.length, 2);
  assert.equal(items[0].closest("section")?.id, "root");
  assert.equal(items[0].find({ tag: "a", attrs: { href: /^\/1\./ } })?.text(), "第一条");
  assert.equal(items[0].readableText({ skip: ".time" }), "第一条");

  const directOnly = doc.one("#root").findAll({ tag: "li", direct: true });
  assert.equal(directOnly.length, 0);
  const limited = doc.findAll({ tag: "li" }, 2);
  assert.equal(limited.length, 2);

  // wrapHtmlNode interoperability with raw parseDocument
  const rawDoc = parseDocument('<div id="raw"><span data-k="v">ok</span></div>');
  const wrapped = wrapHtmlNode(selectOne("#raw", rawDoc));
  assert.equal(wrapped.one("span")?.attr("data-k"), "v");
});

test("text, readableText, and htmlToText strip scripts/styles/iframes and normalize entities", () => {
  const html = `
    <style>.a { color: red; }</style>
    <script>alert("统一身份认证")</script>
    <iframe src="https://evil.example">ignored</iframe>
    <div><h1>标题</h1><p>第一段<br>换行&amp;实体</p><p>第二段<span class="time">2026-12-21</span></p></div>
    <table><tr><td>余额</td><td>12.34元</td></tr></table>
  `;

  assert.equal(
    htmlToText(html, { skip: ".time" }),
    "标题 第一段 换行&实体 第二段 余额 12.34元",
  );
  assert.equal(
    htmlToText(html, { readable: true, skip: ".time" }),
    "标题\n\n第一段\n换行&实体\n\n第二段\n\n余额 12.34元",
  );
  assert.equal(htmlToText("<p>abcdef</p>", { maxLength: 3 }), "abc");
  assert.equal(htmlToText(null), "");
});

test("form() and forms() extract hidden, text, select, textarea, checkbox/radio fields accurately", () => {
  const html = `
    <form id="loginFromId" method="POST" action="/auth/sms">
      <input type="hidden" id="cllt" name="cllt" value="dynamicLogin">
      <input type="hidden" name="execution" value="sms-exec">
    </form>
    <form id="loginFromId" method="POST" action="/auth/pwd">
      <input TYPE="HIDDEN" id="cllt" name="cllt" value="userNameLogin">
      <input type="hidden" id="pwdEncryptSalt" value="SALT1234567890AB">
      <input type="hidden" name="lt" value="">
      <input type="hidden" name="execution" value="pwd-exec">
      <input type="text" name="username" value="alice">
      <input type="checkbox" name="rememberMe" checked>
      <input type="checkbox" name="unchecked" value="yes">
      <input type="radio" name="role" value="ug" checked>
      <input type="radio" name="role" value="pg">
      <select name="campus"><option value="north">北校区</option><option value="south" selected>南校区</option></select>
      <textarea name="note">hello\nworld</textarea>
      <input type="text" name="ignored" value="x" disabled>
      <button type="submit" name="btn" value="go">Submit</button>
    </form>
  `;

  const doc = loadHtml(html, { baseUrl: "https://ids.xidian.edu.cn/authserver/login" });
  const forms = doc.forms("form#loginFromId");
  assert.equal(forms.length, 2);

  const pwdForm = forms.find((f) => f.hidden.cllt === "userNameLogin");
  assert.ok(pwdForm);
  assert.equal(pwdForm.action, "https://ids.xidian.edu.cn/auth/pwd");
  assert.equal(pwdForm.method, "post");
  assert.deepEqual(pwdForm.hidden, {
    cllt: "userNameLogin",
    pwdEncryptSalt: "SALT1234567890AB",
    lt: "",
    execution: "pwd-exec",
  });
  assert.equal(pwdForm.field("pwdEncryptSalt"), "SALT1234567890AB");
  assert.equal(pwdForm.field("execution"), "pwd-exec");
  assert.deepEqual(pwdForm.fields, {
    cllt: "userNameLogin",
    lt: "",
    execution: "pwd-exec",
    username: "alice",
    rememberMe: "on",
    role: "ug",
    campus: "south",
    note: "hello\nworld",
  });
});

test("table() expands colspan/rowspan, builds records(), and rejects nested layout tables", () => {
  const dataHtml = `
    <table>
      <caption>成绩单</caption>
      <thead><tr><th>课程</th><th>学分</th><th>成绩</th></tr></thead>
      <tbody>
        <tr><td rowspan="2">高等数学</td><td>5</td><td>95</td></tr>
        <tr><td>5</td><td>92</td></tr>
        <tr><td colspan="2">备注</td><td>优秀</td></tr>
      </tbody>
    </table>
  `;
  const table = loadHtml(dataHtml).table();
  assert.ok(table);
  assert.equal(table.caption, "成绩单");
  assert.equal(table.headerRowCount, 1);
  assert.deepEqual(table.headers, ["课程", "学分", "成绩"]);
  assert.deepEqual(table.rows, [
    ["课程", "学分", "成绩"],
    ["高等数学", "5", "95"],
    ["高等数学", "5", "92"],
    ["备注", "", "优秀"],
  ]);
  assert.deepEqual(table.records(), [
    { 课程: "高等数学", 学分: "5", 成绩: "95" },
    { 课程: "高等数学", 学分: "5", 成绩: "92" },
    { 课程: "备注", 学分: "", 成绩: "优秀" },
  ]);

  const nestedLayout = `<table><tr><td><table><tr><td>a</td><td>b</td></tr><tr><td>c</td><td>d</td></tr></table></td><td>x</td></tr><tr><td>1</td><td>2</td></tr></table>`;
  assert.equal(loadHtml(nestedLayout).table(), null);
});

test("normalizeDate validates real calendar dates and makeUrlAbsolute uses standard URL resolution", () => {
  assert.equal(normalizeDate("2026-6-12"), "2026-06-12T00:00:00Z");
  assert.equal(normalizeDate("2026/02/28"), "2026-02-28T00:00:00Z");
  assert.equal(normalizeDate("发布于 2026年12月5日"), "2026-12-05T00:00:00Z");
  assert.equal(normalizeDate("2026-02-31"), null);
  assert.equal(normalizeDate("2026-99-01"), null);
  assert.equal(normalizeDate(null), null);

  assert.equal(
    makeUrlAbsolute("../notice/1.htm", "https://jwc.demo.edu.cn/sub/index.htm"),
    "https://jwc.demo.edu.cn/notice/1.htm",
  );
  assert.equal(
    makeUrlAbsolute("//cdn.demo.edu.cn/a.pdf", "https://jwc.demo.edu.cn/"),
    "https://cdn.demo.edu.cn/a.pdf",
  );
  assert.equal(makeUrlAbsolute("javascript:alert(1)", "https://jwc.demo.edu.cn/"), "");
  assert.equal(makeUrlAbsolute("   ", "https://jwc.demo.edu.cn/"), "");
});

test("findOneChild preserves sdkVersion=1 domutils compatibility and deeply nested DOM stays safe (DEP-01)", () => {
  const doc = parseDocument("<ul><li id='a'>1</li><li id='b'>2</li></ul>");
  const ul = selectOne("ul", doc);
  assert.ok(ul);
  const matched = findOneChild((n) => isTag(n) && n.attribs.id === "b", ul.children);
  assert.ok(matched && isTag(matched));
  assert.equal(textContent(matched), "2");
  assert.equal(
    findOneChild((n) => isTag(n) && n.attribs.id === "missing", ul.children),
    undefined,
  );

  // Deeply nested HTML tree exercises iterative traversal in domutils >= 4.2.0
  // and css-select >= 7.0.0 without overflowing the call stack.
  const depth = 6000;
  const deepHtml = `${"<div>".repeat(depth)}<span class="leaf">ok</span>${"</div>".repeat(depth)}`;
  const deepDoc = parseDocument(deepHtml);
  assert.equal(textContent(deepDoc), "ok");
  assert.equal(innerText(deepDoc), "ok");
  assert.equal(getText(deepDoc.children), "ok");
  assert.equal(
    existsOne((el) => el.name === "span" && el.attribs.class === "leaf", deepDoc.children),
    true,
  );
  const leaf = findOne((el) => el.name === "span", deepDoc.children);
  assert.ok(leaf);
  assert.equal(findAll((el) => el.name === "span", deepDoc.children).length, 1);
  assert.equal(selectAll("span.leaf", deepDoc).length, 1);
  assert.equal(selectAll("div", deepDoc).length, depth);

  // Nested pseudo-selectors parse cleanly under css-what >= 8.1.0 + css-select >= 7.0.0.
  const nestedSelector = `${":is(".repeat(100)}ul${")".repeat(100)}`;
  assert.equal(selectAll(nestedSelector, doc).length, 1);
});
