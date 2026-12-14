import {
  LATEST_RELEASE_API,
  carriedLang,
  detectOs,
  formatSize,
  noticeEntry,
  readRelease,
  resolveLang,
  versionLine,
} from "/assets/logic.js";

const root = document.documentElement;
const lang = resolveLang(location.search, navigator.languages ?? [navigator.language ?? ""]);
root.lang = lang;
root.dataset.os = detectOs(navigator.userAgentData?.platform ?? navigator.platform ?? "", navigator.userAgent);

// 사용자가 ?lang=으로 고른 언어는 사이트 안 링크로 이어 간다. 바꾸기 링크는 그대로 둔다.
const carried = carriedLang(location.search);
if (carried) {
  for (const link of document.querySelectorAll("a[href^='/']")) {
    link.setAttribute("href", `${link.getAttribute("href")}?lang=${carried}`);
  }
}

const body = document.body;
const title = body.dataset[lang === "ko" ? "titleKo" : "titleEn"];
if (title) document.title = title;

root.classList.add("ready");

/** 최신 Release 정보. 못 읽으면 `null`이라 단추는 Releases 페이지를 가리킨 채로 남는다. */
async function loadRelease() {
  try {
    const response = await fetch(LATEST_RELEASE_API, { headers: { Accept: "application/vnd.github+json" } });
    return response.ok ? readRelease(await response.json()) : null;
  } catch {
    return null;
  }
}

function showRelease(release) {
  const line = document.getElementById("version-line");
  if (line) {
    line.textContent = versionLine(release.version, release.publishedAt, lang);
    line.hidden = false;
  }
  for (const stamp of document.querySelectorAll(".ft-ver")) stamp.textContent = ` ${release.version}`;
  for (const [key, installer] of Object.entries(release.installers)) {
    const button = document.getElementById(`dl-${key}`);
    const size = document.getElementById(`size-${key}`);
    if (button) button.setAttribute("href", installer.url);
    if (size) size.textContent = formatSize(installer.size);
  }
}

async function renderNotices() {
  const holder = document.getElementById("notice-list");
  if (!holder) return;
  const message = (text) => {
    const p = document.createElement("p");
    p.className = "acc-msg";
    p.textContent = text;
    holder.replaceChildren(p);
  };
  let data;
  try {
    const response = await fetch("/notices/notices.json");
    if (!response.ok) throw new Error(String(response.status));
    data = await response.json();
  } catch {
    message(lang === "ko" ? "고지 목록을 불러오지 못했습니다. 잠시 뒤 다시 열어 주세요." : "Couldn’t load the notices. Please try again in a moment.");
    return;
  }
  const rows = document.createDocumentFragment();
  for (const component of data.components) {
    const entry = noticeEntry(component, data.texts);
    const details = document.createElement("details");
    const summary = document.createElement("summary");
    summary.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><use href="/assets/icons.svg#chev"/></svg>`;
    const name = Object.assign(document.createElement("b"), { textContent: entry.name });
    const version = Object.assign(document.createElement("span"), { className: "v", textContent: entry.version });
    const tag = Object.assign(document.createElement("span"), { className: "tag", textContent: entry.license });
    summary.append(name, version, tag);
    const panel = document.createElement("div");
    panel.className = "body";
    for (const copyright of entry.copyrights) panel.append(Object.assign(document.createElement("p"), { textContent: copyright }));
    for (const text of entry.texts) panel.append(Object.assign(document.createElement("pre"), { className: "mono", textContent: text }));
    details.append(summary, panel);
    rows.append(details);
  }
  holder.replaceChildren(rows);
}

const release = await loadRelease();
if (release) showRelease(release);
await renderNotices();
