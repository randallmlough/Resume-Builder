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
#let ink = rgb("#1a1a1a")

#let body-font = ("Merriweather Sans", "Liberation Sans", "DejaVu Sans")
#let serif-font = ("Merriweather", "Liberation Serif", "DejaVu Serif")

#let page-marker-hide = cfg.at("page_marker", default: (:)).at("hide", default: false)
#let contact-hide = cfg.at("contact", default: (:)).at("hide", default: false)

// Per-template Cover Letter formatting tokens
#let fmt = cfg.at("template_styles", default: (:)).at("single-column", default: (:)).at("coverLetter", default: (:))
#let fmt-page = fmt.at("page", default: (:))
#let fmt-hdr = fmt.at("header", default: (:))
#let fmt-body = fmt.at("body", default: (:))
#let fmt-hdg = fmt.at("heading", default: (:))
#let fmt-list = fmt.at("list", default: (:))

#let cl-margin-x = float(fmt-page.at("marginX", default: 0.78)) * 1in
#let cl-margin-top = float(fmt-page.at("marginTop", default: 0.58)) * 1in
#let cl-margin-bottom = float(fmt-page.at("marginBottom", default: 0.65)) * 1in

#let cl-name-size = float(fmt-hdr.at("nameSize", default: 24)) * 1pt
#let cl-name-weight = str(fmt-hdr.at("nameWeight", default: "bold"))
#let cl-name-tracking = float(fmt-hdr.at("nameTracking", default: 0)) * 1em
#let cl-head-size = float(fmt-hdr.at("headlineSize", default: 10.5)) * 1pt
#let cl-contact-size = float(fmt-hdr.at("contactSize", default: 9.4)) * 1pt
#let cl-item-spacing = float(fmt-hdr.at("itemSpacing", default: 5.5)) * 1pt
#let cl-space-after = float(fmt-hdr.at("spaceAfter", default: 20)) * 1pt

#let cl-body-size = float(fmt-body.at("fontSize", default: 10.3)) * 1pt
#let cl-body-weight = str(fmt-body.at("weight", default: "regular"))
#let cl-body-leading = float(fmt-body.at("leading", default: 0.68)) * 1em
#let cl-body-tracking = float(fmt-body.at("tracking", default: 0)) * 1em
#let cl-par-spacing = float(fmt-body.at("paragraphSpacing", default: 16.5)) * 1pt

#let cl-hdg-size = float(fmt-hdg.at("fontSize", default: 11.2)) * 1pt
#let cl-hdg-weight = str(fmt-hdg.at("weight", default: "bold"))
#let cl-hdg-tracking = float(fmt-hdg.at("tracking", default: 0)) * 1em
#let cl-hdg-before = float(fmt-hdg.at("spaceBefore", default: 18)) * 1pt
#let cl-hdg-after = float(fmt-hdg.at("spaceAfter", default: 8)) * 1pt

#let cl-list-size = float(fmt-list.at("fontSize", default: 10.3)) * 1pt
#let cl-list-leading = float(fmt-list.at("leading", default: 0.68)) * 1em
#let cl-list-before = float(fmt-list.at("spaceBefore", default: 2)) * 1pt
#let cl-list-after = float(fmt-list.at("spaceAfter", default: 12)) * 1pt
#let cl-list-gap = float(fmt-list.at("itemSpacing", default: 8)) * 1pt
#let cl-list-indent = float(fmt-list.at("indent", default: 0.9)) * 1em
#let cl-list-marker-gap = float(fmt-list.at("markerGap", default: 0.55)) * 1em

#let ensure-url(u) = {
  let s = str(u).trim()
  if s.starts-with("http://") or s.starts-with("https://") { s } else { "https://" + s }
}

#let sep = [#h(0.45em)#text(fill: muted)[|]#h(0.45em)]
#let bullet-marker = pad(top: cl-list-size * 0.33, circle(radius: 1.35pt, fill: ink))

#set document(
  title: data.at("name", default: "Cover Letter") + " — Cover Letter",
  author: data.at("name", default: ""),
)

#set page(
  paper: "us-letter",
  margin: (left: cl-margin-x, right: cl-margin-x, top: cl-margin-top, bottom: cl-margin-bottom),
  footer-descent: 0.16in,
  footer: context {
    if not page-marker-hide and counter(page).get().first() > 1 {
      align(center, text(font: body-font, size: 8.6pt, fill: muted)[
        #data.at("name", default: "")#h(0.5em)|#h(0.5em)#counter(page).display()
      ])
    }
  },
)

#set text(
  font: body-font,
  size: 10pt,
  fill: rgb("#111111"),
  lang: "en",
  hyphenate: false,
)

// ==========================================
// HEADER
// ==========================================
#let headline = str(data.at("headline", default: "")).trim()
#let contact = data.at("contact", default: (:))
#let contact-items = ()
#if not contact-hide {
  let loc = str(contact.at("location", default: "")).trim()
  if loc != "" {
    contact-items.push(box[#loc])
  }
  let phone = str(contact.at("phone", default: "")).trim()
  if phone != "" {
    contact-items.push(box(link("tel:" + phone)[#phone]))
  }
  let email = str(contact.at("email", default: "")).trim()
  if email != "" {
    contact-items.push(box(link("mailto:" + email)[#email]))
  }
  let linkedin = str(contact.at("linkedin", default: "")).trim()
  if linkedin != "" {
    contact-items.push(box(link(ensure-url(linkedin))[LinkedIn]))
  }
  let github = str(contact.at("github", default: "")).trim()
  if github != "" {
    contact-items.push(box(link(ensure-url(github))[GitHub]))
  }
  let website = str(contact.at("website", default: "")).trim()
  if website != "" {
    contact-items.push(box(link(ensure-url(website))[Website]))
  }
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
    ..if contact-items.len() > 0 {
      (text(size: cl-contact-size)[#contact-items.join(sep)],)
    } else { () },
  )
]

#v(10pt, weak: true)
#line(length: 100%, stroke: 0.5pt + luma(200))
#v(cl-space-after, weak: true)

// ==========================================
// BODY (Merriweather serif)
// ==========================================
#set text(
  font: serif-font,
  size: cl-body-size,
  weight: cl-body-weight,
  tracking: cl-body-tracking,
  fill: ink,
)
#set par(
  first-line-indent: 0pt,
  leading: cl-body-leading,
  spacing: cl-par-spacing,
  justify: false,
)
#set list(
  marker: bullet-marker,
  indent: cl-list-indent,
  body-indent: cl-list-marker-gap,
  tight: false,
  spacing: cl-list-gap,
)
#set enum(
  indent: cl-list-indent,
  body-indent: cl-list-marker-gap,
  tight: false,
  spacing: cl-list-gap,
)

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

#show link: it => text(fill: accent)[#underline(offset: 1.8pt, stroke: 0.45pt + accent.lighten(25%))[#it]]
#show raw.where(block: false): it => box(
  fill: luma(244),
  inset: (x: 3pt, y: 0pt),
  outset: (y: 2pt),
  radius: 2pt,
  text(size: 9.2pt, fill: rgb("#222222"))[#it],
)

#include "/cover-letter-body.typ"
