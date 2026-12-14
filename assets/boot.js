// 언어가 정해지기 전에 한 번 깜빡이지 않도록 본문을 잠깐 숨긴다. site.js가 준비되면 풀고,
// 스크립트를 못 불러오는 경우를 대비해 1.5초 뒤에는 무조건 푼다.
document.documentElement.classList.add("js");
setTimeout(function () {
  document.documentElement.classList.add("ready");
}, 1500);
