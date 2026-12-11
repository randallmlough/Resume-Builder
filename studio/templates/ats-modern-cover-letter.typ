// Modern ATS Cover Letter Template (Typst + Inter)
// Reads per-template formatting overrides from /config.json under template_styles.ats-modern.coverLetter.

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

// Per-template Cover Letter formatting tokens
#let fmt = cfg.at("template_styles", default: (:)).at("ats-modern", default: (:)).at("coverLetter", default: (:))
#let fmt-page = fmt.at("page", default: (:))
#let fmt-hdr = fmt.at("header", default: (:))
#let fmt-body = fmt.at("body", default: (:))
#let fmt-hdg = fmt.at("heading", default: (:))
#let fmt-list = fmt.at("list", default: (:))

#let cl-margin-x = float(fmt-page.at("marginX", default: 0.65)) * 1in
#let cl-margin-top = float(fmt-page.at("marginTop", default: 0.52)) * 1in
#let cl-margin-bottom = float(fmt-page.at("marginBottom", default: 0.62)) * 1in

#let cl-name-size = float(fmt-hdr.at("nameSize", default: 20.5)) * 1pt
#let cl-name-weight = str(fmt-hdr.at("nameWeight", default: "bold"))
#let cl-name-tracking = float(fmt-hdr.at("nameTracking", default: -0.02)) * 1em
#let cl-head-size = float(fmt-hdr.at("headlineSize", default: 10.5)) * 1pt
#let cl-contact-size = float(fmt-hdr.at("contactSize", default: 8.7)) * 1pt
#let cl-item-spacing = float(fmt-hdr.at("itemSpacing", default: 5)) * 1pt
#let cl-space-after = float(fmt-hdr.at("spaceAfter", default: 16)) * 1pt

#let cl-body-size = float(fmt-body.at("fontSize", default: 10.0)) * 1pt
#let cl-body-weight = str(fmt-body.at("weight", default: "regular"))
#let cl-body-leading = float(fmt-body.at("leading", default: 0.72)) * 1em
#let cl-body-tracking = float(fmt-body.at("tracking", default: 0)) * 1em
#let cl-par-spacing = float(fmt-body.at("paragraphSpacing", default: 12)) * 1pt

#let cl-hdg-size = float(fmt-hdg.at("fontSize", default: 10.5)) * 1pt
#let cl-hdg-weight = str(fmt-hdg.at("weight", default: "semibold"))
#let cl-hdg-tracking = float(fmt-hdg.at("tracking", default: 0)) * 1em
#let cl-hdg-before = float(fmt-hdg.at("spaceBefore", default: 14)) * 1pt
#let cl-hdg-after = float(fmt-hdg.at("spaceAfter", default: 7)) * 1pt

#let cl-list-size = float(fmt-list.at("fontSize", default: 10.0)) * 1pt
#let cl-list-leading = float(fmt-list.at("leading", default: 0.72)) * 1em
#let cl-list-before = float(fmt-list.at("spaceBefore", default: 2)) * 1pt
#let cl-list-after = float(fmt-list.at("spaceAfter", default: 12)) * 1pt
#let cl-list-gap = float(fmt-list.at("itemSpacing", default: 7.5)) * 1pt
#let cl-list-indent = float(fmt-list.at("indent", default: 0.9)) * 1em
#let cl-list-marker-gap = float(fmt-list.at("markerGap", default: 0.55)) * 1em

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
  margin: (left: cl-margin-x, right: cl-margin-x, top: cl-margin-top, bottom: cl-margin-bottom),
)

#set text(
  font: body-font,
  size: cl-body-size,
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
  spacing: cl-item-spacing,
  text(
    size: cl-name-size,
    weight: cl-name-weight,
    fill: ink-primary,
    tracking: cl-name-tracking,
  )[#data.at("name", default: "")],
  ..if headline != "" {
    (text(size: cl-head-size, weight: "medium", fill: accent)[#headline],)
  } else { () },
  ..if not contact-hide and contact-items.len() > 0 {
    (text(size: cl-contact-size, fill: muted)[#contact-items.join([#h(0.4em)·#h(0.4em)])],)
  } else { () },
)

#v(8pt)
#line(length: 100%, stroke: 0.85pt + rule-color)
#v(cl-space-after)

// ==========================================
// BODY (Clean Inter sans-serif)
// ==========================================
#set text(
  font: body-font,
  size: cl-body-size,
  weight: cl-body-weight,
  tracking: cl-body-tracking,
  fill: ink-body,
)
#set par(first-line-indent: 0pt, spacing: cl-par-spacing, leading: cl-body-leading, justify: false)
#set list(spacing: cl-list-gap, indent: cl-list-indent, body-indent: cl-list-marker-gap)
#set enum(spacing: cl-list-gap, indent: cl-list-indent, body-indent: cl-list-marker-gap)

#show heading: it => block(sticky: true, above: cl-hdg-before, below: cl-hdg-after)[
  #text(
    size: cl-hdg-size,
    weight: cl-hdg-weight,
    tracking: cl-hdg-tracking,
    fill: accent,
  )[#it.body]
]

#show list: it => block(above: cl-list-before, below: cl-list-after)[
  #set text(size: cl-list-size)
  #set par(leading: cl-list-leading)
  #it
]

#show enum: it => block(above: cl-list-before, below: cl-list-after)[
  #set text(size: cl-list-size)
  #set par(leading: cl-list-leading)
  #it
]

#include "/cover-letter-body.typ"
