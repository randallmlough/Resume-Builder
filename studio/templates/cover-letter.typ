// Cover Letter Template (Typst)
// Reads /resume.json, /config.json (template_styles.single-column.coverLetter),
// and includes /cover-letter-body.typ from the virtual filesystem.

#let data = json("/resume.json")
#let cfg = json("/config.json")

#let clean-hex(h, fallback) = {
  let s = str(h).trim()
  if s.starts-with("#") { s = s.slice(1) }
  if s.len() == 6 { "#" + s } else { fallback }
}

#let accent = rgb(clean-hex(cfg.at("accent_color", default: "1f79c7"), "#1f79c7"))
#let muted = rgb(clean-hex(cfg.at("muted_color", default: "5a5a5a"), "#5a5a5a"))
#let body-font = ("Merriweather Sans", "Liberation Sans", "DejaVu Sans")
#let serif-font = ("Merriweather", "Liberation Serif", "DejaVu Serif")
#let contact-hide = cfg.at("contact", default: (:)).at("hide", default: false)

// Per-template Cover Letter formatting tokens
#let fmt = cfg.at("template_styles", default: (:)).at("single-column", default: (:)).at("coverLetter", default: (:))
#let fmt-page = fmt.at("page", default: (:))
#let fmt-hdr = fmt.at("header", default: (:))
#let fmt-body = fmt.at("body", default: (:))
#let fmt-hdg = fmt.at("heading", default: (:))
#let fmt-list = fmt.at("list", default: (:))

#let cl-margin-x = float(fmt-page.at("marginX", default: 0.65)) * 1in
#let cl-margin-top = float(fmt-page.at("marginTop", default: 0.55)) * 1in
#let cl-margin-bottom = float(fmt-page.at("marginBottom", default: 0.65)) * 1in

#let cl-name-size = float(fmt-hdr.at("nameSize", default: 24.5)) * 1pt
#let cl-name-weight = str(fmt-hdr.at("nameWeight", default: "bold"))
#let cl-name-tracking = float(fmt-hdr.at("nameTracking", default: 0)) * 1em
#let cl-head-size = float(fmt-hdr.at("headlineSize", default: 10.5)) * 1pt
#let cl-contact-size = float(fmt-hdr.at("contactSize", default: 9.2)) * 1pt
#let cl-item-spacing = float(fmt-hdr.at("itemSpacing", default: 4)) * 1pt
#let cl-space-after = float(fmt-hdr.at("spaceAfter", default: 18)) * 1pt

#let cl-body-size = float(fmt-body.at("fontSize", default: 10.6)) * 1pt
#let cl-body-weight = str(fmt-body.at("weight", default: "regular"))
#let cl-body-leading = float(fmt-body.at("leading", default: 0.72)) * 1em
#let cl-body-tracking = float(fmt-body.at("tracking", default: 0)) * 1em
#let cl-par-spacing = float(fmt-body.at("paragraphSpacing", default: 12)) * 1pt

#let cl-hdg-size = float(fmt-hdg.at("fontSize", default: 11.2)) * 1pt
#let cl-hdg-weight = str(fmt-hdg.at("weight", default: "bold"))
#let cl-hdg-tracking = float(fmt-hdg.at("tracking", default: 0)) * 1em
#let cl-hdg-before = float(fmt-hdg.at("spaceBefore", default: 14)) * 1pt
#let cl-hdg-after = float(fmt-hdg.at("spaceAfter", default: 6)) * 1pt

#let cl-list-size = float(fmt-list.at("fontSize", default: 10.6)) * 1pt
#let cl-list-leading = float(fmt-list.at("leading", default: 0.72)) * 1em
#let cl-list-before = float(fmt-list.at("spaceBefore", default: 2)) * 1pt
#let cl-list-after = float(fmt-list.at("spaceAfter", default: 12)) * 1pt
#let cl-list-gap = float(fmt-list.at("itemSpacing", default: 6)) * 1pt
#let cl-list-indent = float(fmt-list.at("indent", default: 1.0)) * 1em
#let cl-list-marker-gap = float(fmt-list.at("markerGap", default: 0.5)) * 1em

#let ensure-url(u) = {
  let s = str(u).trim()
  if s.starts-with("http://") or s.starts-with("https://") { s } else { "https://www." + s }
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
  size: 10pt,
  fill: rgb("#111111"),
  lang: "en",
)

// ==========================================
// HEADER
// ==========================================
#let headline = str(data.at("headline", default: "")).trim()
#let contact = data.at("contact", default: (:))
#let contact-items = ()
#let loc = str(contact.at("location", default: "")).trim()
#if loc != "" {
  contact-items.push(box[#loc])
}
#if contact.at("phone", default: "") != "" {
  let phone = contact.phone
  contact-items.push(box(link("tel:" + phone)[#phone]))
}
#if contact.at("email", default: "") != "" {
  let email = contact.email
  contact-items.push(box(link("mailto:" + email)[#email]))
}
#if contact.at("linkedin", default: "") != "" {
  contact-items.push(box(link(ensure-url(contact.linkedin))[#contact.linkedin]))
}
#if contact.at("github", default: "") != "" {
  contact-items.push(box(link(ensure-url(contact.github))[#contact.github]))
}
#if contact.at("website", default: "") != "" {
  contact-items.push(box(link(ensure-url(contact.website))[#contact.website]))
}

#align(center)[
  #stack(
    dir: ttb,
    spacing: cl-item-spacing,
    text(
      font: serif-font,
      size: cl-name-size,
      weight: cl-name-weight,
      tracking: cl-name-tracking,
      fill: accent,
    )[#smallcaps(data.at("name", default: ""))],
    ..if headline != "" {
      (text(size: cl-head-size, fill: muted)[#headline],)
    } else { () },
    ..if not contact-hide and contact-items.len() > 0 {
      (text(size: cl-contact-size)[#contact-items.join([#h(0.35em)|#h(0.35em)])],)
    } else { () },
  )
]

#v(cl-space-after)

// ==========================================
// BODY (Merriweather serif)
// ==========================================
#set text(
  font: serif-font,
  size: cl-body-size,
  weight: cl-body-weight,
  tracking: cl-body-tracking,
  fill: rgb("#1a1a1a"),
)
#set par(first-line-indent: 0pt, spacing: cl-par-spacing, leading: cl-body-leading, justify: false)
#set list(spacing: cl-list-gap, indent: cl-list-indent, body-indent: cl-list-marker-gap)
#set enum(spacing: cl-list-gap, indent: cl-list-indent, body-indent: cl-list-marker-gap)

#show heading: it => block(sticky: true, above: cl-hdg-before, below: cl-hdg-after)[
  #text(
    font: serif-font,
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
