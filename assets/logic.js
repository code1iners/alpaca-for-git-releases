// 내려받기 사이트의 판단 로직. DOM을 만지지 않는 순수 함수만 둔다(테스트: scripts/site/logic.test.ts).

/** 공개 저장소의 최신 Release를 읽는 GitHub API 주소. */
export const LATEST_RELEASE_API = "https://api.github.com/repos/code1iners/alpaca-for-git-releases/releases/latest";
/** JS가 없거나 Release를 못 읽을 때 단추가 가리키는 자리. */
export const LATEST_RELEASE_PAGE = "https://github.com/code1iners/alpaca-for-git-releases/releases/latest";

/**
 * 보여 줄 언어를 고른다. 쿼리 `?lang=ko|en`이 브라우저 언어보다 앞서고,
 * 쿼리가 없거나 알 수 없는 값이면 브라우저 언어가 한국어일 때만 한국어, 아니면 영어다.
 * @param {string} search `location.search`
 * @param {readonly string[]} browserLanguages `navigator.languages`
 * @returns {"ko" | "en"}
 */
export function resolveLang(search, browserLanguages) {
  const asked = new URLSearchParams(search).get("lang");
  if (asked === "ko" || asked === "en") return asked;
  const first = (browserLanguages[0] ?? "").toLowerCase();
  return first === "ko" || first.startsWith("ko-") ? "ko" : "en";
}

/**
 * 방문자의 OS. 휴대폰·태블릿은 설치할 수 없으므로 `other`다(두 단추 모두 보통 단추).
 * @param {string} platform `navigator.userAgentData?.platform` 또는 `navigator.platform`
 * @param {string} userAgent `navigator.userAgent`
 * @returns {"mac" | "win" | "other"}
 */
export function detectOs(platform, userAgent) {
  if (/iphone|ipad|ipod|android|mobile/i.test(userAgent)) return "other";
  const hint = `${platform} ${userAgent}`;
  if (/win/i.test(platform) || /windows/i.test(userAgent)) return "win";
  if (/mac/i.test(hint)) return "mac";
  return "other";
}

/**
 * Release 자산에서 두 OS의 설치 파일을 고른다. 파일 이름의 버전은 따지지 않고 꼴만 본다:
 * macOS는 `.dmg`, Windows는 `-setup.exe`(updater용 `.app.tar.gz`와 `.sig`는 거른다).
 * @param {ReadonlyArray<{name: string, size: number, browser_download_url: string}>} assets
 * @returns {{mac?: {url: string, size: number}, win?: {url: string, size: number}}}
 */
export function pickInstallers(assets) {
  const pick = (/** @type {(name: string) => boolean} */ match) => {
    const found = assets.find((asset) => match(asset.name));
    return found ? { url: found.browser_download_url, size: found.size } : undefined;
  };
  const mac = pick((name) => name.endsWith(".dmg"));
  const win = pick((name) => name.endsWith("-setup.exe"));
  return { ...(mac ? { mac } : {}), ...(win ? { win } : {}) };
}

/**
 * Release 응답을 화면에 쓸 값으로 줄인다. 모양이 다르면 `null`(단추는 Releases 페이지 링크로 남는다).
 * @param {unknown} release GitHub API의 release 객체
 * @returns {{version: string, publishedAt: string, installers: ReturnType<typeof pickInstallers>} | null}
 */
export function readRelease(release) {
  if (typeof release !== "object" || release === null) return null;
  const { tag_name: tag, published_at: publishedAt, assets } = /** @type {Record<string, unknown>} */ (release);
  if (typeof tag !== "string" || typeof publishedAt !== "string" || !Array.isArray(assets)) return null;
  const version = tag.replace(/^v/, "");
  if (!/^\d+\.\d+\.\d+$/.test(version)) return null;
  return { version, publishedAt, installers: pickInstallers(assets) };
}

/**
 * 파일 크기. 맥이 쓰는 10진 MB로 정수 반올림한다(1 MB 미만은 1 MB).
 * @param {number} bytes
 */
export function formatSize(bytes) {
  return `${Math.max(1, Math.round(bytes / 1_000_000))} MB`;
}

/**
 * 릴리스 날짜(UTC 기준 날짜)를 언어에 맞춰 적는다.
 * @param {string} iso
 * @param {"ko" | "en"} lang
 */
export function formatDate(iso, lang) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", year: "numeric", month: "numeric", day: "numeric" }).formatToParts(date);
  const get = (/** @type {string} */ type) => Number(parts.find((part) => part.type === type)?.value);
  const [year, month, day] = [get("year"), get("month"), get("day")];
  if (lang === "ko") return `${year}년 ${month}월 ${day}일`;
  const monthName = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"][month - 1];
  return `${monthName} ${day}, ${year}`;
}

/** 버전 줄: `버전 0.1.1 · 2026년 12월 14일` / `Version 0.1.1 · December 14, 2026`. */
export function versionLine(version, iso, lang) {
  const date = formatDate(iso, lang);
  const head = lang === "ko" ? `버전 ${version}` : `Version ${version}`;
  return date ? `${head} · ${date}` : head;
}

/**
 * 사이트 안 링크에 지금 언어를 이어 붙일 쿼리. 사용자가 `?lang=`으로 고른 경우만 이어 가고,
 * 브라우저 언어로 정한 경우는 쿼리를 붙이지 않는다.
 * @param {string} search `location.search`
 * @returns {"ko" | "en" | null}
 */
export function carriedLang(search) {
  const asked = new URLSearchParams(search).get("lang");
  return asked === "ko" || asked === "en" ? asked : null;
}

/**
 * 고지 JSON의 구성 요소 하나를 접힘 한 줄에 쓸 값으로 푼다.
 * @param {{name: string, version: string, license: string, copyrights: readonly string[], textIds: readonly number[]}} component
 * @param {readonly string[]} texts
 */
export function noticeEntry(component, texts) {
  return {
    name: component.name,
    version: component.version,
    license: component.license,
    copyrights: component.copyrights,
    // 같은 전문은 한 번만 보인다.
    texts: [...new Set(component.textIds)].flatMap((id) => (texts[id] === undefined ? [] : [texts[id]])),
  };
}
