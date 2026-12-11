// Modern ATS Cover Letter Template (Typst + Inter)
// Matches ats-modern.typ with left-aligned header, accent headline, dot-separated contact bar,
// subtle divider rule, and clean Inter body typography.

#let data = json("/resume.json")
#let cfg = json("/config.json")

#let clean-hex(h, fallback) = {
  let s = str(h).trim()
  if s.starts-with("#") { s = s.slice(1) }
  if s.len() == 6 { "#" + s } else { fallback }
}

#let accent = rgb(clean-hex(cfg.at("accent_color", default: "1e3a5f"), "#1e3a5f"))
#let muted = rgb(clean-hex(cfg.at("muted_color", default: "4b5563"), "#4b5563"))
#let ink-primary = rgb("#111827")
#let ink-body = rgb("#1f2937")
#let rule-color = rgb("#cbd5e1")

#let body-font = ("Inter", "Merriweather Sans", "Liberation Sans", "DejaVu Sans")
#let contact-hide = cfg.at("contact", default: (:)).at("hide", default: false)

#let ensure-url(u) = {
  let s = str(u).trim()
  if s.starts-with("http://") or s.starts-with("https://") { s } else { "https://" + s }
}

#let clean-display-url(u) = {
  let s = str(u).trim()
  s = s.replace(regex("^https?://(www\\.)?"), "")
  if s.ends-with("/") { s = s.slice(0, s.len() - 1) }
  s
}

#set document(
  title: data.at("name", default: "Cover Letter") + " — Cover Letter",
  author: data.at("name", default: ""),
)

#set page(
  paper: "us-letter",
  margin: (left: 0.65in, right: 0.65in, top: 0.52in, bottom: 0.62in),
)

#set text(
  font: body-font,
  size: 10pt,
  fill: ink-body,
  lang: "en",
  hyphenate: false,
  ligatures: false,
)

// ==========================================
// HEADER (Left-aligned, matching Modern ATS Resume)
// ==========================================
#let headline = str(data.at("headline", default: "")).trim()
#let contact = data.at("contact", default: (:))
#let contact-items = ()

#let loc = str(contact.at("location", default: "")).trim()
#if loc != "" {
  contact-items.push(box[#loc])
}
#let phone = str(contact.at("phone", default: "")).trim()
#if phone != "" {
  contact-items.push(box(link("tel:" + phone)[#phone]))
}
#let email = str(contact.at("email", default: "")).trim()
#if email != "" {
  contact-items.push(box(link("mailto:" + email)[#email]))
}
#let linkedin = str(contact.at("linkedin", default: "")).trim()
#if linkedin != "" {
  contact-items.push(box(link(ensure-url(linkedin))[#clean-display-url(linkedin)]))
}
#let github = str(contact.at("github", default: "")).trim()
#if github != "" {
  contact-items.push(box(link(ensure-url(github))[#clean-display-url(github)]))
}
#let website = str(contact.at("website", default: "")).trim()
#if website != "" {
  contact-items.push(box(link(ensure-url(website))[#clean-display-url(website)]))
}

#stack(
  dir: ttb,
  spacing: 5pt,
  text(size: 20.5pt, weight: "bold", fill: ink-primary, tracking: -0.02em)[#data.at("name", default: "")],
  ..if headline != "" {
    (text(size: 10.5pt, weight: "medium", fill: accent)[#headline],)
  } else { () },
  ..if not contact-hide and contact-items.len() > 0 {
    (text(size: 8.7pt, fill: muted)[#contact-items.join([#h(0.4em)·#h(0.4em)])],)
  } else { () },
)

#v(8pt)
#line(length: 100%, stroke: 0.85pt + rule-color)
#v(16pt)

// ==========================================
// BODY (Clean Inter sans-serif)
// ==========================================
#set text(font: body-font, size: 10pt, fill: ink-body)
#set par(first-line-indent: 0pt, spacing: 12pt, leading: 0.72em, justify: false)
#set list(spacing: 7.5pt, indent: 0.9em, body-indent: 0.55em)
#set enum(spacing: 7.5pt, indent: 0.9em, body-indent: 0.55em)
#show heading: it => block(below: 7pt, above: 14pt)[
  #text(size: 10.5pt, weight: "semibold", fill: accent)[#it.body]
]

#include "/cover-letter-body.typ"
