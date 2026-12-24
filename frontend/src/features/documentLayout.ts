export type Section = { title: string; text: string; visible: boolean };
export type Layout = {
  sections: Section[];
  paper: "A4" | "Letter";
  margin: "Normal" | "Compact";
};
export type Snapshot = {
  title: string | null;
  body: string;
  layout: Layout | null;
  stage: string;
  tag: string;
  related: string;
  modified: number | null;
};
export const section = (title: string, text = ""): Section => ({
  title,
  text,
  visible: true,
});
export function flatten(sections: Section[]) {
  return sections
    .filter((s) => s.visible)
    .map((s) => [s.title, s.text].filter(Boolean).join("\n"))
    .join("\n\n");
}
export function printNote(
  title: string,
  text: string,
  layout?: Layout,
  template = "Classic",
) {
  const w = window.open("", "_blank");
  if (!w) return;
  w.opener = null;
  const doc = w.document;
  doc.documentElement.lang = /[\u0d00-\u0d7f]/.test(title + text) ? "ml" : "en";
  doc.title = title.replace(/[\\/:*?"<>|]/g, "-");
  const styles = doc.createElement("style");
  const paper = layout?.paper === "Letter" ? "letter" : "A4";
  const margin = layout?.margin === "Compact" ? 15 : 22;
  const executive = template === "Executive";
  const minimal = template === "Minimal" || template === "ATS";
  styles.textContent = `@page{size:${paper};margin:${margin}mm}body{margin:0;font:11pt/1.65 'Segoe UI','Nirmala UI',sans-serif;color:#182421;overflow-wrap:anywhere}
 :lang(ml){font-family:'Nirmala UI','Kartika',sans-serif}
 h1,h2{line-height:1.35;break-after:avoid;margin:0 0 8pt}h1{font-size:24pt;${executive ? "background:#102c28;color:white;padding:12pt;print-color-adjust:exact" : minimal ? "" : "border-bottom:2pt solid #087f68"}}
 h2{font-size:13pt;color:#102c28;margin-top:14pt}p{white-space:pre-wrap;margin:0 0 8pt;orphans:2;widows:2}button{margin-top:12pt}@media print{button{display:none}}`;
  doc.head.append(styles);
  function append(tag: string, value: string) {
    const node = doc.createElement(tag);
    node.textContent = value;
    if (/[\u0d00-\u0d7f]/.test(value)) node.lang = "ml";
    doc.body.append(node);
  }
  append("h1", title);
  for (const s of layout?.sections.length
    ? layout.sections
    : [section("", text)]) {
    if (!s.visible) continue;
    if (s.title) append("h2", s.title);
    for (const block of s.text.split(/\n\s*\n/)) append("p", block);
  }
  const print = doc.createElement("button");
  print.textContent = "Print / Save as PDF";
  print.onclick = () => w.print();
  doc.body.append(print);
  void doc.fonts.ready.then(() => w.print());
}
